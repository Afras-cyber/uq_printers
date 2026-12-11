-- S1.4 (Migration 11): status-change guard, transition_order(), customer counters, get_shop_status().

-- ---------------------------------------------------------------------------
-- Status machine guard (Plan §8.2)
-- ---------------------------------------------------------------------------
-- Orders always start as `received`, and the first order_events row is written here.
create or replace function public.orders_before_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status <> 'received' then
    raise exception 'orders must be created with status received (got %)', new.status
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create or replace function public.orders_after_insert_event()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_actor text := coalesce(nullif(current_setting('app.status_actor_type', true), ''), 'system');
begin
  insert into public.order_events (order_id, from_status, to_status, actor_type, actor_id, note)
  values (
    new.id, null, new.status, v_actor,
    case when v_actor = 'staff' then nullif(current_setting('app.status_actor_id', true), '')::uuid end,
    null
  );
  return null;
end;
$$;

-- Any status change must come through transition_order(), match order_transitions
-- for the acting party, and is recorded in order_events.
create or replace function public.orders_guard_status_change()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_actor text := nullif(current_setting('app.status_actor_type', true), '');
  v_actor_id uuid := nullif(current_setting('app.status_actor_id', true), '')::uuid;
  v_note text := nullif(current_setting('app.status_note', true), '');
  v_rule public.order_transitions;
  v_role public.staff_role;
begin
  if new.kind <> old.kind then
    raise exception 'order kind cannot change' using errcode = 'check_violation';
  end if;

  if new.status is not distinct from old.status then
    return new;
  end if;

  if v_actor is null then
    raise exception 'orders.status can only change through transition_order()'
      using errcode = 'insufficient_privilege';
  end if;

  select * into v_rule from public.order_transitions
  where kind = new.kind and from_status = old.status and to_status = new.status;
  if not found then
    raise exception 'illegal % order transition % -> %', new.kind, old.status, new.status
      using errcode = 'check_violation';
  end if;

  if v_actor = 'system' and not v_rule.system_allowed
     or v_actor = 'customer' and not v_rule.customer_allowed then
    raise exception '% may not move % order % -> %', v_actor, new.kind, old.status, new.status
      using errcode = 'insufficient_privilege';
  elsif v_actor = 'staff' then
    select role into v_role from public.staff_profiles where id = v_actor_id and is_active;
    if v_role is null or not (v_role = any (v_rule.allowed_roles)) then
      raise exception 'role % may not move % order % -> %', coalesce(v_role::text, 'none'), new.kind, old.status, new.status
        using errcode = 'insufficient_privilege';
    end if;
  elsif v_actor not in ('system', 'customer') then
    raise exception 'unknown status actor %', v_actor using errcode = 'invalid_parameter_value';
  end if;

  insert into public.order_events (order_id, from_status, to_status, actor_type, actor_id, note)
  values (new.id, old.status, new.status, v_actor, case when v_actor = 'staff' then v_actor_id end, v_note);

  return new;
end;
$$;

create trigger orders_before_insert before insert on public.orders
  for each row execute function public.orders_before_insert();
create trigger orders_after_insert_event after insert on public.orders
  for each row execute function public.orders_after_insert_event();
create trigger orders_guard_status_change before update on public.orders
  for each row execute function public.orders_guard_status_change();

-- Internal building block for RPCs (set_order_status, customer_quote_action, attach_slip,
-- expiry cron). Not callable by anon or authenticated users directly.
create or replace function public.transition_order(
  p_order_id uuid,
  p_to_status public.order_status,
  p_actor_type text,
  p_actor_id uuid default null,
  p_note text default null
)
returns void
language plpgsql
set search_path = ''
as $$
begin
  perform set_config('app.status_actor_type', p_actor_type, true);
  perform set_config('app.status_actor_id', coalesce(p_actor_id::text, ''), true);
  perform set_config('app.status_note', coalesce(p_note, ''), true);

  update public.orders set status = p_to_status where id = p_order_id;
  if not found then
    raise exception 'order % not found', p_order_id using errcode = 'no_data_found';
  end if;

  perform set_config('app.status_actor_type', '', true);
  perform set_config('app.status_actor_id', '', true);
  perform set_config('app.status_note', '', true);
