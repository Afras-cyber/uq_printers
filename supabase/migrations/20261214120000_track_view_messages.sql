-- S8.2: the track pages. /track checks phone + code once (track_order); afterwards the
-- signed `up_order_{code}` cookie is the proof, so /track/[code] reads the same projection by
-- code (order_view). Customers can also write to the shop (customer_message, "Ask for changes").

-- ---------------------------------------------------------------------------
-- order_view(code): the customer's projection (moved out of track_order, plus cod_available)
-- ---------------------------------------------------------------------------
-- Call only after the server has verified the order cookie. Never returns ids, phone, email,
-- address, idempotency key, notes or the pricing snapshot.
create or replace function public.order_view(p_code text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_order public.orders;
begin
  select * into v_order from public.orders where code = upper(btrim(coalesce(p_code, '')));
  if not found then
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
                       and v_order.payment_method = 'bank_transfer',
    -- Accepting a quote: COD only for pickup or a local area that allows it (§8.4).
    'cod_available', coalesce(v_order.fulfilment = 'pickup' or (
      v_order.fulfilment = 'local_delivery'
      and (select a.cod_allowed from public.delivery_areas a where a.id = v_order.delivery_area_id)
    ), false)
  );
end;
$$;

-- Same contract as S8.1: unknown code, wrong phone and a non-E.164 phone are all `not_found`.
create or replace function public.track_order(p_phone text, p_code text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if coalesce(p_phone, '') !~ '^\+[1-9][0-9]{7,14}$' or not exists (
    select 1 from public.orders
    where code = upper(btrim(coalesce(p_code, ''))) and phone = p_phone
  ) then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  return public.order_view(p_code);
end;
$$;

-- ---------------------------------------------------------------------------
-- customer_message(code, body): a note to the shop ("Ask for changes", questions)
-- ---------------------------------------------------------------------------
-- Not on closed orders. Returns { at }.
create or replace function public.customer_message(p_code text, p_body text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders;
  v_body text := btrim(coalesce(p_body, ''));
  v_at timestamptz;
begin
  select * into v_order from public.orders where code = upper(btrim(coalesce(p_code, '')));
  if not found then
    raise exception 'not_found' using errcode = 'P0001';
  elsif length(v_body) not between 1 and 1000 then
    raise exception 'validation' using errcode = 'P0001', detail = '{"field":"body"}';
  elsif v_order.status in ('completed', 'cancelled', 'declined', 'expired') then
    raise exception 'conflict' using errcode = 'P0001', detail = '{"reason":"status"}';
  end if;

  insert into public.order_messages (order_id, from_staff, body)
  values (v_order.id, false, v_body)
  returning created_at into v_at;
  return jsonb_build_object('at', v_at);
end;
$$;

revoke all on function public.order_view(text) from public, anon, authenticated;
revoke all on function public.customer_message(text, text) from public, anon, authenticated;
grant execute on function public.order_view(text) to service_role;
grant execute on function public.customer_message(text, text) to service_role;
