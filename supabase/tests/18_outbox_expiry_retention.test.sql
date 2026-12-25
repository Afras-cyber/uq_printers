begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

-- S12.1. Other data is moved out of the jobs' way; the final rollback restores it.
update notification_outbox set status = 'failed' where status = 'pending';
update orders set expires_at = null where expires_at is not null;
update quotes set valid_until = now() + interval '1 day' where status = 'sent';
update shop_settings set customer_retention_enabled = false, customer_retention_years = 3;

insert into services (slug, name) values ('t18-cards', 'T18 cards');
insert into categories (id, slug, name, kind) values ('50000000-0000-0000-0000-000000001801', 't18', 'T18', 'stationery');
insert into products (id, category_id, slug, name, kind, price_cents, stock_qty) values
  ('60000000-0000-0000-0000-000000001801', '50000000-0000-0000-0000-000000001801', 't18-pen', 'T18 Pen', 'stationery', 1000, 5);
insert into customers (id, phone_e164, name, email) values
  ('30000000-0000-0000-0000-000000001801', '+94771800001', 'T18 New', 'new@example.com'),
  ('30000000-0000-0000-0000-000000001802', '+94771800002', 'T18 Old', 'old@example.com'),
  ('30000000-0000-0000-0000-000000001803', '+94771800003', 'T18 Open', 'open@example.com');

create function pg_temp.mk(p_n int, p_kind order_kind, p_customer int, p_placed timestamptz default now())
returns uuid language plpgsql as $fn$
declare
  v_id uuid := ('40000000-0000-0000-0000-0000000018' || lpad(p_n::text, 2, '0'))::uuid;
begin
  insert into orders (id, kind, customer_id, phone, name, email, fulfilment, payment_method,
    subtotal_cents, total_cents, placed_at)
  values (v_id, p_kind, ('30000000-0000-0000-0000-00000000180' || p_customer)::uuid,
    '+9477180000' || p_customer, 'T18', 't18@example.com', 'pickup', 'bank_transfer', 2000, 2000, p_placed);
  return v_id;
end $fn$;
create function pg_temp.o(p_n int) returns orders language sql as $$
  select * from orders where id = ('40000000-0000-0000-0000-0000000018' || lpad(p_n::text, 2, '0'))::uuid
$$;

select plan(37);

-- ---- expiry ----
select pg_temp.mk(1, 'shop', 1); -- unpaid, past
select pg_temp.mk(2, 'shop', 1); -- unpaid, not yet
select pg_temp.mk(3, 'quote', 1); -- quote past validity
select pg_temp.mk(4, 'quote', 1); -- quote still valid
insert into order_items (order_id, product_id, name, unit_price_cents, qty, line_total_cents) values
  ((pg_temp.o(1)).id, '60000000-0000-0000-0000-000000001801', 'T18 Pen', 1000, 2, 2000);
insert into quotes (order_id, service_slug, status, valid_until, spec) values
  ((pg_temp.o(3)).id, 't18-cards', 'sent', now() - interval '1 minute', '{}'),
  ((pg_temp.o(4)).id, 't18-cards', 'sent', now() + interval '1 day', '{}');
select transition_order((pg_temp.o(1)).id, 'awaiting_payment', 'system');
select transition_order((pg_temp.o(2)).id, 'awaiting_payment', 'system');
insert into auth.users (id, email) values
  ('10000000-0000-0000-0000-000000001801', 'owner18@test.local'),
  ('10000000-0000-0000-0000-000000001802', 'manager18@test.local');
insert into staff_profiles (id, user_id, name, role) values
  ('20000000-0000-0000-0000-000000001801', '10000000-0000-0000-0000-000000001801', 'T18 Owner', 'owner'),
  ('20000000-0000-0000-0000-000000001802', '10000000-0000-0000-0000-000000001802', 'T18 Manager', 'manager');
