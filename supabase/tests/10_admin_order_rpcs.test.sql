begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

-- Isolated fixtures (restored by the final rollback).
update shop_settings set unpaid_expiry_days = 3, quote_valid_days = 7;
insert into services (slug, name) values ('t10-cards', 'T10 cards');
insert into delivery_areas (id, name, cod_allowed, local_delivery, fee_cents) values
  ('00000000-0000-0000-0000-00000000aa01', 'T10 local', true, true, 15000);
insert into categories (id, slug, name, kind) values
  ('00000000-0000-0000-0000-00000000ac01', 't10-cat', 'T10 cat', 'stationery');
insert into products (id, slug, name, category_id, kind, price_cents, stock_qty, is_published) values
  ('00000000-0000-0000-0000-00000000ae01', 't10-pen', 'T10 pen', '00000000-0000-0000-0000-00000000ac01',
   'stationery', 5000, 8, true);
insert into auth.users (id, email) values
  ('10000000-0000-0000-0000-000000001001', 'owner10@test.local'),
  ('10000000-0000-0000-0000-000000001002', 'manager10@test.local'),
  ('10000000-0000-0000-0000-000000001003', 'staff10@test.local'),
  ('10000000-0000-0000-0000-000000001004', 'former10@test.local'),
  ('10000000-0000-0000-0000-000000001005', 'outsider10@test.local');
insert into staff_profiles (id, user_id, name, role, is_active) values
  ('20000000-0000-0000-0000-000000001001', '10000000-0000-0000-0000-000000001001', 'T10 Owner', 'owner', true),
  ('20000000-0000-0000-0000-000000001002', '10000000-0000-0000-0000-000000001002', 'T10 Manager', 'manager', true),
  ('20000000-0000-0000-0000-000000001003', '10000000-0000-0000-0000-000000001003', 'T10 Staff', 'staff', true),
  ('20000000-0000-0000-0000-000000001004', '10000000-0000-0000-0000-000000001004', 'T10 Former', 'staff', false);
insert into customers (id, phone_e164, name, email, orders_count, completed_orders_count,
  cancelled_orders_count, lifetime_spend_cents, largest_order_cents, tags, first_order_at, last_order_at) values
  ('00000000-0000-0000-0000-00000000ac11', '+94771100001', 'T10 Kumari', null, 2, 1, 0, 50000, 50000,
   '{vip}', '2026-01-01', '2026-06-01'),
  ('00000000-0000-0000-0000-00000000ac12', '+94771100002', 'T10 Kumari P', 'k@example.com', 1, 1, 1, 30000, 30000,
   '{school,vip}', '2025-12-01', '2026-03-01');
insert into customer_notes (customer_id, staff_id, body) values
  ('00000000-0000-0000-0000-00000000ac12', '20000000-0000-0000-0000-000000001003', 'T10 note');

-- Orders by label. mk() inserts an order (+ payment, + quote) as the database would hold it.
create temp table o (label text primary key, id uuid not null) on commit drop;
create function pg_temp.mk(
  p_label text, p_kind order_kind, p_fulfilment fulfilment, p_pay payment_method, p_subtotal int,
  p_fee int default 0, p_cod int default 0, p_pending boolean default false, p_customer uuid default null
) returns uuid language plpgsql as $fn$
declare
  v_id uuid;
begin
  insert into orders (kind, customer_id, phone, name, email, fulfilment, address, delivery_area_id,
    subtotal_cents, delivery_fee_cents, delivery_fee_pending, cod_fee_cents, total_cents, payment_method,
    reload_provider, reload_phone)
  values (p_kind, p_customer, '+94771100009', 'T10 customer', 't10@example.com', p_fulfilment,
    case when p_fulfilment <> 'pickup' then '{"line1": "1 Main St"}'::jsonb end,
    case when p_fulfilment = 'local_delivery' then '00000000-0000-0000-0000-00000000aa01'::uuid end,
    p_subtotal, p_fee, p_pending, p_cod, p_subtotal + p_fee + p_cod, p_pay,
    case when p_kind = 'reload' then 'dialog' end, case when p_kind = 'reload' then '+94771100009' end)
  returning id into v_id;
  if p_pay is not null then
    insert into payments (order_id, method, amount_cents) values (v_id, p_pay, p_subtotal + p_fee + p_cod);
  end if;
  if p_kind = 'quote' then
    insert into quotes (order_id, service_slug, spec) values (v_id, 't10-cards', '{"quantity": 100}');
  end if;
  insert into o values (p_label, v_id);
  return v_id;
