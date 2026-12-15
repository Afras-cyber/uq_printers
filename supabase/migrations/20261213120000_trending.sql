-- S5.1: trending engine (Plan §8.8) — design view/quote events, hourly trend_score refresh,
-- and a generic fixed-window rate limiter for public server actions.

create extension if not exists pg_cron;

-- ---------------------------------------------------------------------------
-- updated_at on gallery_designs tracks content edits only
-- ---------------------------------------------------------------------------
-- refresh_trending() rewrites the stats columns every hour; that must not look like an edit
-- (updated_at feeds the sitemap's lastModified and admin "recently changed" lists).
create or replace function public.gallery_designs_touch()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_stats constant text[] := array['trend_score', 'view_count', 'quote_count', 'updated_at'];
begin
  if (to_jsonb(new) - v_stats) is distinct from (to_jsonb(old) - v_stats) then
    new.updated_at := now();
  end if;
  return new;
end;
$$;

drop trigger gallery_designs_set_updated_at on public.gallery_designs;
create trigger gallery_designs_touch before update on public.gallery_designs
  for each row execute function public.gallery_designs_touch();

-- ---------------------------------------------------------------------------
-- Events
-- ---------------------------------------------------------------------------
-- Adds one view or quote to today's (Asia/Colombo) counter for a published design.
-- The app counts a view once per visitor per day (first-party cookie) and rate-limits
-- callers before getting here; this function only aggregates. Returns false for a
-- missing or unpublished design.
create or replace function public.record_design_event(
  p_design_id uuid,
  p_kind public.design_event_kind
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.gallery_designs where id = p_design_id and is_published
  ) then
    return false;
  end if;

  insert into public.design_events (design_id, kind, day, count)
  values (p_design_id, p_kind, (now() at time zone 'Asia/Colombo')::date, 1)
  on conflict (design_id, kind, day)
    do update set count = public.design_events.count + 1;
  return true;
end;
$$;

-- ---------------------------------------------------------------------------
-- Trending refresh
-- ---------------------------------------------------------------------------
-- trend_score = 1000 * pinned + 5 * quotes_last_30d + 1 * views_last_30d (Colombo days,
-- today included). view_count / quote_count are all-time totals for the "Popular" sort.
create or replace function public.refresh_trending()
returns void
language sql
security definer
set search_path = ''
as $$
  with totals as (
    select
      d.id,
      coalesce(sum(e.count) filter (where e.kind = 'view'), 0)::int as views_all,
      coalesce(sum(e.count) filter (where e.kind = 'quote'), 0)::int as quotes_all,
      coalesce(sum(e.count) filter (
        where e.kind = 'view' and e.day > (now() at time zone 'Asia/Colombo')::date - 30
      ), 0) as views_30,
      coalesce(sum(e.count) filter (
        where e.kind = 'quote' and e.day > (now() at time zone 'Asia/Colombo')::date - 30
      ), 0) as quotes_30
    from public.gallery_designs d
    left join public.design_events e on e.design_id = d.id
    group by d.id
  )
  update public.gallery_designs d
  set
    trend_score = 1000 * d.pinned::int + 5 * t.quotes_30 + t.views_30,
    view_count = t.views_all,
    quote_count = t.quotes_all
  from totals t
  where t.id = d.id
    and (
      d.trend_score is distinct from 1000 * d.pinned::int + 5 * t.quotes_30 + t.views_30
      or d.view_count is distinct from t.views_all
      or d.quote_count is distinct from t.quotes_all
    );
$$;

-- Pinning is an admin action and must reorder immediately, not at the next hourly run.
create or replace function public.gallery_designs_pin_score()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.pinned is distinct from old.pinned then
    new.trend_score := new.trend_score + 1000 * (new.pinned::int - old.pinned::int);
  end if;
  return new;
end;
$$;

create trigger gallery_designs_pin_score before update of pinned on public.gallery_designs
  for each row execute function public.gallery_designs_pin_score();

-- ---------------------------------------------------------------------------
-- Rate limiting
-- ---------------------------------------------------------------------------
-- Fixed-window counter in rate_limits. Returns true while the caller is within p_limit
-- hits for the current window. Keys are built by the server (e.g. "design_view:<ip hash>").
create or replace function public.consume_rate_limit(
  p_key text,
  p_limit integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_window timestamptz;
  v_count integer;
begin
  if p_limit < 1 or p_window_seconds < 1 then
    raise exception 'limit and window must be positive' using errcode = 'check_violation';
  end if;
  v_window := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);

  insert into public.rate_limits (key, window_start, count)
  values (p_key, v_window, 1)
  on conflict (key, window_start)
    do update set count = public.rate_limits.count + 1
  returning count into v_count;

  return v_count <= p_limit;
end;
$$;

-- Server-only RPCs: the service-role client calls them after its own checks.
revoke all on function public.record_design_event(uuid, public.design_event_kind)
  from public, anon, authenticated;
revoke all on function public.refresh_trending() from public, anon, authenticated;
revoke all on function public.consume_rate_limit(text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.record_design_event(uuid, public.design_event_kind) to service_role;
grant execute on function public.refresh_trending() to service_role;
grant execute on function public.consume_rate_limit(text, integer, integer) to service_role;

-- ---------------------------------------------------------------------------
-- Backfill and schedule
-- ---------------------------------------------------------------------------
-- Existing counters (seed / imported data) become today's events, so the first refresh
-- keeps the current ranking instead of resetting it. A fresh database has nothing to copy.
insert into public.design_events (design_id, kind, day, count)
select id, 'view', (now() at time zone 'Asia/Colombo')::date, view_count
from public.gallery_designs where view_count > 0
on conflict (design_id, kind, day) do nothing;

insert into public.design_events (design_id, kind, day, count)
select id, 'quote', (now() at time zone 'Asia/Colombo')::date, quote_count
from public.gallery_designs where quote_count > 0
on conflict (design_id, kind, day) do nothing;

select public.refresh_trending();

-- Hourly at minute 5; cron.schedule replaces a job with the same name.
select cron.schedule('refresh-trending', '5 * * * *', $$select public.refresh_trending()$$);
