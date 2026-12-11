-- S1.4 (Migration 9): staff helpers, privileges and the RLS policy matrix (Plan §6, §11.3, §11.3a).
-- RLS is already enabled on every table (S1.2/S1.3); this migration only adds policies.

-- ---------------------------------------------------------------------------
-- Helpers (security definer so policies can read staff_profiles without recursion)
-- ---------------------------------------------------------------------------
create or replace function public.is_staff()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from public.staff_profiles where user_id = auth.uid() and is_active)
$$;

create or replace function public.staff_role_of()
returns public.staff_role
language sql stable security definer
set search_path = ''
as $$
  select role from public.staff_profiles where user_id = auth.uid() and is_active
$$;

create or replace function public.current_staff_id()
returns uuid
language sql stable security definer
set search_path = ''
as $$
  select id from public.staff_profiles where user_id = auth.uid() and is_active
$$;

create or replace function public.has_staff_role(p_roles public.staff_role[])
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select coalesce(public.staff_role_of() = any (p_roles), false)
$$;

-- Existing functions (trigger helpers) are not callable by anon; helpers below are re-granted.
revoke execute on all functions in schema public from public, anon;
revoke all on function public.is_staff() from public, anon;
revoke all on function public.staff_role_of() from public, anon;
revoke all on function public.current_staff_id() from public, anon;
revoke all on function public.has_staff_role(public.staff_role[]) from public, anon;
grant execute on function public.is_staff() to authenticated;
grant execute on function public.staff_role_of() to authenticated;
grant execute on function public.current_staff_id() to authenticated;
grant execute on function public.has_staff_role(public.staff_role[]) to authenticated;

-- ---------------------------------------------------------------------------
-- Privileges (defence in depth on top of RLS)
-- ---------------------------------------------------------------------------
-- New objects get no anon access unless a migration grants it explicitly.
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on sequences from anon;
alter default privileges in schema public revoke execute on functions from anon;
-- PUBLIC's EXECUTE default is global, so it can only be revoked without IN SCHEMA.
alter default privileges revoke execute on functions from public;

-- TRUNCATE ignores RLS: nobody but the owner/service role may use it.
revoke truncate on all tables in schema public from anon, authenticated;

-- Tables the public site can read: select only.
revoke insert, update, delete on
  public.categories, public.products, public.product_images, public.services,
  public.gallery_designs, public.design_images, public.offers, public.offer_targets,
  public.shop_settings, public.opening_hours, public.closures, public.delivery_areas
from anon;

-- Tables the public never touches directly (server RPCs use the service role).
revoke all on
  public.design_events, public.coupons, public.coupon_redemptions, public.bank_details,
  public.staff_profiles, public.customers, public.customer_notes, public.order_transitions,
  public.orders, public.order_items, public.quotes, public.quote_lines, public.order_files,
  public.payments, public.order_events, public.order_messages,
  public.audit_log, public.rate_limits, public.idempotency_keys, public.notification_outbox
from anon;

-- ---------------------------------------------------------------------------
-- Public read policies (anon + authenticated)
-- ---------------------------------------------------------------------------
create policy categories_public_read on public.categories
  for select to anon, authenticated using (is_active);
create policy products_public_read on public.products
  for select to anon, authenticated using (is_published);
create policy product_images_public_read on public.product_images
  for select to anon, authenticated
  using (exists (select 1 from public.products p where p.id = product_id and p.is_published));
create policy services_public_read on public.services
  for select to anon, authenticated using (is_active);
create policy gallery_designs_public_read on public.gallery_designs
  for select to anon, authenticated using (is_published);
create policy design_images_public_read on public.design_images
  for select to anon, authenticated
  using (exists (select 1 from public.gallery_designs d where d.id = design_id and d.is_published));
create policy offers_public_read on public.offers
  for select to anon, authenticated
  using (is_active and starts_at <= now() and (ends_at is null or ends_at > now()));
create policy offer_targets_public_read on public.offer_targets
  for select to anon, authenticated
  using (exists (
    select 1 from public.offers o
    where o.id = offer_id and o.is_active and o.starts_at <= now() and (o.ends_at is null or o.ends_at > now())
  ));
create policy shop_settings_public_read on public.shop_settings
  for select to anon, authenticated using (true);
create policy opening_hours_public_read on public.opening_hours
  for select to anon, authenticated using (true);
create policy closures_public_read on public.closures
  for select to anon, authenticated using (true);
create policy delivery_areas_public_read on public.delivery_areas
  for select to anon, authenticated using (is_active);

-- ---------------------------------------------------------------------------
-- Staff policies
-- ---------------------------------------------------------------------------
-- Every active staff member can read these tables (including unpublished rows).
do $$
declare
  t text;
