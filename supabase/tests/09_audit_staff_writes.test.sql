begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

-- Isolated fixtures (restored by the final rollback).
insert into auth.users (id, email) values
  ('10000000-0000-0000-0000-000000000901', 'owner9@test.local'),
  ('10000000-0000-0000-0000-000000000902', 'manager9@test.local'),
  ('10000000-0000-0000-0000-000000000903', 'staff9@test.local');
insert into staff_profiles (id, user_id, name, role) values
  ('20000000-0000-0000-0000-000000000901', '10000000-0000-0000-0000-000000000901', 'Owner Nine', 'owner'),
  ('20000000-0000-0000-0000-000000000902', '10000000-0000-0000-0000-000000000902', 'Manager Nine', 'manager'),
  ('20000000-0000-0000-0000-000000000903', '10000000-0000-0000-0000-000000000903', 'Staff Nine', 'staff');
insert into categories (id, slug, name, kind) values
  ('30000000-0000-0000-0000-000000000901', 't9-cat', 'T9 category', 'stationery');
insert into closures (id, date, reason) values
  ('40000000-0000-0000-0000-000000000901', '2031-01-02', 'T9 closure');

-- Entries made by this test only.
create temp table mark on commit drop as select now() as at, (select count(*) from audit_log) as n;
grant select on mark to authenticated;
create or replace function pg_temp.entries(p_table text)
returns setof audit_log language sql as $$
  select * from audit_log where table_name = p_table and created_at >= (select at from mark)
  order by action, id
$$;

select plan(20);

select ok(
  not has_function_privilege('authenticated', 'public.write_audit(uuid, text, text, text, jsonb)', 'execute')
  and not has_function_privilege('anon', 'public.write_audit(uuid, text, text, text, jsonb)', 'execute')
  and has_function_privilege('service_role', 'public.write_audit(uuid, text, text, text, jsonb)', 'execute'),
  'write_audit: service role only'
);
select is(
  (select count(*)::int from pg_trigger t join pg_class c on c.oid = t.tgrelid
   where t.tgname like '%\_audit' and c.relnamespace = 'public'::regnamespace and not t.tgisinternal),
  18, 'audit trigger on every staff-writable table'
);

-- Writes without an end-user session (service role, migrations) are not audited here.
update categories set name = 'T9 renamed by system' where id = '30000000-0000-0000-0000-000000000901';
select is((select count(*)::int from pg_temp.entries('categories')), 0, 'no session: not audited');

-- ---------------------------------------------------------------------------
-- manager edits the catalogue and hours
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000902","role":"authenticated"}', true);
set local role authenticated;
insert into products (id, slug, name, category_id, kind, price_cents) values
  ('50000000-0000-0000-0000-000000000901', 't9-pen', 'T9 pen', '30000000-0000-0000-0000-000000000901', 'stationery', 5000);
update products set price_cents = 6000, name = 'T9 pen' where id = '50000000-0000-0000-0000-000000000901';
update products set name = 'T9 pen' where id = '50000000-0000-0000-0000-000000000901';
delete from closures where id = '40000000-0000-0000-0000-000000000901';
reset role;

select results_eq(
  $$select action, actor, actor_label, row_id from pg_temp.entries('products')$$,
  $$values ('insert', '20000000-0000-0000-0000-000000000902'::uuid, 'Manager Nine', '50000000-0000-0000-0000-000000000901'),
           ('update', '20000000-0000-0000-0000-000000000902'::uuid, 'Manager Nine', '50000000-0000-0000-0000-000000000901')$$,
  'manager: insert and the one real update recorded with who and which row'
);
select is(
  (select diff -> 'new' ->> 'price_cents' from pg_temp.entries('products') where action = 'insert'),
  '5000', 'insert keeps the new row'
);
select is(
  (select diff from pg_temp.entries('products') where action = 'update'),
  '{"price_cents": {"from": 5000, "to": 6000}}'::jsonb,
  'update keeps only the changed columns (not unchanged name or updated_at)'
);
select is(
  (select diff -> 'old' ->> 'reason' from pg_temp.entries('closures') where action = 'delete'),
  'T9 closure', 'delete keeps the old row'
);

-- ---------------------------------------------------------------------------
-- staff writes as themselves; owner changes bank details and staff
-- ---------------------------------------------------------------------------
-- customers rows come from RPCs; create one for the note as the system.
insert into customers (id, phone_e164, name) values ('60000000-0000-0000-0000-000000000901', '+94771290001', 'T9');
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000903","role":"authenticated"}', true);
set local role authenticated;
insert into customer_notes (customer_id, staff_id, body)
  values ('60000000-0000-0000-0000-000000000901', '20000000-0000-0000-0000-000000000903', 'Prefers pickup');
select is((select count(*)::int from audit_log), 0, 'staff: still cannot read audit_log');
reset role;
select is(
  (select actor_label from pg_temp.entries('customer_notes')), 'Staff Nine', 'staff: note audited as Staff Nine'
);

select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000901","role":"authenticated"}', true);
set local role authenticated;
update staff_profiles set role = 'manager' where id = '20000000-0000-0000-0000-000000000903';
update shop_settings set emergency_closed = not emergency_closed;
reset role;
select is(
  (select diff from pg_temp.entries('staff_profiles')),
  '{"role": {"from": "staff", "to": "manager"}}'::jsonb, 'owner: role change audited'
);
select is(
  (select actor_label from pg_temp.entries('shop_settings')), 'Owner Nine', 'owner: settings change audited'
);

-- ---------------------------------------------------------------------------
-- RLS still decides: a refused write leaves no entry
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000903","role":"authenticated"}', true);
set local role authenticated;
-- Staff Nine is a manager now: bank details are owner-only, so RLS matches no row.
update bank_details set account_number = 't9-denied';
reset role;
select is((select count(*)::int from pg_temp.entries('bank_details')), 0, 'refused write (RLS): nothing audited');

-- ---------------------------------------------------------------------------
-- write_audit()
-- ---------------------------------------------------------------------------
select isnt(
  write_audit('20000000-0000-0000-0000-000000000901', 'staff.invite', 'staff_profiles', 'x', '{"email": "new@test.local"}'),
  null, 'write_audit returns the entry id'
);
select results_eq(
  $$select actor_label, action, diff from pg_temp.entries('staff_profiles') where action = 'staff.invite'$$,
  $$values ('Owner Nine', 'staff.invite', '{"email": "new@test.local"}'::jsonb)$$,
  'write_audit copies the actor name'
);
select lives_ok($$select write_audit(null, 'cron.expire', 'orders')$$, 'write_audit without an actor');
select is(
  (select actor_label from pg_temp.entries('orders') where action = 'cron.expire'),
  'system', 'an entry without an actor is the system'
);
select throws_ok($$select write_audit(null, ' ')$$, 'P0001', 'validation', 'write_audit needs an action');

-- Managers and owners read the log; entries stay append-only.
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000902","role":"authenticated"}', true);
set local role authenticated;
select cmp_ok((select count(*)::int from audit_log), '>', (select n::int from mark), 'manager: reads the new entries');
reset role;
select throws_ok(
  $$update audit_log set action = 'x' where created_at >= (select at from mark)$$,
  '42501', null, 'audit_log stays append-only'
);
select throws_ok(
  $$delete from audit_log where created_at >= (select at from mark)$$,
  '42501', null, 'audit entries cannot be deleted'
);

select * from finish();
rollback;