end $fn$;
create function pg_temp.oid(p_label text) returns uuid language sql stable as $$
  select id from o where label = p_label
$$;
-- Walks an order along a path as the owner (fixture set-up, not the RPC under test).
create function pg_temp.go(p_label text, variadic p_path order_status[]) returns void language plpgsql as $fn$
declare
  s order_status;
begin
  foreach s in array p_path loop
    perform transition_order(pg_temp.oid(p_label), s, 'staff', '20000000-0000-0000-0000-000000001001');
  end loop;
end $fn$;
-- The customer uploads a slip (what attach_slip does).
create function pg_temp.slip(p_label text) returns void language plpgsql as $fn$
declare
  v_file uuid;
begin
  insert into order_files (order_id, path, kind, mime, size)
  values (pg_temp.oid(p_label), 'orders/' || pg_temp.oid(p_label) || '/slip.png', 'slip', 'image/png', 100)
  returning id into v_file;
  update payments set status = 'slip_uploaded', slip_file_id = v_file where order_id = pg_temp.oid(p_label);
  perform transition_order(pg_temp.oid(p_label), 'payment_review', 'customer');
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
create function pg_temp.as_user(p_user text) returns text language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true)
$$;
grant select on o to authenticated;
grant execute on function pg_temp.oid(text) to authenticated;
grant execute on function pg_temp.err(text) to authenticated;

create temp table mark on commit drop as select now() as at;
create function pg_temp.audit(p_action text, p_row uuid) returns setof audit_log language sql as $$
  select * from audit_log where action = p_action and row_id = p_row::text and created_at >= (select at from mark)
$$;
create function pg_temp.mails(p_label text, p_template text) returns int language sql as $$
  select count(*)::int from notification_outbox where order_id = pg_temp.oid(p_label) and template = p_template
$$;

select pg_temp.mk('bank', 'shop', 'pickup', 'bank_transfer', 10000);
select pg_temp.go('bank', 'awaiting_payment');
select pg_temp.slip('bank');
select pg_temp.mk('reject', 'shop', 'pickup', 'bank_transfer', 10000);
select pg_temp.go('reject', 'awaiting_payment');
select pg_temp.slip('reject');
select pg_temp.mk('cod', 'shop', 'local_delivery', 'cod', 10000, 15000, 10000);
select pg_temp.go('cod', 'confirmed');
select pg_temp.mk('codfee', 'shop', 'local_delivery', 'cod', 10000, 15000, 10000);
select pg_temp.go('codfee', 'confirmed');
select pg_temp.mk('cancel', 'shop', 'pickup', 'cod', 10000);
insert into order_items (order_id, product_id, name, unit_price_cents, qty, line_total_cents)
values (pg_temp.oid('cancel'), '00000000-0000-0000-0000-00000000ae01', 'T10 pen', 5000, 2, 10000);
select pg_temp.go('cancel', 'confirmed', 'packing');
select pg_temp.mk('courier', 'shop', 'courier', 'bank_transfer', 10000, 0, 0, true);
select pg_temp.mk('quote', 'quote', 'pickup', null, 0);
select pg_temp.mk('qlocal', 'quote', 'local_delivery', null, 0);
select pg_temp.mk('qcourier', 'quote', 'courier', null, 0);
select pg_temp.mk('qdecline', 'quote', 'pickup', null, 0);
select pg_temp.mk('printing', 'quote', 'pickup', 'cod', 20000);
select pg_temp.go('printing', 'quote_ready', 'quote_accepted', 'confirmed', 'proofing', 'printing');
select pg_temp.mk('reload', 'reload', null, 'bank_transfer', 20000);
select pg_temp.go('reload', 'awaiting_payment');
select pg_temp.mk('m1', 'shop', 'pickup', 'cod', 5000, p_customer => '00000000-0000-0000-0000-00000000ac11');
select pg_temp.mk('m2', 'shop', 'pickup', 'cod', 7000, p_customer => '00000000-0000-0000-0000-00000000ac12');

