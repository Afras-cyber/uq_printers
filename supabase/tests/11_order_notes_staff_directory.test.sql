begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

-- Isolated fixtures (restored by the final rollback).
insert into auth.users (id, email) values
  ('10000000-0000-0000-0000-000000001101', 'staff11@test.local'),
  ('10000000-0000-0000-0000-000000001102', 'former11@test.local'),
  ('10000000-0000-0000-0000-000000001103', 'outsider11@test.local');
insert into staff_profiles (id, user_id, name, role, is_active) values
  ('20000000-0000-0000-0000-000000001101', '10000000-0000-0000-0000-000000001101', 'T11 Staff', 'staff', true),
  ('20000000-0000-0000-0000-000000001102', '10000000-0000-0000-0000-000000001102', 'T11 Former', 'staff', false);
insert into orders (id, kind, phone, name, fulfilment)
values ('60000000-0000-0000-0000-000000001101', 'shop', '+94771100011', 'T11 customer', 'pickup');

select plan(10);

select ok(
  not has_table_privilege('anon', 'public.order_notes', 'select')
  and not has_function_privilege('anon', 'public.staff_directory()', 'execute')
  and has_function_privilege('authenticated', 'public.staff_directory()', 'execute'),
  'anon: no notes, no staff directory'
);

-- ---------------------------------------------------------------------------
-- staff writes and reads notes as themselves
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000001101","role":"authenticated"}', true);
set local role authenticated;
select lives_ok(
  $$insert into order_notes (order_id, staff_id, body)
    values ('60000000-0000-0000-0000-000000001101', '20000000-0000-0000-0000-000000001101', 'Customer will collect at 4 pm')$$,
  'staff adds an internal note'
);
select throws_ok(
  $$insert into order_notes (order_id, staff_id, body)
    values ('60000000-0000-0000-0000-000000001101', '20000000-0000-0000-0000-000000001102', 'Pretending')$$,
  '42501', null, 'cannot write a note as someone else'
);
select throws_ok(
  $$insert into order_notes (order_id, staff_id, body)
    values ('60000000-0000-0000-0000-000000001101', '20000000-0000-0000-0000-000000001101', '   ')$$,
  '23514', null, 'blank notes are rejected'
);
select is((select count(*)::int from order_notes where order_id = '60000000-0000-0000-0000-000000001101'), 1,
  'staff read notes');
select ok(
  (select count(*) from staff_directory() where name in ('T11 Staff', 'T11 Former')) = 2,
  'staff directory names active and former staff'
);
select is(
  pg_get_function_result('public.staff_directory()'::regprocedure),
  'TABLE(id uuid, name text)', 'directory exposes only id and name'
);
reset role;

-- Append only, even for the table owner.
select throws_ok(
  $$update order_notes set body = 'edited' where order_id = '60000000-0000-0000-0000-000000001101'$$,
  '42501', 'order_notes is append-only', 'notes cannot be edited'
);
select is(
  (select actor_label from audit_log where table_name = 'order_notes' and action = 'insert'
   order by created_at desc limit 1),
  'T11 Staff', 'note insert audited'
);

-- ---------------------------------------------------------------------------
-- outsiders see nothing
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000001103","role":"authenticated"}', true);
set local role authenticated;
select ok(
  (select count(*) from order_notes) = 0 and (select count(*) from staff_directory()) = 0,
  'outsider: no notes and an empty directory'
);
reset role;

select * from finish();
rollback;
