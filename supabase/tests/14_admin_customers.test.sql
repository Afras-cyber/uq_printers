begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

-- Isolated fixtures (restored by the final rollback).
insert into services (slug, name) values ('t14-cards', 'T14 cards');
insert into auth.users (id, email) values
  ('10000000-0000-0000-0000-000000001401', 'owner14@test.local'),
  ('10000000-0000-0000-0000-000000001402', 'manager14@test.local'),
  ('10000000-0000-0000-0000-000000001403', 'staff14@test.local'),
  ('10000000-0000-0000-0000-000000001404', 'outsider14@test.local');
insert into staff_profiles (id, user_id, name, role, is_active) values
  ('20000000-0000-0000-0000-000000001401', '10000000-0000-0000-0000-000000001401', 'T14 Owner', 'owner', true),
  ('20000000-0000-0000-0000-000000001402', '10000000-0000-0000-0000-000000001402', 'T14 Manager', 'manager', true),
  ('20000000-0000-0000-0000-000000001403', '10000000-0000-0000-0000-000000001403', 'T14 Staff', 'staff', true);
insert into customers (id, phone_e164, name, email, tags, marketing_opt_in) values
  ('00000000-0000-0000-0000-0000000014c1', '+94771400001', 'T14 Nimal', 'nimal@example.com', '{vip}', true),
  ('00000000-0000-0000-0000-0000000014c2', '+94771400002', 'T14 Other', null, '{}', false);

-- Orders by label; the counter triggers keep the customer row in step.
create temp table o (label text primary key, id uuid not null) on commit drop;
create function pg_temp.mk(p_label text, p_kind order_kind, p_total int, p_customer uuid)
returns uuid language plpgsql as $fn$
declare
  v_id uuid;
begin
  insert into orders (kind, customer_id, phone, name, email, fulfilment, address, subtotal_cents,
    total_cents, payment_method, reload_provider, reload_phone, notes)
  values (p_kind, p_customer, '+94771400001', 'T14 Nimal', 'nimal@example.com',
    case when p_kind <> 'reload' then 'pickup'::fulfilment end, '{"line1": "14 Main St"}'::jsonb,
    p_total, p_total, case when p_kind = 'reload' then 'bank_transfer' else 'cod' end::payment_method,
    case when p_kind = 'reload' then 'dialog' end, case when p_kind = 'reload' then '+94771400001' end,
    'Ring the bell')
  returning id into v_id;
  if p_kind = 'quote' then
    insert into quotes (order_id, service_slug, spec) values (v_id, 't14-cards', '{"quantity": 50}');
  end if;
  insert into o values (p_label, v_id);
  return v_id;
end $fn$;
create function pg_temp.oid(p_label text) returns uuid language sql stable as $$
  select id from o where label = p_label
$$;
grant select on o to authenticated;
grant execute on function pg_temp.oid(text) to authenticated;
create function pg_temp.go(p_label text, variadic p_path order_status[]) returns void language plpgsql as $fn$
declare
  s order_status;
begin
  foreach s in array p_path loop
    perform transition_order(pg_temp.oid(p_label), s, 'staff', '20000000-0000-0000-0000-000000001401');
  end loop;
end $fn$;

-- "<message> <detail>" of the error a statement raises (rolled back), or "ok".
create function pg_temp.err(p_sql text) returns text language plpgsql as $fn$
declare
  v_msg text;
  v_detail text;
begin
  execute p_sql;
  return 'ok';
exception when others then
  get stacked diagnostics v_msg = message_text, v_detail = pg_exception_detail;
  return v_msg || coalesce(' ' || nullif(v_detail, ''), '');
end $fn$;
grant execute on function pg_temp.err(text) to authenticated;
create function pg_temp.as_user(p_user text) returns text language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true)
$$;
create temp table got (label text primary key, value jsonb) on commit drop;
grant all on got to authenticated;

select pg_temp.mk('shop1', 'shop', 40000, '00000000-0000-0000-0000-0000000014c1');
select pg_temp.go('shop1', 'confirmed', 'packing', 'ready', 'completed');
select pg_temp.mk('shop2', 'shop', 20000, '00000000-0000-0000-0000-0000000014c1');
select pg_temp.go('shop2', 'confirmed', 'packing', 'ready', 'completed');
select pg_temp.mk('quote', 'quote', 0, '00000000-0000-0000-0000-0000000014c1');
select pg_temp.go('quote', 'cancelled');
select pg_temp.mk('reload', 'reload', 50000, '00000000-0000-0000-0000-0000000014c1');
select pg_temp.mk('other', 'shop', 9000, '00000000-0000-0000-0000-0000000014c2');

select plan(31);

