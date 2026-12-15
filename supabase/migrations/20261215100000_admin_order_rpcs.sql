-- S10.1: staff order RPCs (Plan §8.2, §8.4, §8.4a, §8.7, §8.12, §9 "Admin actions", §11.3, §11.3a).
--
-- Called with the staff's own session (authenticated role), never the service role, so the
-- acting staff member comes from auth.uid(). Each function is security definer with
-- search_path = '', checks the role itself, locks the rows it changes, and records an
-- audit_log entry with write_audit(). Status changes still go through transition_order(), so
-- the order_transitions table and the S1.4 guard trigger stay the single source of truth.
-- Errors are P0001 with the ActionResult code as the message (forbidden | not_found |
-- conflict | validation) and a small JSON hint in `detail`, like the public RPCs.

-- ---------------------------------------------------------------------------
-- Shared helpers (not callable by clients)
-- ---------------------------------------------------------------------------
-- The calling staff member, if active and at least p_min (owner > manager > staff).
create or replace function public.require_staff(p_min public.staff_role default 'staff')
returns public.staff_profiles
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_staff public.staff_profiles;
begin
  select * into v_staff from public.staff_profiles where user_id = auth.uid() and is_active;
  -- Enum order is owner, manager, staff: a smaller value is a higher role.
  if not found or v_staff.role > p_min then
    raise exception 'forbidden' using errcode = 'P0001';
  end if;
  return v_staff;
end;
$$;

-- Unpaid bank-transfer orders expire after shop_settings.unpaid_expiry_days (§8.2).
create or replace function public.unpaid_expiry_at()
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select now() + make_interval(days => (select unpaid_expiry_days from public.shop_settings limit 1));
$$;

