begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

-- Start from empty seed-owned tables (restored by the final rollback).
delete from coupons;
delete from offer_targets;
delete from offers;
delete from design_events;
delete from design_images;
delete from gallery_designs;
delete from product_images;
delete from products;
delete from categories where parent_id is not null;
delete from categories;
-- Real quotes reference services (FK restrict): move them aside instead (cascades, rolled back).
update services set slug = 'pretest-' || slug, is_active = false;
delete from opening_hours;
delete from closures;
-- Orders on the shared dev DB reference real areas (FK restrict), so hide them instead.
update delivery_areas set is_active = false;
delete from bank_details;
delete from shop_settings;

select plan(69);

-- ---------------------------------------------------------------------------
-- Fixtures (as postgres)
-- ---------------------------------------------------------------------------
insert into auth.users (id, email) values
  ('10000000-0000-0000-0000-000000000001', 'owner@test.local'),
  ('10000000-0000-0000-0000-000000000002', 'manager@test.local'),
  ('10000000-0000-0000-0000-000000000003', 'staff@test.local'),
  ('10000000-0000-0000-0000-000000000004', 'outsider@test.local');
insert into staff_profiles (id, user_id, name, role) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Owner', 'owner'),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002', 'Manager', 'manager'),
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000003', 'Staff', 'staff');

insert into shop_settings default values;
insert into bank_details (bank_name, account_name, account_number) values ('BOC', 'Unique Printers', '111');
insert into categories (id, slug, name, kind)
  values ('30000000-0000-0000-0000-000000000001', 'stationery', 'Stationery', 'stationery');
insert into products (slug, name, category_id, kind, price_cents, is_published) values
  ('blue-pen', 'Blue pen', '30000000-0000-0000-0000-000000000001', 'stationery', 5000, true),
  ('draft-pen', 'Draft pen', '30000000-0000-0000-0000-000000000001', 'stationery', 5000, false);
insert into offers (id, title, kind, value, starts_at) values
  ('40000000-0000-0000-0000-000000000001', 'Live', 'percent', 10, now() - interval '1 day'),
  ('40000000-0000-0000-0000-000000000002', 'Future', 'percent', 10, now() + interval '1 day');
insert into offer_targets (offer_id, target_type) values
  ('40000000-0000-0000-0000-000000000001', 'all'),
  ('40000000-0000-0000-0000-000000000002', 'all');
insert into services (slug, name) values ('invitations', 'Invitations');
insert into customers (id, phone_e164, name)
  values ('50000000-0000-0000-0000-000000000001', '+94771234567', 'Nimal');
insert into orders (id, code, kind, phone, name, fulfilment, payment_method, subtotal_cents, total_cents, customer_id)
  values
  ('60000000-0000-0000-0000-000000000001', 'UP-S1', 'shop', '+94771234567', 'Nimal', 'pickup', 'bank_transfer',
   10000, 10000, '50000000-0000-0000-0000-000000000001'),
  ('60000000-0000-0000-0000-000000000002', 'UP-Q1', 'quote', '+94771234567', 'Nimal', 'pickup', 'cod',
   0, 0, '50000000-0000-0000-0000-000000000001');
insert into audit_log (action, table_name) values ('fixture', 'orders');

-- ---------------------------------------------------------------------------
-- anon (public browser)
-- ---------------------------------------------------------------------------
set local role anon;
select is((select count(*)::int from products), 1, 'anon: only published products');
select is((select count(*)::int from offers), 1, 'anon: only offers inside their window');
select is((select count(*)::int from offer_targets), 1, 'anon: only targets of visible offers');
select is((select count(*)::int from shop_settings), 1, 'anon: can read shop_settings');
select throws_ok($$select 1 from bank_details$$, '42501', null, 'anon: no bank_details');
select throws_ok($$select 1 from staff_profiles$$, '42501', null, 'anon: no staff_profiles');
select throws_ok($$select 1 from coupons$$, '42501', null, 'anon: no coupons');
select throws_ok($$select 1 from audit_log$$, '42501', null, 'anon: no audit_log');
select throws_ok(
  $$insert into products (slug, name, category_id, kind, price_cents)
    values ('x', 'x', '30000000-0000-0000-0000-000000000001', 'stationery', 1)$$,
  '42501', null, 'anon: cannot insert products'
);
select lives_ok($$select * from get_shop_status()$$, 'anon: can call get_shop_status');
select throws_ok(
  $$select transition_order('60000000-0000-0000-0000-000000000001', 'cancelled', 'customer')$$,
  '42501', null, 'anon: cannot call transition_order'
);
select throws_ok($$select is_staff()$$, '42501', null, 'anon: cannot call is_staff');
reset role;

