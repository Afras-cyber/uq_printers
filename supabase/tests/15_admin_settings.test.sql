begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

-- S11.3 settings: who may change hours, closures, delivery areas, fees, shop info and bank details
-- (§11.3, §11.3a). shop_settings basics are in 03; this covers the writes the settings screens make.
insert into auth.users (id, email) values
  ('10000000-0000-0000-0000-000000001501', 'owner15@test.local'),
  ('10000000-0000-0000-0000-000000001502', 'manager15@test.local'),
  ('10000000-0000-0000-0000-000000001503', 'staff15@test.local');
insert into staff_profiles (user_id, name, role, is_active) values
  ('10000000-0000-0000-0000-000000001501', 'T15 Owner', 'owner', true),
  ('10000000-0000-0000-0000-000000001502', 'T15 Manager', 'manager', true),
  ('10000000-0000-0000-0000-000000001503', 'T15 Staff', 'staff', true);
delete from opening_hours;
delete from bank_details;
insert into opening_hours (weekday, opens, closes) values (1, '08:00', '17:00');
insert into closures (id, date, reason) values ('40000000-0000-0000-0000-000000001501', '2099-01-01', 'T15');
insert into delivery_areas (id, name, local_delivery, cod_allowed, fee_cents) values
  ('40000000-0000-0000-0000-000000001502', 'T15 used', true, true, 100),
  ('40000000-0000-0000-0000-000000001503', 'T15 unused', true, true, 100);
insert into orders (kind, phone, name, fulfilment, delivery_area_id, address, payment_method)
values ('shop', '+94771500001', 'T15', 'local_delivery', '40000000-0000-0000-0000-000000001502',
  '{"line1": "15 Main St"}', 'cod');

create function pg_temp.as_user(p_user text) returns text language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true)
$$;

select plan(19);

-- Staff: view only -----------------------------------------------------------------------------
select pg_temp.as_user('10000000-0000-0000-0000-000000001503');
set local role authenticated;
select is((select count(*)::int from opening_hours), 1, 'staff: sees hours');
select throws_ok($$insert into closures (date, reason) values ('2099-01-02', 'x')$$, '42501', null, 'staff: no new closure');
select throws_ok($$insert into delivery_areas (name) values ('T15 x')$$, '42501', null, 'staff: no new area');
select throws_ok($$insert into opening_hours (weekday, is_closed) values (2, true)$$, '42501', null, 'staff: no new hours');
update opening_hours set opens = '09:00';
delete from closures where reason = 'T15';
update delivery_areas set fee_cents = 1 where name like 'T15%';
update shop_settings set cod_fee_cents = 1515, courier_fee_hint = 'T15';
reset role;
select is((select opens from opening_hours where weekday = 1), '08:00'::time, 'staff: cannot change hours');
select is((select count(*)::int from closures where reason = 'T15'), 1, 'staff: cannot remove a closure');
select is((select sum(fee_cents)::int from delivery_areas where name like 'T15%'), 200, 'staff: cannot change an area');
select isnt((select courier_fee_hint from shop_settings), 'T15', 'staff: cannot change delivery settings');

-- Manager: everything except shop info and bank details ----------------------------------------
select pg_temp.as_user('10000000-0000-0000-0000-000000001502');
set local role authenticated;
insert into opening_hours (weekday, opens, closes, is_closed) values (1, '09:00', '18:00', false), (5, null, null, true)
on conflict (weekday) do update set opens = excluded.opens, closes = excluded.closes, is_closed = excluded.is_closed;
select is((select opens from opening_hours where weekday = 1), '09:00'::time, 'manager: saves hours (upsert)');
delete from closures where reason = 'T15';
select is((select count(*)::int from closures where reason = 'T15'), 0, 'manager: removes a closure');
select lives_ok($$insert into closures (date, reason, kind) values ('2099-01-02', 'T15b', 'poya')$$, 'manager: adds a closure');
select lives_ok($$update shop_settings set emergency_closed = true, courier_fee_hint = 'T15',
  free_delivery_banner = 'T15', cod_fee_cents = 1500$$, 'manager: emergency, courier text, free delivery, COD');
select lives_ok($$delete from delivery_areas where name = 'T15 unused'$$, 'manager: deletes an unused area');
select throws_ok($$update shop_settings set whatsapp_number = '+94771500009'$$, '42501', null, 'manager: no WhatsApp number');
select throws_ok($$update shop_settings set reload_max_cents = 600000$$, '42501', null, 'manager: no reload limits');
select throws_ok(
  $$insert into bank_details (bank_name, account_name, account_number) values ('x', 'x', '123456')$$,
  '42501', null, 'manager: no bank details');

-- Owner ----------------------------------------------------------------------------------------
reset role;
select pg_temp.as_user('10000000-0000-0000-0000-000000001501');
set local role authenticated;
select lives_ok(
  $$insert into bank_details (singleton, bank_name, account_name, account_number) values (true, 'BOC', 'UP', '123456')
    on conflict (singleton) do update set account_number = excluded.account_number$$,
  'owner: saves bank details (upsert)');
select lives_ok($$update shop_settings set whatsapp_number = '+94771500009', unpaid_expiry_days = 4$$, 'owner: shop info');
reset role;

-- An area that orders use is kept (23503 up to Postgres 17, 23001 from 18; the action maps both).
create function pg_temp.state(p_sql text) returns text language plpgsql as $fn$
begin
  execute p_sql;
  return 'ok';
exception when others then
  return sqlstate;
end $fn$;
select ok(
  pg_temp.state($$delete from delivery_areas where name = 'T15 used'$$) in ('23503', '23001'),
  'an area with orders cannot be deleted');

select * from finish();
rollback;
