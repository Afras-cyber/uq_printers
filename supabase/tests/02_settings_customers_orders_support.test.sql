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

select plan(59);

-- Tables exist
select has_table('public', t, t || ' exists')
from unnest(array[
  'shop_settings', 'bank_details', 'opening_hours', 'closures', 'delivery_areas',
  'staff_profiles', 'customers', 'customer_notes',
  'order_transitions', 'orders', 'order_items', 'quotes', 'quote_lines', 'order_files',
  'payments', 'order_events', 'order_messages',
  'audit_log', 'rate_limits', 'idempotency_keys', 'notification_outbox'
]) as t;

select is(
  (select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity),
  0,
  'RLS enabled on every public table'
);

-- Settings
insert into shop_settings default values;
select throws_ok($$insert into shop_settings default values$$, '23505', null, 'shop_settings is a single row');
select throws_ok(
  $$update shop_settings set reload_max_cents = 100$$, '23514', null, 'reload max must be >= min'
);
select throws_ok(
  $$insert into opening_hours (weekday, opens, closes) values (7, '09:00', '17:00')$$,
  '23514', null, 'weekday must be 0..6'
);
select throws_ok(
  $$insert into opening_hours (weekday, opens, closes) values (1, '17:00', '09:00')$$,
  '23514', null, 'opens must be before closes'
);
select lives_ok(
  $$insert into opening_hours (weekday, is_closed) values (5, true)$$, 'closed day needs no hours (Friday)'
);
insert into closures (date, reason, kind) values ('2026-12-24', 'Poya', 'poya');
select throws_ok(
  $$insert into closures (date, reason) values ('2026-12-24', 'Again')$$, '23505', null, 'one closure per date'
);
select throws_ok(
  $$insert into delivery_areas (name, cod_allowed, local_delivery) values ('Bad', true, false)$$,
  '23514', null, 'COD only for local-delivery areas'
);
insert into delivery_areas (id, name, cod_allowed, local_delivery, fee_cents)
  values ('00000000-0000-0000-0000-0000000000f1', 'Avissawella', true, true, 15000);

-- Customers & staff
select throws_ok(
  $$insert into customers (phone_e164) values ('0771234567')$$, '23514', null, 'customer phone must be E.164'
);
insert into customers (id, phone_e164, name)
  values ('00000000-0000-0000-0000-000000000101', '+94771234567', 'Nimal');
select throws_ok(
  $$insert into customers (phone_e164) values ('+94771234567')$$, '23505', null, 'one customer per phone'
);
select throws_ok(
  $$update customers set is_blocked = true where phone_e164 = '+94771234567'$$,
  '23514', null, 'blocking needs a reason'
);
select throws_ok(
  $$insert into staff_profiles (user_id, name) values (gen_random_uuid(), 'Ghost')$$,
  '23503', null, 'staff profile must reference an auth user'
);

-- Status machine
select is((select count(*)::int from order_transitions), 59, '59 transitions seeded');
select is(
  (select count(*)::int from order_transitions
   where from_status in ('completed', 'cancelled', 'declined', 'expired')),
  0, 'final states have no outgoing transitions'
);
select ok(
  not exists (select 1 from order_transitions
              where customer_allowed and to_status not in ('quote_accepted', 'cancelled', 'payment_review')),
  'customers may only accept quotes, cancel, or upload a slip'
);
select ok(
  not exists (select 1 from order_transitions
              where customer_allowed and to_status = 'cancelled'
                and from_status in ('payment_confirmed', 'proofing', 'printing', 'packing', 'ready')),
  'customers cannot cancel after payment is confirmed'
);
select is(
  (select allowed_roles from order_transitions
   where kind = 'quote' and from_status = 'printing' and to_status = 'cancelled'),
  '{owner,manager}'::staff_role[],
  'only owner/manager cancel after printing starts'
);
select ok(
  exists (select 1 from order_transitions where kind = 'quote' and from_status = 'quote_accepted' and to_status = 'confirmed'),
  'COD quotes skip payment steps'
);
-- Read the default from the catalog; evaluating it would consume a sequence value.
select matches(
  (select pg_get_expr(d.adbin, d.adrelid) from pg_attrdef d
   join pg_attribute a on a.attrelid = d.adrelid and a.attnum = d.adnum
   where d.adrelid = 'public.orders'::regclass and a.attname = 'code'),
  $$^\('UP-'::text \|\| nextval\('order_code_seq'::regclass\)\)$$,
  'order code defaults to UP- + sequence'
);

