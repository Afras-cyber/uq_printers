-- S11.2 (customers): the staff customer list and detail (Plan §8.12, §11.2a, §11.3a).
--
-- 1. Indexes from §8.12 "Query shape".
-- 2. customer_summary(id): services bought, spend and average order for the detail page. Any
--    active staff member may call it; spend figures are null for the `staff` role (§11.3a).
-- 3. anonymize_customer(id): owner only. Clears the customer's personal data everywhere this
--    database copied it: the customer row, their orders, their notes, and the audit entries
--    that recorded those values. The audit log stays append-only except for this one redaction.
--
-- Tags, block / unblock and the WhatsApp number are plain column updates under the existing
-- owner/manager update policy (audited by the S9.1 trigger); notes use the staff insert policy;
-- merging uses merge_customers (S10.1).

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------
create index if not exists customers_lifetime_spend_idx
  on public.customers (lifetime_spend_cents desc);
create index if not exists customers_orders_count_idx
  on public.customers (orders_count desc);
create index if not exists customers_whatsapp_phone_idx
  on public.customers (whatsapp_phone) where whatsapp_phone is not null;
create index if not exists orders_customer_status_placed_idx
  on public.orders (customer_id, status, placed_at desc);

-- An anonymised reload order keeps the same hash in its reload number.
alter table public.orders drop constraint if exists orders_reload_phone_check;
alter table public.orders add constraint orders_reload_phone_check check (
  reload_phone is null
  or reload_phone ~ '^\+[1-9][0-9]{7,14}$'
  or reload_phone ~ '^anon:[0-9a-f]{64}$'
);

-- ---------------------------------------------------------------------------
-- audit_log: append-only, except the redaction anonymize_customer performs
-- ---------------------------------------------------------------------------
-- The only allowed change is replacing `diff` with {"redacted": true}, and only while the
-- transaction-local flag `app.audit_redact` is on (set by anonymize_customer, which runs as
-- the table owner). Deletes stay blocked. Staff have no update privilege on audit_log anyway.
create or replace function public.audit_log_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE'
     and coalesce(current_setting('app.audit_redact', true), '') = 'on'
     and new.diff = '{"redacted": true}'::jsonb
     and (new.id, new.actor, new.actor_label, new.action, new.table_name, new.row_id, new.created_at)
         is not distinct from
         (old.id, old.actor, old.actor_label, old.action, old.table_name, old.row_id, old.created_at)
  then
    return new;
  end if;
  raise exception '% is append-only', tg_table_name using errcode = 'insufficient_privilege';
end;
$$;

drop trigger if exists audit_log_append_only on public.audit_log;
create trigger audit_log_append_only before update or delete on public.audit_log
  for each row execute function public.audit_log_guard();

-- ---------------------------------------------------------------------------
-- customer_summary(id): per-service counts and spend (§8.12 "Open a customer…")
-- ---------------------------------------------------------------------------
-- Returns { id, services: [{ key, name, orders, completed, spend_cents }], spend } where `key`
-- is `shop`, `mobile-reload` or the quote's service slug, and `spend` is
-- { lifetime_cents, largest_cents, average_cents } — or null, with every spend_cents null,
-- for the `staff` role. Spend counts completed orders only (§8.12 rule 3).
create or replace function public.customer_summary(p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_staff public.staff_profiles := public.require_staff('staff');
  v_full boolean := v_staff.role in ('owner', 'manager');
  v_customer public.customers;
  v_services jsonb;
begin
  select * into v_customer from public.customers where id = p_id;
  if not found then
    raise exception 'not_found' using errcode = 'P0001';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
           'key', s.key,
           'name', s.name,
           'orders', s.orders,
           'completed', s.completed,
           'spend_cents', case when v_full then s.spend_cents end
         ) order by s.orders desc, s.key), '[]'::jsonb)
  into v_services
  from (
    select case o.kind when 'shop' then 'shop' when 'reload' then 'mobile-reload'
                else q.service_slug end as key,
           max(sv.name) as name,
           count(*) as orders,
           count(*) filter (where o.status = 'completed') as completed,
           coalesce(sum(o.total_cents) filter (where o.status = 'completed'), 0) as spend_cents
    from public.orders o
    left join public.quotes q on q.order_id = o.id
    left join public.services sv on sv.slug = q.service_slug
    where o.customer_id = p_id
    group by 1
  ) s;

  return jsonb_build_object(
    'id', v_customer.id,
    'services', v_services,
    'spend', case when v_full then jsonb_build_object(
      'lifetime_cents', v_customer.lifetime_spend_cents,
      'largest_cents', v_customer.largest_order_cents,
      'average_cents', case when v_customer.completed_orders_count > 0
        then round(v_customer.lifetime_spend_cents::numeric / v_customer.completed_orders_count)::bigint
        else 0 end
    ) end
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- anonymize_customer(id): owner only (§6.1 `anonymized_at`, §7 Privacy, §11.3a)
-- ---------------------------------------------------------------------------
-- For a deletion request. Refused while the customer has an order that is not closed
-- (`conflict {"reason":"open_orders"}`), because staff still need to reach them, and for an
-- already anonymised customer (`conflict {"reason":"anonymized"}`).
--   * customer: phone → a random `anon:<sha256>` (not derived from the number, so it cannot be
--     reversed), name, email, WhatsApp number, tags, opt-in and block cleared;
--   * their orders: the same hash for the phone (and reload number), name "Anonymised",
--     email, address and checkout notes cleared; amounts and statuses stay for the reports;
--   * their staff notes are deleted;
--   * audit entries about the customer row, its notes, and customers merged into it get
--     diff {"redacted": true}; then one `customer.anonymize` entry without personal data.
-- Not covered here: uploaded files, quote specs and order message threads (see ADR-009).
create or replace function public.anonymize_customer(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_staff public.staff_profiles := public.require_staff('owner');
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
    v_staff.id, 'customer.anonymize', 'customers', p_id::text,
    jsonb_build_object('orders', v_orders, 'notes_deleted', coalesce(array_length(v_note_ids, 1), 0))
  );
  return jsonb_build_object('id', p_id, 'orders', v_orders);
end;
$$;

-- ---------------------------------------------------------------------------
-- Privileges: staff call these with their own session; the role is checked inside
-- ---------------------------------------------------------------------------
revoke all on function public.audit_log_guard() from public, anon, authenticated;
revoke all on function public.customer_summary(uuid) from public, anon;
revoke all on function public.anonymize_customer(uuid) from public, anon;
grant execute on function public.customer_summary(uuid) to authenticated;
grant execute on function public.anonymize_customer(uuid) to authenticated;
