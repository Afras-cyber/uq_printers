begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

-- S11.3 staff and audit log (§11.3): only the owner manages staff; owner and manager read the log.
insert into auth.users (id, email) values
  ('10000000-0000-0000-0000-000000001601', 'owner16@test.local'),
  ('10000000-0000-0000-0000-000000001602', 'manager16@test.local'),
  ('10000000-0000-0000-0000-000000001603', 'staff16@test.local'),
  ('10000000-0000-0000-0000-000000001604', 'new16@test.local');
insert into staff_profiles (id, user_id, name, role) values
  ('20000000-0000-0000-0000-000000001601', '10000000-0000-0000-0000-000000001601', 'T16 Owner', 'owner'),
  ('20000000-0000-0000-0000-000000001602', '10000000-0000-0000-0000-000000001602', 'T16 Manager', 'manager'),
  ('20000000-0000-0000-0000-000000001603', '10000000-0000-0000-0000-000000001603', 'T16 Staff', 'staff');
insert into audit_log (actor_label, action, table_name) values ('T16', 't16.entry', 'orders');

create function pg_temp.as_user(p_user text) returns text language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true)
$$;

select plan(14);

-- Staff
select pg_temp.as_user('10000000-0000-0000-0000-000000001603');
set local role authenticated;
select is((select count(*)::int from audit_log), 0, 'staff: reads no audit entries');
update staff_profiles set role = 'owner' where name = 'T16 Staff';
reset role;
select is((select role::text from staff_profiles where name = 'T16 Staff'), 'staff', 'staff: cannot promote themselves');

-- Manager
select pg_temp.as_user('10000000-0000-0000-0000-000000001602');
set local role authenticated;
select is((select count(*)::int from audit_log where action = 't16.entry'), 1, 'manager: reads the audit log');
select throws_ok(
  $$insert into staff_profiles (user_id, name, role) values ('10000000-0000-0000-0000-000000001604', 'x', 'staff')$$,
  '42501', null, 'manager: cannot add staff');
update staff_profiles set role = 'owner' where name = 'T16 Manager';
update staff_profiles set is_active = false where name = 'T16 Staff';
reset role;
select is((select role::text from staff_profiles where name = 'T16 Manager'), 'manager', 'manager: cannot promote themselves');
select ok((select is_active from staff_profiles where name = 'T16 Staff'), 'manager: cannot deactivate staff');

-- Owner
select pg_temp.as_user('10000000-0000-0000-0000-000000001601');
set local role authenticated;
select lives_ok(
  $$insert into staff_profiles (user_id, name, role) values ('10000000-0000-0000-0000-000000001604', 'T16 New', 'staff')$$,
  'owner: adds staff');
select lives_ok($$update staff_profiles set role = 'manager' where name = 'T16 New'$$, 'owner: changes a role');
select lives_ok($$update staff_profiles set is_active = false where name = 'T16 Staff'$$, 'owner: deactivates staff');
select is(
  (select count(*)::int from audit_log where actor = '20000000-0000-0000-0000-000000001601' and table_name = 'staff_profiles'),
  3, 'owner: each staff change is audited');
delete from audit_log where action = 't16.entry'; -- no delete policy: matches no rows
reset role;
select is((select count(*)::int from audit_log where action = 't16.entry'), 1, 'owner: cannot delete audit entries');

-- Deactivated: access ends with the same session
select pg_temp.as_user('10000000-0000-0000-0000-000000001603');
set local role authenticated;
select is((select count(*)::int from orders), 0, 'deactivated: reads no orders');
select is((select count(*)::int from staff_profiles), 0, 'deactivated: reads no staff');
reset role;

select ok(not has_table_privilege('anon', 'public.audit_log', 'select'), 'anon: no audit log');

select * from finish();
rollback;