select plan(64);

-- ---------------------------------------------------------------------------
-- Privileges and who may call
-- ---------------------------------------------------------------------------
select ok(
  has_function_privilege('authenticated', 'public.set_order_status(uuid, public.order_status, text, text, text)', 'execute')
  and has_function_privilege('authenticated', 'public.set_courier_fee(uuid, integer)', 'execute')
  and has_function_privilege('authenticated', 'public.set_order_fees(uuid, integer, integer, text)', 'execute')
  and has_function_privilege('authenticated', 'public.review_payment(uuid, boolean, text)', 'execute')
  and has_function_privilege('authenticated', 'public.send_quote(uuid, jsonb, timestamptz, integer)', 'execute')
  and has_function_privilege('authenticated', 'public.merge_customers(uuid, uuid)', 'execute')
  and not has_function_privilege('anon', 'public.set_order_status(uuid, public.order_status, text, text, text)', 'execute')
  and not has_function_privilege('anon', 'public.set_courier_fee(uuid, integer)', 'execute')
  and not has_function_privilege('anon', 'public.set_order_fees(uuid, integer, integer, text)', 'execute')
  and not has_function_privilege('anon', 'public.review_payment(uuid, boolean, text)', 'execute')
  and not has_function_privilege('anon', 'public.send_quote(uuid, jsonb, timestamptz, integer)', 'execute')
  and not has_function_privilege('anon', 'public.merge_customers(uuid, uuid)', 'execute'),
  'staff RPCs: authenticated (role checked inside), never anon'
);
select ok(
  not has_function_privilege('authenticated', 'public.require_staff(public.staff_role)', 'execute')
  and not has_function_privilege('authenticated', 'public.apply_order_fees(public.orders, integer, integer, text)', 'execute')
  and not has_function_privilege('authenticated', 'public.release_for_payment(public.orders, uuid)', 'execute')
  and not has_function_privilege('authenticated', 'public.fees_editable(public.orders)', 'execute')
  and not has_function_privilege('authenticated', 'public.enqueue_order_email(public.orders, text)', 'execute')
  and not has_function_privilege('authenticated', 'public.unpaid_expiry_at()', 'execute')
  and not has_function_privilege('anon', 'public.apply_order_fees(public.orders, integer, integer, text)', 'execute'),
  'internal helpers are not callable by clients'
);

select pg_temp.as_user('10000000-0000-0000-0000-000000001005');
set local role authenticated;
select is(pg_temp.err($$select set_order_status(pg_temp.oid('cod'), 'packing')$$), 'forbidden', 'outsider (no staff profile): forbidden');
reset role;
select pg_temp.as_user('10000000-0000-0000-0000-000000001004');
set local role authenticated;
select is(pg_temp.err($$select set_order_status(pg_temp.oid('cod'), 'packing')$$), 'forbidden', 'deactivated staff: forbidden');
reset role;

-- ---------------------------------------------------------------------------
-- set_order_status as staff
-- ---------------------------------------------------------------------------
select pg_temp.as_user('10000000-0000-0000-0000-000000001003');
set local role authenticated;
select is(pg_temp.err($$select set_order_status(gen_random_uuid(), 'packing')$$), 'not_found', 'unknown order: not_found');
select is(pg_temp.err($$select set_order_status(pg_temp.oid('courier'), 'delivered')$$),
  'conflict {"reason":"transition"}', 'illegal transition: conflict');
