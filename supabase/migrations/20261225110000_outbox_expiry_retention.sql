-- S12.1: email outbox worker, expiry job, customer retention job and their schedule (ADR-013).

create extension if not exists pg_net with schema extensions;

-- ---------------------------------------------------------------------------
-- Email outbox (§8.11): the send-emails Edge Function claims, sends, then finishes each row
-- ---------------------------------------------------------------------------
-- Claiming counts the attempt and moves next_attempt_at to the retry time first, so a worker
-- that dies midway retries later, and two workers never take the same row. Five attempts:
-- after 2 minutes, 10 minutes, 1 hour and 6 hours. Emails that waited 3 days, or whose order no
-- longer has an address, are closed as failed without sending.
create or replace function public.claim_outbox(p_limit integer default 20)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
begin
  if p_limit is null or p_limit not between 1 and 100 then
    raise exception 'validation' using errcode = 'P0001', detail = '{"field":"limit"}';
  end if;

  update public.notification_outbox n
  set status = 'failed',
      last_error = case when n.created_at < now() - interval '3 days' then 'stale' else 'no_recipient' end
  where n.status = 'pending'
    and (n.created_at < now() - interval '3 days'
         or not exists (select 1 from public.orders o where o.id = n.order_id and o.email is not null));

  with due as (
    select n.id from public.notification_outbox n
    where n.status = 'pending' and n.next_attempt_at <= now() and n.attempts < 5
    order by n.next_attempt_at, n.id
    limit p_limit
    for update skip locked
  ),
  claimed as (
    update public.notification_outbox n
    set attempts = n.attempts + 1,
        next_attempt_at = now() + (array['2 minutes', '10 minutes', '1 hour', '6 hours', '6 hours']::interval[])[n.attempts + 1]
    from due where n.id = due.id
    returning n.id, n.order_id, n.template, n.created_at
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id,
    'template', c.template,
    'to', o.email,
    'name', o.name,
    'code', o.code,
    'kind', o.kind,
    'total_cents', o.total_cents,
    'delivery_fee_pending', o.delivery_fee_pending,
    'courier_name', o.courier_name,
    'tracking_number', o.tracking_number,
    'valid_until', q.valid_until,
    'reject_reason', (select p.reject_reason from public.payments p
                      where p.order_id = o.id and p.reject_reason is not null
                      order by p.created_at desc limit 1),
    'shop_name', s.shop_name,
    'shop_phone', s.phone,
    'shop_address', s.address
  ) order by c.created_at, c.id), '[]'::jsonb) into v_result
  from claimed c
  join public.orders o on o.id = c.order_id
  left join public.quotes q on q.order_id = o.id
  cross join (select shop_name, phone, address from public.shop_settings limit 1) s;
  return v_result;
end;
$$;

-- p_error: a short code without personal data; null means sent.
create or replace function public.finish_outbox(p_id uuid, p_error text default null)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.notification_outbox
  set status = case when p_error is null then 'sent' when attempts >= 5 then 'failed' else 'pending' end,
      sent_at = case when p_error is null then now() end,
      last_error = left(p_error, 200)
  where id = p_id and status = 'pending';
$$;

-- ---------------------------------------------------------------------------
-- expire_orders(limit): unpaid orders past expires_at and sent quotes past valid_until (§8.2)
-- ---------------------------------------------------------------------------
-- Stock returns through the orders_return_stock trigger. Orders another transaction is working
-- on (a slip upload, a quote being accepted) are skipped and looked at again on the next run.
-- Returns { orders, quotes, product_ids }.
create or replace function public.expire_orders(p_limit integer default 500)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row record;
  v_orders integer := 0;
  v_quotes integer := 0;
  v_ids uuid[] := '{}';
