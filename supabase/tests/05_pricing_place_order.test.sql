begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

-- Isolated pricing rules and fixtures (restored by the final rollback).
update offers set is_active = false;
update shop_settings set
  cod_fee_enabled = false, cod_fee_cents = 10000, cod_fee_waive_above_cents = null,
  cod_fee_waived_with_free_delivery = false,
  free_delivery_enabled = false, free_delivery_min_subtotal_cents = null,
  free_delivery_starts_at = null, free_delivery_ends_at = null,
  free_delivery_fulfilment = '{local_delivery,courier}', free_delivery_banner = 'Free delivery this week',
  unpaid_expiry_days = 3;

insert into categories (id, slug, name, kind, parent_id) values
  ('00000000-0000-0000-0000-0000000c0001', 't-pens', 'T pens', 'stationery', null),
  ('00000000-0000-0000-0000-0000000c0002', 't-gel-pens', 'T gel pens', 'stationery', '00000000-0000-0000-0000-0000000c0001'),
  ('00000000-0000-0000-0000-0000000c0003', 't-papers', 'T papers', 'past_paper', null);

-- pen: Rs. 50, 5 in stock (child category) · book: Rs. 200, unlimited · paper: Rs. 300, 10 in stock
insert into products (id, slug, name, category_id, kind, price_cents, stock_qty, is_published) values
  ('00000000-0000-0000-0000-00000000e001', 't-pen', 'T pen', '00000000-0000-0000-0000-0000000c0002', 'stationery', 5000, 5, true),
  ('00000000-0000-0000-0000-00000000e002', 't-book', 'T book', '00000000-0000-0000-0000-0000000c0001', 'stationery', 20000, null, true),
  ('00000000-0000-0000-0000-00000000e003', 't-paper', 'T paper', '00000000-0000-0000-0000-0000000c0003', 'past_paper', 30000, 10, true),
  ('00000000-0000-0000-0000-00000000e004', 't-draft', 'T draft', '00000000-0000-0000-0000-0000000c0001', 'stationery', 100, null, false);

insert into delivery_areas (id, name, cod_allowed, local_delivery, fee_cents, cod_fee_cents, free_delivery_eligible) values
  ('00000000-0000-0000-0000-00000000a001', 'T local', true, true, 20000, null, true),
  ('00000000-0000-0000-0000-00000000a002', 'T opt-out', true, true, 15000, 5000, false),
  ('00000000-0000-0000-0000-00000000a003', 'T courier', false, false, 0, null, true);

-- o1: automatic 10% on all shop products except past papers
insert into offers (id, title, kind, value, starts_at, auto_apply) values
  ('00000000-0000-0000-0000-0000000f0001', 'Ten off', 'percent', 10, now() - interval '1 day', true);
insert into offer_targets (offer_id, target_type, target_ref, is_exclusion) values
  ('00000000-0000-0000-0000-0000000f0001', 'all_products', null, false),
  ('00000000-0000-0000-0000-0000000f0001', 'product_kind', 'past_paper', true);

select plan(71);

-- ---------------------------------------------------------------------------
-- Functions are server-only
-- ---------------------------------------------------------------------------
select has_function('public', 'compute_order_pricing',
  array['jsonb', 'fulfilment', 'uuid', 'payment_method', 'text', 'text', 'timestamp with time zone']);
select has_function('public', 'preview_totals',
  array['jsonb', 'fulfilment', 'uuid', 'payment_method', 'text', 'text']);
select has_function('public', 'place_order',
  array['text', 'text', 'text', 'jsonb', 'fulfilment', 'payment_method', 'text', 'jsonb', 'uuid', 'text', 'text', 'boolean']);