select is(pg_temp.err($$select set_order_status(pg_temp.oid('quote'), 'quote_ready')$$),
  'conflict {"reason":"use_send_quote"}', 'quote_ready only through send_quote');
select is(pg_temp.err($$select set_order_status(pg_temp.oid('bank'), 'payment_confirmed')$$),
  'conflict {"reason":"use_review_payment"}', 'slip decisions only through review_payment');
select is(pg_temp.err($$select set_order_status(pg_temp.oid('reload'), 'payment_review')$$),
  'conflict {"reason":"needs_slip"}', 'payment_review only by a customer slip');
select is(pg_temp.err($$select set_order_status(pg_temp.oid('reload'), 'expired')$$),
  'forbidden', 'expiry is system-only');
select is(pg_temp.err($$select set_order_status(pg_temp.oid('courier'), 'awaiting_payment')$$),
  'conflict {"reason":"payment"}', 'cannot ask for payment while the courier fee is pending');
select is(pg_temp.err($$select set_order_status(pg_temp.oid('printing'), 'cancelled', 'Customer changed mind')$$),
  'forbidden', 'staff cannot cancel once printing started');
select is(pg_temp.err($$select set_order_status(pg_temp.oid('cancel'), 'cancelled', 'Out of ink')$$),
  'forbidden', 'staff cannot cancel while packing');
select is(pg_temp.err($$select set_order_status(pg_temp.oid('qdecline'), 'declined', '  ')$$),
  'validation {"field":"note"}', 'decline needs a reason');
select is(pg_temp.err($$select set_order_status(pg_temp.oid('printing'), 'packing', null, 'Prompt')$$),
  'validation {"field":"dispatch"}', 'courier details only when dispatching');
select lives_ok($$select set_order_status(pg_temp.oid('qdecline'), 'declined', 'We cannot print on wood')$$,
  'staff declines a quote request');
select lives_ok($$
  select set_order_status(pg_temp.oid('cod'), 'packing');
  select set_order_status(pg_temp.oid('cod'), 'dispatched', null, ' Prompt Xpress ', 'PX-123');
  select set_order_status(pg_temp.oid('cod'), 'delivered');
  select set_order_status(pg_temp.oid('cod'), 'completed');
$$, 'staff walks a COD order to completed');
reset role;

select is(
  (select array[o.status::text, q.status, e.note, e.actor_id::text]
   from orders o join quotes q on q.order_id = o.id
   join order_events e on e.order_id = o.id and e.to_status = 'declined'
   where o.id = pg_temp.oid('qdecline')),
  array['declined', 'declined', 'We cannot print on wood', '20000000-0000-0000-0000-000000001003'],
  'declined: order and quote declined, event keeps the reason and the staff member'
);
select is(
  (select array[status::text, courier_name, tracking_number, expires_at::text] from orders where id = pg_temp.oid('cod')),
  array['completed', 'Prompt Xpress', 'PX-123', null],
  'COD order completed with trimmed courier details'
);
select is(
  (select array[status::text, reviewed_by::text] from payments where order_id = pg_temp.oid('cod')),
  array['confirmed', '20000000-0000-0000-0000-000000001003'],
  'COD payment confirmed by whoever completed the order'
);
select is(pg_temp.mails('cod', 'dispatched'), 1, 'dispatched email queued');
select is(
  (select diff from pg_temp.audit('order.status', pg_temp.oid('cod')) where diff ->> 'to' = 'dispatched'),
  jsonb_build_object('code', (select code from orders where id = pg_temp.oid('cod')), 'from', 'packing',
    'to', 'dispatched', 'courier_name', 'Prompt Xpress', 'tracking_number', 'PX-123'),
  'status change audited'
);

-- Manager may cancel late; stock comes back.
select pg_temp.as_user('10000000-0000-0000-0000-000000001002');
set local role authenticated;
select lives_ok($$select set_order_status(pg_temp.oid('printing'), 'cancelled', 'Customer changed mind')$$,
  'manager cancels after printing started');
