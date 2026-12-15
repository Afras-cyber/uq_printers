-- S7.2: submit_quote and place_reload (Plan §8.1, §8.7, §9). Same conventions as place_order:
-- security definer, search_path = '', service_role only, errors are P0001 with the
-- ActionResult code as the message, idempotency key replay returns the stored response.

-- ---------------------------------------------------------------------------
-- Shared helpers (same rules as place_order, which keeps its own inline copy)
-- ---------------------------------------------------------------------------
create or replace function public.upsert_customer(
  p_phone text,
  p_name text,
  p_email text,
  p_marketing_opt_in boolean
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  -- Latest name/email win; a later unticked box never revokes an earlier opt-in.
  insert into public.customers (phone_e164, name, email, marketing_opt_in)
  values (p_phone, p_name, p_email, coalesce(p_marketing_opt_in, false))
  on conflict (phone_e164) do update
    set name = excluded.name,
        email = coalesce(excluded.email, public.customers.email),
        marketing_opt_in = public.customers.marketing_opt_in or excluded.marketing_opt_in
  returning id into v_id;
  return v_id;
end;
$$;

-- Common contact checks for the public order RPCs.
create or replace function public.validate_order_contact(
  p_idempotency_key text,
  p_name text,
  p_phone text,
  p_email text,
  p_notes text
)
returns void
language plpgsql
immutable
set search_path = ''
as $$
begin
  if coalesce(length(p_idempotency_key), 0) not between 8 and 100 then
    raise exception 'validation' using errcode = 'P0001', detail = '{"field":"idempotency_key"}';
  elsif coalesce(length(p_name), 0) not between 2 and 80 then
    raise exception 'validation' using errcode = 'P0001', detail = '{"field":"name"}';
  elsif coalesce(p_phone, '') !~ '^\+[1-9][0-9]{7,14}$' then
    raise exception 'validation' using errcode = 'P0001', detail = '{"field":"phone"}';
  elsif p_email is not null and (p_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(p_email) > 254) then
    raise exception 'validation' using errcode = 'P0001', detail = '{"field":"email"}';
  elsif length(p_notes) > 1000 then
    raise exception 'validation' using errcode = 'P0001', detail = '{"field":"notes"}';
  end if;
end;
$$;

-- Idempotency (one transaction per key): the stored response, or null to go ahead.
create or replace function public.idempotent_replay(p_key text, p_scope text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_existing public.idempotency_keys;
begin
  perform pg_advisory_xact_lock(hashtextextended('idempotency:' || p_key, 0));
  select * into v_existing from public.idempotency_keys where key = p_key;
  if not found then
    return null;
  elsif v_existing.scope <> p_scope or v_existing.response is null then
    raise exception 'conflict' using errcode = 'P0001';
  end if;
  return v_existing.response || '{"replayed": true}'::jsonb;
end;
$$;

-- ---------------------------------------------------------------------------
-- submit_quote (§8.7): a priced-later request for a printing service
-- ---------------------------------------------------------------------------
-- p_files: up to 5 upload ids issued by createUploadUrl (`print/<uuid>.<ext>` objects in
-- the private `incoming` bucket). They are checked here; the server action then moves them to
-- `orders/<order_id>/` and writes order_files (S7.1 attachUploads), so a row never points at a
-- file that is not there.
-- Returns { order_id, code, status, service_slug, file_ids, replayed }.
create or replace function public.submit_quote(
  p_idempotency_key text,
  p_name text,
  p_phone text,
  p_service_slug text,
  p_spec jsonb,
  p_email text default null,
  p_files text[] default '{}',
  p_design_id uuid default null,
  p_fulfilment public.fulfilment default 'pickup',
  p_address jsonb default null,
  p_delivery_area_id uuid default null,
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
  v_files text[] := coalesce(p_files, '{}');
  v_area public.delivery_areas;
  v_replay jsonb;
  v_customer_id uuid;
  v_order public.orders;
  v_response jsonb;
begin
  perform public.validate_order_contact(p_idempotency_key, v_name, p_phone, v_email, v_notes);

  if p_service_slug = 'mobile-reload' or not exists (
    select 1 from public.services where slug = p_service_slug and is_active
  ) then
    raise exception 'validation' using errcode = 'P0001', detail = '{"field":"service"}';
  elsif jsonb_typeof(p_spec) is distinct from 'object' or length(p_spec::text) > 4000 then
    raise exception 'validation' using errcode = 'P0001', detail = '{"field":"spec"}';
  elsif p_spec ? 'quantity' and (
    jsonb_typeof(p_spec -> 'quantity') <> 'number'
    or (p_spec ->> 'quantity') !~ '^[1-9][0-9]{0,4}$'
    or (p_spec ->> 'quantity')::int > 10000
  ) then
    raise exception 'validation' using errcode = 'P0001', detail = '{"field":"quantity"}';
  elsif cardinality(v_files) > 5
     or cardinality(v_files) <> (select count(distinct f) from unnest(v_files) f)
     or exists (
       select 1 from unnest(v_files) f
       where f !~ '^print/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(pdf|png|jpg|ai|eps|psd|cdr|xlsx|xls|csv)$'
     ) then
    raise exception 'validation' using errcode = 'P0001', detail = '{"field":"files"}';
  elsif p_design_id is not null and not exists (
    select 1 from public.gallery_designs where id = p_design_id and is_published
  ) then
    raise exception 'validation' using errcode = 'P0001', detail = '{"field":"design"}';
  end if;

  -- Fulfilment preference (payment is chosen when the customer accepts the quote).
  if p_fulfilment is null then
    raise exception 'validation' using errcode = 'P0001', detail = '{"field":"fulfilment"}';
  elsif p_fulfilment <> 'pickup' then
    if jsonb_typeof(p_address) is distinct from 'object' or p_address = '{}'::jsonb
       or length(p_address::text) > 2000 then
      raise exception 'validation' using errcode = 'P0001', detail = '{"field":"address"}';
    end if;
    select * into v_area from public.delivery_areas where id = p_delivery_area_id and is_active;
    if not found or v_area.local_delivery <> (p_fulfilment = 'local_delivery') then
      raise exception 'validation' using errcode = 'P0001', detail = '{"field":"delivery_area_id"}';
    end if;
  end if;

  v_replay := public.idempotent_replay(p_idempotency_key, 'submit_quote');
  if v_replay is not null then
    return v_replay;
  end if;

  if exists (select 1 from public.customers where phone_e164 = p_phone and is_blocked) then
    raise exception 'forbidden' using errcode = 'P0001';
  end if;

  -- Every upload must still be in `incoming` (attached files have moved to `orders`).
  if cardinality(v_files) > (
    select count(*) from storage.objects o where o.bucket_id = 'incoming' and o.name = any (v_files)
  ) then
    raise exception 'validation' using errcode = 'P0001', detail = '{"field":"files"}';
  end if;

  v_customer_id := public.upsert_customer(p_phone, v_name, v_email, p_marketing_opt_in);

  insert into public.orders (
    kind, customer_id, phone, name, email, fulfilment, address, delivery_area_id,
    idempotency_key, notes
  ) values (
    'quote', v_customer_id, p_phone, v_name, v_email, p_fulfilment,
    case when p_fulfilment = 'pickup' then null else p_address end,
    case when p_fulfilment = 'pickup' then null else v_area.id end,
    p_idempotency_key, v_notes
  )
  returning * into v_order;

  insert into public.quotes (order_id, service_slug, design_id, spec)
  values (v_order.id, p_service_slug, p_design_id, p_spec);

  -- Trending (§8.8): a quote started from a design counts 5× a view.
  if p_design_id is not null then
    perform public.record_design_event(p_design_id, 'quote');
  end if;

  if v_email is not null then
    insert into public.notification_outbox (order_id, template, payload)
    values (v_order.id, 'order_received', jsonb_build_object('code', v_order.code, 'kind', 'quote'));
  end if;

  v_response := jsonb_build_object(
    'order_id', v_order.id,
    'code', v_order.code,
    'status', v_order.status,
    'service_slug', p_service_slug,
    'file_ids', to_jsonb(v_files),
    'replayed', false
  );
  insert into public.idempotency_keys (key, scope, response)
  values (p_idempotency_key, 'submit_quote', v_response);
  return v_response;
end;
$$;

-- ---------------------------------------------------------------------------
-- place_reload (§8.1): fixed price, prepaid by bank transfer
-- ---------------------------------------------------------------------------
-- Returns { order_id, code, status, total_cents, expires_at, replayed }.
create or replace function public.place_reload(
  p_idempotency_key text,
  p_name text,
  p_phone text,
  p_provider text,
  p_reload_phone text,
  p_amount_cents integer,
  p_email text default null,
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
  v_settings public.shop_settings;
  v_replay jsonb;
  v_customer_id uuid;
  v_order public.orders;
  v_response jsonb;
begin
  perform public.validate_order_contact(p_idempotency_key, v_name, p_phone, v_email, null);
  select * into v_settings from public.shop_settings limit 1;

  if p_provider is null or not (p_provider = any (v_settings.reload_providers)) then
    raise exception 'validation' using errcode = 'P0001', detail = '{"field":"provider"}';
  elsif coalesce(p_reload_phone, '') !~ '^\+947[0-9]{8}$' then
    -- Reloads are for Sri Lankan mobile numbers only.
    raise exception 'validation' using errcode = 'P0001', detail = '{"field":"reload_phone"}';
  elsif p_amount_cents is null or p_amount_cents % 100 <> 0
     or p_amount_cents not between v_settings.reload_min_cents and v_settings.reload_max_cents then
    raise exception 'validation' using errcode = 'P0001', detail = '{"field":"amount"}';
  end if;

  v_replay := public.idempotent_replay(p_idempotency_key, 'place_reload');
  if v_replay is not null then
    return v_replay;
  end if;

  if exists (select 1 from public.customers where phone_e164 = p_phone and is_blocked) then
    raise exception 'forbidden' using errcode = 'P0001';
  end if;

  v_customer_id := public.upsert_customer(p_phone, v_name, v_email, p_marketing_opt_in);

  insert into public.orders (
    kind, customer_id, phone, name, email, subtotal_cents, total_cents, payment_method,
    reload_provider, reload_phone, idempotency_key, pricing_snapshot
  ) values (
    'reload', v_customer_id, p_phone, v_name, v_email, p_amount_cents, p_amount_cents,
    'bank_transfer', p_provider, p_reload_phone, p_idempotency_key,
    jsonb_build_object('amount_cents', p_amount_cents, 'provider', p_provider)
  )
  returning * into v_order;

  insert into public.payments (order_id, method, amount_cents)
  values (v_order.id, 'bank_transfer', p_amount_cents);

  perform public.transition_order(v_order.id, 'awaiting_payment', 'system');
  update public.orders
  set expires_at = now() + make_interval(days => v_settings.unpaid_expiry_days)
  where id = v_order.id
  returning * into v_order;

  if v_email is not null then
    insert into public.notification_outbox (order_id, template, payload)
    values (v_order.id, 'order_received', jsonb_build_object('code', v_order.code, 'kind', 'reload'));
  end if;

  v_response := jsonb_build_object(
    'order_id', v_order.id,
    'code', v_order.code,
    'status', v_order.status,
    'total_cents', v_order.total_cents,
    'expires_at', v_order.expires_at,
    'replayed', false
  );
  insert into public.idempotency_keys (key, scope, response)
  values (p_idempotency_key, 'place_reload', v_response);
  return v_response;
end;
$$;

-- Server-only RPCs: the service-role client calls them after zod, rate limit and Turnstile.
revoke all on function public.upsert_customer(text, text, text, boolean) from public, anon, authenticated;
revoke all on function public.validate_order_contact(text, text, text, text, text)
  from public, anon, authenticated;
revoke all on function public.idempotent_replay(text, text) from public, anon, authenticated;
revoke all on function public.submit_quote(
  text, text, text, text, jsonb, text, text[], uuid, public.fulfilment, jsonb, uuid, text, boolean
) from public, anon, authenticated;
revoke all on function public.place_reload(text, text, text, text, text, integer, text, boolean)
  from public, anon, authenticated;
grant execute on function public.submit_quote(
  text, text, text, text, jsonb, text, text[], uuid, public.fulfilment, jsonb, uuid, text, boolean
) to service_role;
grant execute on function public.place_reload(text, text, text, text, text, integer, text, boolean)
  to service_role;
