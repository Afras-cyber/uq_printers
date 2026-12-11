-- S1.2 (Migration 3): gallery — designs, images, aggregated view/quote events.

create table public.gallery_designs (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  old_slugs text[] not null default '{}',
  title text not null,
  title_i18n jsonb not null default '{}'::jsonb,
  description text,
  service_slug text not null references public.services (slug) on update cascade on delete restrict,
  sizes text[] not null default '{}',
  papers text[] not null default '{}',
  finishes text[] not null default '{}',
  languages text[] not null default '{}',
  colours text[] not null default '{}',
  occasions text[] not null default '{}',
  pinned boolean not null default false,
  trend_score numeric not null default 0,
  view_count integer not null default 0 check (view_count >= 0),
  quote_count integer not null default 0 check (quote_count >= 0),
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index gallery_designs_service_slug_idx on public.gallery_designs (service_slug);
create index gallery_designs_sizes_idx on public.gallery_designs using gin (sizes);
create index gallery_designs_papers_idx on public.gallery_designs using gin (papers);
create index gallery_designs_finishes_idx on public.gallery_designs using gin (finishes);
create index gallery_designs_languages_idx on public.gallery_designs using gin (languages);
create index gallery_designs_colours_idx on public.gallery_designs using gin (colours);
create index gallery_designs_occasions_idx on public.gallery_designs using gin (occasions);
create index gallery_designs_old_slugs_idx on public.gallery_designs using gin (old_slugs);
-- Keyset pagination for the three sorts (D4): trending, newest, popular.
create index gallery_designs_trending_idx on public.gallery_designs (trend_score desc, id)
  where is_published;
create index gallery_designs_newest_idx on public.gallery_designs (created_at desc, id)
  where is_published;
create index gallery_designs_popular_idx on public.gallery_designs ((view_count + quote_count) desc, id)
  where is_published;

create table public.design_images (
  id uuid primary key default gen_random_uuid(),
  design_id uuid not null references public.gallery_designs (id) on delete cascade,
  path text not null,
  alt text not null default '',
  sort integer not null default 0,
  created_at timestamptz not null default now()
);
create index design_images_design_sort_idx on public.design_images (design_id, sort);

-- One row per design, kind and day: aggregated counters, never per-visitor rows.
create table public.design_events (
  id uuid primary key default gen_random_uuid(),
  design_id uuid not null references public.gallery_designs (id) on delete cascade,
  kind public.design_event_kind not null,
  day date not null default ((now() at time zone 'Asia/Colombo')::date),
  count integer not null default 1 check (count >= 0),
  created_at timestamptz not null default now(),
  unique (design_id, kind, day)
);
create index design_events_day_idx on public.design_events (day);

create trigger gallery_designs_set_updated_at before update on public.gallery_designs
  for each row execute function public.set_updated_at();

alter table public.gallery_designs enable row level security;
alter table public.design_images enable row level security;
alter table public.design_events enable row level security;
