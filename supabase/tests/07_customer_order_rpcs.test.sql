begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

-- Isolated fixtures (restored by the final rollback).
update shop_settings set
  cod_fee_enabled = true, cod_fee_cents = 10000, cod_fee_waive_above_cents = null,
  cod_fee_waived_with_free_delivery = false, unpaid_expiry_days = 3,
  reload_providers = '{dialog}', reload_min_cents = 5000, reload_max_cents = 500000;
insert into services (slug, name) values ('t7-cards', 'T7 cards');
insert into delivery_areas (id, name, cod_allowed, local_delivery, fee_cents) values
  ('00000000-0000-0000-0000-00000000a701', 'T7 local', true, true, 15000),
  ('00000000-0000-0000-0000-00000000a702', 'T7 courier', false, false, 0);
insert into auth.users (id, email) values ('10000000-0000-0000-0000-000000000701', 't7-staff@test.local');
insert into staff_profiles (id, user_id, name, role) values
  ('20000000-0000-0000-0000-000000000701', '10000000-0000-0000-0000-000000000701', 'T7 staff', 'staff');

-- A quote the shop has priced and sent: subtotal Rs. 500, discount Rs. 50, local fee Rs. 150.
create function pg_temp.sent_quote(
  p_key text, p_phone text, p_fulfilment fulfilment, p_area uuid, p_valid interval
) returns text language plpgsql as $fn$
declare
  v jsonb;
  v_id uuid;
  v_fee int := case when p_fulfilment = 'local_delivery' then 15000 else 0 end;
begin
  v := submit_quote(p_key, 'T7 customer', p_phone, 't7-cards', '{"quantity": 100}',
    p_fulfilment => p_fulfilment,
    p_address => case when p_fulfilment = 'pickup' then null else '{"line1": "1 Main St"}'::jsonb end,
    p_delivery_area_id => p_area);
  v_id := (v ->> 'order_id')::uuid;
  update orders set subtotal_cents = 50000, discount_cents = 5000, delivery_fee_cents = v_fee,
    delivery_fee_pending = p_fulfilment = 'courier', total_cents = 45000 + v_fee
  where id = v_id;
  insert into quote_lines (quote_id, label, amount_cents, sort)
  select id, '100 cards, A5, art card', 50000, 1 from quotes where order_id = v_id;
  update quotes set status = 'sent', sent_at = now(), valid_until = now() + p_valid where order_id = v_id;
  perform transition_order(v_id, 'quote_ready', 'staff', '20000000-0000-0000-0000-000000000701');
  return v ->> 'code';
end $fn$;

create temp table c (label text primary key, code text) on commit drop;
insert into c values
  ('pending', submit_quote('t7-key-pending-01', 'T7 customer', '+94771270001', 't7-cards', '{"quantity": 5}') ->> 'code'),
  ('cod_local', pg_temp.sent_quote('t7-key-codlocal1', '+94771270001', 'local_delivery', '00000000-0000-0000-0000-00000000a701', '7 days')),
  ('bank_pickup', pg_temp.sent_quote('t7-key-bankpick1', '+94771270001', 'pickup', null, '7 days')),
  ('expired', pg_temp.sent_quote('t7-key-expired01', '+94771270001', 'pickup', null, '-1 hour')),
  ('courier', pg_temp.sent_quote('t7-key-courier01', '+94771270001', 'courier', '00000000-0000-0000-0000-00000000a702', '7 days')),
  ('decline', pg_temp.sent_quote('t7-key-decline01', '+94771270001', 'pickup', null, '7 days')),
  ('reload', place_reload('t7-key-reload001', 'T7 customer', '+94771270002', 'dialog', '+94771270002', 20000) ->> 'code'),
  ('reload2', place_reload('t7-key-reload002', 'T7 customer', '+94771270002', 'dialog', '+94771270002', 10000) ->> 'code');

create temp table r (label text primary key, v jsonb) on commit drop;
insert into r select 'pending', track_order('+94771270001', (select code from c where label = 'pending'));
insert into r select 'sent', track_order('+94771270001', (select code from c where label = 'cod_local'));
insert into r select 'reload', track_order('+94771270002', lower(' ' || (select code from c where label = 'reload') || ' '));

select plan(37);

-- ---------------------------------------------------------------------------
-- Server-only
-- ---------------------------------------------------------------------------
select ok(
  has_function_privilege('service_role', 'public.track_order(text, text)', 'execute')
  and not has_function_privilege('anon', 'public.track_order(text, text)', 'execute')
  and not has_function_privilege('authenticated', 'public.track_order(text, text)', 'execute')
  and not has_function_privilege('anon', 'public.customer_quote_action(text, text, public.payment_method)', 'execute')
  and not has_function_privilege('anon', 'public.attach_slip(text, uuid)', 'execute')
  and not has_function_privilege('anon', 'public.customer_cancel(text, text)', 'execute')
  and not has_function_privilege('anon', 'public.customer_can(public.orders, public.order_status)', 'execute'),
  'customer order RPCs are service-role only'
);