select ok(
  not has_function_privilege('anon', 'public.place_order(text, text, text, jsonb, public.fulfilment, public.payment_method, text, jsonb, uuid, text, text, boolean)', 'execute')
  and not has_function_privilege('authenticated', 'public.place_order(text, text, text, jsonb, public.fulfilment, public.payment_method, text, jsonb, uuid, text, text, boolean)', 'execute'),
  'anon/authenticated cannot place orders directly'
);
select ok(
  not has_function_privilege('anon', 'public.preview_totals(jsonb, public.fulfilment, uuid, public.payment_method, text, text)', 'execute')
  and not has_function_privilege('authenticated', 'public.compute_order_pricing(jsonb, public.fulfilment, uuid, public.payment_method, text, text, timestamptz)', 'execute'),
  'anon/authenticated cannot call the pricing functions'
);
select ok(
  has_function_privilege('service_role', 'public.place_order(text, text, text, jsonb, public.fulfilment, public.payment_method, text, jsonb, uuid, text, text, boolean)', 'execute')
  and has_function_privilege('service_role', 'public.preview_totals(jsonb, public.fulfilment, uuid, public.payment_method, text, text)', 'execute'),
  'service_role can preview and place orders'
);

-- ---------------------------------------------------------------------------
-- Lines: database prices only
-- ---------------------------------------------------------------------------
select is(
  (preview_totals('[{"product_id":"00000000-0000-0000-0000-00000000e003","qty":2,"unit_price_cents":1,"line_total_cents":2}]') ->> 'subtotal_cents')::int,
  60000,
  'a price sent by the browser is ignored'
);
select is(
  preview_totals('[{"product_id":"00000000-0000-0000-0000-00000000e002","qty":1},{"product_id":"00000000-0000-0000-0000-00000000e002","qty":2}]') -> 'lines',
  '[{"product_id":"00000000-0000-0000-0000-00000000e002","name":"T book","unit_price_cents":20000,"qty":3,"line_total_cents":60000,"stock_qty":null,"in_stock":true}]'::jsonb,
  'duplicate lines are merged'
);
select throws_ok(
  $$select preview_totals('[{"product_id":"00000000-0000-0000-0000-00000000e001","qty":0}]')$$,
  'P0001', 'validation', 'qty 0 is rejected'
);
select throws_ok(
  $$select preview_totals('[{"product_id":"00000000-0000-0000-0000-00000000e002","qty":60},{"product_id":"00000000-0000-0000-0000-00000000e002","qty":60}]')$$,
  'P0001', 'validation', 'a merged qty over 99 is rejected'
);
select throws_ok(
  $$select preview_totals('[]')$$, 'P0001', 'validation', 'an empty cart is rejected'
);
select is(
  preview_totals('[{"product_id":"00000000-0000-0000-0000-00000000e004","qty":1},{"product_id":"00000000-0000-0000-0000-00000000e001","qty":1}]') -> 'unavailable_product_ids',
  '["00000000-0000-0000-0000-00000000e004"]'::jsonb,
  'unpublished products are reported as unavailable, not priced'
);
select is(
  preview_totals('[{"product_id":"00000000-0000-0000-0000-00000000e001","qty":6}]') #> '{lines,0,in_stock}',
  'false'::jsonb,
  'a line over stock is flagged'
);

-- ---------------------------------------------------------------------------
-- Offers: scope, exclusions, best single discount
-- ---------------------------------------------------------------------------
select is(
  (preview_totals('[{"product_id":"00000000-0000-0000-0000-00000000e001","qty":2},{"product_id":"00000000-0000-0000-0000-00000000e003","qty":1}]') ->> 'discount_cents')::int,
  1000,
  'percent offer discounts only matching lines (past paper excluded)'
);

-- o2: automatic Rs. 15 off the parent category (covers the child category too)
insert into offers (id, title, kind, value, starts_at, auto_apply) values
  ('00000000-0000-0000-0000-0000000f0002', 'Pens fixed', 'fixed', 1500, now() - interval '1 day', true);
insert into offer_targets (offer_id, target_type, target_ref) values
  ('00000000-0000-0000-0000-0000000f0002', 'category', '00000000-0000-0000-0000-0000000c0001');