-- Status emails (§8.11); only for orders with an email address.
create or replace function public.enqueue_order_email(p_order public.orders, p_template text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_order.email is not null then
    insert into public.notification_outbox (order_id, template, payload)
    values (p_order.id, p_template, jsonb_build_object('code', p_order.code, 'kind', p_order.kind));
  end if;
end;
$$;

-- Writes new fees, recomputes the total (§8.4a) and keeps an unpaid payment row in step.
-- Callers have already checked the role, the status and the amounts.
create or replace function public.apply_order_fees(
  p_order public.orders,
  p_delivery_fee_cents integer,
  p_cod_fee_cents integer,
  p_note text
)
returns public.orders
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders;
begin
  update public.orders
  set delivery_fee_cents = p_delivery_fee_cents,
      delivery_fee_pending = false,
      cod_fee_cents = p_cod_fee_cents,
      total_cents = subtotal_cents - discount_cents + p_delivery_fee_cents + p_cod_fee_cents,
      fee_note = coalesce(p_note, fee_note)
  where id = p_order.id
  returning * into v_order;

  update public.payments
  set amount_cents = v_order.total_cents
  where order_id = v_order.id and status in ('pending', 'rejected');
  return v_order;
end;
$$;

-- A bank-transfer order whose courier fee was the only thing missing can now be paid.
create or replace function public.release_for_payment(p_order public.orders, p_staff_id uuid)
returns public.orders
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders := p_order;
begin
  if v_order.payment_method = 'bank_transfer' and not v_order.delivery_fee_pending
     and (v_order.kind = 'shop' and v_order.status = 'received'
          or v_order.kind = 'quote' and v_order.status = 'quote_accepted') then
    perform public.transition_order(v_order.id, 'awaiting_payment', 'staff', p_staff_id, 'Delivery fee confirmed');
    update public.orders set expires_at = public.unpaid_expiry_at() where id = v_order.id
    returning * into v_order;
  end if;
  return v_order;
end;
$$;

-- Fee changes are allowed until the customer has paid against the total (§9: "only before
-- payment_confirmed"). A slip under review was paid for the old total, so it is locked too.
-- COD orders are paid at handover, so their fees stay editable until the order closes.
create or replace function public.fees_editable(p_order public.orders)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_order.kind <> 'reload' and (
    p_order.status in ('received', 'quote_ready', 'quote_accepted', 'awaiting_payment')
    or (p_order.payment_method = 'cod'
        and p_order.status not in ('completed', 'cancelled', 'declined', 'expired'))
  );
$$;

-- ---------------------------------------------------------------------------
-- set_order_status(order_id, to_status, note?, courier_name?, tracking_number?)
-- ---------------------------------------------------------------------------
-- Any staff member, for the transitions order_transitions grants their role (only owner and
-- manager cancel once printing has started). Moves that carry their own data use their own
-- RPC and are refused here with conflict.reason:
--   * → quote_ready                          send_quote (needs the price lines)
--   payment_review → payment_confirmed / awaiting_payment   review_payment
--   * → payment_review                       customer slip upload (attach_slip)
--   * → expired                              expiry job (system only; forbidden for staff)
-- Cancel and decline need a reason (shown in the timeline note). A bank-transfer order cannot
-- be released for payment while its courier fee is pending (set_courier_fee does that).
-- Side effects: unpaid-expiry clock, quote row status, COD payment confirmed on completion,
-- dispatched / ready-for-pickup emails. Stock returns through orders_return_stock.
-- Returns { id, code, status }.
create or replace function public.set_order_status(
  p_order_id uuid,
  p_to_status public.order_status,
  p_note text default null,
  p_courier_name text default null,
  p_tracking_number text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_staff public.staff_profiles := public.require_staff('staff');
  v_order public.orders;
  v_rule public.order_transitions;
  v_from public.order_status;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_courier text := nullif(btrim(coalesce(p_courier_name, '')), '');
  v_tracking text := nullif(btrim(coalesce(p_tracking_number, '')), '');
begin
  if length(v_note) > 500 then
    raise exception 'validation' using errcode = 'P0001', detail = '{"field":"note"}';
  elsif length(v_courier) > 80 or length(v_tracking) > 80
     or (p_to_status <> 'dispatched' and (v_courier is not null or v_tracking is not null)) then
    raise exception 'validation' using errcode = 'P0001', detail = '{"field":"dispatch"}';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  v_from := v_order.status;

  select * into v_rule from public.order_transitions
  where kind = v_order.kind and from_status = v_from and to_status = p_to_status;
  if not found then
    raise exception 'conflict' using errcode = 'P0001', detail = '{"reason":"transition"}';
  elsif not (v_staff.role = any (v_rule.allowed_roles)) then
    raise exception 'forbidden' using errcode = 'P0001';
  elsif p_to_status = 'quote_ready' then
    raise exception 'conflict' using errcode = 'P0001', detail = '{"reason":"use_send_quote"}';
  elsif v_from = 'payment_review' and p_to_status in ('payment_confirmed', 'awaiting_payment') then
    raise exception 'conflict' using errcode = 'P0001', detail = '{"reason":"use_review_payment"}';
  elsif p_to_status = 'payment_review' then
    raise exception 'conflict' using errcode = 'P0001', detail = '{"reason":"needs_slip"}';
  elsif p_to_status in ('cancelled', 'declined') and v_note is null then
    raise exception 'validation' using errcode = 'P0001', detail = '{"field":"note"}';
  elsif p_to_status = 'awaiting_payment' and (
    v_order.payment_method is distinct from 'bank_transfer' or v_order.delivery_fee_pending
  ) or p_to_status = 'confirmed' and v_order.payment_method is distinct from 'cod' then
    raise exception 'conflict' using errcode = 'P0001', detail = '{"reason":"payment"}';
  end if;

  perform public.transition_order(v_order.id, p_to_status, 'staff', v_staff.id, v_note);

  update public.orders
  set expires_at = case when p_to_status = 'awaiting_payment' then public.unpaid_expiry_at() end,
      courier_name = case when p_to_status = 'dispatched' then v_courier else courier_name end,
      tracking_number = case when p_to_status = 'dispatched' then v_tracking else tracking_number end
  where id = v_order.id
  returning * into v_order;

  if v_order.kind = 'quote' and p_to_status in ('cancelled', 'declined') then
    update public.quotes set status = 'declined'
    where order_id = v_order.id and status in ('pending', 'sent');
  end if;

  -- COD is paid at handover: the open COD payment is confirmed by whoever completes the order.
  if p_to_status = 'completed' and v_order.payment_method = 'cod' then
    update public.payments
    set status = 'confirmed', reviewed_by = v_staff.id, reviewed_at = now()
    where order_id = v_order.id and method = 'cod' and status = 'pending';
  end if;

  if p_to_status = 'dispatched' then
    perform public.enqueue_order_email(v_order, 'dispatched');
  elsif p_to_status = 'ready' and v_order.fulfilment = 'pickup' then
    perform public.enqueue_order_email(v_order, 'ready_for_pickup');
  end if;

  perform public.write_audit(
    v_staff.id, 'order.status', 'orders', v_order.id::text,
    jsonb_strip_nulls(jsonb_build_object(
      'code', v_order.code, 'from', v_from, 'to', p_to_status, 'note', v_note,
      'courier_name', v_courier, 'tracking_number', v_tracking
    ))
  );
  return jsonb_build_object('id', v_order.id, 'code', v_order.code, 'status', v_order.status);
end;
$$;

-- ---------------------------------------------------------------------------
-- set_courier_fee(order_id, fee_cents): any staff, the routine "fee to be confirmed" step
-- ---------------------------------------------------------------------------
-- Only while delivery_fee_pending is set (§8.4). A bank-transfer order that was only waiting
-- for this fee moves to awaiting_payment with a fresh expiry. Changing a fee that is already
-- set is set_order_fees (owner and manager, with a reason).
-- Returns { id, code, status, delivery_fee_cents, total_cents }.
create or replace function public.set_courier_fee(p_order_id uuid, p_fee_cents integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_staff public.staff_profiles := public.require_staff('staff');
  v_order public.orders;
begin
  if p_fee_cents is null or p_fee_cents < 0 or p_fee_cents > 10000000 then
    raise exception 'validation' using errcode = 'P0001', detail = '{"field":"delivery_fee_cents"}';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0001';
  elsif not v_order.delivery_fee_pending or not public.fees_editable(v_order) then
    raise exception 'conflict' using errcode = 'P0001', detail = '{"reason":"not_pending"}';
  end if;

  v_order := public.apply_order_fees(v_order, p_fee_cents, v_order.cod_fee_cents, null);
  v_order := public.release_for_payment(v_order, v_staff.id);

  perform public.write_audit(
    v_staff.id, 'order.courier_fee', 'orders', v_order.id::text,
    jsonb_build_object('code', v_order.code, 'delivery_fee_cents', p_fee_cents, 'total_cents', v_order.total_cents)
  );
  return jsonb_build_object(
    'id', v_order.id, 'code', v_order.code, 'status', v_order.status,
    'delivery_fee_cents', v_order.delivery_fee_cents, 'total_cents', v_order.total_cents
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- set_order_fees(order_id, delivery_fee_cents, cod_fee_cents, reason): owner and manager
-- ---------------------------------------------------------------------------
-- Waive or change the delivery fee and COD charge on one order (§8.4a, §11.3a). The reason is
-- stored in orders.fee_note and the audit entry keeps the old and new amounts. A COD charge is
-- only possible on a COD local-delivery order, and pickup has no delivery fee.
-- Returns { id, code, status, delivery_fee_cents, cod_fee_cents, total_cents }.
create or replace function public.set_order_fees(
  p_order_id uuid,
  p_delivery_fee_cents integer,
  p_cod_fee_cents integer,
  p_reason text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_staff public.staff_profiles := public.require_staff('manager');
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_old public.orders;
  v_order public.orders;
begin
  if v_reason is null or length(v_reason) > 500 then
    raise exception 'validation' using errcode = 'P0001', detail = '{"field":"reason"}';
  elsif p_delivery_fee_cents is null or p_delivery_fee_cents < 0 or p_delivery_fee_cents > 10000000 then
    raise exception 'validation' using errcode = 'P0001', detail = '{"field":"delivery_fee_cents"}';
  elsif p_cod_fee_cents is null or p_cod_fee_cents < 0 or p_cod_fee_cents > 10000000 then
    raise exception 'validation' using errcode = 'P0001', detail = '{"field":"cod_fee_cents"}';
  end if;

  select * into v_old from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0001';
  elsif not public.fees_editable(v_old) then
    raise exception 'conflict' using errcode = 'P0001', detail = '{"reason":"status"}';
  elsif v_old.fulfilment = 'pickup' and p_delivery_fee_cents > 0 then
    raise exception 'validation' using errcode = 'P0001', detail = '{"field":"delivery_fee_cents"}';
  elsif p_cod_fee_cents > 0 and not (v_old.payment_method = 'cod' and v_old.fulfilment = 'local_delivery') then
    raise exception 'validation' using errcode = 'P0001', detail = '{"field":"cod_fee_cents"}';
  end if;

  v_order := public.apply_order_fees(v_old, p_delivery_fee_cents, p_cod_fee_cents, v_reason);
  v_order := public.release_for_payment(v_order, v_staff.id);

  perform public.write_audit(
    v_staff.id, 'order.fees', 'orders', v_order.id::text,
    jsonb_build_object(
      'code', v_order.code, 'reason', v_reason,
      'delivery_fee_cents', jsonb_build_object('from', v_old.delivery_fee_cents, 'to', p_delivery_fee_cents),
      'cod_fee_cents', jsonb_build_object('from', v_old.cod_fee_cents, 'to', p_cod_fee_cents),
      'total_cents', jsonb_build_object('from', v_old.total_cents, 'to', v_order.total_cents)
    )
  );
  return jsonb_build_object(
    'id', v_order.id, 'code', v_order.code, 'status', v_order.status,
    'delivery_fee_cents', v_order.delivery_fee_cents, 'cod_fee_cents', v_order.cod_fee_cents,
    'total_cents', v_order.total_cents
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- review_payment(payment_id, approve, reason?): confirm or reject a bank slip
-- ---------------------------------------------------------------------------
-- Any staff member (§11.3). The payment must hold a slip and its order must be in
-- payment_review. Approve → payment confirmed, order payment_confirmed, "payment confirmed"
-- email. Reject (reason required, shown to the customer) → order back to awaiting_payment with
-- a fresh expiry and a "slip rejected" email; the customer can upload again (attach_slip
-- reuses this payment row).
-- Returns { id, code, status, payment_status }.
create or replace function public.review_payment(
  p_payment_id uuid,
  p_approve boolean,
  p_reason text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_staff public.staff_profiles := public.require_staff('staff');
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_payment public.payments;
  v_order public.orders;
begin
  if p_approve is null then
    raise exception 'validation' using errcode = 'P0001', detail = '{"field":"approve"}';
  elsif not p_approve and (v_reason is null or length(v_reason) > 500) then
    raise exception 'validation' using errcode = 'P0001', detail = '{"field":"reason"}';
  end if;

  -- Lock the order first (same order as attach_slip) so a re-upload cannot race the review.
  select o.* into v_order from public.orders o
  join public.payments p on p.order_id = o.id
  where p.id = p_payment_id
  for update of o;
  if not found then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  select * into v_payment from public.payments where id = p_payment_id for update;
  if v_payment.status <> 'slip_uploaded' or v_order.status <> 'payment_review' then
    raise exception 'conflict' using errcode = 'P0001', detail = '{"reason":"status"}';
  end if;

  if p_approve then
    update public.payments
    set status = 'confirmed', reviewed_by = v_staff.id, reviewed_at = now(), reject_reason = null
    where id = v_payment.id
    returning * into v_payment;
    perform public.transition_order(v_order.id, 'payment_confirmed', 'staff', v_staff.id, null);
    perform public.enqueue_order_email(v_order, 'payment_confirmed');
  else
    update public.payments
    set status = 'rejected', reviewed_by = v_staff.id, reviewed_at = now(), reject_reason = v_reason
    where id = v_payment.id
    returning * into v_payment;
    perform public.transition_order(v_order.id, 'awaiting_payment', 'staff', v_staff.id, v_reason);
    update public.orders set expires_at = public.unpaid_expiry_at() where id = v_order.id;
    perform public.enqueue_order_email(v_order, 'slip_rejected');
  end if;

  select * into v_order from public.orders where id = v_order.id;
  perform public.write_audit(
    v_staff.id, case when p_approve then 'payment.confirm' else 'payment.reject' end,
    'payments', v_payment.id::text,
    jsonb_strip_nulls(jsonb_build_object(
      'code', v_order.code, 'amount_cents', v_payment.amount_cents, 'reason', v_reason
    ))
  );
  return jsonb_build_object(
    'id', v_order.id, 'code', v_order.code, 'status', v_order.status,
    'payment_status', v_payment.status
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- send_quote(order_id, lines, valid_until?, delivery_fee_cents?): price and send a quote
-- ---------------------------------------------------------------------------
-- Any staff member (§8.7, §11.3). p_lines: [{"label": text 1..120, "amount_cents": 0..100000000}],
-- 1..30 lines, total above zero. The lines replace any earlier ones, so calling it again on a
-- quote_ready order revises the price or extends the validity ("extend quote").
-- valid_until defaults to now + shop_settings.quote_valid_days and must be within 90 days.
-- Delivery: pickup has none; local delivery uses the area fee unless staff give one; courier
-- stays "to be confirmed" unless staff give the fee now. The discount is left as it is (offers
-- for quotes are worked out on acceptance, §8.5a).
-- received → quote_ready (first send). Emails "quote ready".
-- Returns { id, code, status, subtotal_cents, delivery_fee_cents, total_cents, valid_until }.
create or replace function public.send_quote(
  p_order_id uuid,
  p_lines jsonb,
  p_valid_until timestamptz default null,
  p_delivery_fee_cents integer default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_staff public.staff_profiles := public.require_staff('staff');
  v_order public.orders;
  v_quote public.quotes;
  v_valid_until timestamptz;
  v_subtotal bigint;
  v_fee integer;
  v_pending boolean := false;
  v_resend boolean;
begin
  if jsonb_typeof(p_lines) is distinct from 'array'
     or jsonb_array_length(p_lines) not between 1 and 30
     or exists (
       select 1 from jsonb_array_elements(p_lines) l
       where jsonb_typeof(l) <> 'object'
          or jsonb_typeof(l -> 'label') is distinct from 'string'
          or length(btrim(l ->> 'label')) not between 1 and 120
          or jsonb_typeof(l -> 'amount_cents') is distinct from 'number'
          or (l ->> 'amount_cents') !~ '^[0-9]{1,9}$'
          or (l ->> 'amount_cents')::bigint > 100000000
     ) then
    raise exception 'validation' using errcode = 'P0001', detail = '{"field":"lines"}';
  end if;
  select sum((l ->> 'amount_cents')::bigint) into v_subtotal from jsonb_array_elements(p_lines) l;
  if v_subtotal <= 0 or v_subtotal > 100000000 then
    raise exception 'validation' using errcode = 'P0001', detail = '{"field":"lines"}';
  end if;

  v_valid_until := coalesce(
    p_valid_until,
    now() + make_interval(days => (select quote_valid_days from public.shop_settings limit 1))
  );
  if v_valid_until <= now() or v_valid_until > now() + interval '90 days' then
    raise exception 'validation' using errcode = 'P0001', detail = '{"field":"valid_until"}';
  elsif p_delivery_fee_cents is not null and (p_delivery_fee_cents < 0 or p_delivery_fee_cents > 10000000) then
    raise exception 'validation' using errcode = 'P0001', detail = '{"field":"delivery_fee_cents"}';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found or v_order.kind <> 'quote' then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  select * into v_quote from public.quotes where order_id = v_order.id for update;
  if v_order.status not in ('received', 'quote_ready') or v_quote.status not in ('pending', 'sent') then
    raise exception 'conflict' using errcode = 'P0001', detail = '{"reason":"status"}';
  end if;
  v_resend := v_order.status = 'quote_ready';

  if v_order.fulfilment = 'pickup' then
    if coalesce(p_delivery_fee_cents, 0) > 0 then
      raise exception 'validation' using errcode = 'P0001', detail = '{"field":"delivery_fee_cents"}';
    end if;
    v_fee := 0;
  elsif v_order.fulfilment = 'local_delivery' then
    v_fee := coalesce(
      p_delivery_fee_cents,
      (select a.fee_cents from public.delivery_areas a where a.id = v_order.delivery_area_id),
      0
    );
  else
    v_fee := coalesce(p_delivery_fee_cents, 0);
    v_pending := p_delivery_fee_cents is null;
  end if;

  delete from public.quote_lines where quote_id = v_quote.id;
  insert into public.quote_lines (quote_id, label, amount_cents, sort)
  select v_quote.id, btrim(l ->> 'label'), (l ->> 'amount_cents')::int, (n - 1)::int
  from jsonb_array_elements(p_lines) with ordinality as e(l, n);

  update public.quotes
  set status = 'sent', sent_at = now(), valid_until = v_valid_until
  where id = v_quote.id;

  update public.orders
  set subtotal_cents = v_subtotal,
      discount_cents = least(discount_cents, v_subtotal::int),
      delivery_fee_cents = v_fee,
      delivery_fee_pending = v_pending,
      cod_fee_cents = 0,
      total_cents = v_subtotal - least(discount_cents, v_subtotal::int) + v_fee
  where id = v_order.id
  returning * into v_order;

  if not v_resend then
    perform public.transition_order(v_order.id, 'quote_ready', 'staff', v_staff.id, null);
  end if;
  perform public.enqueue_order_email(v_order, 'quote_ready');

  perform public.write_audit(
    v_staff.id, case when v_resend then 'quote.revise' else 'quote.send' end, 'quotes', v_quote.id::text,
    jsonb_build_object(
      'code', v_order.code, 'lines', p_lines, 'subtotal_cents', v_subtotal,
      'delivery_fee_cents', v_fee, 'delivery_fee_pending', v_pending, 'valid_until', v_valid_until
    )
  );
  return jsonb_build_object(
    'id', v_order.id, 'code', v_order.code, 'status', 'quote_ready',
    'subtotal_cents', v_order.subtotal_cents, 'delivery_fee_cents', v_order.delivery_fee_cents,
    'delivery_fee_pending', v_order.delivery_fee_pending, 'total_cents', v_order.total_cents,
    'valid_until', v_valid_until
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- merge_customers(keep_id, merge_id): owner and manager (§8.12, §11.3a)
-- ---------------------------------------------------------------------------
-- Moves the merged customer's orders and notes to the kept one, adds up the counters, unions
-- the tags, keeps opt-in and block if either had them, and keeps the merged phone as the
-- WhatsApp number when the kept record has none. The merged row is then deleted. Anonymised
-- customers cannot be merged. Returns { id, orders_moved }.
create or replace function public.merge_customers(p_keep_id uuid, p_merge_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_staff public.staff_profiles := public.require_staff('manager');
  v_keep public.customers;
  v_merge public.customers;
  v_moved integer;
begin
  if p_keep_id is null or p_merge_id is null or p_keep_id = p_merge_id then
    raise exception 'validation' using errcode = 'P0001', detail = '{"field":"merge_id"}';
  end if;

  -- Lock both rows in id order so two opposite merges cannot deadlock.
  perform 1 from public.customers where id in (p_keep_id, p_merge_id) order by id for update;
  select * into v_keep from public.customers where id = p_keep_id;
  select * into v_merge from public.customers where id = p_merge_id;
  if v_keep.id is null or v_merge.id is null then
    raise exception 'not_found' using errcode = 'P0001';
  elsif v_keep.anonymized_at is not null or v_merge.anonymized_at is not null then
    raise exception 'conflict' using errcode = 'P0001', detail = '{"reason":"anonymized"}';
  end if;

  update public.orders set customer_id = v_keep.id where customer_id = v_merge.id;
  get diagnostics v_moved = row_count;
  update public.customer_notes set customer_id = v_keep.id where customer_id = v_merge.id;

  update public.customers
  set name = coalesce(v_keep.name, v_merge.name),
      email = coalesce(v_keep.email, v_merge.email),
      whatsapp_phone = coalesce(v_keep.whatsapp_phone, v_merge.whatsapp_phone, v_merge.phone_e164),
      first_order_at = least(v_keep.first_order_at, v_merge.first_order_at),
      last_order_at = greatest(v_keep.last_order_at, v_merge.last_order_at),
      orders_count = v_keep.orders_count + v_merge.orders_count,
      completed_orders_count = v_keep.completed_orders_count + v_merge.completed_orders_count,
      cancelled_orders_count = v_keep.cancelled_orders_count + v_merge.cancelled_orders_count,
      lifetime_spend_cents = v_keep.lifetime_spend_cents + v_merge.lifetime_spend_cents,
      largest_order_cents = greatest(v_keep.largest_order_cents, v_merge.largest_order_cents),
      tags = array(select distinct t from unnest(v_keep.tags || v_merge.tags) t order by t),
      marketing_opt_in = v_keep.marketing_opt_in or v_merge.marketing_opt_in,
      is_blocked = v_keep.is_blocked or v_merge.is_blocked,
      blocked_reason = case when v_keep.is_blocked then v_keep.blocked_reason
                            when v_merge.is_blocked then v_merge.blocked_reason end
  where id = v_keep.id;
  delete from public.customers where id = v_merge.id;

  perform public.write_audit(
    v_staff.id, 'customer.merge', 'customers', v_keep.id::text,
    jsonb_build_object('merged_id', v_merge.id, 'merged_phone', v_merge.phone_e164, 'orders_moved', v_moved)
  );
  return jsonb_build_object('id', v_keep.id, 'orders_moved', v_moved);
end;
$$;

-- ---------------------------------------------------------------------------
-- Privileges: staff call these with their own session; helpers stay internal
-- ---------------------------------------------------------------------------
revoke all on function public.require_staff(public.staff_role) from public, anon, authenticated;
revoke all on function public.unpaid_expiry_at() from public, anon, authenticated;
revoke all on function public.enqueue_order_email(public.orders, text) from public, anon, authenticated;
revoke all on function public.apply_order_fees(public.orders, integer, integer, text)
  from public, anon, authenticated;
revoke all on function public.release_for_payment(public.orders, uuid) from public, anon, authenticated;
revoke all on function public.fees_editable(public.orders) from public, anon, authenticated;

revoke all on function public.set_order_status(uuid, public.order_status, text, text, text) from public, anon;
revoke all on function public.set_courier_fee(uuid, integer) from public, anon;
revoke all on function public.set_order_fees(uuid, integer, integer, text) from public, anon;
revoke all on function public.review_payment(uuid, boolean, text) from public, anon;
revoke all on function public.send_quote(uuid, jsonb, timestamptz, integer) from public, anon;
revoke all on function public.merge_customers(uuid, uuid) from public, anon;
grant execute on function public.set_order_status(uuid, public.order_status, text, text, text) to authenticated;
grant execute on function public.set_courier_fee(uuid, integer) to authenticated;
grant execute on function public.set_order_fees(uuid, integer, integer, text) to authenticated;
grant execute on function public.review_payment(uuid, boolean, text) to authenticated;
grant execute on function public.send_quote(uuid, jsonb, timestamptz, integer) to authenticated;
grant execute on function public.merge_customers(uuid, uuid) to authenticated;