-- ---------------------------------------------------------------------------
-- Privileges and indexes
-- ---------------------------------------------------------------------------
select ok(
  has_function_privilege('authenticated', 'public.customer_summary(uuid)', 'execute')
  and has_function_privilege('authenticated', 'public.anonymize_customer(uuid)', 'execute')
  and not has_function_privilege('anon', 'public.customer_summary(uuid)', 'execute')
  and not has_function_privilege('anon', 'public.anonymize_customer(uuid)', 'execute')
  and not has_function_privilege('authenticated', 'public.audit_log_guard()', 'execute'),
  'customer RPCs: authenticated (role checked inside), never anon'
);
select has_index('public', 'customers', 'customers_lifetime_spend_idx', 'index on customers(lifetime_spend_cents desc)');
select has_index('public', 'orders', 'orders_customer_status_placed_idx', 'index on orders(customer_id, status, placed_at)');

-- ---------------------------------------------------------------------------
-- customer_summary
-- ---------------------------------------------------------------------------
select pg_temp.as_user('10000000-0000-0000-0000-000000001404');
set local role authenticated;
select is(pg_temp.err($$select customer_summary('00000000-0000-0000-0000-0000000014c1')$$),
  'forbidden', 'outsider: forbidden');
reset role;

select pg_temp.as_user('10000000-0000-0000-0000-000000001403');
set local role authenticated;
insert into got select 'staff', customer_summary('00000000-0000-0000-0000-0000000014c1');
select is(pg_temp.err($$select customer_summary('00000000-0000-0000-0000-0000000014ff')$$),
  'not_found', 'unknown customer: not_found');
reset role;
select is((select value -> 'spend' from got where label = 'staff'), 'null'::jsonb,
  'staff role: no spend figures (§11.3a)');
select ok(
  (select bool_and(s -> 'spend_cents' = 'null'::jsonb) from got, jsonb_array_elements(value -> 'services') s
   where label = 'staff'),
  'staff role: no spend per service'
);
select is(
  (select jsonb_agg(jsonb_build_object('key', s ->> 'key', 'orders', s -> 'orders') order by s ->> 'key')
   from got, jsonb_array_elements(value -> 'services') s where label = 'staff'),
  '[{"key": "mobile-reload", "orders": 1}, {"key": "shop", "orders": 2}, {"key": "t14-cards", "orders": 1}]'::jsonb,
  'services bought: shop, quote service and reload, with order counts'
);

select pg_temp.as_user('10000000-0000-0000-0000-000000001402');
set local role authenticated;
insert into got select 'manager', customer_summary('00000000-0000-0000-0000-0000000014c1');
reset role;
select is((select value -> 'spend' from got where label = 'manager'),
  '{"lifetime_cents": 60000, "largest_cents": 40000, "average_cents": 30000}'::jsonb,
  'manager: lifetime spend, largest and average of completed orders');
select is(
  (select s -> 'spend_cents' from got, jsonb_array_elements(value -> 'services') s
   where label = 'manager' and s ->> 'key' = 'shop'),
  '60000'::jsonb, 'manager: spend per service counts completed orders only');
select is(
  (select s ->> 'name' from got, jsonb_array_elements(value -> 'services') s
   where label = 'manager' and s ->> 'key' = 't14-cards'),
  'T14 cards', 'quote services carry their name');

-- ---------------------------------------------------------------------------
-- Staff edits are audited with the old values (what anonymise must redact)
-- ---------------------------------------------------------------------------
select pg_temp.as_user('10000000-0000-0000-0000-000000001402');
set local role authenticated;
update customers set tags = '{vip,school}', whatsapp_phone = '+94771400099'
where id = '00000000-0000-0000-0000-0000000014c1';
select ok(pg_temp.err($$update customers set is_blocked = true where id = '00000000-0000-0000-0000-0000000014c1'$$)
  like '%violates check constraint%', 'blocking needs a reason');
insert into customer_notes (customer_id, staff_id, body) values
  ('00000000-0000-0000-0000-0000000014c1', '20000000-0000-0000-0000-000000001402', 'Prefers Nimal Silva on the label');
reset role;
select ok(
  (select count(*) from audit_log
   where table_name = 'customers' and row_id = '00000000-0000-0000-0000-0000000014c1'
     and diff::text like '%+94771400099%') = 1,
  'the WhatsApp number change is in the audit log'
);

select pg_temp.as_user('10000000-0000-0000-0000-000000001403');
set local role authenticated;
select is(pg_temp.err($$update customers set tags = '{x}' where id = '00000000-0000-0000-0000-0000000014c1' returning id$$),
  'ok', 'staff role: tag update runs …');
reset role;
select is((select tags from customers where id = '00000000-0000-0000-0000-0000000014c1'), '{vip,school}'::text[],
  '… but changes nothing (manager update policy)');