select lives_ok($$select set_order_status(pg_temp.oid('cancel'), 'cancelled', 'Customer changed mind')$$,
  'manager cancels while packing');
reset role;
select is((select stock_qty from products where id = '00000000-0000-0000-0000-00000000ae01'), 10,
  'cancelled shop order returned its stock');

-- ---------------------------------------------------------------------------
-- Fees: set_courier_fee (any staff) and set_order_fees (owner/manager)
-- ---------------------------------------------------------------------------
select pg_temp.as_user('10000000-0000-0000-0000-000000001003');
set local role authenticated;
select is(pg_temp.err($$select set_courier_fee(pg_temp.oid('courier'), -1)$$),
  'validation {"field":"delivery_fee_cents"}', 'courier fee cannot be negative');
select lives_ok($$select set_courier_fee(pg_temp.oid('courier'), 40000)$$, 'staff sets the pending courier fee');
select is(pg_temp.err($$select set_courier_fee(pg_temp.oid('courier'), 30000)$$),
  'conflict {"reason":"not_pending"}', 'courier fee can be set only once by staff');
select is(pg_temp.err($$select set_order_fees(pg_temp.oid('courier'), 30000, 0, 'Lighter parcel')$$),
  'forbidden', 'staff cannot change fees');
reset role;
select is(
  (select array[o.status::text, o.delivery_fee_cents::text, o.total_cents::text, o.delivery_fee_pending::text,
                (o.expires_at = now() + interval '3 days')::text, p.amount_cents::text]
   from orders o join payments p on p.order_id = o.id where o.id = pg_temp.oid('courier')),
  array['awaiting_payment', '40000', '50000', 'false', 'true', '50000'],
  'courier fee: total and payment updated, released for payment with a 3-day expiry'
);

select pg_temp.as_user('10000000-0000-0000-0000-000000001002');
set local role authenticated;
select is(pg_temp.err($$select set_order_fees(pg_temp.oid('courier'), 30000, 0, ' ')$$),
  'validation {"field":"reason"}', 'fee change needs a reason');
select is(pg_temp.err($$select set_order_fees(pg_temp.oid('courier'), 30000, 5000, 'x')$$),
  'validation {"field":"cod_fee_cents"}', 'COD charge only on COD local delivery');
select is(pg_temp.err($$select set_order_fees(pg_temp.oid('bank'), 0, 0, 'x')$$),
  'conflict {"reason":"status"}', 'fees locked once a slip is under review');
select lives_ok($$select set_order_fees(pg_temp.oid('courier'), 30000, 0, 'Lighter parcel')$$,
  'manager lowers a courier fee');
select lives_ok($$select set_order_fees(pg_temp.oid('codfee'), 15000, 0, 'Regular customer')$$,
  'manager waives a COD charge');
reset role;
select is(
  (select array[o.total_cents::text, o.fee_note, p.amount_cents::text, o.status::text]
   from orders o join payments p on p.order_id = o.id where o.id = pg_temp.oid('courier')),
  array['40000', 'Lighter parcel', '40000', 'awaiting_payment'],
  'fee change: total, note and payment amount'
);
select is(
  (select diff -> 'total_cents' from pg_temp.audit('order.fees', pg_temp.oid('courier'))),
  '{"from": 50000, "to": 40000}'::jsonb, 'fee change audited with old and new totals'
);
select is((select total_cents from orders where id = pg_temp.oid('codfee')), 25000, 'COD charge waived');

-- ---------------------------------------------------------------------------
-- review_payment
-- ---------------------------------------------------------------------------
select pg_temp.as_user('10000000-0000-0000-0000-000000001003');
set local role authenticated;
select is(pg_temp.err($$select review_payment((select id from payments where order_id = pg_temp.oid('reject')), false, '')$$),
  'validation {"field":"reason"}', 'rejecting needs a reason');
select is(pg_temp.err($$select review_payment(gen_random_uuid(), true)$$), 'not_found', 'unknown payment: not_found');
select lives_ok($$select review_payment((select id from payments where order_id = pg_temp.oid('bank')), true)$$,
  'staff confirms a slip');
