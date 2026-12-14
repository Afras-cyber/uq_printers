begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

-- Isolated fixtures (restored by the final rollback).
update shop_settings set
  reload_providers = '{dialog,mobitel}', reload_min_cents = 5000, reload_max_cents = 500000,
  unpaid_expiry_days = 3;

insert into services (slug, name, is_active) values
  ('t-cards', 'T cards', true),
  ('t-retired', 'T retired', false);
insert into gallery_designs (id, slug, title, service_slug, is_published) values
  ('00000000-0000-0000-0000-0000000d0001', 't-design', 'T design', 't-cards', true),
  ('00000000-0000-0000-0000-0000000d0002', 't-draft-design', 'T draft', 't-cards', false);
insert into delivery_areas (id, name, cod_allowed, local_delivery, fee_cents) values
  ('00000000-0000-0000-0000-00000000a101', 'T quote local', true, true, 15000),
  ('00000000-0000-0000-0000-00000000a102', 'T quote courier', false, false, 0);

-- Uploads as createUploadUrl issues them (objects in the private `incoming` bucket).
insert into storage.objects (bucket_id, name) values
  ('incoming', 'print/00000000-0000-4000-8000-000000000f01.pdf'),
  ('incoming', 'print/00000000-0000-4000-8000-000000000f02.xlsx'),
  ('incoming', 'slip/00000000-0000-4000-8000-000000000f03.png');

create temp table done (label text primary key, r jsonb) on commit drop;

select plan(45);

-- ---------------------------------------------------------------------------
-- Server-only
-- ---------------------------------------------------------------------------
select has_function('public', 'submit_quote',
  array['text', 'text', 'text', 'text', 'jsonb', 'text', 'text[]', 'uuid', 'fulfilment', 'jsonb', 'uuid', 'text', 'boolean']);
select has_function('public', 'place_reload',
  array['text', 'text', 'text', 'text', 'text', 'integer', 'text', 'boolean']);
select ok(
  not has_function_privilege('anon', 'public.submit_quote(text, text, text, text, jsonb, text, text[], uuid, public.fulfilment, jsonb, uuid, text, boolean)', 'execute')
  and not has_function_privilege('authenticated', 'public.submit_quote(text, text, text, text, jsonb, text, text[], uuid, public.fulfilment, jsonb, uuid, text, boolean)', 'execute')
  and has_function_privilege('service_role', 'public.submit_quote(text, text, text, text, jsonb, text, text[], uuid, public.fulfilment, jsonb, uuid, text, boolean)', 'execute'),
  'only the service role can submit quotes'
);
select ok(
  not has_function_privilege('anon', 'public.place_reload(text, text, text, text, text, integer, text, boolean)', 'execute')
  and not has_function_privilege('authenticated', 'public.place_reload(text, text, text, text, text, integer, text, boolean)', 'execute')
  and not has_function_privilege('anon', 'public.upsert_customer(text, text, text, boolean)', 'execute')
  and not has_function_privilege('anon', 'public.idempotent_replay(text, text)', 'execute'),
  'reload and helper functions are not callable by the public'
);

-- ---------------------------------------------------------------------------
-- submit_quote: creation, files, design, customer
-- ---------------------------------------------------------------------------
insert into done select 'q1', submit_quote(
  'test-quote-key-01', '  Nimal Perera ', '+94771230001', 't-cards',
  '{"quantity": 150, "size": "a5", "paper": "art-card", "deadline": "2027-01-20"}',
  p_email => 'Nimal@Example.com',
  p_files => '{print/00000000-0000-4000-8000-000000000f01.pdf,print/00000000-0000-4000-8000-000000000f02.xlsx}',
  p_design_id => '00000000-0000-0000-0000-0000000d0001',
  p_marketing_opt_in => true
);
select is((select r ->> 'status' from done where label = 'q1'), 'received', 'a quote request starts as received');
select is(
  (select r -> 'file_ids' from done where label = 'q1'),
  '["print/00000000-0000-4000-8000-000000000f01.pdf", "print/00000000-0000-4000-8000-000000000f02.xlsx"]'::jsonb,
  'the upload ids come back for the server to attach'
);
select is(
  (select array[o.kind::text, o.name, o.email, o.fulfilment::text, (o.total_cents)::text]
   from orders o join done d on d.r ->> 'order_id' = o.id::text where d.label = 'q1'),
  array['quote', 'Nimal Perera', 'nimal@example.com', 'pickup', '0'],
  'order: kind quote, trimmed name, lower-cased email, pickup by default, no price yet'
);
select is(
  (select array[q.service_slug, q.status, q.spec ->> 'quantity', q.design_id::text]
   from quotes q join done d on d.r ->> 'order_id' = q.order_id::text where d.label = 'q1'),
  array['t-cards', 'pending', '150', '00000000-0000-0000-0000-0000000d0001'],
  'quotes row keeps the service, spec and starting design'
);
select is(
  (select count(*)::int from order_events e join done d on d.r ->> 'order_id' = e.order_id::text where d.label = 'q1'),
  1, 'one order_events row for the new quote'
);
select is(
  (select count(*)::int from order_files f join done d on d.r ->> 'order_id' = f.order_id::text where d.label = 'q1'),
  0, 'order_files are written by the server after the move, not by the RPC'
);
select is(
  (select sum(count)::int from design_events
   where design_id = '00000000-0000-0000-0000-0000000d0001' and kind = 'quote'),
  1, 'a quote from a gallery design records a design quote event'
);
select is(
  (select array[c.name, c.email, c.marketing_opt_in::text, c.orders_count::text]
   from customers c where phone_e164 = '+94771230001'),
  array['Nimal Perera', 'nimal@example.com', 'true', '1'],
  'customer created by phone with name, email and opt-in'
);
select is(
  (select template from notification_outbox n join done d on d.r ->> 'order_id' = n.order_id::text where d.label = 'q1'),
  'order_received', 'an email is queued when an address was given'
);

