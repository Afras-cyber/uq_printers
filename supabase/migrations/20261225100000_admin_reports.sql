-- S11.3 (reports): sales and customer reports (Plan §8.12, §11.2). Owner and manager only.
--
-- Read-only RPCs so the aggregation stays in Postgres. Dates are Colombo calendar days, both
-- inclusive; a null start means "since the first order". An order belongs to the day it was placed.
--   * Sales figures count every order except cancelled, declined and expired (as the dashboard).
--   * Customer spend counts completed orders only (§8.12 rule 3).

create or replace function public.sales_report(p_from date, p_to date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_from date := p_from;
  v_bucket text;
  v_result jsonb;
begin
  perform public.require_staff('manager');
  if p_to is null or p_from > p_to then
    raise exception 'validation' using errcode = 'P0001';
  end if;
  if v_from is null then
    select least(coalesce((min(placed_at) at time zone 'Asia/Colombo')::date, p_to), p_to)
    into v_from from public.orders;
  end if;
  v_bucket := case when p_to - v_from <= 31 then 'day' when p_to - v_from <= 120 then 'week' else 'month' end;

  with o as materialized (
    select id, kind, total_cents, (placed_at at time zone 'Asia/Colombo')::date as day
    from public.orders
    where placed_at >= v_from::timestamp at time zone 'Asia/Colombo'
      and placed_at < (p_to + 1)::timestamp at time zone 'Asia/Colombo'
      and status not in ('cancelled', 'declined', 'expired')
  ),
  series as (
    select b.start::date as start, count(o.id) as orders, coalesce(sum(o.total_cents), 0) as revenue
    from generate_series(date_trunc(v_bucket, v_from::timestamp), p_to::timestamp,
                         ('1 ' || v_bucket)::interval) as b(start)
    left join o on date_trunc(v_bucket, o.day::timestamp) = b.start
    group by 1
  ),
  services as (
    select case o.kind when 'shop' then 'shop' when 'reload' then 'mobile-reload'
                else q.service_slug end as key,
           max(s.name) as name, count(*) as orders, sum(o.total_cents) as revenue
    from o
    left join public.quotes q on q.order_id = o.id
    left join public.services s on s.slug = q.service_slug
    group by 1
  ),
  products as (
    select i.product_id, coalesce(max(p.name), max(i.name)) as name,
           sum(i.qty) as qty, sum(i.line_total_cents) as revenue
    from o
    join public.order_items i on i.order_id = o.id
    left join public.products p on p.id = i.product_id
    group by i.product_id, case when i.product_id is null then i.name end
    order by revenue desc, name
    limit 10
  ),
  designs as (
    select d.id, d.title as name, count(*) as orders, sum(o.total_cents) as revenue
    from o
    join public.quotes q on q.order_id = o.id
    join public.gallery_designs d on d.id = q.design_id
    group by d.id
    order by orders desc, revenue desc, name
    limit 10
  )
  select jsonb_build_object(
    'bucket', v_bucket,
    'orders', (select count(*) from o),
    'revenue_cents', (select coalesce(sum(total_cents), 0) from o),
    'series', (select jsonb_agg(jsonb_build_object(
        'start', greatest(start, v_from), 'orders', orders, 'revenue_cents', revenue) order by start)
      from series),
    'services', (select coalesce(jsonb_agg(jsonb_build_object(
        'key', key, 'name', name, 'orders', orders, 'revenue_cents', revenue)
        order by revenue desc, key), '[]') from services),
    'products', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', product_id, 'name', name, 'qty', qty, 'revenue_cents', revenue)
        order by revenue desc, name), '[]') from products),
    'designs', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', id, 'name', name, 'orders', orders, 'revenue_cents', revenue)
        order by orders desc, revenue desc, name), '[]') from designs)
  ) into v_result;
  return v_result;
end;
$$;