select is(pg_temp.err($$select review_payment((select id from payments where order_id = pg_temp.oid('bank')), true)$$),
  'conflict {"reason":"status"}', 'a slip is reviewed once');
select lives_ok($$select review_payment((select id from payments where order_id = pg_temp.oid('reject')), false, 'Amount does not match')$$,
  'staff rejects a slip');
reset role;
select is(
  (select array[o.status::text, p.status::text, p.reviewed_by::text, pg_temp.mails('bank', 'payment_confirmed')::text]
   from orders o join payments p on p.order_id = o.id where o.id = pg_temp.oid('bank')),
  array['payment_confirmed', 'confirmed', '20000000-0000-0000-0000-000000001003', '1'],
  'confirmed: order payment_confirmed, payment reviewed, email queued'
);
select is(
  (select array[o.status::text, p.status::text, p.reject_reason, (o.expires_at is not null)::text,
                pg_temp.mails('reject', 'slip_rejected')::text]
   from orders o join payments p on p.order_id = o.id where o.id = pg_temp.oid('reject')),
  array['awaiting_payment', 'rejected', 'Amount does not match', 'true', '1'],
  'rejected: back to awaiting_payment with the reason, expiry and email'
);

-- ---------------------------------------------------------------------------
-- send_quote
-- ---------------------------------------------------------------------------
select pg_temp.as_user('10000000-0000-0000-0000-000000001003');
set local role authenticated;
select is(pg_temp.err($$select send_quote(pg_temp.oid('quote'), '[]')$$),
  'validation {"field":"lines"}', 'a quote needs lines');
select is(pg_temp.err($$select send_quote(pg_temp.oid('quote'), '[{"label": "Cards", "amount_cents": -5}]')$$),
  'validation {"field":"lines"}', 'line amounts are whole positive cents');
select is(pg_temp.err($$select send_quote(pg_temp.oid('quote'), '[{"label": "Cards", "amount_cents": 500}]', now() - interval '1 hour')$$),
  'validation {"field":"valid_until"}', 'validity must be in the future');
select is(pg_temp.err($$select send_quote(pg_temp.oid('quote'), '[{"label": "Cards", "amount_cents": 500}]', null, 30000)$$),
  'validation {"field":"delivery_fee_cents"}', 'pickup quotes have no delivery fee');
select is(pg_temp.err($$select send_quote(pg_temp.oid('bank'), '[{"label": "Cards", "amount_cents": 500}]')$$),
  'not_found', 'only quote orders');
select is(pg_temp.err($$select send_quote(pg_temp.oid('qdecline'), '[{"label": "Cards", "amount_cents": 500}]')$$),
  'conflict {"reason":"status"}', 'a declined quote cannot be sent');
select lives_ok($$
  select send_quote(pg_temp.oid('quote'),
    '[{"label": " 100 cards, A5 art card ", "amount_cents": 45000}, {"label": "Envelopes", "amount_cents": 5000}]');
  select send_quote(pg_temp.oid('qlocal'), '[{"label": "Banner", "amount_cents": 20000}]');
  select send_quote(pg_temp.oid('qcourier'), '[{"label": "Certificates", "amount_cents": 30000}]');
$$, 'staff sends three quotes');
reset role;
select is(
  (select array[o.status::text, o.subtotal_cents::text, o.total_cents::text, q.status,
                (q.valid_until = now() + interval '7 days')::text,
                (select string_agg(l.label || '=' || l.amount_cents, ', ' order by l.sort) from quote_lines l where l.quote_id = q.id)]
   from orders o join quotes q on q.order_id = o.id where o.id = pg_temp.oid('quote')),
  array['quote_ready', '50000', '50000', 'sent', 'true', '100 cards, A5 art card=45000, Envelopes=5000'],
  'sent: quote_ready, totals, 7-day validity, trimmed lines in order'
);
select is(
  (select array[e.actor_type, e.actor_id::text, pg_temp.mails('quote', 'quote_ready')::text]
   from order_events e where e.order_id = pg_temp.oid('quote') and e.to_status = 'quote_ready'),
  array['staff', '20000000-0000-0000-0000-000000001003', '1'],
  'sent by the staff member; quote email queued'
);
select is(
  (select array[o.delivery_fee_cents, o.total_cents] from orders o where o.id = pg_temp.oid('qlocal')),
  array[15000, 35000], 'local delivery quote uses the area fee'
);
select is(
  (select array[o.delivery_fee_pending::text, o.total_cents::text] from orders o where o.id = pg_temp.oid('qcourier')),
  array['true', '30000'], 'courier quote keeps the fee to be confirmed'
);