select transition_order((pg_temp.o(3)).id, 'quote_ready', 'staff', '20000000-0000-0000-0000-000000001801');
select transition_order((pg_temp.o(4)).id, 'quote_ready', 'staff', '20000000-0000-0000-0000-000000001801');
update orders set expires_at = now() - interval '1 minute' where id = (pg_temp.o(1)).id;
update orders set expires_at = now() + interval '1 day' where id = (pg_temp.o(2)).id;

select is(expire_orders(),
  '{"orders":1,"quotes":1,"product_ids":["60000000-0000-0000-0000-000000001801"]}'::jsonb, 'expire: counts and products');
select is((pg_temp.o(1)).status, 'expired', 'expire: unpaid order');
select is((pg_temp.o(1)).expires_at, null, 'expire: the clock is cleared');
select is((pg_temp.o(2)).status, 'awaiting_payment', 'expire: an order still in time is kept');
select is((pg_temp.o(3)).status, 'expired', 'expire: quote past its validity');
select is((select status from quotes where order_id = (pg_temp.o(3)).id), 'expired', 'expire: the quote row too');
select is((pg_temp.o(4)).status, 'quote_ready', 'expire: a valid quote is kept');
select is((select stock_qty from products where slug = 't18-pen'), 7, 'expire: stock is returned');
select is((select actor_type || ': ' || note from order_events where order_id = (pg_temp.o(1)).id and to_status = 'expired'),
  'system: Not paid in time', 'expire: the timeline says why');
select is(expire_orders(), '{"orders":0,"quotes":0,"product_ids":[]}'::jsonb, 'expire: a second run does nothing');
select is((select stock_qty from products where slug = 't18-pen'), 7, 'expire: stock is returned once');

-- ---- outbox ----
create temp table got (label text primary key, value jsonb) on commit drop;
insert into notification_outbox (id, order_id, template, created_at) values
  ('70000000-0000-0000-0000-000000001801', (pg_temp.o(2)).id, 'order_received', now()),
  ('70000000-0000-0000-0000-000000001802', (pg_temp.o(4)).id, 'quote_ready', now() - interval '4 days'),
  ('70000000-0000-0000-0000-000000001803', (pg_temp.o(3)).id, 'quote_ready', now());
update orders set email = null where id = (pg_temp.o(3)).id;
insert into got values ('first', claim_outbox());
select is(jsonb_array_length(value), 1, 'outbox: one email is due') from got where label = 'first';
select is(value -> 0 ->> 'to', 't18@example.com', 'outbox: recipient comes from the order') from got where label = 'first';
select is(value -> 0 ->> 'code', (pg_temp.o(2)).code, 'outbox: order code') from got where label = 'first';
select is((select last_error from notification_outbox where id = '70000000-0000-0000-0000-000000001802'), 'stale', 'outbox: an email older than 3 days is dropped');
select is((select last_error from notification_outbox where id = '70000000-0000-0000-0000-000000001803'), 'no_recipient', 'outbox: no address, no email');
select is(claim_outbox(), '[]'::jsonb, 'outbox: a claimed email is not handed out twice');
select finish_outbox('70000000-0000-0000-0000-000000001801', 'resend_500');
select is((select status || ' ' || attempts || ' ' || last_error from notification_outbox where id = '70000000-0000-0000-0000-000000001801'),
  'pending 1 resend_500', 'outbox: a failure stays queued');
select is((select next_attempt_at - now() from notification_outbox where id = '70000000-0000-0000-0000-000000001801'),
  interval '2 minutes', 'outbox: first retry after 2 minutes');
update notification_outbox set attempts = 4, next_attempt_at = now() where id = '70000000-0000-0000-0000-000000001801';
select is(jsonb_array_length(claim_outbox()), 1, 'outbox: fifth attempt');
select finish_outbox('70000000-0000-0000-0000-000000001801', 'resend_500');
select is((select status || ' ' || attempts from notification_outbox where id = '70000000-0000-0000-0000-000000001801'), 'failed 5', 'outbox: gives up after five');
update notification_outbox set status = 'pending', attempts = 0, next_attempt_at = now() where id = '70000000-0000-0000-0000-000000001801';
select claim_outbox();
select finish_outbox('70000000-0000-0000-0000-000000001801');
select ok((select status = 'sent' and sent_at is not null and last_error is null from notification_outbox where id = '70000000-0000-0000-0000-000000001801'), 'outbox: sent');
select throws_ok($$select claim_outbox(0)$$, 'P0001', 'validation', 'outbox: limit is checked');