-- ---------------------------------------------------------------------------
-- anonymize_customer
-- ---------------------------------------------------------------------------
select pg_temp.as_user('10000000-0000-0000-0000-000000001402');
set local role authenticated;
select is(pg_temp.err($$select anonymize_customer('00000000-0000-0000-0000-0000000014c1')$$),
  'forbidden', 'manager cannot anonymise (owner only)');
reset role;
select pg_temp.as_user('10000000-0000-0000-0000-000000001403');
set local role authenticated;
select is(pg_temp.err($$select anonymize_customer('00000000-0000-0000-0000-0000000014c1')$$),
  'forbidden', 'staff cannot anonymise');
reset role;

select pg_temp.as_user('10000000-0000-0000-0000-000000001401');
set local role authenticated;
select is(pg_temp.err($$select anonymize_customer('00000000-0000-0000-0000-0000000014c1')$$),
  'conflict {"reason":"open_orders"}', 'refused while an order is still open (the reload)');
reset role;
select pg_temp.go('reload', 'cancelled');

select pg_temp.as_user('10000000-0000-0000-0000-000000001401');
set local role authenticated;
insert into got select 'anon', anonymize_customer('00000000-0000-0000-0000-0000000014c1');
select is(pg_temp.err($$select anonymize_customer('00000000-0000-0000-0000-0000000014c1')$$),
  'conflict {"reason":"anonymized"}', 'a second anonymise is a conflict');
reset role;

select is((select value -> 'orders' from got where label = 'anon'), '4'::jsonb, 'returns the orders scrubbed');
select ok(
  (select phone_e164 ~ '^anon:[0-9a-f]{64}$' and name is null and email is null and whatsapp_phone is null
     and tags = '{}' and not marketing_opt_in and not is_blocked and anonymized_at is not null
   from customers where id = '00000000-0000-0000-0000-0000000014c1'),
  'customer row: phone hashed, name, email, WhatsApp, tags and opt-in cleared'
);
select ok(
  (select orders_count = 4 and completed_orders_count = 2 and lifetime_spend_cents = 60000
   from customers where id = '00000000-0000-0000-0000-0000000014c1'),
  'counters and spend stay for the reports'
);
select ok(
  (select bool_and(o.phone = c.phone_e164 and o.name = 'Anonymised' and o.email is null
       and o.address is null and o.notes is null)
   from orders o join customers c on c.id = o.customer_id
   where o.customer_id = '00000000-0000-0000-0000-0000000014c1'),
  'orders: same hash, name "Anonymised", email, address and notes cleared'
);
select is((select reload_phone = phone from orders where id = pg_temp.oid('reload')), true,
  'reload order: reload number replaced by the hash too');
select is((select count(*)::int from customer_notes where customer_id = '00000000-0000-0000-0000-0000000014c1'),
  0, 'staff notes deleted');
select is(
  (select count(*)::int from audit_log
   where ((table_name = 'customers' and row_id = '00000000-0000-0000-0000-0000000014c1')
          or table_name = 'customer_notes')
     and action <> 'customer.anonymize'
     and (diff::text like '%94771400%' or diff::text like '%Nimal%' or diff::text like '%nimal@%')),
  0, 'no audit entry still holds the phone, name or email'
);
select ok(
  (select diff = '{"orders": 4, "notes_deleted": 1}'::jsonb
     and actor = '20000000-0000-0000-0000-000000001401'
   from audit_log where action = 'customer.anonymize' and row_id = '00000000-0000-0000-0000-0000000014c1'),
  'one customer.anonymize entry, owner as actor, no personal data'
);
select ok(
  (select phone_e164 = '+94771400002' and name = 'T14 Other' from customers
   where id = '00000000-0000-0000-0000-0000000014c2')
  and (select phone = '+94771400001' from orders where id = pg_temp.oid('other')),
  'other customers and their orders are untouched'
);

-- ---------------------------------------------------------------------------
-- audit_log stays append-only outside the redaction
-- ---------------------------------------------------------------------------
select is(
  pg_temp.err($$update audit_log set diff = '{"redacted": true}' where id = (select id from audit_log limit 1)$$),
  'audit_log is append-only', 'redaction without the flag is refused'
);
select set_config('app.audit_redact', 'on', true);
select is(
  pg_temp.err($$update audit_log set action = 'x', diff = '{"redacted": true}' where id = (select id from audit_log limit 1)$$),
  'audit_log is append-only', 'with the flag, only diff may change'
);
select is(
  pg_temp.err($$delete from audit_log where id = (select id from audit_log limit 1)$$),
  'audit_log is append-only', 'deletes stay blocked'
);
select set_config('app.audit_redact', 'off', true);

select * from finish();
rollback;