-- New versus returning customers per month, repeat rate, average order and spend per service.
-- A customer is "new" in the month of their first order ever, "returning" in every later month.
create or replace function public.customer_report(p_from date, p_to date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_from date := p_from;
  v_result jsonb;
begin
  perform public.require_staff('manager');
  if p_to is null or p_from > p_to then
    raise exception 'validation' using errcode = 'P0001';
  end if;
  if v_from is null then
    select least(coalesce((min(placed_at) at time zone 'Asia/Colombo')::date, p_to), p_to)
    into v_from from public.orders;
  end if;

  with history as materialized (
    select o.id, o.customer_id, o.kind, o.status, o.total_cents,
           (o.placed_at at time zone 'Asia/Colombo')::date as day
    from public.orders o
    where o.customer_id is not null
      and o.placed_at < (p_to + 1)::timestamp at time zone 'Asia/Colombo'
      and o.status not in ('cancelled', 'declined', 'expired')
  ),
  buyers as (
    select customer_id, date_trunc('month', min(day)::timestamp) as first_month, count(*) as orders,
           bool_or(day >= v_from) as active
    from history group by customer_id
  ),
  monthly as (
    select distinct date_trunc('month', day::timestamp) as month, customer_id
    from history where day >= v_from
  ),
  months as (
    select m.start::date as start,
           count(b.customer_id) filter (where b.first_month = m.start) as new_count,
           count(b.customer_id) filter (where b.first_month < m.start) as returning_count
    from generate_series(date_trunc('month', v_from::timestamp), p_to::timestamp, '1 month') as m(start)
    left join monthly on monthly.month = m.start
    left join buyers b on b.customer_id = monthly.customer_id
    group by 1
  ),
  done as (select * from history where day >= v_from and status = 'completed'),
  services as (
    select case d.kind when 'shop' then 'shop' when 'reload' then 'mobile-reload'
                else q.service_slug end as key,
           max(s.name) as name, count(*) as orders, sum(d.total_cents) as spend
    from done d
    left join public.quotes q on q.order_id = d.id
    left join public.services s on s.slug = q.service_slug
    group by 1
  )
  select jsonb_build_object(
    'customers', (select count(*) from buyers where active),
    'repeat_customers', (select count(*) from buyers where active and orders > 1),
    'completed_orders', (select count(*) from done),
    'average_cents', (select coalesce(round(avg(total_cents)), 0) from done),
    'months', (select jsonb_agg(jsonb_build_object(
        'start', start, 'new', new_count, 'returning', returning_count) order by start) from months),
    'services', (select coalesce(jsonb_agg(jsonb_build_object(
        'key', key, 'name', name, 'orders', orders, 'revenue_cents', spend)
        order by spend desc, key), '[]') from services)
  ) into v_result;
  return v_result;
end;
$$;

-- §8.12 "Who are our top 10 customers?". p_order_by: 'spend' (completed orders) or 'orders'.
create or replace function public.top_customers(
  p_from date, p_to date, p_limit integer default 10, p_order_by text default 'spend'
)
returns table (
  customer_id uuid, name text, phone text, orders bigint, completed bigint, spend_cents bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_staff('manager');
  if p_to is null or p_from > p_to or p_order_by not in ('spend', 'orders')
     or p_limit not between 1 and 1000 then
    raise exception 'validation' using errcode = 'P0001';
  end if;
  return query
  with t as (
    select o.customer_id as id, count(*) as orders,
           count(*) filter (where o.status = 'completed') as completed,
           coalesce(sum(o.total_cents) filter (where o.status = 'completed'), 0)::bigint as spend
    from public.orders o
    where o.customer_id is not null
      and (p_from is null or o.placed_at >= p_from::timestamp at time zone 'Asia/Colombo')
      and o.placed_at < (p_to + 1)::timestamp at time zone 'Asia/Colombo'
      and o.status not in ('cancelled', 'declined', 'expired')
    group by o.customer_id
  )
  select c.id, c.name, c.phone_e164, t.orders, t.completed, t.spend
  from t join public.customers c on c.id = t.id
  where p_order_by = 'orders' or t.spend > 0
  order by case when p_order_by = 'spend' then t.spend else t.orders end desc,
           t.spend desc, t.orders desc, c.id
  limit p_limit;
end;
$$;

revoke all on function public.sales_report(date, date) from public, anon;
revoke all on function public.customer_report(date, date) from public, anon;
revoke all on function public.top_customers(date, date, integer, text) from public, anon;
grant execute on function public.sales_report(date, date) to authenticated;
grant execute on function public.customer_report(date, date) to authenticated;
grant execute on function public.top_customers(date, date, integer, text) to authenticated;