-- Replay and scope conflict
select is(
  (select submit_quote('test-quote-key-01', 'Nimal Perera', '+94771230001', 't-cards', '{}') ->> 'code'),
  (select r ->> 'code' from done where label = 'q1'),
  'replaying the key returns the first quote'
);
select is(
  (select (submit_quote('test-quote-key-01', 'Nimal Perera', '+94771230001', 't-cards', '{}') ->> 'replayed')::boolean),
  true, 'the replay is marked'
);
select throws_ok(
  $$select place_reload('test-quote-key-01', 'Nimal', '+94771230001', 'dialog', '+94771230001', 10000)$$,
  'P0001', 'conflict', 'a key used for a quote cannot place a reload'
);

-- Customer upsert on a second request: latest name wins, email kept, opt-in never revoked
insert into done select 'q2', submit_quote(
  'test-quote-key-02', 'Nimal P.', '+94771230001', 't-cards', '{"quantity": 10}',
  p_fulfilment => 'local_delivery', p_address => '{"line1": "1 Main St", "town": "Avissawella"}',
  p_delivery_area_id => '00000000-0000-0000-0000-00000000a101'
);
select is(
  (select array[c.name, c.email, c.marketing_opt_in::text, c.orders_count::text]
   from customers c where phone_e164 = '+94771230001'),
  array['Nimal P.', 'nimal@example.com', 'true', '2'],
  'second request: new name, email and opt-in kept, order counted'
);
select is(
  (select array[o.fulfilment::text, o.delivery_area_id::text, o.address ->> 'town']
   from orders o join done d on d.r ->> 'order_id' = o.id::text where d.label = 'q2'),
  array['local_delivery', '00000000-0000-0000-0000-00000000a101', 'Avissawella'],
  'a delivery preference stores the area and address'
);
select is(
  (select count(*)::int from notification_outbox n join done d on d.r ->> 'order_id' = n.order_id::text where d.label = 'q2'),
  0, 'no email queued without an address'
);

-- Validation
select throws_ok(
  $$select submit_quote('test-quote-key-v01', 'Nimal', '+94771230002', 't-retired', '{}')$$,
  'P0001', 'validation', 'inactive services do not take requests'
);
select throws_ok(
  $$select submit_quote('test-quote-key-v02', 'Nimal', '+94771230002', 'mobile-reload', '{}')$$,
  'P0001', 'validation', 'mobile reload is not a quote service'
);
select throws_ok(
  $$select submit_quote('test-quote-key-v03', 'Nimal', '+94771230002', 't-cards', '{"quantity": 10001}')$$,
  'P0001', 'validation', 'quantity is capped at 10,000'
);
select throws_ok(
  $$select submit_quote('test-quote-key-v04', 'Nimal', '+94771230002', 't-cards', '{"quantity": "5"}')$$,
  'P0001', 'validation', 'quantity must be a number'
);
select throws_ok(
  $$select submit_quote('test-quote-key-v05', 'Nimal', '+94771230002', 't-cards', '[]')$$,
  'P0001', 'validation', 'the spec must be an object'
);
select throws_ok(
  $$select submit_quote('test-quote-key-v06', 'Nimal', '+94771230002', 't-cards', '{}',
    p_files => '{print/00000000-0000-4000-8000-0000000000aa.pdf}')$$,
  'P0001', 'validation', 'a file id that was never uploaded is rejected'
);
select throws_ok(
  $$select submit_quote('test-quote-key-v07', 'Nimal', '+94771230002', 't-cards', '{}',
    p_files => '{slip/00000000-0000-4000-8000-000000000f03.png}')$$,
  'P0001', 'validation', 'a payment-slip upload cannot be used as a print file'
);
select throws_ok(
  $$select submit_quote('test-quote-key-v08', 'Nimal', '+94771230002', 't-cards', '{}',
    p_files => '{../orders/x.pdf}')$$,
  'P0001', 'validation', 'paths outside the upload pattern are rejected'
);
select throws_ok(
  $$select submit_quote('test-quote-key-v09', 'Nimal', '+94771230002', 't-cards', '{}',
    p_files => '{print/00000000-0000-4000-8000-000000000f01.pdf,print/00000000-0000-4000-8000-000000000f01.pdf}')$$,
  'P0001', 'validation', 'the same file cannot be listed twice'
);
select throws_ok(
  $$select submit_quote('test-quote-key-v10', 'Nimal', '+94771230002', 't-cards', '{}',
    p_files => array_fill('print/00000000-0000-4000-8000-000000000f01.pdf'::text, array[6]))$$,
  'P0001', 'validation', 'at most five files'
);
select throws_ok(
  $$select submit_quote('test-quote-key-v11', 'Nimal', '+94771230002', 't-cards', '{}',
    p_design_id => '00000000-0000-0000-0000-0000000d0002')$$,
  'P0001', 'validation', 'an unpublished design cannot start a quote'
);
select throws_ok(
  $$select submit_quote('test-quote-key-v12', 'Nimal', '+94771230002', 't-cards', '{}',
    p_fulfilment => 'courier', p_delivery_area_id => '00000000-0000-0000-0000-00000000a102')$$,
  'P0001', 'validation', 'delivery needs an address'
);
select throws_ok(
  $$select submit_quote('test-quote-key-v13', 'Nimal', '+94771230002', 't-cards', '{}',
    p_fulfilment => 'courier', p_address => '{"line1": "x"}',
    p_delivery_area_id => '00000000-0000-0000-0000-00000000a101')$$,
  'P0001', 'validation', 'courier needs a courier area, not a local one'
);
select throws_ok(
  $$select submit_quote('test-quote-key-v14', 'N', '+94771230002', 't-cards', '{}')$$,
  'P0001', 'validation', 'names need at least two characters'
);

