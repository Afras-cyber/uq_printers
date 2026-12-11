-- S1.2 (Migration 2): catalogue — categories, products, product_images, services.
-- RLS is enabled here with no policies (closed by default); S1.4 adds the policy matrix.

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null,
  name_i18n jsonb not null default '{}'::jsonb,
  kind public.product_kind not null,
  parent_id uuid references public.categories (id) on delete restrict,
  sort integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (parent_id is null or parent_id <> id)
);
create index categories_parent_id_idx on public.categories (parent_id);
create index categories_kind_sort_idx on public.categories (kind, sort);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  old_slugs text[] not null default '{}',
  name text not null,
  name_i18n jsonb not null default '{}'::jsonb,
  category_id uuid not null references public.categories (id) on delete restrict,
  kind public.product_kind not null,
  description text,
  price_cents integer not null check (price_cents >= 0),
  compare_at_cents integer check (compare_at_cents is null or compare_at_cents > price_cents),
  stock_qty integer check (stock_qty is null or stock_qty >= 0), -- null = unlimited
  low_stock_at integer check (low_stock_at is null or low_stock_at >= 0),
  is_published boolean not null default false,
  -- Books and past papers
  grade text,
  medium text,
  subject text,
  year smallint check (year is null or year between 1950 and 2100),
  search tsvector generated always as (
    setweight(to_tsvector('simple'::regconfig, coalesce(name, '')), 'A')
    || setweight(to_tsvector('simple'::regconfig, coalesce(subject, '') || ' ' || coalesce(grade, '')), 'B')
    || setweight(to_tsvector('simple'::regconfig, coalesce(description, '')), 'C')
  ) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index products_category_id_idx on public.products (category_id);
create index products_kind_published_idx on public.products (kind, is_published);
create index products_past_paper_filters_idx on public.products (grade, subject, year, medium)
  where kind = 'past_paper';
create index products_search_idx on public.products using gin (search);
create index products_name_trgm_idx on public.products using gin (name extensions.gin_trgm_ops);
create index products_old_slugs_idx on public.products using gin (old_slugs);

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  path text not null,
  alt text not null default '',
  sort integer not null default 0,
  created_at timestamptz not null default now()
);
create index product_images_product_sort_idx on public.product_images (product_id, sort);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null,
  name_i18n jsonb not null default '{}'::jsonb,
  summary text,
  summary_i18n jsonb not null default '{}'::jsonb,
  config jsonb not null default '{}'::jsonb, -- option lists, price hints
  sort integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger categories_set_updated_at before update on public.categories
  for each row execute function public.set_updated_at();
create trigger products_set_updated_at before update on public.products
  for each row execute function public.set_updated_at();
create trigger services_set_updated_at before update on public.services
  for each row execute function public.set_updated_at();

alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_images enable row level security;
alter table public.services enable row level security;
