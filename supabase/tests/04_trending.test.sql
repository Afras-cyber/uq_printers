begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

-- Isolated fixtures (restored by the final rollback).
delete from design_events;
delete from design_images;
delete from gallery_designs;
delete from rate_limits;

select plan(24);

-- Functions exist and are server-only
select has_function('public', 'record_design_event', array['uuid', 'design_event_kind']);
select has_function('public', 'refresh_trending', array[]::text[]);
select has_function('public', 'consume_rate_limit', array['text', 'integer', 'integer']);
select ok(
  not has_function_privilege('anon', 'public.record_design_event(uuid, public.design_event_kind)', 'execute')
  and not has_function_privilege('authenticated', 'public.record_design_event(uuid, public.design_event_kind)', 'execute'),
  'anon/authenticated cannot record design events directly'
);
select ok(
  not has_function_privilege('anon', 'public.refresh_trending()', 'execute')
  and not has_function_privilege('authenticated', 'public.refresh_trending()', 'execute'),
  'anon/authenticated cannot run refresh_trending'
);
select ok(
  not has_function_privilege('anon', 'public.consume_rate_limit(text, integer, integer)', 'execute')
  and not has_function_privilege('authenticated', 'public.consume_rate_limit(text, integer, integer)', 'execute'),
  'anon/authenticated cannot touch rate limits'
);
select ok(
  has_function_privilege('service_role', 'public.record_design_event(uuid, public.design_event_kind)', 'execute'),
  'service_role can record design events'
);

-- Schedule
select is(
  (select count(*)::int from cron.job where jobname = 'refresh-trending' and schedule = '5 * * * *'),
  1,
  'refresh_trending is scheduled hourly'
);

-- Fixtures: A pinned, B and C plain, D unpublished (service from the seed).
insert into gallery_designs (id, slug, title, service_slug, pinned, is_published, updated_at) values
  ('00000000-0000-0000-0000-00000000d0a1', 'e2e-a', 'A', 'invitations', true, true, '2020-01-01'),
  ('00000000-0000-0000-0000-00000000d0b2', 'e2e-b', 'B', 'invitations', false, true, '2020-01-01'),
  ('00000000-0000-0000-0000-00000000d0c3', 'e2e-c', 'C', 'invitations', false, true, '2020-01-01'),
  ('00000000-0000-0000-0000-00000000d0d4', 'e2e-d', 'D', 'invitations', false, false, '2020-01-01');

-- record_design_event aggregates per design, kind and Colombo day
select ok(record_design_event('00000000-0000-0000-0000-00000000d0b2', 'view'), 'view recorded');
select ok(record_design_event('00000000-0000-0000-0000-00000000d0b2', 'view'), 'second view recorded');
select is(
  (select count from design_events where design_id = '00000000-0000-0000-0000-00000000d0b2' and kind = 'view'),
  2,
  'two views on the same day share one row'
);
select is(
  (select count(*)::int from design_events where design_id = '00000000-0000-0000-0000-00000000d0b2'),
  1,
  'no per-visitor rows'
);
select ok(
  not record_design_event('00000000-0000-0000-0000-00000000d0d4', 'view'),
  'unpublished design is ignored'
);
select is(
  (select count(*)::int from design_events where design_id = '00000000-0000-0000-0000-00000000d0d4'),
  0,
  'nothing stored for an unpublished design'
);

select ok(record_design_event('00000000-0000-0000-0000-00000000d0c3', 'quote'), 'quote recorded');
-- An old burst of views (outside the 30-day window) must not count toward trending.
insert into design_events (design_id, kind, day, count) values
  ('00000000-0000-0000-0000-00000000d0b2', 'view', (now() at time zone 'Asia/Colombo')::date - 40, 100);

select refresh_trending();

select is(
  (select array_agg(slug order by trend_score desc, slug)
   from gallery_designs where slug like 'e2e-%' and is_published),
  array['e2e-a', 'e2e-c', 'e2e-b'],
  'pinned first, then a quote (5) above two views (2)'
);
select is(
  (select trend_score from gallery_designs where slug = 'e2e-b'),
  2::numeric,
  'views older than 30 days do not count toward trend_score'
);
select is(
  (select view_count from gallery_designs where slug = 'e2e-b'),
  102,
  'view_count is the all-time total (Popular sort)'
);
select is(
  (select trend_score from gallery_designs where slug = 'e2e-a'),
  1000::numeric,
  'pinned design scores 1000'
);
select is(
  (select count(*)::int from gallery_designs where slug like 'e2e-%' and updated_at = '2020-01-01'),
  4,
  'refreshing scores does not touch updated_at'
);

-- Pinning reorders immediately; a content edit still bumps updated_at.
update gallery_designs set pinned = true where slug = 'e2e-b';
select is(
  (select trend_score from gallery_designs where slug = 'e2e-b'),
  1002::numeric,
  'pinning adds 1000 at once'
);
update gallery_designs set title = 'C renamed' where slug = 'e2e-c';
select ok(
  (select updated_at > '2020-01-01' from gallery_designs where slug = 'e2e-c'),
  'a content edit updates updated_at'
);

-- consume_rate_limit: fixed window
select is(
  array[
    consume_rate_limit('test:key', 2, 3600),
    consume_rate_limit('test:key', 2, 3600),
    consume_rate_limit('test:key', 2, 3600)
  ],
  array[true, true, false],
  'third hit in the window is refused'
);
select throws_ok(
  $$select consume_rate_limit('test:key', 0, 60)$$,
  '23514',
  'limit and window must be positive',
  'rejects a non-positive limit'
);

select * from finish();
rollback;
