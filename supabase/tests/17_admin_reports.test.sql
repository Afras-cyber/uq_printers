begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

-- S11.3 reports. The orders are placed in 2001, so other data never mixes in.
insert into auth.users (id, email) values
  ('10000000-0000-0000-0000-000000001701', 'manager17@test.local'),
  ('10000000-0000-0000-0000-000000001702', 'staff17@test.local');
insert into staff_profiles (id, user_id, name, role) values
  ('20000000-0000-0000-0000-000000001701', '10000000-0000-0000-0000-000000001701', 'T17 Manager', 'manager'),
  ('20000000-0000-0000-0000-000000001702', '10000000-0000-0000-0000-000000001702', 'T17 Staff', 'staff');
insert into customers (id, phone_e164, name) values
  ('30000000-0000-0000-0000-000000001701', '+94700001701', 'T17 Big'),
  ('30000000-0000-0000-0000-000000001702', '+94700001702', 'T17 Often');
insert into orders (id, kind, status, customer_id, phone, name, fulfilment, payment_method, subtotal_cents, total_cents, placed_at) values
  -- 31 Jan 19:00 UTC is already 1 Feb in Colombo.
  ('40000000-0000-0000-0000-000000001701', 'shop', 'received', '30000000-0000-0000-0000-000000001701', '+94700001701', 'a', 'pickup', 'cod', 50000, 50000, '2001-01-31T19:00:00Z'),
  ('40000000-0000-0000-0000-000000001702', 'shop', 'received', '30000000-0000-0000-0000-000000001702', '+94700001702', 'b', 'pickup', 'cod', 10000, 10000, '2001-01-10T06:00:00Z'),
  ('40000000-0000-0000-0000-000000001703', 'shop', 'received', '30000000-0000-0000-0000-000000001702', '+94700001702', 'b', 'pickup', 'cod', 7000, 7000, '2001-02-03T06:00:00Z'),
  ('40000000-0000-0000-0000-000000001704', 'shop', 'received', '30000000-0000-0000-0000-000000001702', '+94700001702', 'b', 'pickup', 'cod', 99900, 99900, '2001-02-03T07:00:00Z');
-- Orders start as received and move through the real transitions.
select transition_order(v.id::uuid, t.status, 'staff', '20000000-0000-0000-0000-000000001701')
from (values ('40000000-0000-0000-0000-000000001701'), ('40000000-0000-0000-0000-000000001702')) v(id),
     unnest(array['confirmed', 'packing', 'ready', 'completed']::order_status[]) with ordinality as t(status, n)
order by v.id, t.n;
select transition_order('40000000-0000-0000-0000-000000001703', 'confirmed', 'staff', '20000000-0000-0000-0000-000000001701');
select transition_order('40000000-0000-0000-0000-000000001704', 'cancelled', 'staff', '20000000-0000-0000-0000-000000001701');
insert into order_items (order_id, name, unit_price_cents, qty, line_total_cents) values
  ('40000000-0000-0000-0000-000000001701', 'T17 Pen', 25000, 2, 50000),
  ('40000000-0000-0000-0000-000000001704', 'T17 Pen', 99900, 1, 99900);

create function pg_temp.as_user(p_user text) returns text language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true)
$$;

select plan(18);

select pg_temp.as_user('10000000-0000-0000-0000-000000001702');
set local role authenticated;
select throws_ok($$select sales_report('2001-01-01', '2001-02-28')$$, 'P0001', 'forbidden', 'staff: no sales report');
select throws_ok($$select customer_report('2001-01-01', '2001-02-28')$$, 'P0001', 'forbidden', 'staff: no customer report');
select throws_ok($$select * from top_customers('2001-01-01', '2001-02-28')$$, 'P0001', 'forbidden', 'staff: no top customers');
reset role;

select pg_temp.as_user('10000000-0000-0000-0000-000000001701');
set local role authenticated;
select is(sales_report('2001-02-01', '2001-02-28')->>'revenue_cents', '57000', 'sales: Colombo days, cancelled left out');
select is(sales_report('2001-02-01', '2001-02-28')->>'bucket', 'day', 'sales: a month is by day');
select is(jsonb_array_length(sales_report('2001-02-01', '2001-02-28')->'series'), 28, 'sales: days without orders are kept');
select is(sales_report('2001-02-01', '2001-02-28')->'series'->0->>'revenue_cents', '50000', 'sales: the late-evening UTC order is on 1 February');
select is(sales_report('2001-01-03', '2001-03-31')->>'bucket', 'week', 'sales: 90 days is by week');
select is(sales_report('2001-01-03', '2001-03-31')->'series'->0->>'start', '2001-01-03', 'sales: the first week starts at the range');
select is(sales_report('2001-01-01', '2001-12-31')->>'bucket', 'month', 'sales: a year is by month');
select is(sales_report('2001-01-01', '2001-12-31')->'products'->0->>'qty', '2', 'sales: product quantity');
select is(sales_report('2001-01-01', '2001-12-31')->'services'->0->>'orders', '3', 'sales: orders by service');
select is(
  (select jsonb_agg(m - 'start') from jsonb_array_elements(customer_report('2001-01-01', '2001-02-28')->'months') m),
  '[{"new":1,"returning":0},{"new":1,"returning":1}]'::jsonb, 'customers: new and returning per month');
select is(
  customer_report('2001-02-01', '2001-02-28') - 'months' - 'services',
  '{"customers":2,"repeat_customers":1,"completed_orders":1,"average_cents":50000}'::jsonb, 'customers: figures of the period');
select results_eq(
  $$select name, orders, spend_cents from top_customers('2001-01-01', '2001-02-28')$$,
  $$values ('T17 Big', 1::bigint, 50000::bigint), ('T17 Often', 2::bigint, 10000::bigint)$$, 'top customers: by spend');
select is((select name from top_customers('2001-01-01', '2001-02-28', 1, 'orders')), 'T17 Often', 'top customers: by orders');
select throws_ok($$select sales_report('2001-02-01', '2001-01-01')$$, 'P0001', 'validation', 'sales: backwards range refused');
reset role;
select ok(not has_function_privilege('anon', 'public.top_customers(date, date, integer, text)', 'execute'), 'anon: no reports');

select * from finish();
rollback;
