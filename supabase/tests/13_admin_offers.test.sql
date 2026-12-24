begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

-- Isolated fixtures (restored by the final rollback).
insert into services (slug, name) values ('t13-cards', 'T13 cards');
insert into categories (id, slug, name, kind) values
  ('00000000-0000-0000-0000-0000000013c1', 't13-cat', 'T13 cat', 'stationery'),
  ('00000000-0000-0000-0000-0000000013c2', 't13-child', 'T13 child', 'stationery');
update categories set parent_id = '00000000-0000-0000-0000-0000000013c1'
where id = '00000000-0000-0000-0000-0000000013c2';
insert into products (id, slug, name, category_id, kind, price_cents, stock_qty, is_published) values
  ('00000000-0000-0000-0000-0000000013a1', 't13-pen', 'T13 pen', '00000000-0000-0000-0000-0000000013c2',
   'stationery', 5000, 8, true),
  ('00000000-0000-0000-0000-0000000013a2', 't13-paper', 'T13 paper', '00000000-0000-0000-0000-0000000013c1',
   'past_paper', 9000, null, true);
insert into auth.users (id, email) values
  ('10000000-0000-0000-0000-000000001301', 'manager13@test.local'),
  ('10000000-0000-0000-0000-000000001302', 'staff13@test.local'),
  ('10000000-0000-0000-0000-000000001303', 'outsider13@test.local');
insert into staff_profiles (id, user_id, name, role, is_active) values
  ('20000000-0000-0000-0000-000000001301', '10000000-0000-0000-0000-000000001301', 'T13 Manager', 'manager', true),
  ('20000000-0000-0000-0000-000000001302', '10000000-0000-0000-0000-000000001302', 'T13 Staff', 'staff', true);

create temp table ids (label text primary key, id uuid) on commit drop;
grant all on ids to authenticated;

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
grant execute on function pg_temp.err(text) to authenticated;
create function pg_temp.as_user(p_user text) returns text language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true)
$$;
create function pg_temp.offer(p_extra jsonb default '{}') returns jsonb language sql as $$
  select jsonb_build_object(
    'title', 'T13 sale', 'kind', 'percent', 'value', 10, 'starts_at', '2026-12-01T00:00:00+05:30',
    'ends_at', '2026-12-31T23:59:59+05:30', 'show_banner', false, 'auto_apply', true, 'is_active', true
  ) || p_extra
$$;
grant execute on function pg_temp.offer(jsonb) to authenticated;
create temp table mark on commit drop as select now() as at;
grant select on mark to authenticated;

select plan(26);

select ok(
  not has_function_privilege('anon', 'public.save_offer(uuid, jsonb, jsonb, jsonb)', 'execute')
  and not has_function_privilege('anon', 'public.delete_offer(uuid)', 'execute'),
  'anon cannot call the offer RPCs'
);

-- ---------------------------------------------------------------------------
-- Roles
-- ---------------------------------------------------------------------------
select pg_temp.as_user('10000000-0000-0000-0000-000000001303');
set local role authenticated;
select is(pg_temp.err($$select save_offer(null, pg_temp.offer(), '[{"target_type":"all"}]')$$),
  'forbidden', 'outsider: forbidden');
reset role;
select pg_temp.as_user('10000000-0000-0000-0000-000000001302');
set local role authenticated;
select is(pg_temp.err($$select save_offer(null, pg_temp.offer(), '[{"target_type":"all"}]')$$),
  'forbidden', 'staff role cannot create offers (§11.3a)');
reset role;

-- ---------------------------------------------------------------------------
-- Create, scope and update as a manager
-- ---------------------------------------------------------------------------
select pg_temp.as_user('10000000-0000-0000-0000-000000001301');
set local role authenticated;

insert into ids select 'auto', save_offer(null, pg_temp.offer(),
  '[{"target_type":"all_products"},{"target_type":"product_kind","target_ref":"past_paper","is_exclusion":true}]');
select ok((select id from ids where label = 'auto') is not null, 'manager creates an offer');
select is((select count(*)::int from offer_targets where offer_id = (select id from ids where label = 'auto')),
  2, 'targets are stored with the offer');
reset role; -- offer_covers_product is internal (pricing only)
select ok(offer_covers_product((select id from ids where label = 'auto'), '00000000-0000-0000-0000-0000000013a1'),
  'all products covers the pen');
select ok(not offer_covers_product((select id from ids where label = 'auto'), '00000000-0000-0000-0000-0000000013a2'),
  'the past-paper exclusion removes the paper');
set local role authenticated;