end;
$$;

revoke all on function public.transition_order(uuid, public.order_status, text, uuid, text)
  from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Customer counters (§6.1)
-- ---------------------------------------------------------------------------
create or replace function public.customers_count_new_order()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.customer_id is not null then
    update public.customers
    set orders_count = orders_count + 1,
        first_order_at = least(coalesce(first_order_at, new.placed_at), new.placed_at),
        last_order_at = greatest(coalesce(last_order_at, new.placed_at), new.placed_at)
    where id = new.customer_id;
  end if;
  return null;
end;
$$;

create or replace function public.customers_count_status_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.customer_id is null or new.status is not distinct from old.status then
    return null;
  end if;

  if new.status = 'completed' then
    update public.customers
    set completed_orders_count = completed_orders_count + 1,
        lifetime_spend_cents = lifetime_spend_cents + new.total_cents,
        largest_order_cents = greatest(largest_order_cents, new.total_cents)
    where id = new.customer_id;
  elsif new.status = 'cancelled' then
    update public.customers
    set cancelled_orders_count = cancelled_orders_count + 1
    where id = new.customer_id;
  end if;
  return null;
end;
$$;

create trigger orders_count_new_order after insert on public.orders
  for each row execute function public.customers_count_new_order();
create trigger orders_count_status_change after update of status on public.orders
  for each row execute function public.customers_count_status_change();

-- ---------------------------------------------------------------------------
-- Shop open/closed (Plan §8.3), always evaluated in Asia/Colombo
-- ---------------------------------------------------------------------------
-- reason: open | emergency | closure | closed_day | before_hours | after_hours
create or replace function public.get_shop_status(p_now timestamptz default now())
returns table (
  is_open boolean,
  reason text,
  message text,
  closes_at timestamptz,
  next_open_at timestamptz
)
language plpgsql
stable
set search_path = ''
as $$
declare
  v_local timestamp := p_now at time zone 'Asia/Colombo';
  v_date date := v_local::date;
  v_time time := v_local::time;
  v_settings public.shop_settings;
  v_closure public.closures;
  v_hours public.opening_hours;
  v_day date;
  i integer;
begin
  select * into v_settings from public.shop_settings limit 1;
  if v_settings.emergency_closed then
    return query select false, 'emergency'::text, v_settings.emergency_message, null::timestamptz, null::timestamptz;
    return;
  end if;

  -- Next opening: today if before opening time, otherwise the next open day without a closure.
  for i in 0..14 loop
    v_day := v_date + i;
    continue when exists (select 1 from public.closures c where c.date = v_day);
    select * into v_hours from public.opening_hours where weekday = extract(dow from v_day)::smallint;
    continue when not found or v_hours.is_closed;
    continue when i = 0 and v_time >= v_hours.opens;
    next_open_at := (v_day + v_hours.opens) at time zone 'Asia/Colombo';
    exit;
  end loop;

  select * into v_closure from public.closures c where c.date = v_date;
  if found then
    return query select false, 'closure'::text, v_closure.reason, null::timestamptz, next_open_at;
    return;
  end if;

  select * into v_hours from public.opening_hours where weekday = extract(dow from v_date)::smallint;
  if not found or v_hours.is_closed then
    return query select false, 'closed_day'::text, null::text, null::timestamptz, next_open_at;
  elsif v_time < v_hours.opens then
    return query select false, 'before_hours'::text, null::text, null::timestamptz, next_open_at;
  elsif v_time >= v_hours.closes then
    return query select false, 'after_hours'::text, null::text, null::timestamptz, next_open_at;
  else
    return query select true, 'open'::text, null::text,
      (v_date + v_hours.closes) at time zone 'Asia/Colombo', null::timestamptz;
  end if;
end;
$$;

grant execute on function public.get_shop_status(timestamptz) to anon, authenticated;