select is(
  preview_totals('[{"product_id":"00000000-0000-0000-0000-00000000e001","qty":2}]') -> 'offer' ->> 'id',
  '00000000-0000-0000-0000-0000000f0002',
  'a parent-category target covers products in its child category'
);
select is(
  (preview_totals('[{"product_id":"00000000-0000-0000-0000-00000000e001","qty":2}]') ->> 'discount_cents')::int,
  1500,
  'only the single best discount applies (1500, not 1000 + 1500)'
);
update offers set value = 8000 where id = '00000000-0000-0000-0000-0000000f0002';
select is(
  (preview_totals('[{"product_id":"00000000-0000-0000-0000-00000000e001","qty":1}]') ->> 'discount_cents')::int,
  5000,
  'a fixed discount never exceeds the matching subtotal'
);
update offers set value = 1500 where id = '00000000-0000-0000-0000-0000000f0002';

-- o3: automatic 50% on everything, capped at Rs. 30
insert into offers (id, title, kind, value, starts_at, auto_apply, max_discount_cents) values
  ('00000000-0000-0000-0000-0000000f0003', 'Half off', 'percent', 50, now() - interval '1 day', true, 3000);
insert into offer_targets (offer_id, target_type) values ('00000000-0000-0000-0000-0000000f0003', 'all');
select is(
  (preview_totals('[{"product_id":"00000000-0000-0000-0000-00000000e003","qty":1}]') ->> 'discount_cents')::int,
  3000,
  'max_discount_cents caps a percent offer'
);
update offers set min_subtotal_cents = 50000 where id = '00000000-0000-0000-0000-0000000f0003';
select is(
  (preview_totals('[{"product_id":"00000000-0000-0000-0000-00000000e003","qty":1}]') ->> 'discount_cents')::int,
  0,
  'min_subtotal_cents is checked against the matching lines'
);

-- o4: an ended offer
insert into offers (id, title, kind, value, starts_at, ends_at, auto_apply) values
  ('00000000-0000-0000-0000-0000000f0004', 'Ended', 'percent', 90, now() - interval '2 days', now() - interval '1 hour', true);
insert into offer_targets (offer_id, target_type) values ('00000000-0000-0000-0000-0000000f0004', 'all');
select is(
  preview_totals('[{"product_id":"00000000-0000-0000-0000-00000000e003","qty":1}]') -> 'offer',
  'null'::jsonb,
  'an offer outside its window is ignored'
);
update offers set is_active = false where id in (
  '00000000-0000-0000-0000-0000000f0002', '00000000-0000-0000-0000-0000000f0003', '00000000-0000-0000-0000-0000000f0004'
);

-- ---------------------------------------------------------------------------
-- Coupons
-- ---------------------------------------------------------------------------
insert into offers (id, title, kind, value, starts_at, auto_apply) values
  ('00000000-0000-0000-0000-0000000f0005', 'Save 20', 'percent', 20, now() - interval '1 day', false),
  ('00000000-0000-0000-0000-0000000f0006', 'Small 5', 'fixed', 500, now() - interval '1 day', false),
  ('00000000-0000-0000-0000-0000000f0007', 'Books only', 'percent', 50, now() - interval '1 day', false);
insert into offer_targets (offer_id, target_type, target_ref) values
  ('00000000-0000-0000-0000-0000000f0005', 'all_products', null),
  ('00000000-0000-0000-0000-0000000f0006', 'all', null),
  ('00000000-0000-0000-0000-0000000f0007', 'product_kind', 'school_book');
insert into coupons (code, offer_id, max_uses, per_phone_limit) values
  ('TSAVE20', '00000000-0000-0000-0000-0000000f0005', 2, 1),
  ('TSMALL5', '00000000-0000-0000-0000-0000000f0006', null, null),
  ('TBOOKS', '00000000-0000-0000-0000-0000000f0007', null, null);