select is(pg_temp.err($$select save_offer((select id from ids where label = 'auto'), pg_temp.offer('{"title":"T13 renamed"}'),
  '[{"target_type":"category","target_ref":"00000000-0000-0000-0000-0000000013c1"}]')$$), 'ok', 'update succeeds');
select is((select title from offers where id = (select id from ids where label = 'auto')), 'T13 renamed', 'fields updated');
select is((select array_agg(target_type::text) from offer_targets where offer_id = (select id from ids where label = 'auto')),
  array['category'], 'targets replaced on update');
reset role;
select ok(offer_covers_product((select id from ids where label = 'auto'), '00000000-0000-0000-0000-0000000013a1'),
  'a parent category also covers its child category''s products');
set local role authenticated;

-- ---------------------------------------------------------------------------
-- Validation
-- ---------------------------------------------------------------------------
select is(pg_temp.err($$select save_offer(null, pg_temp.offer(), '[]')$$),
  'validation {"field":"targets"}', 'no targets: validation');
select is(pg_temp.err($$select save_offer(null, pg_temp.offer(), '[{"target_type":"all_products","is_exclusion":true}]')$$),
  'validation {"field":"targets"}', 'only exclusions: validation');
select ok(pg_temp.err($$select save_offer(null, pg_temp.offer(), '[{"target_type":"service","target_ref":"t13-nope"}]')$$)
  like 'validation {"field": "targets"%', 'unknown service slug: validation');
select ok(pg_temp.err($$select save_offer(null, pg_temp.offer(), '[{"target_type":"product","target_ref":"not-a-uuid"}]')$$)
  like 'validation {"field": "targets"%', 'malformed product id: validation');
select is(pg_temp.err($$select save_offer(null, pg_temp.offer('{"value":150}'), '[{"target_type":"all"}]')$$),
  'validation {"field":"offer"}', 'percent above 100: validation');
select is(pg_temp.err($$select save_offer(null, pg_temp.offer('{"ends_at":"2026-11-01T00:00:00+05:30"}'), '[{"target_type":"all"}]')$$),
  'validation {"field":"offer"}', 'end before start: validation');
select is(pg_temp.err($$select save_offer(gen_random_uuid(), pg_temp.offer(), '[{"target_type":"all"}]')$$),
  'not_found', 'unknown offer id: not_found');

-- ---------------------------------------------------------------------------
-- Coupons
-- ---------------------------------------------------------------------------
select is(pg_temp.err($$select save_offer(null, pg_temp.offer('{"auto_apply":false}'), '[{"target_type":"all"}]')$$),
  'validation {"field":"code"}', 'a coupon offer needs a code');
insert into ids select 'coupon', save_offer(null, pg_temp.offer('{"auto_apply":false}'),
  '[{"target_type":"service","target_ref":"t13-cards"}]', '{"code":"t13save","max_uses":5,"per_phone_limit":1}');
select is((select code || '/' || max_uses || '/' || per_phone_limit from coupons where offer_id = (select id from ids where label = 'coupon')),
  'T13SAVE/5/1', 'coupon created, code upper-cased');
select is(pg_temp.err($$select save_offer(null, pg_temp.offer('{"auto_apply":false}'), '[{"target_type":"all"}]', '{"code":"T13SAVE"}')$$),
  'conflict {"field":"code"}', 'duplicate coupon code: conflict');
select save_offer((select id from ids where label = 'coupon'), pg_temp.offer(), '[{"target_type":"all"}]');
select is((select bool_or(is_active) from coupons where offer_id = (select id from ids where label = 'coupon')),
  false, 'switching to automatic switches the coupon off');

-- ---------------------------------------------------------------------------
-- Delete
-- ---------------------------------------------------------------------------
select is(pg_temp.err($$select delete_offer((select id from ids where label = 'auto'))$$), 'ok', 'unused offer deleted');
select ok(not exists (select 1 from offers where id = (select id from ids where label = 'auto')), 'offer row gone');
reset role;
insert into orders (kind, phone, name, fulfilment, subtotal_cents, total_cents, payment_method, coupon_id)
select 'shop', '+94771300001', 'T13 buyer', 'pickup', 1000, 1000, 'cod', c.id
from coupons c where c.offer_id = (select id from ids where label = 'coupon');
select pg_temp.as_user('10000000-0000-0000-0000-000000001301');
set local role authenticated;
select is(pg_temp.err($$select delete_offer((select id from ids where label = 'coupon'))$$),
  'conflict {"reason":"used"}', 'an offer whose coupon was used cannot be deleted');
reset role;

select ok(
  exists (select 1 from audit_log where table_name = 'offers' and actor = '20000000-0000-0000-0000-000000001301'
          and created_at >= (select at from mark)),
  'offer changes are audited with the manager as actor'
);

select * from finish();
rollback;