-- ---------------------------------------------------------------------------
-- authenticated but not staff
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000004","role":"authenticated"}', true);
set local role authenticated;
select is(is_staff(), false, 'outsider: is_staff() false');
select is((select count(*)::int from products), 1, 'outsider: only published products');
select is((select count(*)::int from orders), 0, 'outsider: no orders');
select is((select count(*)::int from customers), 0, 'outsider: no customers');
reset role;

-- ---------------------------------------------------------------------------
-- staff
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000003","role":"authenticated"}', true);
set local role authenticated;
select is(is_staff(), true, 'staff: is_staff() true');
select is(staff_role_of(), 'staff'::staff_role, 'staff: role is staff');
select is((select count(*)::int from products), 2, 'staff: sees unpublished products');
select is(
  (select count(*)::int from orders
   where id in ('60000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-000000000002')),
  2, 'staff: sees orders'
);
select is((select count(*)::int from bank_details), 1, 'staff: can read bank_details');
select is((select count(*)::int from audit_log), 0, 'staff: no audit_log rows');
select throws_ok(
  $$insert into products (slug, name, category_id, kind, price_cents)
    values ('staff-pen', 'x', '30000000-0000-0000-0000-000000000001', 'stationery', 1)$$,
  '42501', null, 'staff: cannot create products'
);
update orders set notes = 'staff-edit';
update shop_settings set emergency_closed = true;
update bank_details set account_number = 'staff-edit';
select lives_ok(
  $$insert into customer_notes (customer_id, staff_id, body)
    values ('50000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000003', 'Regular')$$,
  'staff: adds customer note as self'
);
select throws_ok(
  $$insert into customer_notes (customer_id, staff_id, body)
    values ('50000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'Spoof')$$,
  '42501', null, 'staff: cannot write a note as someone else'
);
select lives_ok(
  $$insert into order_messages (order_id, from_staff, staff_id, body)
    values ('60000000-0000-0000-0000-000000000001', true, '20000000-0000-0000-0000-000000000003', 'Ready soon')$$,
  'staff: sends order message as self'
);
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('catalog', 'staff.webp')$$,
  '42501', null, 'staff: cannot upload catalog images'
);
reset role;

-- ---------------------------------------------------------------------------
-- manager
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
set local role authenticated;
select lives_ok(
  $$insert into products (slug, name, category_id, kind, price_cents)
    values ('manager-pen', 'x', '30000000-0000-0000-0000-000000000001', 'stationery', 1)$$,
  'manager: creates products'
);
select lives_ok($$update shop_settings set cod_fee_enabled = true$$, 'manager: changes COD fee settings');
select throws_ok(
  $$update shop_settings set shop_name = 'Other'$$, '42501', null, 'manager: cannot change shop info'
);
-- Staff writes above are audited too (S9.1 trigger, tested in 09); check the fixture row.
select is((select count(*)::int from audit_log where action = 'fixture'), 1, 'manager: reads audit_log');
update customers set tags = '{vip}' where id = '50000000-0000-0000-0000-000000000001';
select throws_ok(
  $$insert into staff_profiles (user_id, name) values ('10000000-0000-0000-0000-000000000004', 'New')$$,
  '42501', null, 'manager: cannot add staff'
);
reset role;

-- ---------------------------------------------------------------------------
-- owner
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
set local role authenticated;
select lives_ok($$update shop_settings set shop_name = 'Unique Printers Avissawella'$$, 'owner: changes shop info');
update bank_details set account_number = '222';
reset role;
select set_config('request.jwt.claims', '', true);

