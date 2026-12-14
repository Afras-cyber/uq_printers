begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

-- Start from empty seed-owned tables (restored by the final rollback).
delete from coupons;
delete from offer_targets;
delete from offers;
delete from design_events;
delete from design_images;
delete from gallery_designs;
delete from product_images;
delete from products;
delete from categories where parent_id is not null;
delete from categories;
-- Real quotes reference services (FK restrict): move them aside instead (cascades, rolled back).
update services set slug = 'pretest-' || slug, is_active = false;
delete from opening_hours;
delete from closures;
-- Orders on the shared dev DB reference real areas (FK restrict), so hide them instead.
update delivery_areas set is_active = false;
delete from bank_details;
delete from shop_settings;

select plan(39);

-- Tables exist
select has_table('public', 'categories', 'categories exists');
select has_table('public', 'products', 'products exists');
select has_table('public', 'product_images', 'product_images exists');
select has_table('public', 'services', 'services exists');
select has_table('public', 'gallery_designs', 'gallery_designs exists');
select has_table('public', 'design_images', 'design_images exists');
select has_table('public', 'design_events', 'design_events exists');
select has_table('public', 'offers', 'offers exists');
select has_table('public', 'offer_targets', 'offer_targets exists');
select has_table('public', 'coupons', 'coupons exists');
select has_table('public', 'coupon_redemptions', 'coupon_redemptions exists');

-- RLS is enabled on every public table
select is(
  (select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity),
  0,
  'RLS enabled on every public table'
);

-- Fixtures
insert into services (id, slug, name) values ('00000000-0000-0000-0000-0000000000a1', 'invitations', 'Invitations');
insert into categories (id, slug, name, kind)
  values ('00000000-0000-0000-0000-0000000000b1', 'past-papers', 'Past papers', 'past_paper');
insert into products (slug, name, category_id, kind, price_cents, subject, grade, year, is_published)
  values ('grade-5-maths-2024', 'Grade 5 Scholarship Maths 2024', '00000000-0000-0000-0000-0000000000b1',
          'past_paper', 25000, 'Mathematics', 'Grade 5', 2024, true);
insert into gallery_designs (id, slug, title, service_slug, occasions, is_published)
  values ('00000000-0000-0000-0000-0000000000c1', 'gold-floral-wedding', 'Gold floral wedding',
          'invitations', array['wedding', 'engagement'], true);

-- Catalogue constraints
select throws_ok(
  $$insert into products (slug, name, category_id, kind, price_cents)
    values ('bad-price', 'Bad', '00000000-0000-0000-0000-0000000000b1', 'stationery', -1)$$,
  '23514', null, 'negative price rejected'
);
select throws_ok(
  $$insert into products (slug, name, category_id, kind, price_cents, compare_at_cents)
    values ('bad-compare', 'Bad', '00000000-0000-0000-0000-0000000000b1', 'stationery', 500, 500)$$,
  '23514', null, 'compare_at must exceed price'
);
select throws_ok(
  $$insert into categories (slug, name, kind) values ('Bad Slug', 'Bad', 'stationery')$$,
  '23514', null, 'non kebab-case slug rejected'
);
select throws_ok(
  $$insert into products (slug, name, category_id, kind, price_cents, stock_qty)
    values ('bad-stock', 'Bad', '00000000-0000-0000-0000-0000000000b1', 'stationery', 100, -2)$$,
  '23514', null, 'negative stock rejected'
);
select ok(
  exists (select 1 from products where search @@ to_tsquery('simple', 'maths')),
  'search tsvector matches product name'
);
select ok(
  exists (select 1 from products where search @@ to_tsquery('simple', 'mathematics')),
  'search tsvector matches subject'
);

-- Gallery
select ok(
  exists (select 1 from gallery_designs where occasions && array['wedding']),
  'array overlap filter finds design'
);
insert into design_events (design_id, kind, day) values ('00000000-0000-0000-0000-0000000000c1', 'view', '2026-12-11');
select throws_ok(
  $$insert into design_events (design_id, kind, day)
    values ('00000000-0000-0000-0000-0000000000c1', 'view', '2026-12-11')$$,
  '23505', null, 'one aggregated design_events row per design/kind/day'
);
select throws_ok(
  $$insert into gallery_designs (slug, title, service_slug) values ('orphan', 'Orphan', 'no-such-service')$$,
  '23503', null, 'design must reference an existing service'
);