-- Orders
select lives_ok(
  $$insert into orders (id, code, kind, phone, name, fulfilment, delivery_area_id, payment_method,
                        subtotal_cents, discount_cents, delivery_fee_cents, cod_fee_cents, total_cents, customer_id)
    values ('00000000-0000-0000-0000-000000000201', 'UP-T1', 'shop', '+94771234567', 'Nimal', 'local_delivery',
            '00000000-0000-0000-0000-0000000000f1', 'cod', 100000, 10000, 15000, 5000, 110000,
            '00000000-0000-0000-0000-000000000101')$$,
  'valid COD local-delivery order accepted'
);
select throws_ok(
  $$insert into orders (code, kind, phone, name, fulfilment, payment_method, subtotal_cents, total_cents)
    values ('UP-T2', 'shop', '+94771234567', 'N', 'pickup', 'cod', 1000, 999)$$,
  '23514', null, 'total must equal subtotal - discount + delivery + cod fee'
);
select throws_ok(
  $$insert into orders (code, kind, phone, name, fulfilment, payment_method)
    values ('UP-T3', 'shop', '+94771234567', 'N', 'courier', 'cod')$$,
  '23514', null, 'courier orders cannot be COD'
);
select throws_ok(
  $$insert into orders (code, kind, phone, name, fulfilment, payment_method, cod_fee_cents, total_cents)
    values ('UP-T4', 'shop', '+94771234567', 'N', 'pickup', 'cod', 100, 100)$$,
  '23514', null, 'COD fee only on local delivery'
);
select throws_ok(
  $$insert into orders (code, kind, phone, name, fulfilment)
    values ('UP-T5', 'shop', '+94771234567', 'N', 'local_delivery')$$,
  '23514', null, 'local delivery needs an area'
);
select throws_ok(
  $$insert into orders (code, kind, phone, name, payment_method)
    values ('UP-T6', 'reload', '+94771234567', 'N', 'bank_transfer')$$,
  '23514', null, 'reload needs provider and number'
);
select lives_ok(
  $$insert into orders (code, kind, phone, name, payment_method, reload_provider, reload_phone, subtotal_cents, total_cents)
    values ('UP-T7', 'reload', '+94771234567', 'N', 'bank_transfer', 'dialog', '+94771112223', 50000, 50000)$$,
  'reload order accepted without fulfilment'
);
select throws_ok(
  $$insert into orders (code, kind, phone, name, fulfilment) values ('UP-T8', 'shop', '771234567', 'N', 'pickup')$$,
  '23514', null, 'order phone must be E.164'
);
select throws_ok(
  $$insert into order_items (order_id, name, unit_price_cents, qty, line_total_cents)
    values ('00000000-0000-0000-0000-000000000201', 'Pen', 5000, 2, 9000)$$,
  '23514', null, 'line total must equal unit price x qty'
);
select throws_ok(
  $$insert into payments (order_id, method, status, amount_cents)
    values ('00000000-0000-0000-0000-000000000201', 'bank_transfer', 'rejected', 110000)$$,
  '23514', null, 'rejected payment needs a reason'
);
select throws_ok(
  $$insert into quotes (order_id, service_slug, status) values ('00000000-0000-0000-0000-000000000201', 'no-such', 'pending')$$,
  '23503', null, 'quote must reference an existing service'
);
select throws_ok(
  $$insert into order_events (order_id, to_status, actor_type, actor_id)
    values ('00000000-0000-0000-0000-000000000201', 'received', 'system', gen_random_uuid())$$,
  '23514', null, 'only staff events carry an actor_id'
);
insert into order_events (order_id, to_status, actor_type)
  values ('00000000-0000-0000-0000-000000000201', 'received', 'system');
select throws_ok(
  $$update order_events set note = 'x'$$, '42501', null, 'order_events is append-only (update)'
);
select throws_ok(
  $$delete from order_events$$, '42501', null, 'order_events is append-only (delete)'
);
select throws_ok(
  $$insert into coupon_redemptions (coupon_id, order_id, phone)
    values (gen_random_uuid(), gen_random_uuid(), '+94771234567')$$,
  '23503', null, 'coupon redemption must reference real coupon and order'
);

-- Support
insert into audit_log (action, table_name) values ('test', 'orders');
select throws_ok($$delete from audit_log$$, '42501', null, 'audit_log is append-only');
select throws_ok(
  $$insert into notification_outbox (template) values ('sms_blast')$$, '23514', null, 'unknown email template rejected'
);

-- anon has no privileges on orders or customers (S1.4)
set local role anon;
select throws_ok($$select 1 from orders$$, '42501', null, 'anon cannot read orders');
select throws_ok($$select 1 from customers$$, '42501', null, 'anon cannot read customers');
reset role;

select * from finish();
rollback;
