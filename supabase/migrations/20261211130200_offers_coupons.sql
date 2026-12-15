-- S1.2 (Migration 4): offers, offer scope targets (§6.1), coupons, redemptions.

create table public.offers (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  kind public.offer_kind not null,
  -- percent: 1..100; fixed: discount in cents; free_delivery: 0
  value integer not null default 0,
  starts_at timestamptz not null,
  ends_at timestamptz,
  show_banner boolean not null default false,
  banner_text text,
  min_subtotal_cents integer check (min_subtotal_cents is null or min_subtotal_cents >= 0),
  max_discount_cents integer check (max_discount_cents is null or max_discount_cents > 0),
  stackable_with_free_delivery boolean not null default true,
  auto_apply boolean not null default true, -- false = needs a coupon code
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at is null or ends_at > starts_at),
  check (
    (kind = 'percent' and value between 1 and 100)
    or (kind = 'fixed' and value > 0)
    or (kind = 'free_delivery' and value = 0)
  ),
  check (max_discount_cents is null or kind = 'percent'),
  check (not show_banner or banner_text is not null)
);
create index offers_active_window_idx on public.offers (starts_at, ends_at) where is_active;

create table public.offer_targets (
  id uuid primary key default gen_random_uuid(),
  offer_id uuid not null references public.offers (id) on delete cascade,
  target_type public.offer_target_type not null,
  target_ref text, -- service slug, product kind, or category/product/design id
  is_exclusion boolean not null default false,
  created_at timestamptz not null default now(),
  check (
    (target_type in ('all', 'all_services', 'all_products')) = (target_ref is null)
  ),
  check (not (is_exclusion and target_type = 'all')),
  unique nulls not distinct (offer_id, target_type, target_ref, is_exclusion)
);
create index offer_targets_offer_id_idx on public.offer_targets (offer_id);
create index offer_targets_lookup_idx on public.offer_targets (target_type, target_ref);

-- An offer must have at least one non-exclusion target. Checked at commit so the
-- offer and its targets can be inserted in either order inside one transaction.
create or replace function public.assert_offer_has_target()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_offer_ids uuid[];
  v_offer_id uuid;
begin
  if tg_table_name = 'offers' then
    v_offer_ids := array[new.id];
  elsif tg_op = 'INSERT' then
    v_offer_ids := array[new.offer_id];
  elsif tg_op = 'DELETE' then
    v_offer_ids := array[old.offer_id];
  else
    v_offer_ids := array[old.offer_id, new.offer_id];
  end if;

  foreach v_offer_id in array v_offer_ids loop
    if exists (select 1 from public.offers where id = v_offer_id)
       and not exists (
         select 1 from public.offer_targets where offer_id = v_offer_id and not is_exclusion
       ) then
      raise exception 'offer % must have at least one non-exclusion target', v_offer_id
        using errcode = 'check_violation';
    end if;
  end loop;
  return null;
end;
$$;

create constraint trigger offers_require_target
  after insert on public.offers
  deferrable initially deferred
  for each row execute function public.assert_offer_has_target();

create constraint trigger offer_targets_require_target
  after insert or update or delete on public.offer_targets
  deferrable initially deferred
  for each row execute function public.assert_offer_has_target();

create table public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code = upper(code) and code ~ '^[A-Z0-9_-]{3,32}$'),
  offer_id uuid not null references public.offers (id) on delete restrict,
  max_uses integer check (max_uses is null or max_uses > 0),
  used_count integer not null default 0 check (used_count >= 0),
  per_phone_limit integer check (per_phone_limit is null or per_phone_limit > 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (max_uses is null or used_count <= max_uses)
);
create index coupons_offer_id_idx on public.coupons (offer_id);

-- order_id gets its foreign key to orders in the S1.3 orders migration.
create table public.coupon_redemptions (
  id uuid primary key default gen_random_uuid(),
  coupon_id uuid not null references public.coupons (id) on delete restrict,
  order_id uuid not null,
  phone text not null check (phone ~ '^\+[1-9][0-9]{7,14}$'), -- E.164
  created_at timestamptz not null default now(),
  unique (coupon_id, order_id)
);
create index coupon_redemptions_coupon_phone_idx on public.coupon_redemptions (coupon_id, phone);

create trigger offers_set_updated_at before update on public.offers
  for each row execute function public.set_updated_at();
create trigger coupons_set_updated_at before update on public.coupons
  for each row execute function public.set_updated_at();

alter table public.offers enable row level security;
alter table public.offer_targets enable row level security;
alter table public.coupons enable row level security;
alter table public.coupon_redemptions enable row level security;
