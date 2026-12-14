-- S8.1: the customer side of an order (Plan §7 "Order access without accounts", §8.2, §9).
-- track_order checks phone + code and returns a safe projection; the other three run after the
-- server action has verified the signed `up_order_{code}` cookie. All are security definer,
-- search_path = '', service_role only; errors are P0001 with the ActionResult code.

-- ---------------------------------------------------------------------------
-- Shared: what a customer may do next
-- ---------------------------------------------------------------------------
create or replace function public.customer_can(p_order public.orders, p_to public.order_status)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.order_transitions t
    where t.kind = p_order.kind and t.from_status = p_order.status and t.to_status = p_to
      and t.customer_allowed
  );
$$;

-- A sent quote the customer can still accept (not past valid_until).
create or replace function public.quote_open(p_order_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.quotes q
    where q.order_id = p_order_id and q.status = 'sent'
      and (q.valid_until is null or q.valid_until > now())
  );
$$;

-- ---------------------------------------------------------------------------
-- track_order(phone, code): the customer's view of one order
-- ---------------------------------------------------------------------------
-- Unknown code and wrong phone raise the same `not_found`, so the response never reveals
-- whether a code exists (Plan §7 threat model). Never returns staff ids, internal event notes,
-- customer ids, idempotency keys, file paths or the pricing snapshot.
create or replace function public.track_order(p_phone text, p_code text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_order public.orders;
begin
  select * into v_order from public.orders
  where code = upper(btrim(coalesce(p_code, ''))) and phone = p_phone;
  if not found or coalesce(p_phone, '') !~ '^\+[1-9][0-9]{7,14}$' then
    raise exception 'not_found' using errcode = 'P0001';
  end if;

  return jsonb_build_object(
    'code', v_order.code,
    'kind', v_order.kind,
    'status', v_order.status,
    'name', v_order.name,
    'placed_at', v_order.placed_at,
    'expires_at', v_order.expires_at,
    'fulfilment', v_order.fulfilment,
    'payment_method', v_order.payment_method,
    'area_name', (select a.name from public.delivery_areas a where a.id = v_order.delivery_area_id),
    'subtotal_cents', v_order.subtotal_cents,
    'discount_cents', v_order.discount_cents,
    'delivery_fee_cents', v_order.delivery_fee_cents,
    'delivery_fee_pending', v_order.delivery_fee_pending,
    'cod_fee_cents', v_order.cod_fee_cents,
    'total_cents', v_order.total_cents,
    'courier_name', v_order.courier_name,
    'tracking_number', v_order.tracking_number,
    'reload', case when v_order.kind = 'reload' then jsonb_build_object(
      'provider', v_order.reload_provider, 'phone', v_order.reload_phone
    ) end,
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'name', i.name, 'qty', i.qty, 'unit_price_cents', i.unit_price_cents,
        'line_total_cents', i.line_total_cents
      ) order by i.created_at, i.name)
      from public.order_items i where i.order_id = v_order.id
    ), '[]'::jsonb),
    'quote', (
      select jsonb_build_object(
        'service_slug', q.service_slug,
        'service_name', s.name,
        'design_title', d.title,
        'spec', q.spec,
        'status', q.status,
        'valid_until', q.valid_until,
        'sent_at', q.sent_at,
        -- Lines are only meaningful once the shop has sent the quote.
        'lines', case when q.status in ('sent', 'accepted', 'expired') then coalesce((
          select jsonb_agg(jsonb_build_object('label', l.label, 'amount_cents', l.amount_cents)
                           order by l.sort, l.created_at)
          from public.quote_lines l where l.quote_id = q.id
        ), '[]'::jsonb) else '[]'::jsonb end
      )
      from public.quotes q
      join public.services s on s.slug = q.service_slug
      left join public.gallery_designs d on d.id = q.design_id
      where q.order_id = v_order.id
    ),
    'payment', (
      select jsonb_build_object('status', p.status, 'reject_reason', p.reject_reason, 'amount_cents', p.amount_cents)
      from public.payments p where p.order_id = v_order.id
      order by p.created_at desc limit 1
    ),
    -- Timeline: status and time only (event notes can be internal).
    'events', coalesce((
      select jsonb_agg(jsonb_build_object('status', e.to_status, 'at', e.created_at)
                       order by e.created_at, e.id)
      from public.order_events e where e.order_id = v_order.id
    ), '[]'::jsonb),
    'messages', coalesce((
      select jsonb_agg(jsonb_build_object('from_staff', m.from_staff, 'body', m.body, 'at', m.created_at)
                       order by m.created_at)
      from public.order_messages m where m.order_id = v_order.id
    ), '[]'::jsonb),
    'can_cancel', public.customer_can(v_order, 'cancelled'),
    'can_accept', v_order.kind = 'quote' and public.customer_can(v_order, 'quote_accepted')
                  and public.quote_open(v_order.id),
    'can_upload_slip', public.customer_can(v_order, 'payment_review')
                       and v_order.payment_method = 'bank_transfer'
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- customer_quote_action(code, 'accept' | 'decline', payment_method?)
-- ---------------------------------------------------------------------------
-- Accept: quote must be sent and not past valid_until; payment follows the §8.4 matrix
-- (COD only for pickup or a local area with cod_allowed). The COD charge is worked out with
-- the same settings as shop orders; then quote_accepted → awaiting_payment (bank, with an
-- expiry) or confirmed (COD). A bank-transfer quote whose courier fee is still pending stays
-- quote_accepted until staff set the fee.
-- Decline: the customer's "no" is a cancel (only the shop may use `declined`); the quote row
-- is marked declined.
-- Returns { code, status }.
create or replace function public.customer_quote_action(
  p_code text,
  p_action text,
  p_payment_method public.payment_method default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders;
  v_quote public.quotes;
  v_area public.delivery_areas;
  v_settings public.shop_settings;
  v_cod_fee integer := 0;
begin
  select * into v_order from public.orders where code = p_code for update;
  if not found or v_order.kind <> 'quote' then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  select * into v_quote from public.quotes where order_id = v_order.id for update;

  if p_action = 'decline' then
    if not public.customer_can(v_order, 'cancelled') or v_order.status not in ('received', 'quote_ready') then
      raise exception 'conflict' using errcode = 'P0001', detail = '{"reason":"status"}';
    end if;
    update public.quotes set status = 'declined', updated_at = now() where id = v_quote.id;
    perform public.transition_order(v_order.id, 'cancelled', 'customer', null, 'Declined by the customer');
    return jsonb_build_object('code', v_order.code, 'status', 'cancelled');
  elsif p_action <> 'accept' then
    raise exception 'validation' using errcode = 'P0001', detail = '{"field":"action"}';
  end if;

  if not public.customer_can(v_order, 'quote_accepted') then
    raise exception 'conflict' using errcode = 'P0001', detail = '{"reason":"status"}';
  elsif not public.quote_open(v_order.id) then
    raise exception 'conflict' using errcode = 'P0001', detail = '{"reason":"expired"}';
  elsif p_payment_method is null then
    raise exception 'validation' using errcode = 'P0001', detail = '{"field":"payment_method"}';
  end if;

  select * into v_area from public.delivery_areas where id = v_order.delivery_area_id;
  if p_payment_method = 'cod' and not (
    v_order.fulfilment = 'pickup' or (v_order.fulfilment = 'local_delivery' and v_area.cod_allowed)
  ) then
    raise exception 'validation' using errcode = 'P0001', detail = '{"field":"payment_method"}';
  end if;

  -- COD handling charge (§8.4a), same rules as compute_order_pricing.
  select * into v_settings from public.shop_settings limit 1;
  if p_payment_method = 'cod' and v_order.fulfilment = 'local_delivery' and v_settings.cod_fee_enabled then
    v_cod_fee := coalesce(v_area.cod_fee_cents, v_settings.cod_fee_cents);
    if (v_settings.cod_fee_waive_above_cents is not null
        and v_order.subtotal_cents - v_order.discount_cents >= v_settings.cod_fee_waive_above_cents)
       or (v_settings.cod_fee_waived_with_free_delivery
           and v_order.pricing_snapshot -> 'free_delivery' is not null
           and v_order.pricing_snapshot -> 'free_delivery' <> 'null'::jsonb) then
      v_cod_fee := 0;
    end if;
  end if;

  update public.orders
  set payment_method = p_payment_method,
      cod_fee_cents = v_cod_fee,
      total_cents = subtotal_cents - discount_cents + delivery_fee_cents + v_cod_fee
  where id = v_order.id
  returning * into v_order;
  update public.quotes set status = 'accepted', accepted_at = now(), updated_at = now()
  where id = v_quote.id;
  insert into public.payments (order_id, method, amount_cents)
  values (v_order.id, p_payment_method, v_order.total_cents);

  perform public.transition_order(v_order.id, 'quote_accepted', 'customer');
  if p_payment_method = 'cod' then
    perform public.transition_order(v_order.id, 'confirmed', 'system');
  elsif not v_order.delivery_fee_pending then
    perform public.transition_order(v_order.id, 'awaiting_payment', 'system');
    update public.orders
    set expires_at = now() + make_interval(days => v_settings.unpaid_expiry_days)
    where id = v_order.id;
  end if;

  select * into v_order from public.orders where id = v_order.id;
  return jsonb_build_object('code', v_order.code, 'status', v_order.status);
end;
$$;

-- ---------------------------------------------------------------------------
-- attach_slip(code, order_file_id): bank-transfer slip → payment_review
-- ---------------------------------------------------------------------------
-- The server action first moves the uploaded slip into `orders/<order_id>/` with
-- attachUploads(…, 'slip') (S7.1), which writes the order_files row passed here. A slip after
-- a rejection replaces the old one on the latest payment row.
-- Returns { code, status }.
create or replace function public.attach_slip(p_code text, p_order_file_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders;
  v_payment_id uuid;
begin
  select * into v_order from public.orders where code = p_code for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0001';
  elsif v_order.payment_method is distinct from 'bank_transfer'
     or not public.customer_can(v_order, 'payment_review') then
    raise exception 'conflict' using errcode = 'P0001', detail = '{"reason":"status"}';
  elsif not exists (
    select 1 from public.order_files f
    where f.id = p_order_file_id and f.order_id = v_order.id and f.kind = 'slip'
  ) then
    raise exception 'validation' using errcode = 'P0001', detail = '{"field":"file"}';
  end if;

  select id into v_payment_id from public.payments
  where order_id = v_order.id order by created_at desc limit 1 for update;
  if v_payment_id is null then
    insert into public.payments (order_id, method, amount_cents, status, slip_file_id)
    values (v_order.id, 'bank_transfer', v_order.total_cents, 'slip_uploaded', p_order_file_id);
  else
    update public.payments
    set status = 'slip_uploaded', slip_file_id = p_order_file_id, reject_reason = null,
        amount_cents = v_order.total_cents, updated_at = now()
    where id = v_payment_id;
  end if;

  perform public.transition_order(v_order.id, 'payment_review', 'customer');
  -- Staff are now waiting on the shop side; the unpaid-expiry clock stops.
  update public.orders set expires_at = null where id = v_order.id;
  return jsonb_build_object('code', v_order.code, 'status', 'payment_review');
end;
$$;

-- ---------------------------------------------------------------------------
-- customer_cancel(code, reason?)
-- ---------------------------------------------------------------------------
-- Only where order_transitions allows the customer (§8.2: before payment is confirmed and
-- before work starts). Shop orders get their stock back through orders_return_stock; a quote
-- that was sent is marked declined.
-- Returns { code, status }.
create or replace function public.customer_cancel(p_code text, p_reason text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  select * into v_order from public.orders where code = p_code for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0001';
  elsif length(v_reason) > 500 then
    raise exception 'validation' using errcode = 'P0001', detail = '{"field":"reason"}';
  elsif not public.customer_can(v_order, 'cancelled') then
    raise exception 'conflict' using errcode = 'P0001', detail = '{"reason":"status"}';
  end if;

  if v_order.kind = 'quote' then
    update public.quotes set status = 'declined', updated_at = now()
    where order_id = v_order.id and status in ('pending', 'sent');
  end if;
  perform public.transition_order(
    v_order.id, 'cancelled', 'customer', null, coalesce(v_reason, 'Cancelled by the customer')
  );
  update public.orders set expires_at = null where id = v_order.id;
  return jsonb_build_object('code', v_order.code, 'status', 'cancelled');
end;
$$;

revoke all on function public.customer_can(public.orders, public.order_status) from public, anon, authenticated;
revoke all on function public.quote_open(uuid) from public, anon, authenticated;
revoke all on function public.track_order(text, text) from public, anon, authenticated;
revoke all on function public.customer_quote_action(text, text, public.payment_method)
  from public, anon, authenticated;
revoke all on function public.attach_slip(text, uuid) from public, anon, authenticated;
revoke all on function public.customer_cancel(text, text) from public, anon, authenticated;
grant execute on function public.track_order(text, text) to service_role;
grant execute on function public.customer_quote_action(text, text, public.payment_method) to service_role;
grant execute on function public.attach_slip(text, uuid) to service_role;
grant execute on function public.customer_cancel(text, text) to service_role;