-- Offers
select throws_ok(
  $$insert into offers (title, kind, value, starts_at) values ('Too much', 'percent', 150, now())$$,
  '23514', null, 'percent offer above 100 rejected'
);
select throws_ok(
  $$insert into offers (title, kind, value, starts_at, max_discount_cents)
    values ('Cap on fixed', 'fixed', 500, now(), 1000)$$,
  '23514', null, 'max_discount_cents only for percent offers'
);
select throws_ok(
  $$insert into offers (title, kind, value, starts_at, ends_at)
    values ('Backwards', 'fixed', 500, now(), now() - interval '1 day')$$,
  '23514', null, 'ends_at must be after starts_at'
);
select throws_ok(
  $q$do $d$ begin
      insert into public.offers (title, kind, value, starts_at) values ('No target', 'fixed', 500, now());
      set constraints all immediate;
    end $d$ $q$,
  '23514', null, 'offer without targets rejected at commit'
);
select throws_ok(
  $q$do $d$ declare v uuid; begin
      insert into public.offers (title, kind, value, starts_at) values ('Only excl', 'fixed', 500, now())
        returning id into v;
      insert into public.offer_targets (offer_id, target_type, target_ref, is_exclusion)
        values (v, 'product_kind', 'past_paper', true);
      set constraints all immediate;
    end $d$ $q$,
  '23514', null, 'offer with only exclusion targets rejected'
);
select lives_ok(
  $q$do $d$ declare v uuid; begin
      insert into public.offers (id, title, kind, value, starts_at)
        values ('00000000-0000-0000-0000-0000000000d1', '10% off books', 'percent', 10, now())
        returning id into v;
      insert into public.offer_targets (offer_id, target_type, is_exclusion) values (v, 'all_products', false);
      insert into public.offer_targets (offer_id, target_type, target_ref, is_exclusion)
        values (v, 'product_kind', 'past_paper', true);
      set constraints all immediate;
    end $d$ $q$,
  'offer with an inclusion and an exclusion target is accepted'
);
set constraints all deferred;
select throws_ok(
  $q$do $d$ begin
      delete from public.offer_targets
        where offer_id = '00000000-0000-0000-0000-0000000000d1' and not is_exclusion;
      set constraints all immediate;
    end $d$ $q$,
  '23514', null, 'removing the last inclusion target is rejected'
);
set constraints all deferred;
select throws_ok(
  $$insert into offer_targets (offer_id, target_type, target_ref)
    values ('00000000-0000-0000-0000-0000000000d1', 'all', 'x')$$,
  '23514', null, 'target_ref must be null for all/all_services/all_products'
);
select throws_ok(
  $$insert into offer_targets (offer_id, target_type) values ('00000000-0000-0000-0000-0000000000d1', 'service')$$,
  '23514', null, 'target_ref required for service target'
);
select throws_ok(
  $$insert into offer_targets (offer_id, target_type, is_exclusion)
    values ('00000000-0000-0000-0000-0000000000d1', 'all', true)$$,
  '23514', null, 'cannot exclude "all"'
);
select throws_ok(
  $$insert into offer_targets (offer_id, target_type, is_exclusion)
    values ('00000000-0000-0000-0000-0000000000d1', 'all_products', false)$$,
  '23505', null, 'duplicate target rejected (nulls not distinct)'
);

-- Coupons
select throws_ok(
  $$insert into coupons (code, offer_id) values ('save10', '00000000-0000-0000-0000-0000000000d1')$$,
  '23514', null, 'coupon code must be upper case'
);
select lives_ok(
  $$insert into coupons (id, code, offer_id, max_uses)
    values ('00000000-0000-0000-0000-0000000000e1', 'SAVE10', '00000000-0000-0000-0000-0000000000d1', 1)$$,
  'valid coupon accepted'
);
select throws_ok(
  $$update coupons set used_count = 2 where code = 'SAVE10'$$,
  '23514', null, 'used_count cannot exceed max_uses'
);
select throws_ok(
  $$insert into coupon_redemptions (coupon_id, order_id, phone)
    values ('00000000-0000-0000-0000-0000000000e1', gen_random_uuid(), '0771234567')$$,
  '23514', null, 'redemption phone must be E.164'
);

-- updated_at trigger
insert into categories (slug, name, kind, updated_at) values ('stale', 'Stale', 'stationery', '2000-01-01');
update categories set name = 'Fresh' where slug = 'stale';
select ok(
  (select updated_at > '2000-01-02' from categories where slug = 'stale'),
  'updated_at refreshed on update'
);

-- anon reads published rows only and cannot write (S1.4 policies)
insert into products (slug, name, category_id, kind, price_cents, is_published)
  values ('draft-item', 'Draft', '00000000-0000-0000-0000-0000000000b1', 'stationery', 100, false);
set local role anon;
select is((select count(*)::int from products), 1, 'anon sees only published products');
select throws_ok(
  $$insert into categories (slug, name, kind) values ('anon-cat', 'Anon', 'stationery')$$,
  '42501', null, 'anon cannot insert categories'
);
reset role;

select * from finish();
rollback;
