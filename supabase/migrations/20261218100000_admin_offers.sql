-- S11.2: admin offer editing (Plan §8.5, §8.5a, §9 `upsertOffer`, §11.3a).
--
-- An offer and its targets must be written in one transaction (the deferred
-- `offers_require_target` trigger rejects an offer without an inclusion target), and the
-- browser client cannot open a transaction, so the admin screens save through these RPCs.
-- They run as the signed-in staff member: `require_staff('manager')` checks the role, and the
-- S9.1 audit trigger on offers / offer_targets / coupons records every change, so no extra
-- write_audit call is needed. Errors are P0001 with the ActionResult code as the message
-- (validation | not_found | conflict | forbidden) and a JSON `detail` naming the field.

-- ---------------------------------------------------------------------------
-- save_offer
-- ---------------------------------------------------------------------------
-- p_id: null creates, an id updates.
-- p_offer: { title, kind, value, starts_at, ends_at?, show_banner, banner_text?,
--            min_subtotal_cents?, max_discount_cents?, stackable_with_free_delivery,
--            auto_apply, is_active }
-- p_targets: [{ target_type, target_ref?, is_exclusion }], 1..50, replaced as a whole.
-- p_coupon: { code, max_uses?, per_phone_limit? }; required when auto_apply is false. The
--   admin manages one coupon per offer: it is created or updated in place. When an offer
--   switches to automatic its coupons are switched off (kept: redemptions reference them).
create or replace function public.save_offer(
  p_id uuid,
  p_offer jsonb,
  p_targets jsonb,
  p_coupon jsonb default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_staff public.staff_profiles := public.require_staff('manager');
  v_id uuid := p_id;
  v_target jsonb;
  v_type public.offer_target_type;
  v_ref text;
  v_auto boolean := coalesce((p_offer ->> 'auto_apply')::boolean, true);
  v_code text;
  v_coupon_id uuid;
begin
  if v_staff.id is null then
    raise exception 'forbidden' using errcode = 'P0001';
  end if;
  if p_offer is null or jsonb_typeof(p_offer) <> 'object'
     or length(btrim(coalesce(p_offer ->> 'title', ''))) not between 1 and 120 then
    raise exception 'validation' using errcode = 'P0001', detail = '{"field":"title"}';
  end if;
  if p_targets is null or jsonb_typeof(p_targets) <> 'array'
     or jsonb_array_length(p_targets) not between 1 and 50 then
    raise exception 'validation' using errcode = 'P0001', detail = '{"field":"targets"}';
  end if;

  -- Every target names something that exists (services by slug, the rest by id).
  for v_target in select * from jsonb_array_elements(p_targets) loop
    begin
      v_type := (v_target ->> 'target_type')::public.offer_target_type;
    exception when invalid_text_representation then
      raise exception 'validation' using errcode = 'P0001', detail = '{"field":"targets"}';
    end;
    v_ref := nullif(btrim(coalesce(v_target ->> 'target_ref', '')), '');
    if (v_type in ('all', 'all_services', 'all_products')) <> (v_ref is null)
       or (v_type = 'service' and not exists (select 1 from public.services where slug = v_ref))
       or (v_type = 'product_kind' and v_ref not in ('stationery', 'school_book', 'story_book', 'past_paper'))
       or (v_type in ('category', 'product', 'design')
           and v_ref !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$')
       or (v_type = 'category' and not exists (select 1 from public.categories where id::text = v_ref))
       or (v_type = 'product' and not exists (select 1 from public.products where id::text = v_ref))
       or (v_type = 'design' and not exists (select 1 from public.gallery_designs where id::text = v_ref))
    then
      raise exception 'validation' using errcode = 'P0001',
        detail = jsonb_build_object('field', 'targets', 'target_type', v_type, 'target_ref', v_ref)::text;
    end if;
  end loop;

  if not v_auto then
    v_code := upper(btrim(coalesce(p_coupon ->> 'code', '')));
    if v_code !~ '^[A-Z0-9_-]{3,32}$' then
      raise exception 'validation' using errcode = 'P0001', detail = '{"field":"code"}';
    end if;
  end if;

  begin
    if v_id is null then
      insert into public.offers (
        title, kind, value, starts_at, ends_at, show_banner, banner_text, min_subtotal_cents,
        max_discount_cents, stackable_with_free_delivery, auto_apply, is_active
      ) values (
        btrim(p_offer ->> 'title'),
        (p_offer ->> 'kind')::public.offer_kind,
        coalesce((p_offer ->> 'value')::integer, 0),
        (p_offer ->> 'starts_at')::timestamptz,
        (p_offer ->> 'ends_at')::timestamptz,
        coalesce((p_offer ->> 'show_banner')::boolean, false),
        nullif(btrim(coalesce(p_offer ->> 'banner_text', '')), ''),
        (p_offer ->> 'min_subtotal_cents')::integer,
        (p_offer ->> 'max_discount_cents')::integer,
        coalesce((p_offer ->> 'stackable_with_free_delivery')::boolean, true),
        v_auto,
        coalesce((p_offer ->> 'is_active')::boolean, true)
      )
      returning id into v_id;
    else
      update public.offers set
        title = btrim(p_offer ->> 'title'),
        kind = (p_offer ->> 'kind')::public.offer_kind,
        value = coalesce((p_offer ->> 'value')::integer, 0),
        starts_at = (p_offer ->> 'starts_at')::timestamptz,
        ends_at = (p_offer ->> 'ends_at')::timestamptz,
        show_banner = coalesce((p_offer ->> 'show_banner')::boolean, false),
        banner_text = nullif(btrim(coalesce(p_offer ->> 'banner_text', '')), ''),
        min_subtotal_cents = (p_offer ->> 'min_subtotal_cents')::integer,
        max_discount_cents = (p_offer ->> 'max_discount_cents')::integer,
        stackable_with_free_delivery = coalesce((p_offer ->> 'stackable_with_free_delivery')::boolean, true),
        auto_apply = v_auto,
        is_active = coalesce((p_offer ->> 'is_active')::boolean, true)
      where id = v_id;
      if not found then
        raise exception 'not_found' using errcode = 'P0001';
      end if;
      delete from public.offer_targets where offer_id = v_id;
    end if;
  exception
    -- Table checks: value range per kind, window order, cap only for percent, banner text.
    when check_violation or not_null_violation or invalid_text_representation
      or invalid_datetime_format or numeric_value_out_of_range then
      raise exception 'validation' using errcode = 'P0001', detail = '{"field":"offer"}';
  end;

  insert into public.offer_targets (offer_id, target_type, target_ref, is_exclusion)
  select distinct v_id,
         (t ->> 'target_type')::public.offer_target_type,
         nullif(btrim(coalesce(t ->> 'target_ref', '')), ''),
         coalesce((t ->> 'is_exclusion')::boolean, false)
  from jsonb_array_elements(p_targets) t;

  if not exists (select 1 from public.offer_targets where offer_id = v_id and not is_exclusion) then
    raise exception 'validation' using errcode = 'P0001', detail = '{"field":"targets"}';
  end if;
  if exists (select 1 from public.offer_targets where offer_id = v_id and is_exclusion and target_type = 'all') then
    raise exception 'validation' using errcode = 'P0001', detail = '{"field":"targets"}';
  end if;

  if v_auto then
    update public.coupons set is_active = false where offer_id = v_id and is_active;
  else
    select id into v_coupon_id from public.coupons where offer_id = v_id order by created_at limit 1;
    begin
      if v_coupon_id is null then
        insert into public.coupons (code, offer_id, max_uses, per_phone_limit, is_active)
        values (v_code, v_id, (p_coupon ->> 'max_uses')::integer,
                (p_coupon ->> 'per_phone_limit')::integer, true);
      else
        update public.coupons set
          code = v_code,
          max_uses = (p_coupon ->> 'max_uses')::integer,
          per_phone_limit = (p_coupon ->> 'per_phone_limit')::integer,
          is_active = true
        where id = v_coupon_id;
      end if;
    exception
      when unique_violation then
        raise exception 'conflict' using errcode = 'P0001', detail = '{"field":"code"}';
      -- max_uses below the uses already made, or non-positive limits.
      when check_violation or invalid_text_representation or numeric_value_out_of_range then
        raise exception 'validation' using errcode = 'P0001', detail = '{"field":"coupon"}';
    end;
  end if;

  return v_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- delete_offer
-- ---------------------------------------------------------------------------
-- Only an offer that was never used can be deleted (orders and redemptions keep their
-- coupon). A used offer is switched off instead (`conflict`, reason `used`).
create or replace function public.delete_offer(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_staff public.staff_profiles := public.require_staff('manager');
begin
  if v_staff.id is null then
    raise exception 'forbidden' using errcode = 'P0001';
  end if;
  perform 1 from public.offers where id = p_id for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from public.coupons c
    where c.offer_id = p_id
      and (exists (select 1 from public.coupon_redemptions r where r.coupon_id = c.id)
           or exists (select 1 from public.orders o where o.coupon_id = c.id))
  ) then
    raise exception 'conflict' using errcode = 'P0001', detail = '{"reason":"used"}';
  end if;
  delete from public.coupons where offer_id = p_id;
  delete from public.offers where id = p_id;
end;
$$;

revoke all on function public.save_offer(uuid, jsonb, jsonb, jsonb) from public, anon;
revoke all on function public.delete_offer(uuid) from public, anon;
grant execute on function public.save_offer(uuid, jsonb, jsonb, jsonb) to authenticated;
grant execute on function public.delete_offer(uuid) to authenticated;