select is(
  (select array[r ->> 'discount_cents', r #>> '{offer,via_coupon}', r #>> '{coupon,code}', r #>> '{coupon,status}']
   from preview_totals('[{"product_id":"00000000-0000-0000-0000-00000000e001","qty":2}]', p_coupon_code => ' tsave20 ') r),
  array['2000', 'true', 'TSAVE20', 'applied'],
  'a better coupon replaces the automatic offer (code is trimmed and upper-cased)'
);
select is(
  preview_totals('[{"product_id":"00000000-0000-0000-0000-00000000e001","qty":2}]', p_coupon_code => 'TSMALL5') #>> '{coupon,status}',
  'better_offer_applied',
  'a weaker coupon reports that a better offer is applied'
);
select is(
  (preview_totals('[{"product_id":"00000000-0000-0000-0000-00000000e001","qty":2}]', p_coupon_code => 'TSMALL5') ->> 'discount_cents')::int,
  1000,
  '... and the automatic discount is kept'
);
select is(
  preview_totals('[{"product_id":"00000000-0000-0000-0000-00000000e001","qty":2}]', p_coupon_code => 'NOPE') #>> '{coupon,status}',
  'invalid',
  'an unknown code is invalid'
);
select is(
  preview_totals('[{"product_id":"00000000-0000-0000-0000-00000000e001","qty":2}]', p_coupon_code => 'TBOOKS') #>> '{coupon,status}',
  'not_eligible',
  'a coupon whose targets match no line is not eligible'
);

-- ---------------------------------------------------------------------------
-- Fulfilment, delivery fee and COD handling charge
-- ---------------------------------------------------------------------------
update shop_settings set cod_fee_enabled = true;

select is(
  (preview_totals('[{"product_id":"00000000-0000-0000-0000-00000000e001","qty":2}]', 'pickup', null, 'cod') ->> 'cod_fee_cents')::int,
  0,
  'no COD fee on pickup (pay at the shop)'
);
select is(
  (select array[(r ->> 'delivery_fee_cents')::int, (r ->> 'cod_fee_cents')::int, (r ->> 'total_cents')::int]
   from preview_totals('[{"product_id":"00000000-0000-0000-0000-00000000e001","qty":2}]',
     'local_delivery', '00000000-0000-0000-0000-00000000a001', 'cod') r),
  array[20000, 10000, 10000 - 1000 + 20000 + 10000],
  'local delivery + COD: area fee, COD fee and total = subtotal - discount + delivery + cod'
);
select is(
  (preview_totals('[{"product_id":"00000000-0000-0000-0000-00000000e001","qty":2}]',
     'local_delivery', '00000000-0000-0000-0000-00000000a001', 'bank_transfer') ->> 'cod_fee_cents')::int,
  0,
  'no COD fee for bank transfer'
);
select is(
  (preview_totals('[{"product_id":"00000000-0000-0000-0000-00000000e001","qty":2}]',
     'local_delivery', '00000000-0000-0000-0000-00000000a002', 'cod') ->> 'cod_fee_cents')::int,
  5000,
  'an area COD fee overrides the global amount'
);
update shop_settings set cod_fee_waive_above_cents = 9000;
select is(
  preview_totals('[{"product_id":"00000000-0000-0000-0000-00000000e001","qty":2}]',
     'local_delivery', '00000000-0000-0000-0000-00000000a001', 'cod') ->> 'cod_fee_waived',
  'threshold',
  'COD fee is waived when the discounted subtotal reaches the threshold'
);
update shop_settings set cod_fee_waive_above_cents = null;
select throws_ok(
  $$select preview_totals('[{"product_id":"00000000-0000-0000-0000-00000000e001","qty":1}]', 'courier', null, 'cod')$$,
  'P0001', 'validation', 'courier orders cannot be COD'
);
select throws_ok(
  $$select preview_totals('[{"product_id":"00000000-0000-0000-0000-00000000e001","qty":1}]', 'local_delivery', null, 'cod')$$,
  'P0001', 'validation', 'local delivery needs a delivery area'
);
select throws_ok(
  $$select preview_totals('[{"product_id":"00000000-0000-0000-0000-00000000e001","qty":1}]', 'local_delivery', '00000000-0000-0000-0000-00000000a003', 'bank_transfer')$$,
  'P0001', 'validation', 'a courier-only area cannot be used for local delivery'
);
select is(
  (select array[(r ->> 'delivery_fee_pending')::boolean, (r ->> 'delivery_fee_cents')::int = 0]
   from preview_totals('[{"product_id":"00000000-0000-0000-0000-00000000e001","qty":1}]',
     'courier', '00000000-0000-0000-0000-00000000a003', 'bank_transfer') r),
  array[true, true],
  'courier fee is "to be confirmed" by staff'
);

-- ---------------------------------------------------------------------------
-- Free delivery: global switch
-- ---------------------------------------------------------------------------
update shop_settings set free_delivery_enabled = true,
  free_delivery_starts_at = now() - interval '1 day', free_delivery_ends_at = now() + interval '1 day';

select is(
  (select array[(r ->> 'delivery_fee_cents')::int::text, r #>> '{free_delivery,source}', r #>> '{free_delivery,banner}']
   from preview_totals('[{"product_id":"00000000-0000-0000-0000-00000000e001","qty":2}]',
     'local_delivery', '00000000-0000-0000-0000-00000000a001', 'bank_transfer') r),
  array['0', 'global', 'Free delivery this week'],
  'global free delivery inside its window makes delivery free'
);
select is(
  (preview_totals('[{"product_id":"00000000-0000-0000-0000-00000000e001","qty":2}]',
     'local_delivery', '00000000-0000-0000-0000-00000000a002', 'bank_transfer') ->> 'delivery_fee_cents')::int,
  15000,
  'an area that opted out still pays its fee'
);
select is(
  (select array[(r ->> 'delivery_fee_pending')::boolean, (r ->> 'delivery_fee_cents')::int = 0]
   from preview_totals('[{"product_id":"00000000-0000-0000-0000-00000000e001","qty":1}]',
     'courier', '00000000-0000-0000-0000-00000000a003', 'bank_transfer') r),
  array[false, true],
  'free delivery covering courier removes the pending courier fee'
);
select is(
  (preview_totals('[{"product_id":"00000000-0000-0000-0000-00000000e001","qty":2}]',
     'local_delivery', '00000000-0000-0000-0000-00000000a001', 'cod') ->> 'cod_fee_cents')::int,
  10000,
  'free delivery does not waive the COD fee by default'
);
update shop_settings set cod_fee_waived_with_free_delivery = true;
select is(
  preview_totals('[{"product_id":"00000000-0000-0000-0000-00000000e001","qty":2}]',
     'local_delivery', '00000000-0000-0000-0000-00000000a001', 'cod') ->> 'cod_fee_waived',
  'free_delivery',
  '... unless cod_fee_waived_with_free_delivery is on'
);
update shop_settings set cod_fee_waived_with_free_delivery = false, cod_fee_enabled = false;

update shop_settings set free_delivery_fulfilment = '{local_delivery}';
select is(
  (preview_totals('[{"product_id":"00000000-0000-0000-0000-00000000e001","qty":1}]',
     'courier', '00000000-0000-0000-0000-00000000a003', 'bank_transfer') ->> 'delivery_fee_pending')::boolean,
  true,
  'global free delivery limited to local delivery leaves courier pending'
);
update shop_settings set free_delivery_fulfilment = '{local_delivery,courier}', free_delivery_min_subtotal_cents = 50000;
select is(
  (preview_totals('[{"product_id":"00000000-0000-0000-0000-00000000e001","qty":2}]',
     'local_delivery', '00000000-0000-0000-0000-00000000a001', 'bank_transfer') ->> 'delivery_fee_cents')::int,
  20000,
  'global minimum subtotal not reached: fee charged'
);
update shop_settings set free_delivery_min_subtotal_cents = null,
  free_delivery_starts_at = now() - interval '2 days', free_delivery_ends_at = now() - interval '1 hour';
select is(
  (preview_totals('[{"product_id":"00000000-0000-0000-0000-00000000e001","qty":2}]',
     'local_delivery', '00000000-0000-0000-0000-00000000a001', 'bank_transfer') ->> 'delivery_fee_cents')::int,
  20000,
  'global free delivery after its end time: fee charged'
);
update shop_settings set free_delivery_enabled = false, free_delivery_starts_at = null, free_delivery_ends_at = null;

-- ---------------------------------------------------------------------------
-- Free delivery: offers
-- ---------------------------------------------------------------------------
insert into offers (id, title, kind, value, starts_at, auto_apply) values
  ('00000000-0000-0000-0000-0000000f0008', 'Papers ship free', 'free_delivery', 0, now() - interval '1 day', true);
insert into offer_targets (offer_id, target_type, target_ref) values
  ('00000000-0000-0000-0000-0000000f0008', 'category', '00000000-0000-0000-0000-0000000c0003');
select is(
  (preview_totals('[{"product_id":"00000000-0000-0000-0000-00000000e001","qty":2}]',
     'local_delivery', '00000000-0000-0000-0000-00000000a001', 'bank_transfer') ->> 'delivery_fee_cents')::int,
  20000,
  'a scoped free-delivery offer ignores carts without matching lines'
);
select is(
  (select array[(r ->> 'delivery_fee_cents')::int::text, r #>> '{free_delivery,source}', (r ->> 'discount_cents')]
   from preview_totals('[{"product_id":"00000000-0000-0000-0000-00000000e001","qty":2},{"product_id":"00000000-0000-0000-0000-00000000e003","qty":1}]',
     'local_delivery', '00000000-0000-0000-0000-00000000a001', 'bank_transfer') r),
  array['0', 'offer', '1000'],
  'free delivery combines with one discount'
);
update offers set stackable_with_free_delivery = false where id = '00000000-0000-0000-0000-0000000f0001';
select is(
  (preview_totals('[{"product_id":"00000000-0000-0000-0000-00000000e001","qty":2},{"product_id":"00000000-0000-0000-0000-00000000e003","qty":1}]',
     'local_delivery', '00000000-0000-0000-0000-00000000a001', 'bank_transfer') ->> 'delivery_fee_cents')::int,
  20000,
  'a non-stackable discount blocks free-delivery offers'
);
update offers set stackable_with_free_delivery = true where id = '00000000-0000-0000-0000-0000000f0001';
update offers set is_active = false where id = '00000000-0000-0000-0000-0000000f0008';

-- ---------------------------------------------------------------------------
-- place_order
-- ---------------------------------------------------------------------------
create temp table placed (label text primary key, r jsonb);

insert into placed select 'cod', place_order(
  'test-key-cod-0001', 'Nimal Perera', '+94771110001',
  '[{"product_id":"00000000-0000-0000-0000-00000000e001","qty":2,"unit_price_cents":1}]',
  'pickup', 'cod', p_email => 'Nimal@Example.com', p_marketing_opt_in => true
);

select is(
  (select array[r ->> 'status', r ->> 'total_cents', r ->> 'replayed'] from placed where label = 'cod'),
  array['confirmed', '9000', 'false'],
  'COD pickup order is confirmed with the server-computed total'
);
select is(
  (select array[unit_price_cents, qty, line_total_cents] from order_items
   where order_id = (select (r ->> 'order_id')::uuid from placed where label = 'cod')),
  array[5000, 2, 10000],
  'order item snapshots the database price, not the browser price'
);
select is(
  (select stock_qty from products where id = '00000000-0000-0000-0000-00000000e001'),
  3,
  'stock is decremented'
);
select is(
  (select array_agg(to_status::text order by to_status) from order_events
   where order_id = (select (r ->> 'order_id')::uuid from placed where label = 'cod')),
  array['received', 'confirmed'],
  'events record received and confirmed'
);
select is(
  (select array[method::text, status::text, amount_cents::text] from payments
   where order_id = (select (r ->> 'order_id')::uuid from placed where label = 'cod')),
  array['cod', 'pending', '9000'],
  'a pending payment row is created for the total'
);
select is(
  (select count(*)::int from notification_outbox
   where template = 'order_received' and order_id = (select (r ->> 'order_id')::uuid from placed where label = 'cod')),
  1,
  'an order_received email is queued'
);
select is(
  (select array[name, email, orders_count::text, marketing_opt_in::text] from customers where phone_e164 = '+94771110001'),
  array['Nimal Perera', 'nimal@example.com', '1', 'true'],
  'the customer is upserted by phone and counted'
);
select is(
  (select (o.pricing_snapshot -> 'offer' ->> 'id') from orders o
   where o.id = (select (r ->> 'order_id')::uuid from placed where label = 'cod')),
  '00000000-0000-0000-0000-0000000f0001',
  'pricing_snapshot records the applied offer'
);

-- Idempotency replay
select is(
  (select array[p.r ->> 'code', p.r ->> 'replayed'] from (select place_order(
    'test-key-cod-0001', 'Nimal Perera', '+94771110001',
    '[{"product_id":"00000000-0000-0000-0000-00000000e001","qty":2}]', 'pickup', 'cod'
  ) as r) p),
  array[(select r ->> 'code' from placed where label = 'cod'), 'true'],
  'replaying an idempotency key returns the first order'
);
select is(
  (select array[(select count(*)::int from orders where idempotency_key = 'test-key-cod-0001'),
                (select stock_qty from products where id = '00000000-0000-0000-0000-00000000e001')]),
  array[1, 3],
  '... without a second order or stock change'
);

-- Stock race: the second buyer asks for more than is left
select throws_ok(
  $$select place_order('test-key-race-0001', 'Kamal Silva', '+94771110002',
    '[{"product_id":"00000000-0000-0000-0000-00000000e001","qty":4}]', 'pickup', 'cod')$$,
  'P0001', 'out_of_stock', 'an order over the remaining stock is rejected'
);
select is(
  (select array[(select count(*)::int from orders where idempotency_key = 'test-key-race-0001'),
                (select stock_qty from products where id = '00000000-0000-0000-0000-00000000e001'),
                (select count(*)::int from customers where phone_e164 = '+94771110002')]),
  array[0, 3, 0],
  '... leaving no order, customer or stock change behind'
);

-- Bank transfer: awaiting payment with an expiry; courier waits for the fee
insert into placed select 'bank', place_order(
  'test-key-bank-0001', 'Kamal Silva', '+94771110002',
  '[{"product_id":"00000000-0000-0000-0000-00000000e001","qty":1}]',
  'local_delivery', 'bank_transfer', p_address => '{"line1":"12 Main St"}',
  p_delivery_area_id => '00000000-0000-0000-0000-00000000a001'
);
select is(
  (select array[o.status::text, (o.expires_at between now() + interval '3 days' - interval '1 minute'
                                                 and now() + interval '3 days' + interval '1 minute')::text,
                o.delivery_fee_cents::text]
   from orders o where o.id = (select (r ->> 'order_id')::uuid from placed where label = 'bank')),
  array['awaiting_payment', 'true', '20000'],
  'bank transfer order awaits payment and expires after unpaid_expiry_days'
);
select is(
  (select count(*)::int from notification_outbox
   where order_id = (select (r ->> 'order_id')::uuid from placed where label = 'bank')),
  0,
  'no email is queued without an email address'
);

insert into placed select 'courier', place_order(
  'test-key-courier-01', 'Kamal Silva', '+94771110002',
  '[{"product_id":"00000000-0000-0000-0000-00000000e002","qty":1}]',
  'courier', 'bank_transfer', p_address => '{"line1":"5 Lake Rd","city":"Kandy"}',
  p_delivery_area_id => '00000000-0000-0000-0000-00000000a003'
);
select is(
  (select array[r ->> 'status', r ->> 'delivery_fee_pending'] from placed where label = 'courier'),
  array['received', 'true'],
  'courier order stays received until staff confirm the fee'
);
select is(
  (select stock_qty from products where id = '00000000-0000-0000-0000-00000000e002'),
  null::int,
  'unlimited stock stays unlimited'
);
select throws_ok(
  $$select place_order('test-key-noaddr-01', 'Kamal Silva', '+94771110002',
    '[{"product_id":"00000000-0000-0000-0000-00000000e002","qty":1}]', 'local_delivery', 'cod',
    p_delivery_area_id => '00000000-0000-0000-0000-00000000a001')$$,
  'P0001', 'validation', 'delivery orders need an address'
);

-- Blocked numbers
insert into customers (phone_e164, name, is_blocked, blocked_reason)
values ('+94771110009', 'Fake', true, 'repeated fake orders');
select throws_ok(
  $$select place_order('test-key-blocked-1', 'Fake', '+94771110009',
    '[{"product_id":"00000000-0000-0000-0000-00000000e002","qty":1}]', 'pickup', 'cod')$$,
  'P0001', 'forbidden', 'a blocked number cannot order'
);

-- Coupons: redemption, per-phone limit, max uses
insert into placed select 'coupon-a', place_order(
  'test-key-coupon-a1', 'Ayesha', '+94771110003',
  '[{"product_id":"00000000-0000-0000-0000-00000000e002","qty":1}]', 'pickup', 'cod',
  p_coupon_code => 'tsave20'
);
select is(
  (select array[(r ->> 'discount_cents')::int,
                (select used_count from coupons where code = 'TSAVE20'),
                (select count(*)::int from coupon_redemptions r2
                 join coupons c on c.id = r2.coupon_id where c.code = 'TSAVE20' and r2.phone = '+94771110003')]
   from placed where label = 'coupon-a'),
  array[4000, 1, 1],
  'an applied coupon is redeemed and counted'
);
select throws_ok(
  $$select place_order('test-key-coupon-a2', 'Ayesha', '+94771110003',
    '[{"product_id":"00000000-0000-0000-0000-00000000e002","qty":1}]', 'pickup', 'cod', p_coupon_code => 'TSAVE20')$$,
  'P0001', 'invalid_coupon', 'per_phone_limit stops a second use by the same phone'
);
select lives_ok(
  $$select place_order('test-key-coupon-b1', 'Bimal', '+94771110004',
    '[{"product_id":"00000000-0000-0000-0000-00000000e002","qty":1}]', 'pickup', 'cod', p_coupon_code => 'TSAVE20')$$,
  'another phone can use the coupon while uses remain'
);
select throws_ok(
  $$select place_order('test-key-coupon-c1', 'Chamari', '+94771110005',
    '[{"product_id":"00000000-0000-0000-0000-00000000e002","qty":1}]', 'pickup', 'cod', p_coupon_code => 'TSAVE20')$$,
  'P0001', 'invalid_coupon', 'max_uses stops further redemptions'
);
insert into placed select 'coupon-weak', place_order(
  'test-key-coupon-w1', 'Dilan', '+94771110006',
  '[{"product_id":"00000000-0000-0000-0000-00000000e001","qty":1}]', 'pickup', 'cod',
  p_coupon_code => 'TSMALL5'
);
select is(
  (select array[(o.coupon_id is null)::text, (select count(*)::text from coupon_redemptions where order_id = o.id)]
   from orders o where o.id = (select (r ->> 'order_id')::uuid from placed where label = 'coupon-weak')),
  array['true', '0'],
  'a coupon no better than the automatic offer is not redeemed'
);

-- Stock return on cancel and expiry (pen stock is 1 here: 5 - 2 - 1 - 1)
select is(
  (select stock_qty from products where id = '00000000-0000-0000-0000-00000000e001'),
  1,
  'stock before cancelling'
);
select transition_order((select (r ->> 'order_id')::uuid from placed where label = 'bank'), 'cancelled', 'customer');
select is(
  (select stock_qty from products where id = '00000000-0000-0000-0000-00000000e001'),
  2,
  'cancelling a shop order returns its stock'
);
insert into placed select 'expire', place_order(
  'test-key-expire-01', 'Kamal Silva', '+94771110002',
  '[{"product_id":"00000000-0000-0000-0000-00000000e001","qty":2}]', 'pickup', 'bank_transfer'
);
select transition_order((select (r ->> 'order_id')::uuid from placed where label = 'expire'), 'expired', 'system');
select is(
  (select stock_qty from products where id = '00000000-0000-0000-0000-00000000e001'),
  2,
  'an expired unpaid order returns its stock'
);

select * from finish();
rollback;
