-- S6.1: server-side pricing (Plan §8.4, §8.4a, §8.5, §8.5a), place_order (§8.6, §9) and stock return.
--
-- Errors are raised with errcode P0001 and the ActionResult code as the message
-- (validation | out_of_stock | invalid_coupon | forbidden | conflict), so the server action
-- maps them without parsing driver text. `detail` carries a small JSON hint (field or ids).

-- ---------------------------------------------------------------------------
-- Offer scope for shop products
-- ---------------------------------------------------------------------------
-- True when at least one inclusion target covers the product and no exclusion does.
-- A category target also covers that category's children (as the shop filter does).
create or replace function public.offer_covers_product(p_offer_id uuid, p_product_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  with prod as (
    select p.id::text as id, p.kind::text as kind, p.category_id::text as category_id,
           c.parent_id::text as parent_id
    from public.products p
    join public.categories c on c.id = p.category_id
    where p.id = p_product_id
  ),
  hits as (
    select t.is_exclusion
    from public.offer_targets t, prod
    where t.offer_id = p_offer_id
      and (
        t.target_type in ('all', 'all_products')
        or (t.target_type = 'product_kind' and t.target_ref = prod.kind)
        or (t.target_type = 'category' and lower(t.target_ref) in (prod.category_id, prod.parent_id))
        or (t.target_type = 'product' and lower(t.target_ref) = prod.id)
      )
  )
  select coalesce(bool_or(not is_exclusion), false) and not coalesce(bool_or(is_exclusion), false)
  from hits;
$$;

-- ---------------------------------------------------------------------------
-- Pricing
-- ---------------------------------------------------------------------------
-- The single source of truth for a shop cart's totals. Prices, stock, offers, coupons,
-- delivery and COD fees all come from the database; p_items only carries product ids and
-- quantities (any other keys, such as a price, are ignored).
--
-- p_items: [{"product_id": uuid, "qty": 1..99}], 1..50 entries; duplicates are merged.
-- p_fulfilment / p_payment_method may be null while the customer has not chosen yet (cart).
-- p_phone (E.164) enables the coupon per-phone check.
--
-- Returns { lines, unavailable_product_ids, subtotal_cents, discount_cents, delivery_fee_cents,
-- delivery_fee_pending, cod_fee_cents, total_cents, offer, coupon, free_delivery, cod_fee_waived }.
-- coupon.status: applied | better_offer_applied | invalid | used_up | limit_reached | not_eligible.
create or replace function public.compute_order_pricing(
  p_items jsonb,
  p_fulfilment public.fulfilment default null,
  p_delivery_area_id uuid default null,
  p_payment_method public.payment_method default null,
  p_coupon_code text default null,
  p_phone text default null,
  p_now timestamptz default now()
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uuid constant text := '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$';
  v_settings public.shop_settings;
  v_area public.delivery_areas;
  v_lines jsonb;
  v_unavailable jsonb;
  v_subtotal integer;
  v_over_limit boolean;
  v_offer public.offers;
  v_match integer;
  v_amount integer;
  -- best automatic discount
  v_auto_offer public.offers;
  v_auto_amount integer := 0;
  -- coupon
  v_code text := nullif(upper(btrim(coalesce(p_coupon_code, ''))), '');
  v_coupon public.coupons;
  v_coupon_offer public.offers;
  v_coupon_status text;
  v_coupon_amount integer := 0;
  -- result
  v_discount_offer public.offers;
  v_discount integer := 0;
  v_discount_via_coupon boolean := false;
  v_free_source text;
  v_free_offer public.offers;
  v_delivery_fee integer := 0;
  v_fee_pending boolean := false;
  v_cod_fee integer := 0;
  v_cod_waived text;
begin
  -- Items
  if jsonb_typeof(p_items) is distinct from 'array'
     or jsonb_array_length(p_items) not between 1 and 50
     or exists (
       select 1 from jsonb_array_elements(p_items) e
       where jsonb_typeof(e) <> 'object'
          or coalesce(e ->> 'product_id', '') !~ v_uuid
          or jsonb_typeof(e -> 'qty') is distinct from 'number'
          or (e ->> 'qty') !~ '^[1-9][0-9]?$'
     ) then
    raise exception 'validation' using errcode = 'P0001', detail = '{"field":"items"}';
  end if;

  with items as (
    select (e ->> 'product_id')::uuid as product_id, sum((e ->> 'qty')::int) as qty, min(n) as pos
    from jsonb_array_elements(p_items) with ordinality as t (e, n)
    group by 1
  )
  select
    coalesce(jsonb_agg(jsonb_build_object(
      'product_id', p.id,
      'name', p.name,
      'unit_price_cents', p.price_cents,
      'qty', i.qty,
      'line_total_cents', p.price_cents * i.qty,
      'stock_qty', p.stock_qty,
      'in_stock', p.stock_qty is null or p.stock_qty >= i.qty
    ) order by i.pos) filter (where p.id is not null), '[]'::jsonb),
    coalesce(jsonb_agg(i.product_id order by i.pos) filter (where p.id is null), '[]'::jsonb),
    coalesce(sum(p.price_cents * i.qty), 0)::int,
    bool_or(i.qty > 99)
  into v_lines, v_unavailable, v_subtotal, v_over_limit
  from items i
  left join public.products p on p.id = i.product_id and p.is_published;
  -- Duplicate lines are merged, so the merged quantity is capped again.
  if v_over_limit then
    raise exception 'validation' using errcode = 'P0001', detail = '{"field":"items"}';
  end if;

  -- Fulfilment, area and payment matrix (§8.4)
  if p_fulfilment = 'courier' and p_payment_method = 'cod' then
    raise exception 'validation' using errcode = 'P0001', detail = '{"field":"payment_method"}';
  end if;
  if p_fulfilment in ('local_delivery', 'courier') and p_delivery_area_id is not null then
    select * into v_area from public.delivery_areas where id = p_delivery_area_id and is_active;
    if not found or v_area.local_delivery <> (p_fulfilment = 'local_delivery') then
      raise exception 'validation' using errcode = 'P0001', detail = '{"field":"delivery_area_id"}';
    end if;
  elsif p_fulfilment = 'local_delivery' then
    raise exception 'validation' using errcode = 'P0001', detail = '{"field":"delivery_area_id"}';
  end if;
  if p_fulfilment = 'local_delivery' and p_payment_method = 'cod' and not v_area.cod_allowed then
    raise exception 'validation' using errcode = 'P0001', detail = '{"field":"payment_method"}';
  end if;

  select * into v_settings from public.shop_settings limit 1;

  -- Best automatic discount: single best offer, never stacked (§8.5a).
  for v_offer in
    select o.* from public.offers o
    where o.is_active and o.auto_apply and o.kind in ('percent', 'fixed')
      and o.starts_at <= p_now and (o.ends_at is null or o.ends_at > p_now)
    order by o.id
  loop
    select coalesce(sum((l ->> 'line_total_cents')::int), 0) into v_match
    from jsonb_array_elements(v_lines) l
    where public.offer_covers_product(v_offer.id, (l ->> 'product_id')::uuid);
    continue when v_match = 0 or v_match < coalesce(v_offer.min_subtotal_cents, 0);

    v_amount := case v_offer.kind
      when 'percent' then least(v_match * v_offer.value / 100, coalesce(v_offer.max_discount_cents, v_match))
      else least(v_offer.value, v_match)
    end;
    if v_amount > v_auto_amount then
      v_auto_amount := v_amount;
      v_auto_offer := v_offer;
    end if;
  end loop;

  v_discount := v_auto_amount;
  v_discount_offer := v_auto_offer;

  -- Coupon
  if v_code is not null then
    select * into v_coupon from public.coupons where code = v_code;
    if found then
      select * into v_coupon_offer from public.offers where id = v_coupon.offer_id;
    end if;

    if v_coupon.id is null or not v_coupon.is_active or not v_coupon_offer.is_active
       or v_coupon_offer.starts_at > p_now
       or (v_coupon_offer.ends_at is not null and v_coupon_offer.ends_at <= p_now) then
      v_coupon_status := 'invalid';
    elsif v_coupon.max_uses is not null and v_coupon.used_count >= v_coupon.max_uses then
      v_coupon_status := 'used_up';
    elsif v_coupon.per_phone_limit is not null and p_phone is not null and (
      select count(*) from public.coupon_redemptions r
      where r.coupon_id = v_coupon.id and r.phone = p_phone
    ) >= v_coupon.per_phone_limit then
      v_coupon_status := 'limit_reached';
    else
      select coalesce(sum((l ->> 'line_total_cents')::int), 0) into v_match
      from jsonb_array_elements(v_lines) l
      where public.offer_covers_product(v_coupon_offer.id, (l ->> 'product_id')::uuid);

      if v_match = 0 or v_match < coalesce(v_coupon_offer.min_subtotal_cents, 0) then
        v_coupon_status := 'not_eligible';
      elsif v_coupon_offer.kind = 'free_delivery' then
        v_coupon_status := 'pending_free_delivery'; -- resolved with the free delivery rules below
      else
        v_coupon_amount := case v_coupon_offer.kind
          when 'percent' then least(v_match * v_coupon_offer.value / 100,
                                    coalesce(v_coupon_offer.max_discount_cents, v_match))
          else least(v_coupon_offer.value, v_match)
        end;
        if v_coupon_amount > v_auto_amount then
          v_coupon_status := 'applied';
          v_discount := v_coupon_amount;
          v_discount_offer := v_coupon_offer;
          v_discount_via_coupon := true;
        else
          v_coupon_status := 'better_offer_applied';
        end if;
      end if;
    end if;
  end if;

  -- Free delivery (§8.4a): global switch, then automatic offers, then a free-delivery coupon.
  -- A discount offer with stackable_with_free_delivery = false blocks offer-based free delivery;
  -- the shop-wide switch still applies.
  if p_fulfilment in ('local_delivery', 'courier') and coalesce(v_area.free_delivery_eligible, true) then
    if v_settings.free_delivery_enabled
       and (v_settings.free_delivery_starts_at is null or v_settings.free_delivery_starts_at <= p_now)
       and (v_settings.free_delivery_ends_at is null or v_settings.free_delivery_ends_at > p_now)
       and v_subtotal - v_discount >= coalesce(v_settings.free_delivery_min_subtotal_cents, 0)
       and p_fulfilment = any (v_settings.free_delivery_fulfilment) then
      v_free_source := 'global';
    elsif v_discount_offer.id is null or v_discount_offer.stackable_with_free_delivery then
      for v_offer in
        select o.* from public.offers o
        where o.is_active and o.auto_apply and o.kind = 'free_delivery'
          and o.starts_at <= p_now and (o.ends_at is null or o.ends_at > p_now)
        order by o.id
      loop
        select coalesce(sum((l ->> 'line_total_cents')::int), 0) into v_match
        from jsonb_array_elements(v_lines) l
        where public.offer_covers_product(v_offer.id, (l ->> 'product_id')::uuid);
        if v_match > 0 and v_match >= coalesce(v_offer.min_subtotal_cents, 0) then
          v_free_source := 'offer';
          v_free_offer := v_offer;
          exit;
        end if;
      end loop;
    end if;

    if v_coupon_status = 'pending_free_delivery' then
      if v_free_source is not null then
        v_coupon_status := 'better_offer_applied';
      elsif v_discount_offer.id is not null and not v_discount_offer.stackable_with_free_delivery then
        v_coupon_status := 'not_eligible';
      else
        v_coupon_status := 'applied';
        v_free_source := 'coupon';
        v_free_offer := v_coupon_offer;
      end if;
    end if;
  elsif v_coupon_status = 'pending_free_delivery' then
    -- Pickup cannot use free delivery; before a choice (cart) the coupon is shown as valid.
    v_coupon_status := case when p_fulfilment is null then 'applied' else 'not_eligible' end;
  end if;

  -- Delivery fee (§8.4)
  if p_fulfilment = 'local_delivery' then
    v_delivery_fee := case when v_free_source is null then v_area.fee_cents else 0 end;
  elsif p_fulfilment = 'courier' then
    v_fee_pending := v_free_source is null; -- staff confirm the courier fee
  end if;

  -- COD handling charge: only COD + local delivery (§8.4a)
  if p_payment_method = 'cod' and p_fulfilment = 'local_delivery' and v_settings.cod_fee_enabled then
    v_cod_fee := coalesce(v_area.cod_fee_cents, v_settings.cod_fee_cents);
    if v_settings.cod_fee_waive_above_cents is not null
       and v_subtotal - v_discount >= v_settings.cod_fee_waive_above_cents then
      v_cod_waived := 'threshold';
    elsif v_free_source is not null and v_settings.cod_fee_waived_with_free_delivery then
      v_cod_waived := 'free_delivery';
    end if;
    if v_cod_waived is not null or v_cod_fee = 0 then
      v_cod_fee := 0;
    end if;
  end if;

  return jsonb_build_object(
    'lines', v_lines,
    'unavailable_product_ids', v_unavailable,
    'subtotal_cents', v_subtotal,
    'discount_cents', v_discount,
    'delivery_fee_cents', v_delivery_fee,
    'delivery_fee_pending', v_fee_pending,
    'cod_fee_cents', v_cod_fee,
    'total_cents', v_subtotal - v_discount + v_delivery_fee + v_cod_fee,
    'offer', case when v_discount_offer.id is not null then jsonb_build_object(
      'id', v_discount_offer.id, 'title', v_discount_offer.title, 'kind', v_discount_offer.kind,
      'value', v_discount_offer.value, 'via_coupon', v_discount_via_coupon
    ) end,
    'coupon', case when v_code is not null then jsonb_build_object(
      'code', v_code, 'status', v_coupon_status,
      'coupon_id', case when v_coupon_status = 'applied' then v_coupon.id end
    ) end,
    'free_delivery', case when v_free_source is not null then jsonb_build_object(
      'source', v_free_source, 'offer_id', v_free_offer.id, 'title', v_free_offer.title,
      'banner', case when v_free_source = 'global' then v_settings.free_delivery_banner end
    ) end,
    'cod_fee_waived', v_cod_waived
  );
end;
$$;

-- Display-only totals for the cart and checkout (previewTotals action). place_order recomputes.
create or replace function public.preview_totals(
  p_items jsonb,
  p_fulfilment public.fulfilment default null,
  p_delivery_area_id uuid default null,
  p_payment_method public.payment_method default null,
  p_coupon_code text default null,
  p_phone text default null
)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select public.compute_order_pricing(
    p_items, p_fulfilment, p_delivery_area_id, p_payment_method, p_coupon_code,
    case when p_phone ~ '^\+[1-9][0-9]{7,14}$' then p_phone end
  );
$$;

-- ---------------------------------------------------------------------------
-- place_order (§9): one transaction, server-authoritative
-- ---------------------------------------------------------------------------
-- Returns { order_id, code, status, payment_method, fulfilment, subtotal_cents, discount_cents,
-- delivery_fee_cents, delivery_fee_pending, cod_fee_cents, total_cents, replayed }.
-- Replaying an idempotency key returns the first response with replayed = true.
create or replace function public.place_order(
  p_idempotency_key text,
  p_name text,
  p_phone text,
  p_items jsonb,
  p_fulfilment public.fulfilment,
  p_payment_method public.payment_method,
  p_email text default null,
  p_address jsonb default null,
  p_delivery_area_id uuid default null,
  p_coupon_code text default null,
  p_notes text default null,
  p_marketing_opt_in boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := btrim(coalesce(p_name, ''));
  v_email text := nullif(lower(btrim(coalesce(p_email, ''))), '');
  v_notes text := nullif(btrim(coalesce(p_notes, '')), '');
  v_area_id uuid := case when p_fulfilment = 'pickup' then null else p_delivery_area_id end;
  v_existing public.idempotency_keys;
  v_pricing jsonb;
  v_short jsonb;
  v_coupon public.coupons;
  v_customer_id uuid;
  v_order public.orders;
  v_status public.order_status;
  v_response jsonb;
begin
  -- Input (the server action validates first; this is the last line of defence)
  if coalesce(length(p_idempotency_key), 0) not between 8 and 100 then
    raise exception 'validation' using errcode = 'P0001', detail = '{"field":"idempotency_key"}';
  elsif length(v_name) not between 2 and 80 then
    raise exception 'validation' using errcode = 'P0001', detail = '{"field":"name"}';
  elsif coalesce(p_phone, '') !~ '^\+[1-9][0-9]{7,14}$' then
    raise exception 'validation' using errcode = 'P0001', detail = '{"field":"phone"}';
  elsif v_email is not null and (v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(v_email) > 254) then
    raise exception 'validation' using errcode = 'P0001', detail = '{"field":"email"}';
  elsif p_fulfilment is null then
    raise exception 'validation' using errcode = 'P0001', detail = '{"field":"fulfilment"}';
  elsif p_payment_method is null then
    raise exception 'validation' using errcode = 'P0001', detail = '{"field":"payment_method"}';
  elsif p_fulfilment <> 'pickup' and (
    jsonb_typeof(p_address) is distinct from 'object' or p_address = '{}'::jsonb
    or length(p_address::text) > 2000
  ) then
    raise exception 'validation' using errcode = 'P0001', detail = '{"field":"address"}';
  elsif length(v_notes) > 1000 then
    raise exception 'validation' using errcode = 'P0001', detail = '{"field":"notes"}';
  end if;

  -- Idempotency: one transaction per key at a time; a replay returns the stored response.
  perform pg_advisory_xact_lock(hashtextextended('idempotency:' || p_idempotency_key, 0));
  select * into v_existing from public.idempotency_keys where key = p_idempotency_key;
  if found then
    if v_existing.scope <> 'place_order' or v_existing.response is null then
      raise exception 'conflict' using errcode = 'P0001';
    end if;
    return v_existing.response || '{"replayed": true}'::jsonb;
  end if;

  -- Blocked numbers get the generic "forbidden" message (§6.1).
  if exists (select 1 from public.customers where phone_e164 = p_phone and is_blocked) then
    raise exception 'forbidden' using errcode = 'P0001';
  end if;

  -- Lock the cart's product rows (in id order, so concurrent orders cannot deadlock)
  -- before reading prices and stock.
  perform 1 from public.products
  where id in (
    select (e ->> 'product_id')::uuid from jsonb_array_elements(p_items) e
    where jsonb_typeof(e) = 'object'
      and coalesce(e ->> 'product_id', '') ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
  )
  order by id
  for update;

  v_pricing := public.compute_order_pricing(
    p_items, p_fulfilment, v_area_id, p_payment_method, p_coupon_code, p_phone
  );

  select jsonb_agg(l -> 'product_id') into v_short
  from jsonb_array_elements(v_pricing -> 'lines') l
  where not (l ->> 'in_stock')::boolean;
  if jsonb_array_length(v_pricing -> 'unavailable_product_ids') > 0 or v_short is not null then
    raise exception 'out_of_stock' using errcode = 'P0001', detail = jsonb_build_object(
      'unavailable', v_pricing -> 'unavailable_product_ids',
      'short', coalesce(v_short, '[]'::jsonb)
    )::text;
  end if;

  -- A coupon the customer typed must still be valid; a better automatic offer is fine.
  if v_pricing -> 'coupon' is not null
     and v_pricing #>> '{coupon,status}' not in ('applied', 'better_offer_applied') then
    raise exception 'invalid_coupon' using errcode = 'P0001',
      detail = jsonb_build_object('status', v_pricing #>> '{coupon,status}')::text;
  end if;

  -- Redeem under a row lock so simultaneous orders cannot overspend max_uses / per_phone_limit.
  if v_pricing #>> '{coupon,status}' = 'applied' then
    select * into v_coupon from public.coupons
    where id = (v_pricing #>> '{coupon,coupon_id}')::uuid
    for update;
    if (v_coupon.max_uses is not null and v_coupon.used_count >= v_coupon.max_uses)
       or (v_coupon.per_phone_limit is not null and (
         select count(*) from public.coupon_redemptions
         where coupon_id = v_coupon.id and phone = p_phone
       ) >= v_coupon.per_phone_limit) then
      raise exception 'invalid_coupon' using errcode = 'P0001', detail = '{"status":"used_up"}';
    end if;
  end if;

  -- Customer list (§8.12): identity is the E.164 phone; latest name/email win.
  -- Unticking the opt-in on a later order does not revoke an earlier consent.
  insert into public.customers (phone_e164, name, email, marketing_opt_in)
  values (p_phone, v_name, v_email, coalesce(p_marketing_opt_in, false))
  on conflict (phone_e164) do update
    set name = excluded.name,
        email = coalesce(excluded.email, public.customers.email),
        marketing_opt_in = public.customers.marketing_opt_in or excluded.marketing_opt_in
  returning id into v_customer_id;

  insert into public.orders (
    kind, customer_id, phone, name, email, fulfilment, address, delivery_area_id,
    subtotal_cents, discount_cents, delivery_fee_cents, delivery_fee_pending, cod_fee_cents, total_cents,
    pricing_snapshot, coupon_id, payment_method, idempotency_key, notes
  ) values (
    'shop', v_customer_id, p_phone, v_name, v_email, p_fulfilment,
    case when p_fulfilment = 'pickup' then null else p_address end, v_area_id,
    (v_pricing ->> 'subtotal_cents')::int, (v_pricing ->> 'discount_cents')::int,
    (v_pricing ->> 'delivery_fee_cents')::int, (v_pricing ->> 'delivery_fee_pending')::boolean,
    (v_pricing ->> 'cod_fee_cents')::int, (v_pricing ->> 'total_cents')::int,
    v_pricing - 'lines' - 'unavailable_product_ids', v_coupon.id, p_payment_method,
    p_idempotency_key, v_notes
  )
  returning * into v_order;

  insert into public.order_items (order_id, product_id, name, unit_price_cents, qty, line_total_cents)
  select v_order.id, (l ->> 'product_id')::uuid, l ->> 'name', (l ->> 'unit_price_cents')::int,
         (l ->> 'qty')::int, (l ->> 'line_total_cents')::int
  from jsonb_array_elements(v_pricing -> 'lines') l;

  update public.products p
  set stock_qty = p.stock_qty - (l ->> 'qty')::int
  from jsonb_array_elements(v_pricing -> 'lines') l
  where p.id = (l ->> 'product_id')::uuid and p.stock_qty is not null;

  if v_coupon.id is not null then
    update public.coupons set used_count = used_count + 1 where id = v_coupon.id;
    insert into public.coupon_redemptions (coupon_id, order_id, phone)
    values (v_coupon.id, v_order.id, p_phone);
  end if;

  insert into public.payments (order_id, method, amount_cents)
  values (v_order.id, p_payment_method, v_order.total_cents);

  -- Next status (§8.2): COD is confirmed at once; bank transfer waits for payment, except a
  -- courier order whose fee staff must confirm first (it stays `received`).
  v_status := case
    when p_payment_method = 'cod' then 'confirmed'
    when v_order.delivery_fee_pending then 'received'
    else 'awaiting_payment'
  end;
  if v_status <> 'received' then
    perform public.transition_order(v_order.id, v_status, 'system');
  end if;
  if v_status = 'awaiting_payment' then
    update public.orders
    set expires_at = now() + make_interval(days => (
      select unpaid_expiry_days from public.shop_settings limit 1
    ))
    where id = v_order.id;
  end if;

  if v_email is not null then
    insert into public.notification_outbox (order_id, template, payload)
    values (v_order.id, 'order_received', jsonb_build_object('code', v_order.code));
  end if;

  v_response := jsonb_build_object(
    'order_id', v_order.id,
    'code', v_order.code,
    'status', v_status,
    'payment_method', p_payment_method,
    'fulfilment', p_fulfilment,
    'subtotal_cents', v_order.subtotal_cents,
    'discount_cents', v_order.discount_cents,
    'delivery_fee_cents', v_order.delivery_fee_cents,
    'delivery_fee_pending', v_order.delivery_fee_pending,
    'cod_fee_cents', v_order.cod_fee_cents,
    'total_cents', v_order.total_cents,
    'product_ids', (select coalesce(jsonb_agg(l -> 'product_id'), '[]'::jsonb)
                    from jsonb_array_elements(v_pricing -> 'lines') l),
    'replayed', false
  );
  insert into public.idempotency_keys (key, scope, response)
  values (p_idempotency_key, 'place_order', v_response);

  return v_response;
end;
$$;

-- ---------------------------------------------------------------------------
-- Stock return (§8.6)
-- ---------------------------------------------------------------------------
-- A shop order that becomes cancelled or expired puts its counted stock back.
create or replace function public.orders_return_stock()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.products p
  set stock_qty = p.stock_qty + i.qty
  from (
    select product_id, sum(qty)::int as qty
    from public.order_items
    where order_id = new.id and product_id is not null
    group by product_id
  ) i
  where p.id = i.product_id and p.stock_qty is not null;
  return null;
end;
$$;

create trigger orders_return_stock after update of status on public.orders
  for each row
  when (
    new.kind = 'shop'
    and new.status in ('cancelled', 'expired')
    and old.status not in ('cancelled', 'expired')
  )
  execute function public.orders_return_stock();

-- ---------------------------------------------------------------------------
-- Privileges: server-only (service role after Turnstile, rate limit and zod)
-- ---------------------------------------------------------------------------
revoke all on function public.offer_covers_product(uuid, uuid) from public, anon, authenticated;
revoke all on function public.compute_order_pricing(
  jsonb, public.fulfilment, uuid, public.payment_method, text, text, timestamptz
) from public, anon, authenticated;
revoke all on function public.preview_totals(
  jsonb, public.fulfilment, uuid, public.payment_method, text, text
) from public, anon, authenticated;
revoke all on function public.place_order(
  text, text, text, jsonb, public.fulfilment, public.payment_method, text, jsonb, uuid, text, text, boolean
) from public, anon, authenticated;
revoke all on function public.orders_return_stock() from public, anon, authenticated;

grant execute on function public.preview_totals(
  jsonb, public.fulfilment, uuid, public.payment_method, text, text
) to service_role;
grant execute on function public.place_order(
  text, text, text, jsonb, public.fulfilment, public.payment_method, text, jsonb, uuid, text, text, boolean
) to service_role;
