-- S1.3 (Migration 5): shop settings, bank details, opening hours, closures, delivery areas.

-- Single row. Public-readable from S1.4; bank details live in their own staff-only table.
create table public.shop_settings (
  id uuid primary key default gen_random_uuid(),
  singleton boolean not null default true unique check (singleton),
  shop_name text not null default 'Unique Printers',
  phone text,
  whatsapp_number text,
  email text,
  address text,
  courier_fee_hint text,
  emergency_closed boolean not null default false,
  emergency_message text,
  -- Mobile reload (Plan §17 #6)
  reload_providers text[] not null default '{dialog,mobitel,hutch,airtel}',
  reload_min_cents integer not null default 5000 check (reload_min_cents > 0),
  reload_max_cents integer not null default 500000,
  -- Lifecycle periods
  quote_valid_days integer not null default 7 check (quote_valid_days > 0),
  unpaid_expiry_days integer not null default 3 check (unpaid_expiry_days > 0),
  customer_retention_years integer not null default 3 check (customer_retention_years > 0),
  -- COD handling charge (§6.1, §8.4a)
  cod_fee_enabled boolean not null default false,
  cod_fee_cents integer not null default 0 check (cod_fee_cents >= 0),
  cod_fee_waive_above_cents integer check (cod_fee_waive_above_cents is null or cod_fee_waive_above_cents > 0),
  cod_fee_waived_with_free_delivery boolean not null default false,
  -- Global free delivery (§6.1, §8.4a)
  free_delivery_enabled boolean not null default false,
  free_delivery_min_subtotal_cents integer
    check (free_delivery_min_subtotal_cents is null or free_delivery_min_subtotal_cents >= 0),
  free_delivery_starts_at timestamptz,
  free_delivery_ends_at timestamptz,
  free_delivery_fulfilment public.fulfilment[] not null default '{local_delivery,courier}',
  free_delivery_banner text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (reload_max_cents >= reload_min_cents),
  check (free_delivery_ends_at is null or free_delivery_starts_at is null
         or free_delivery_ends_at > free_delivery_starts_at),
  check (not ('pickup' = any (free_delivery_fulfilment)))
);

-- Single row, staff only. Customers see it through server-side RPCs on the payment page.
create table public.bank_details (
  id uuid primary key default gen_random_uuid(),
  singleton boolean not null default true unique check (singleton),
  bank_name text not null,
  branch text,
  account_name text not null,
  account_number text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.opening_hours (
  id uuid primary key default gen_random_uuid(),
  weekday smallint not null unique check (weekday between 0 and 6), -- 0 = Sunday (Asia/Colombo)
  opens time,
  closes time,
  is_closed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (is_closed or (opens is not null and closes is not null and opens < closes))
);

create table public.closures (
  id uuid primary key default gen_random_uuid(),
  date date not null unique,
  reason text not null,
  kind public.closure_kind not null default 'other',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.delivery_areas (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  cod_allowed boolean not null default false,
  local_delivery boolean not null default false,
  fee_cents integer not null default 0 check (fee_cents >= 0),
  cod_fee_cents integer check (cod_fee_cents is null or cod_fee_cents >= 0), -- null = global fee
  free_delivery_eligible boolean not null default true,
  sort integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (not cod_allowed or local_delivery)
);

create trigger shop_settings_set_updated_at before update on public.shop_settings
  for each row execute function public.set_updated_at();
create trigger bank_details_set_updated_at before update on public.bank_details
  for each row execute function public.set_updated_at();
create trigger opening_hours_set_updated_at before update on public.opening_hours
  for each row execute function public.set_updated_at();
create trigger closures_set_updated_at before update on public.closures
  for each row execute function public.set_updated_at();
create trigger delivery_areas_set_updated_at before update on public.delivery_areas
  for each row execute function public.set_updated_at();

alter table public.shop_settings enable row level security;
alter table public.bank_details enable row level security;
alter table public.opening_hours enable row level security;
alter table public.closures enable row level security;
alter table public.delivery_areas enable row level security;