insert into customers (phone_e164, name, is_blocked, blocked_reason)
values ('+94771230009', 'Fake', true, 'spam');
select throws_ok(
  $$select submit_quote('test-quote-key-b01', 'Fake', '+94771230009', 't-cards', '{}')$$,
  'P0001', 'forbidden', 'a blocked number cannot request quotes'
);

-- ---------------------------------------------------------------------------
-- place_reload
-- ---------------------------------------------------------------------------
insert into done select 'r1', place_reload(
  'test-reload-key-01', 'Kamal', '+94771230003', 'dialog', '+94771239999', 20000
);
select is(
  (select array[o.kind::text, o.status::text, o.payment_method::text, o.total_cents::text,
                o.reload_provider, o.reload_phone, (o.fulfilment is null)::text]
   from orders o join done d on d.r ->> 'order_id' = o.id::text where d.label = 'r1'),
  array['reload', 'awaiting_payment', 'bank_transfer', '20000', 'dialog', '+94771239999', 'true'],
  'reload: prepaid by bank transfer, awaiting payment, no fulfilment'
);
select ok(
  (select o.expires_at between now() + interval '3 days' - interval '1 minute' and now() + interval '3 days' + interval '1 minute'
   from orders o join done d on d.r ->> 'order_id' = o.id::text where d.label = 'r1'),
  'unpaid reloads expire after unpaid_expiry_days'
);
select is(
  (select array[p.method::text, p.status::text, p.amount_cents::text]
   from payments p join done d on d.r ->> 'order_id' = p.order_id::text where d.label = 'r1'),
  array['bank_transfer', 'pending', '20000'],
  'a pending payment row for the amount'
);
select is(
  (select array_agg(e.to_status::text order by e.to_status)
   from order_events e join done d on d.r ->> 'order_id' = e.order_id::text where d.label = 'r1'),
  array['received', 'awaiting_payment'],
  'events: received and awaiting_payment (by the system)'
);
select is(
  (select (place_reload('test-reload-key-01', 'Kamal', '+94771230003', 'dialog', '+94771239999', 20000) ->> 'code')),
  (select r ->> 'code' from done where label = 'r1'),
  'replaying a reload key returns the first order'
);
select throws_ok(
  $$select place_reload('test-reload-key-v1', 'Kamal', '+94771230003', 'hutch', '+94771239999', 20000)$$,
  'P0001', 'validation', 'providers come from shop_settings'
);
select throws_ok(
  $$select place_reload('test-reload-key-v2', 'Kamal', '+94771230003', 'dialog', '+94771239999', 4900)$$,
  'P0001', 'validation', 'below the minimum amount'
);
select throws_ok(
  $$select place_reload('test-reload-key-v3', 'Kamal', '+94771230003', 'dialog', '+94771239999', 500100)$$,
  'P0001', 'validation', 'above the maximum amount'
);
select throws_ok(
  $$select place_reload('test-reload-key-v4', 'Kamal', '+94771230003', 'dialog', '+94771239999', 10050)$$,
  'P0001', 'validation', 'whole rupees only'
);
select throws_ok(
  $$select place_reload('test-reload-key-v5', 'Kamal', '+94771230003', 'dialog', '+94112345678', 10000)$$,
  'P0001', 'validation', 'reloads go to Sri Lankan mobile numbers, not landlines'
);
select throws_ok(
  $$select place_reload('test-reload-key-b1', 'Fake', '+94771230009', 'dialog', '+94771239999', 10000)$$,
  'P0001', 'forbidden', 'a blocked number cannot order reloads'
);

select * from finish();
rollback;