begin
  foreach t in array array[
    'categories', 'products', 'product_images', 'services', 'gallery_designs', 'design_images',
    'design_events', 'offers', 'offer_targets', 'coupons', 'coupon_redemptions',
    'opening_hours', 'closures', 'delivery_areas', 'bank_details', 'staff_profiles',
    'customers', 'customer_notes', 'order_transitions', 'orders', 'order_items', 'quotes',
    'quote_lines', 'order_files', 'payments', 'order_events', 'order_messages'
  ] loop
    execute format(
      'create policy %I on public.%I for select to authenticated using ((select public.is_staff()))',
      t || '_staff_read', t
    );
  end loop;

  -- Owner and manager create, edit and delete catalogue, offers and shop-hours data (§11.3).
  foreach t in array array[
    'categories', 'products', 'product_images', 'services', 'gallery_designs', 'design_images',
    'offers', 'offer_targets', 'coupons', 'opening_hours', 'closures', 'delivery_areas'
  ] loop
    execute format(
      'create policy %I on public.%I for insert to authenticated
         with check ((select public.has_staff_role(''{owner,manager}''::public.staff_role[])))',
      t || '_manager_insert', t
    );
    execute format(
      'create policy %I on public.%I for update to authenticated
         using ((select public.has_staff_role(''{owner,manager}''::public.staff_role[])))
         with check ((select public.has_staff_role(''{owner,manager}''::public.staff_role[])))',
      t || '_manager_update', t
    );
    execute format(
      'create policy %I on public.%I for delete to authenticated
         using ((select public.has_staff_role(''{owner,manager}''::public.staff_role[])))',
      t || '_manager_delete', t
    );
  end loop;
end;
$$;

-- shop_settings: single row, updated by owner/manager; owner-only fields guarded below.
create policy shop_settings_manager_update on public.shop_settings
  for update to authenticated
  using ((select public.has_staff_role('{owner,manager}'::public.staff_role[])))
  with check ((select public.has_staff_role('{owner,manager}'::public.staff_role[])));

-- bank_details: owner only writes.
create policy bank_details_owner_insert on public.bank_details
  for insert to authenticated
  with check ((select public.has_staff_role('{owner}'::public.staff_role[])));
create policy bank_details_owner_update on public.bank_details
  for update to authenticated
  using ((select public.has_staff_role('{owner}'::public.staff_role[])))
  with check ((select public.has_staff_role('{owner}'::public.staff_role[])));

-- staff_profiles: owner manages staff.
create policy staff_profiles_owner_insert on public.staff_profiles
  for insert to authenticated
  with check ((select public.has_staff_role('{owner}'::public.staff_role[])));
create policy staff_profiles_owner_update on public.staff_profiles
  for update to authenticated
  using ((select public.has_staff_role('{owner}'::public.staff_role[])))
  with check ((select public.has_staff_role('{owner}'::public.staff_role[])));
create policy staff_profiles_owner_delete on public.staff_profiles
  for delete to authenticated
  using ((select public.has_staff_role('{owner}'::public.staff_role[])));

-- customers: owner/manager edit tags, block (§11.3a). Rows are created by RPCs only.
create policy customers_manager_update on public.customers
  for update to authenticated
  using ((select public.has_staff_role('{owner,manager}'::public.staff_role[])))
  with check ((select public.has_staff_role('{owner,manager}'::public.staff_role[])));

-- customer_notes / order_messages: any staff member writes as themselves.
create policy customer_notes_staff_insert on public.customer_notes
  for insert to authenticated
  with check ((select public.is_staff()) and staff_id = (select public.current_staff_id()));
create policy order_messages_staff_insert on public.order_messages
  for insert to authenticated
  with check (
    (select public.is_staff()) and from_staff and staff_id = (select public.current_staff_id())
  );

-- audit_log: owner and manager read.
create policy audit_log_manager_read on public.audit_log
  for select to authenticated
  using ((select public.has_staff_role('{owner,manager}'::public.staff_role[])));

-- Orders and their children: staff read only; every change goes through RPCs (S6–S10).
-- rate_limits, idempotency_keys, notification_outbox: no policies (service role only).

-- ---------------------------------------------------------------------------
-- Owner-only shop_settings fields (RLS cannot restrict columns)
-- ---------------------------------------------------------------------------
create or replace function public.guard_shop_settings_owner_fields()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- auth.uid() is null for the service role and migrations; only end-user sessions are checked.
  if auth.uid() is not null
     and public.staff_role_of() is distinct from 'owner'
     and (new.shop_name, new.phone, new.whatsapp_number, new.email, new.address,
          new.reload_providers, new.reload_min_cents, new.reload_max_cents,
          new.quote_valid_days, new.unpaid_expiry_days, new.customer_retention_years)
         is distinct from
         (old.shop_name, old.phone, old.whatsapp_number, old.email, old.address,
          old.reload_providers, old.reload_min_cents, old.reload_max_cents,
          old.quote_valid_days, old.unpaid_expiry_days, old.customer_retention_years)
  then
    raise exception 'only the owner can change shop info, reload limits and retention settings'
      using errcode = 'insufficient_privilege';
  end if;
  return new;
end;
$$;

create trigger shop_settings_guard_owner_fields before update on public.shop_settings
  for each row execute function public.guard_shop_settings_owner_fields();