begin
  for v_row in
    select o.id, o.kind, o.status
    from public.orders o
    where o.status = 'awaiting_payment' and o.expires_at <= now()
       or o.status = 'quote_ready' and exists (
         select 1 from public.quotes q
         where q.order_id = o.id and q.status = 'sent' and q.valid_until <= now()
       )
    order by o.placed_at
    limit p_limit
    for update of o skip locked
  loop
    if v_row.status = 'quote_ready' then
      update public.quotes set status = 'expired' where order_id = v_row.id and status = 'sent';
      v_quotes := v_quotes + 1;
    else
      v_orders := v_orders + 1;
    end if;
    perform public.transition_order(
      v_row.id, 'expired', 'system', null,
      case when v_row.status = 'quote_ready' then 'Quote validity passed' else 'Not paid in time' end
    );
    update public.orders set expires_at = null where id = v_row.id;
    if v_row.kind = 'shop' then
      v_ids := v_ids || v_row.id;
    end if;
  end loop;

  return jsonb_build_object(
    'orders', v_orders,
    'quotes', v_quotes,
    'product_ids', (select coalesce(jsonb_agg(distinct i.product_id), '[]'::jsonb)
                    from public.order_items i
                    where i.order_id = any (v_ids) and i.product_id is not null)
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Customer retention (§7 PDPA). Off until the owner confirms the period (Plan §17 #9, #22).
-- ---------------------------------------------------------------------------
alter table public.shop_settings
  add column customer_retention_enabled boolean not null default false;

-- Set when the stored file was deleted; the row stays because payments refer to it.
alter table public.order_files add column purged_at timestamptz;

-- Same as S1.4, plus the new switch.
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
          new.quote_valid_days, new.unpaid_expiry_days, new.customer_retention_years,
          new.customer_retention_enabled)
         is distinct from
         (old.shop_name, old.phone, old.whatsapp_number, old.email, old.address,
          old.reload_providers, old.reload_min_cents, old.reload_max_cents,
          old.quote_valid_days, old.unpaid_expiry_days, old.customer_retention_years,
          old.customer_retention_enabled)
  then
    raise exception 'only the owner can change shop info, reload limits and retention settings'
      using errcode = 'insufficient_privilege';
  end if;
  return new;
end;
$$;

-- The body of anonymize_customer (S11.2), shared with the nightly job. The caller checks who may.
create or replace function public.anonymize_customer_record(p_id uuid, p_staff_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_customer public.customers;
  v_hash text := 'anon:' || encode(extensions.digest(extensions.gen_random_bytes(32), 'sha256'), 'hex');
  v_note_ids text[];
  v_merged_ids text[];
  v_orders integer;
begin
  select * into v_customer from public.customers where id = p_id for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0001';
  elsif v_customer.anonymized_at is not null then
    raise exception 'conflict' using errcode = 'P0001', detail = '{"reason":"anonymized"}';
  end if;

  perform 1 from public.orders where customer_id = p_id for update;
  if exists (
    select 1 from public.orders
    where customer_id = p_id and status not in ('completed', 'cancelled', 'declined', 'expired')
  ) then
    raise exception 'conflict' using errcode = 'P0001', detail = '{"reason":"open_orders"}';
  end if;

  update public.orders
  set phone = v_hash,
      reload_phone = case when reload_phone is null then null else v_hash end,
      name = 'Anonymised',
      email = null,
      address = null,
      notes = null
  where customer_id = p_id;
  get diagnostics v_orders = row_count;

  select coalesce(array_agg(id::text), '{}') into v_note_ids
  from public.customer_notes where customer_id = p_id;
  delete from public.customer_notes where customer_id = p_id;

  update public.customers
  set phone_e164 = v_hash,
      name = null,
      email = null,
      whatsapp_phone = null,
      tags = '{}',
      marketing_opt_in = false,
      is_blocked = false,
      blocked_reason = null,
      anonymized_at = now()
  where id = p_id;

  select coalesce(array_agg(distinct a.diff ->> 'merged_id'), '{}') into v_merged_ids
  from public.audit_log a
  where a.action = 'customer.merge' and a.row_id = p_id::text and a.diff ? 'merged_id';

  perform set_config('app.audit_redact', 'on', true);
  update public.audit_log
  set diff = '{"redacted": true}'::jsonb
  where diff is distinct from '{"redacted": true}'::jsonb
    and (
      (table_name = 'customers' and (row_id = p_id::text or row_id = any (v_merged_ids)))
      or (table_name = 'customer_notes' and row_id = any (v_note_ids))
    );
  perform set_config('app.audit_redact', 'off', true);

  perform public.write_audit(
    p_staff_id, 'customer.anonymize', 'customers', p_id::text,
    jsonb_build_object('orders', v_orders, 'notes_deleted', coalesce(array_length(v_note_ids, 1), 0))
  );
  return jsonb_build_object('id', p_id, 'orders', v_orders);
end;
$$;

create or replace function public.anonymize_customer(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_staff public.staff_profiles := public.require_staff('owner');
begin
  return public.anonymize_customer_record(p_id, v_staff.id);
end;
$$;

-- Anonymises customers whose last order is older than the retention period, then clears what
-- anonymising leaves behind on every anonymised customer's orders (ADR-009): the message thread
-- and quote answers except the quantity. Returns the files the server must now delete from
-- Storage: { enabled, customers, files: [{ id, path }] }. Does nothing while the switch is off.
create or replace function public.run_customer_retention(p_limit integer default 100)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_settings public.shop_settings;
  v_id uuid;
  v_customers integer := 0;
begin
  select * into v_settings from public.shop_settings limit 1;
  if v_settings.customer_retention_enabled is not true then
    return '{"enabled": false, "customers": 0, "files": []}'::jsonb;
  end if;

  for v_id in
    select c.id from public.customers c
    where c.anonymized_at is null
      and coalesce(c.last_order_at, c.created_at)
          < now() - make_interval(years => v_settings.customer_retention_years)
      and not exists (
        select 1 from public.orders o
        where o.customer_id = c.id
          and (o.status not in ('completed', 'cancelled', 'declined', 'expired')
               or o.placed_at >= now() - make_interval(years => v_settings.customer_retention_years))
      )
    order by c.last_order_at
    limit p_limit
    for update of c skip locked
  loop
    perform public.anonymize_customer_record(v_id, null);
    v_customers := v_customers + 1;
  end loop;

  delete from public.order_messages m
  using public.orders o, public.customers c
  where o.id = m.order_id and c.id = o.customer_id and c.anonymized_at is not null;

  update public.quotes q
  set spec = jsonb_strip_nulls(jsonb_build_object('quantity', q.spec -> 'quantity'))
  from public.orders o, public.customers c
  where o.id = q.order_id and c.id = o.customer_id and c.anonymized_at is not null
    and q.spec - 'quantity' <> '{}'::jsonb;

  return jsonb_build_object('enabled', true, 'customers', v_customers, 'files', (
    select coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'path', f.path)), '[]'::jsonb)
    from (
      select f.id, f.path from public.order_files f
      join public.orders o on o.id = f.order_id
      join public.customers c on c.id = o.customer_id
      where c.anonymized_at is not null and f.purged_at is null
      order by f.created_at limit 500
    ) f
  ));