-- Effects of the writes above (as postgres)
select is((select count(*)::int from orders where notes = 'staff-edit'), 0, 'staff cannot update orders directly');
select is((select emergency_closed from shop_settings), false, 'staff cannot update shop_settings');
select is((select cod_fee_enabled from shop_settings), true, 'manager update applied');
select is((select shop_name from shop_settings), 'Unique Printers Avissawella', 'owner update applied');
select is((select account_number from bank_details), '222', 'only owner changed bank details');
select is((select tags from customers where id = '50000000-0000-0000-0000-000000000001'), '{vip}'::text[], 'manager tagged customer');

-- ---------------------------------------------------------------------------
-- Status guard
-- ---------------------------------------------------------------------------
select throws_ok(
  $$insert into orders (code, kind, phone, name, fulfilment, status) values ('UP-X', 'shop', '+94771234567', 'N', 'pickup', 'confirmed')$$,
  '23514', null, 'orders must start as received'
);
select is(
  (select count(*)::int from order_events where order_id = '60000000-0000-0000-0000-000000000001' and to_status = 'received'),
  1, 'insert writes the first order event'
);
select throws_ok(
  $$update orders set status = 'cancelled' where code = 'UP-S1'$$,
  '42501', null, 'direct status update blocked'
);
select lives_ok(
  $$select transition_order('60000000-0000-0000-0000-000000000001', 'awaiting_payment', 'system')$$,
  'system: received -> awaiting_payment'
);
select lives_ok(
  $$select transition_order('60000000-0000-0000-0000-000000000001', 'payment_review', 'customer', null, 'slip')$$,
  'customer: uploads slip'
);
select is(
  (select note from order_events where order_id = '60000000-0000-0000-0000-000000000001' and to_status = 'payment_review'),
  'slip', 'transition writes an event with the note'
);
select throws_ok(
  $$select transition_order('60000000-0000-0000-0000-000000000001', 'payment_confirmed', 'customer')$$,
  '42501', null, 'customer cannot confirm payment'
);
select throws_ok(
  $$select transition_order('60000000-0000-0000-0000-000000000001', 'completed', 'system')$$,
  '23514', null, 'illegal transition rejected'
);
select throws_ok(
  $$select transition_order('60000000-0000-0000-0000-000000000001', 'payment_confirmed', 'staff', '20000000-0000-0000-0000-000000000099')$$,
  '42501', null, 'unknown staff member rejected'
);
select throws_ok(
  $$select transition_order(gen_random_uuid(), 'cancelled', 'system')$$,
  'P0002', null, 'missing order reported'
);
select throws_ok(
  $$update orders set kind = 'reload' where code = 'UP-S1'$$, '23514', null, 'order kind cannot change'
);

-- Quote to printing, then cancel rules
select transition_order('60000000-0000-0000-0000-000000000002', s, 'staff', '20000000-0000-0000-0000-000000000003')
from unnest(array['quote_ready', 'quote_accepted', 'confirmed', 'proofing', 'printing']::order_status[]) with ordinality as t(s, n)
order by n;
select is((select status from orders where code = 'UP-Q1'), 'printing'::order_status, 'staff walks quote to printing');
select throws_ok(
  $$select transition_order('60000000-0000-0000-0000-000000000002', 'cancelled', 'staff', '20000000-0000-0000-0000-000000000003')$$,
  '42501', null, 'staff cannot cancel after printing'
);
select lives_ok(
  $$select transition_order('60000000-0000-0000-0000-000000000002', 'cancelled', 'staff', '20000000-0000-0000-0000-000000000002')$$,
  'manager cancels after printing'
);
select is(
  (select actor_id from order_events where order_id = '60000000-0000-0000-0000-000000000002' and to_status = 'cancelled'),
  '20000000-0000-0000-0000-000000000002'::uuid, 'event records the staff actor'
);