-- ---- retention ----
select pg_temp.mk(5, 'quote', 2, now() - interval '4 years');
select pg_temp.mk(6, 'shop', 3, now() - interval '4 years');
insert into quotes (order_id, service_slug, spec) values ((pg_temp.o(5)).id, 't18-cards', '{"quantity": 50, "names": "A & B"}');
insert into order_messages (order_id, body) values ((pg_temp.o(5)).id, 'Call me at home');
insert into order_files (order_id, path, kind, mime, size) values ((pg_temp.o(5)).id, 't18/file.pdf', 'design', 'application/pdf', 10);
select transition_order((pg_temp.o(5)).id, 'declined', 'staff', '20000000-0000-0000-0000-000000001801');
update customers set last_order_at = now() - interval '4 years' where id in
  ('30000000-0000-0000-0000-000000001802', '30000000-0000-0000-0000-000000001803');
select is(run_customer_retention(), '{"enabled":false,"customers":0,"files":[]}'::jsonb, 'retention: off by default');
select is((select name from customers where id = '30000000-0000-0000-0000-000000001802'), 'T18 Old', 'retention: off changes nothing');
update shop_settings set customer_retention_enabled = true;
insert into got values ('retention', run_customer_retention(1000));
select ok((select value -> 'files' @> '[{"path":"t18/file.pdf"}]' from got where label = 'retention'), 'retention: files to delete are listed');
select ok((select anonymized_at is not null and name is null and email is null from customers where id = '30000000-0000-0000-0000-000000001802'), 'retention: old customer anonymised');
select is((pg_temp.o(5)).name || coalesce((pg_temp.o(5)).email, ''), 'Anonymised', 'retention: their order too');
select is((select spec from quotes where order_id = (pg_temp.o(5)).id), '{"quantity":50}'::jsonb, 'retention: quote answers cleared');
select is((select count(*) from order_messages where order_id = (pg_temp.o(5)).id), 0::bigint, 'retention: messages deleted');
select is((select name from customers where id = '30000000-0000-0000-0000-000000001801'), 'T18 New', 'retention: recent customer kept');
select is((select name from customers where id = '30000000-0000-0000-0000-000000001803'), 'T18 Open', 'retention: a customer with an open order is kept');
select is((select actor_label from audit_log where action = 'customer.anonymize' and row_id = '30000000-0000-0000-0000-000000001802'), 'system', 'retention: audited as system');

-- ---- permissions and schedule ----
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000001802","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$update shop_settings set customer_retention_enabled = false$$, '42501', null, 'a manager cannot change the retention switch');
reset role;
select set_config('request.jwt.claims', '', true);
select ok(not bool_or(has_function_privilege(r, f, 'execute')), 'anon and staff cannot call the jobs')
from unnest(array['anon', 'authenticated']) r, unnest(array[
  'public.claim_outbox(integer)', 'public.finish_outbox(uuid, text)', 'public.expire_orders(integer)',
  'public.anonymize_customer_record(uuid, uuid)', 'public.run_customer_retention(integer)',
  'public.call_scheduled_job(text, text)']) f;
delete from vault.secrets where name in ('site_url', 'functions_url', 'cron_secret');
select is(call_scheduled_job('site_url', '/api/cron/expire'), null, 'schedule: does nothing without its secrets');
select is((select count(*) from cron.job where jobname in ('send-emails', 'expire-orders', 'cleanup', 'customer-retention')), 4::bigint, 'schedule: jobs exist');

select * from finish();
rollback;