end;
$$;

-- ---------------------------------------------------------------------------
-- Schedule: pg_cron calls the app and the Edge Function through pg_net
-- ---------------------------------------------------------------------------
-- The URL and the shared secret live in Vault, not here. Until both secrets of a job exist it
-- does nothing, so each environment is switched on by adding them (ADR-013).
create or replace function public.call_scheduled_job(p_url_secret text, p_path text)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
begin
  select decrypted_secret into v_url from vault.decrypted_secrets where name = p_url_secret;
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'cron_secret';
  if v_url is null or v_secret is null then
    return null;
  end if;
  return net.http_post(
    url := rtrim(v_url, '/') || p_path,
    body := '{}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || v_secret),
    timeout_milliseconds := 55000
  );
end;
$$;

-- Times are UTC: 20:30 is 02:00 in Colombo.
select cron.schedule('send-emails', '* * * * *', $$select public.call_scheduled_job('functions_url', '/send-emails')$$);
select cron.schedule('expire-orders', '*/15 * * * *', $$select public.call_scheduled_job('site_url', '/api/cron/expire')$$);
select cron.schedule('cleanup', '30 20 * * *', $$select public.call_scheduled_job('site_url', '/api/cron/cleanup')$$);
select cron.schedule('customer-retention', '45 20 * * *', $$select public.call_scheduled_job('site_url', '/api/cron/retention')$$);
-- The minute job would otherwise grow pg_cron's own log for ever.
select cron.schedule('purge-cron-log', '0 21 * * *', $$delete from cron.job_run_details where end_time < now() - interval '7 days'$$);

revoke all on function public.claim_outbox(integer) from public, anon, authenticated;
revoke all on function public.finish_outbox(uuid, text) from public, anon, authenticated;
revoke all on function public.expire_orders(integer) from public, anon, authenticated;
revoke all on function public.anonymize_customer_record(uuid, uuid) from public, anon, authenticated;
revoke all on function public.run_customer_retention(integer) from public, anon, authenticated;
revoke all on function public.call_scheduled_job(text, text) from public, anon, authenticated, service_role;
grant execute on function public.claim_outbox(integer) to service_role;
grant execute on function public.finish_outbox(uuid, text) to service_role;
grant execute on function public.expire_orders(integer) to service_role;
grant execute on function public.run_customer_retention(integer) to service_role;