-- Revise / extend: lines replaced, no second transition, audited as a revision.
select pg_temp.as_user('10000000-0000-0000-0000-000000001003');
set local role authenticated;
select lives_ok($$select send_quote(pg_temp.oid('quote'), '[{"label": "Cards, revised", "amount_cents": 60000}]',
  now() + interval '14 days')$$, 'staff revises and extends a sent quote');
reset role;
select is(
  (select array[o.status::text, o.total_cents::text, (q.valid_until = now() + interval '14 days')::text,
                (select count(*) from quote_lines l where l.quote_id = q.id)::text,
                (select count(*) from order_events e where e.order_id = o.id and e.to_status = 'quote_ready')::text,
                (select count(*) from pg_temp.audit('quote.revise', q.id))::text]
   from orders o join quotes q on q.order_id = o.id where o.id = pg_temp.oid('quote')),
  array['quote_ready', '60000', 'true', '1', '1', '1'],
  'revised: new total and validity, old lines gone, one quote_ready event, audited'
);

-- ---------------------------------------------------------------------------
-- merge_customers
-- ---------------------------------------------------------------------------
select pg_temp.as_user('10000000-0000-0000-0000-000000001003');
set local role authenticated;
select is(pg_temp.err($$select merge_customers('00000000-0000-0000-0000-00000000ac11', '00000000-0000-0000-0000-00000000ac12')$$),
  'forbidden', 'staff cannot merge customers');
reset role;
select pg_temp.as_user('10000000-0000-0000-0000-000000001002');
set local role authenticated;
select is(pg_temp.err($$select merge_customers('00000000-0000-0000-0000-00000000ac11', '00000000-0000-0000-0000-00000000ac11')$$),
  'validation {"field":"merge_id"}', 'cannot merge a customer into itself');
select is(
  (select merge_customers('00000000-0000-0000-0000-00000000ac11', '00000000-0000-0000-0000-00000000ac12')),
  '{"id": "00000000-0000-0000-0000-00000000ac11", "orders_moved": 1}'::jsonb,
  'manager merges two customers'
);
reset role;
select is(
  (select array[orders_count, completed_orders_count, cancelled_orders_count, lifetime_spend_cents::int, largest_order_cents]
   from customers where id = '00000000-0000-0000-0000-00000000ac11'),
  array[5, 2, 1, 80000, 50000], 'merged counters are added up'
);
select is(
  (select array[name, email, whatsapp_phone, array_to_string(tags, ','), first_order_at::date::text]
   from customers where id = '00000000-0000-0000-0000-00000000ac11'),
  array['T10 Kumari', 'k@example.com', '+94771100002', 'school,vip', '2025-12-01'],
  'kept customer: own name, missing email filled, second phone kept for WhatsApp, tags unioned'
);
select ok(
  not exists (select 1 from customers where id = '00000000-0000-0000-0000-00000000ac12')
  and (select customer_id from orders where id = pg_temp.oid('m2')) = '00000000-0000-0000-0000-00000000ac11'
  and (select customer_id from customer_notes where body = 'T10 note') = '00000000-0000-0000-0000-00000000ac11'
  and exists (select 1 from pg_temp.audit('customer.merge', '00000000-0000-0000-0000-00000000ac11')),
  'merged row removed, its orders and notes moved, audited'
);

select * from finish();
rollback;