-- ---------------------------------------------------------------------------
-- track_order
-- ---------------------------------------------------------------------------
select is(
  (select array[v ->> 'code', v ->> 'kind', v ->> 'status'] from r where label = 'pending'),
  array[(select code from c where label = 'pending'), 'quote', 'received'],
  'phone + code finds the order'
);
select throws_ok(
  format('select track_order(%L, %L)', '+94771279999', (select code from c where label = 'pending')),
  'P0001', 'not_found', 'a wrong phone looks exactly like an unknown code'
);
select throws_ok(
  $$select track_order('+94771270001', 'UP-999999999')$$,
  'P0001', 'not_found', 'unknown code'
);
select throws_ok(
  format('select track_order(%L, %L)', '0771270001', (select code from c where label = 'pending')),
  'P0001', 'not_found', 'the phone must already be E.164 (the server normalises it)'
);
select is((select v ->> 'kind' from r where label = 'reload'), 'reload', 'the code is trimmed and upper-cased');
select ok(
  (select not (v ?| array['id', 'customer_id', 'phone', 'email', 'address', 'idempotency_key',
                          'pricing_snapshot', 'notes', 'fee_note', 'coupon_id'])
   from r where label = 'sent'),
  'no internal or personal fields beyond the name'
);
select is(
  (select array_agg(distinct k order by k) from r, jsonb_array_elements(v -> 'events') e, jsonb_object_keys(e) k
   where label = 'sent'),
  array['at', 'status'],
  'timeline events carry only status and time (no notes, no staff ids)'
);
select is(
  (select array[v #>> '{quote,status}', jsonb_array_length(v #> '{quote,lines}')::text, v ->> 'can_accept']
   from r where label = 'pending'),
  array['pending', '0', 'false'],
  'an unpriced quote shows no lines and cannot be accepted'
);
select is(
  (select array[v ->> 'status', v #>> '{quote,lines,0,label}', v #>> '{quote,service_name}', v ->> 'can_accept', v ->> 'can_cancel']
   from r where label = 'sent'),
  array['quote_ready', '100 cards, A5, art card', 'T7 cards', 'true', 'true'],
  'a sent quote shows its lines and can be accepted or cancelled'
);
select is(
  (select array[v ->> 'status', v ->> 'can_upload_slip', v #>> '{reload,provider}', v #>> '{payment,status}']
   from r where label = 'reload'),
  array['awaiting_payment', 'true', 'dialog', 'pending'],
  'an unpaid reload can take a slip'
);

-- ---------------------------------------------------------------------------
-- customer_quote_action
-- ---------------------------------------------------------------------------
select is(
  customer_quote_action((select code from c where label = 'cod_local'), 'accept', 'cod') ->> 'status',
  'confirmed', 'COD acceptance confirms the order'
);
select is(
  (select array[payment_method::text, cod_fee_cents::text, total_cents::text]
   from orders where code = (select code from c where label = 'cod_local')),
  array['cod', '10000', '70000'],
  'local COD adds the COD charge: 500 - 50 + 150 + 100'
);
select is(
  (select array[q.status, (q.accepted_at is not null)::text, p.method::text, p.amount_cents::text]
   from orders o join quotes q on q.order_id = o.id join payments p on p.order_id = o.id
   where o.code = (select code from c where label = 'cod_local')),
  array['accepted', 'true', 'cod', '70000'],
  'quote marked accepted and a payment row for the total'
);
select is(
  (select array_agg(e.to_status::text order by e.created_at, e.to_status)
   from order_events e join orders o on o.id = e.order_id
   where o.code = (select code from c where label = 'cod_local') and e.to_status in ('quote_accepted', 'confirmed')),
  array['quote_accepted', 'confirmed'],
  'customer accepted, then the system confirmed'
);
select is(
  customer_quote_action((select code from c where label = 'bank_pickup'), 'accept', 'bank_transfer') ->> 'status',
  'awaiting_payment', 'bank-transfer acceptance waits for payment'
);
select is(
  (select array[cod_fee_cents::text, total_cents::text, (expires_at > now() + interval '71 hours')::text]
   from orders where code = (select code from c where label = 'bank_pickup')),
  array['0', '45000', 'true'],
  'no COD charge, total unchanged, unpaid expiry set'
);
select throws_ok(
  format('select customer_quote_action(%L, %L, %L)', (select code from c where label = 'bank_pickup'), 'accept', 'bank_transfer'),
  'P0001', 'conflict', 'a quote cannot be accepted twice'
);
select throws_ok(
  format('select customer_quote_action(%L, %L, %L)', (select code from c where label = 'expired'), 'accept', 'bank_transfer'),
  'P0001', 'conflict', 'an expired quote cannot be accepted'
);
select is(
  (select status::text from orders where code = (select code from c where label = 'expired')),
  'quote_ready', 'the rejected acceptance changed nothing'
);
select throws_ok(
  format('select customer_quote_action(%L, %L, %L)', (select code from c where label = 'courier'), 'accept', 'cod'),
  'P0001', 'validation', 'COD is not available for courier delivery'
);
select throws_ok(
  format('select customer_quote_action(%L, %L)', (select code from c where label = 'courier'), 'accept'),
  'P0001', 'validation', 'accepting needs a payment method'
);
select is(
  customer_quote_action((select code from c where label = 'courier'), 'accept', 'bank_transfer') ->> 'status',
  'quote_accepted', 'a courier quote with a pending fee waits for staff before payment'
);
select throws_ok(
  format('select customer_quote_action(%L, %L)', (select code from c where label = 'pending'), 'accept'),
  'P0001', 'conflict', 'an unpriced quote cannot be accepted'
);
select is(
  customer_quote_action((select code from c where label = 'decline'), 'decline') ->> 'status',
  'cancelled', 'declining cancels the request'
);
select is(
  (select q.status from quotes q join orders o on o.id = q.order_id where o.code = (select code from c where label = 'decline')),
  'declined', 'and marks the quote declined'
);
select throws_ok(
  format('select customer_quote_action(%L, %L)', (select code from c where label = 'reload'), 'accept'),
  'P0001', 'not_found', 'quote actions only apply to quotes'
);

-- ---------------------------------------------------------------------------
-- attach_slip
-- ---------------------------------------------------------------------------
insert into order_files (id, order_id, path, kind, mime, size)
select '00000000-0000-0000-0000-0000000f0701', id, id || '/slip-a.png', 'slip', 'image/png', 1000
from orders where code = (select code from c where label = 'reload');
insert into order_files (id, order_id, path, kind, mime, size)
select '00000000-0000-0000-0000-0000000f0702', id, id || '/slip-b.png', 'slip', 'image/png', 1000
from orders where code = (select code from c where label = 'reload2');

select throws_ok(
  format('select attach_slip(%L, %L)', (select code from c where label = 'reload'), '00000000-0000-0000-0000-0000000f0702'),
  'P0001', 'validation', 'a file from another order cannot be used'
);
select is(
  attach_slip((select code from c where label = 'reload'), '00000000-0000-0000-0000-0000000f0701') ->> 'status',
  'payment_review', 'a slip moves the order to payment review'
);
select is(
  (select array[p.status::text, p.slip_file_id::text, (o.expires_at is null)::text]
   from orders o join payments p on p.order_id = o.id where o.code = (select code from c where label = 'reload')),
  array['slip_uploaded', '00000000-0000-0000-0000-0000000f0701', 'true'],
  'payment holds the slip and the unpaid expiry stops'
);
select throws_ok(
  format('select attach_slip(%L, %L)', (select code from c where label = 'reload'), '00000000-0000-0000-0000-0000000f0701'),
  'P0001', 'conflict', 'no second slip while one is being reviewed'
);
select throws_ok(
  format('select attach_slip(%L, %L)', (select code from c where label = 'cod_local'), '00000000-0000-0000-0000-0000000f0701'),
  'P0001', 'conflict', 'COD orders take no slip'
);

-- ---------------------------------------------------------------------------
-- customer_cancel
-- ---------------------------------------------------------------------------
select is(
  customer_cancel((select code from c where label = 'reload'), 'Bought it elsewhere') ->> 'status',
  'cancelled', 'a reload under review can still be cancelled by the customer'
);
select is(
  (select e.note from order_events e join orders o on o.id = e.order_id
   where o.code = (select code from c where label = 'reload') and e.to_status = 'cancelled'),
  'Bought it elsewhere', 'the reason is kept for staff'
);
select throws_ok(
  format('select customer_cancel(%L)', (select code from c where label = 'reload')),
  'P0001', 'conflict', 'a cancelled order cannot be cancelled again'
);
select throws_ok(
  format('select customer_cancel(%L, %L)', (select code from c where label = 'reload2'), repeat('x', 501)),
  'P0001', 'validation', 'the reason is capped at 500 characters'
);
select throws_ok(
  $$select customer_cancel('UP-999999999')$$,
  'P0001', 'not_found', 'unknown code'
);

select * from finish();
rollback;
