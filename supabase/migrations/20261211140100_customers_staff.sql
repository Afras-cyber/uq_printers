-- S1.3 (Migration 6): staff profiles, staff-only customers list, customer notes.

create table public.staff_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  name text not null,
  role public.staff_role not null default 'staff',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Identity is the normalised E.164 phone. Never readable by anon (§6.1).
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  phone_e164 text not null unique,
  name text,
  email text,
  whatsapp_phone text check (whatsapp_phone is null or whatsapp_phone ~ '^\+[1-9][0-9]{7,14}$'),
  first_order_at timestamptz,
  last_order_at timestamptz,
  orders_count integer not null default 0 check (orders_count >= 0),
  completed_orders_count integer not null default 0 check (completed_orders_count >= 0),
  cancelled_orders_count integer not null default 0 check (cancelled_orders_count >= 0),
  lifetime_spend_cents bigint not null default 0 check (lifetime_spend_cents >= 0),
  largest_order_cents integer not null default 0 check (largest_order_cents >= 0),
  tags text[] not null default '{}',
  marketing_opt_in boolean not null default false,
  is_blocked boolean not null default false,
  blocked_reason text,
  anonymized_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (not is_blocked or blocked_reason is not null),
  check (
    phone_e164 ~ '^\+[1-9][0-9]{7,14}$'
    or (anonymized_at is not null and phone_e164 ~ '^anon:[0-9a-f]{64}$')
  )
);
create index customers_last_order_at_idx on public.customers (last_order_at);
create index customers_tags_idx on public.customers using gin (tags);
create index customers_name_trgm_idx on public.customers using gin (name extensions.gin_trgm_ops);

create table public.customer_notes (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers (id) on delete cascade,
  staff_id uuid references public.staff_profiles (id) on delete set null,
  body text not null check (length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index customer_notes_customer_id_idx on public.customer_notes (customer_id, created_at desc);

create trigger staff_profiles_set_updated_at before update on public.staff_profiles
  for each row execute function public.set_updated_at();
create trigger customers_set_updated_at before update on public.customers
  for each row execute function public.set_updated_at();

alter table public.staff_profiles enable row level security;
alter table public.customers enable row level security;
alter table public.customer_notes enable row level security;
