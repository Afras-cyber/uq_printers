begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

-- Isolated fixtures (restored by the final rollback).
update shop_settings set reload_providers = '{dialog}', reload_min_cents = 5000, reload_max_cents = 500000;
insert into services (slug, name) values ('t8-cards', 'T8 cards');
insert into delivery_areas (id, name, cod_allowed, local_delivery, fee_cents) values
  ('00000000-0000-0000-0000-00000000a801', 'T8 local', true, true, 15000),
  ('00000000-0000-0000-0000-00000000a802', 'T8 courier', false, false, 0);

create temp table c (label text primary key, code text) on commit drop;
insert into c values
  ('pickup', submit_quote('t8-key-pickup-01', 'T8 customer', '+94771280001', 't8-cards', '{"quantity": 5}') ->> 'code'),
  ('local', submit_quote('t8-key-local-001', 'T8 customer', '+94771280001', 't8-cards', '{"quantity": 5}',
     p_fulfilment => 'local_delivery', p_address => '{"line1": "1 Main St"}',
     p_delivery_area_id => '00000000-0000-0000-0000-00000000a801') ->> 'code'),
  ('courier', submit_quote('t8-key-courier01', 'T8 customer', '+94771280001', 't8-cards', '{"quantity": 5}',
     p_fulfilment => 'courier', p_address => '{"line1": "1 Main St"}',
     p_delivery_area_id => '00000000-0000-0000-0000-00000000a802') ->> 'code'),
  ('reload', place_reload('t8-key-reload001', 'T8 customer', '+94771280002', 'dialog', '+94771280002', 10000) ->> 'code');

select plan(13);

select ok(
  has_function_privilege('service_role', 'public.order_view(text)', 'execute')
  and has_function_privilege('service_role', 'public.customer_message(text, text)', 'execute')
  and not has_function_privilege('anon', 'public.order_view(text)', 'execute')
  and not has_function_privilege('authenticated', 'public.order_view(text)', 'execute')
  and not has_function_privilege('anon', 'public.customer_message(text, text)', 'execute'),
  'order_view and customer_message are service-role only'
);

-- track_order now delegates to order_view
select is(
  track_order('+94771280001', (select code from c where label = 'pickup')),
  order_view((select code from c where label = 'pickup')),
  'track_order returns exactly the order_view projection'
);
select throws_ok(
  format('select track_order(%L, %L)', '+94771289999', (select code from c where label = 'pickup')),
  'P0001', 'not_found', 'a wrong phone is still not_found'
);
select throws_ok($$select order_view('UP-999999999')$$, 'P0001', 'not_found', 'unknown code');

-- cod_available follows §8.4
select is(
  (select array_agg(order_view(code) ->> 'cod_available' order by label) from c),
  array['false', 'true', 'true', 'false'],
  'COD: not courier, yes local cod area, yes pickup, not reloads (courier, local, pickup, reload)'
);
select ok(
  (select not (order_view(code) ?| array['id', 'phone', 'email', 'address', 'idempotency_key', 'pricing_snapshot', 'notes'])
   from c where label = 'local'),
  'the projection still hides internal and personal fields'
);

-- customer_message
select is(
  (customer_message(lower((select code from c where label = 'pickup')), '  Please use gold text  ') ? 'at'),
  true, 'a message is stored (code normalised)'
);
select is(
  (select array[m.body, m.from_staff::text, (m.staff_id is null)::text]
   from order_messages m join orders o on o.id = m.order_id where o.code = (select code from c where label = 'pickup')),
  array['Please use gold text', 'false', 'true'],
  'trimmed, from the customer, no staff id'
);
select is(
  (select order_view(code) #>> '{messages,0,body}' from c where label = 'pickup'),
  'Please use gold text', 'the message appears in the order view'
);
select throws_ok(
  format('select customer_message(%L, %L)', (select code from c where label = 'pickup'), '   '),
  'P0001', 'validation', 'empty messages are rejected'
);
select throws_ok(
  format('select customer_message(%L, %L)', (select code from c where label = 'pickup'), repeat('x', 1001)),
  'P0001', 'validation', 'messages are capped at 1000 characters'
);
select lives_ok(
  format('select customer_cancel(%L)', (select code from c where label = 'reload')),
  'the customer can cancel the reload'
);
select throws_ok(
  format('select customer_message(%L, %L)', (select code from c where label = 'reload'), 'hello?'),
  'P0001', 'conflict', 'no messages on closed orders'
);

select * from finish();
rollback;