-- ---------------------------------------------------------------------------
-- Customer counters
-- ---------------------------------------------------------------------------
select transition_order('60000000-0000-0000-0000-000000000001', s, 'staff', '20000000-0000-0000-0000-000000000003')
from unnest(array['payment_confirmed', 'packing', 'ready', 'completed']::order_status[]) with ordinality as t(s, n)
order by n;
select is((select orders_count from customers where id = '50000000-0000-0000-0000-000000000001'), 2, 'orders_count counts both orders');
select is((select cancelled_orders_count from customers where id = '50000000-0000-0000-0000-000000000001'), 1, 'cancelled order counted');
select is((select completed_orders_count from customers where id = '50000000-0000-0000-0000-000000000001'), 1, 'completed order counted');
select is((select lifetime_spend_cents from customers where id = '50000000-0000-0000-0000-000000000001'), 10000::bigint, 'lifetime spend from completed order');
select is((select largest_order_cents from customers where id = '50000000-0000-0000-0000-000000000001'), 10000, 'largest order tracked');

-- ---------------------------------------------------------------------------
-- get_shop_status (Asia/Colombo; 2026-12-14 is a Monday, 2026-12-11 a Friday)
-- ---------------------------------------------------------------------------
insert into opening_hours (weekday, opens, closes, is_closed)
select d, case when d = 5 then null else '09:00'::time end, case when d = 5 then null else '17:00'::time end, d = 5
from generate_series(0, 6) d;

select results_eq(
  $$select is_open, reason, closes_at from get_shop_status('2026-12-14 10:00+05:30')$$,
  $$values (true, 'open'::text, '2026-12-14 17:00+05:30'::timestamptz)$$,
  'open during hours, with closing time'
);
select results_eq(
  $$select is_open, reason, next_open_at from get_shop_status('2026-12-14 08:00+05:30')$$,
  $$values (false, 'before_hours'::text, '2026-12-14 09:00+05:30'::timestamptz)$$,
  'before hours opens later today'
);
select results_eq(
  $$select reason, next_open_at from get_shop_status('2026-12-14 18:00+05:30')$$,
  $$values ('after_hours'::text, '2026-12-15 09:00+05:30'::timestamptz)$$,
  'after hours opens tomorrow'
);
select results_eq(
  $$select reason, next_open_at from get_shop_status('2026-12-11 10:00+05:30')$$,
  $$values ('closed_day'::text, '2026-12-12 09:00+05:30'::timestamptz)$$,
  'Friday is closed'
);
select results_eq(
  $$select is_open, reason from get_shop_status('2026-12-14 04:00Z')$$,
  $$values (true, 'open'::text)$$,
  'UTC input is evaluated in Asia/Colombo (04:00Z = 09:30 local)'
);
insert into closures (date, reason, kind) values ('2026-12-15', 'Poya day', 'poya');
select results_eq(
  $$select reason, message from get_shop_status('2026-12-15 10:00+05:30')$$,
  $$values ('closure'::text, 'Poya day'::text)$$,
  'closure beats opening hours'
);
select results_eq(
  $$select next_open_at from get_shop_status('2026-12-14 18:00+05:30')$$,
  $$values ('2026-12-16 09:00+05:30'::timestamptz)$$,
  'next opening skips closures'
);
update shop_settings set emergency_closed = true, emergency_message = 'Power cut';
select results_eq(
  $$select is_open, reason, message from get_shop_status('2026-12-14 10:00+05:30')$$,
  $$values (false, 'emergency'::text, 'Power cut'::text)$$,
  'emergency closed beats everything'
);

-- ---------------------------------------------------------------------------
-- Storage
-- ---------------------------------------------------------------------------
select results_eq(
  $$select id, public, file_size_limit from storage.buckets where id in ('catalog', 'incoming', 'orders') order by id$$,
  $$values ('catalog'::text, true, 2097152::bigint), ('incoming', false, 20971520::bigint), ('orders', false, 20971520::bigint)$$,
  'buckets exist with visibility and size limits'
);
set local role anon;
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('incoming', 'x.pdf')$$,
  '42501', null, 'anon cannot write to incoming directly'
);
reset role;

select * from finish();
rollback;
