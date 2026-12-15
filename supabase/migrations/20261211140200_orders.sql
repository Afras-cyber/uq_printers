-- S1.3 (Migration 7): order status machine, orders and their child tables.
-- The status-change guard trigger (reads order_transitions) is added in S1.4.

create table public.order_transitions (
  kind public.order_kind not null,
  from_status public.order_status not null,
  to_status public.order_status not null,
  allowed_roles public.staff_role[] not null default '{}',
  customer_allowed boolean not null default false, -- via server actions only
  system_allowed boolean not null default false,   -- RPCs and cron jobs
  primary key (kind, from_status, to_status),
  check (from_status <> to_status)
);

-- Plan §8.2. "all" = owner, manager, staff; "mgr" = owner, manager.
insert into public.order_transitions (kind, from_status, to_status, allowed_roles, customer_allowed, system_allowed)
select t.kind::public.order_kind, t.from_status::public.order_status, t.to_status::public.order_status,
       case t.roles when 'all' then '{owner,manager,staff}'::public.staff_role[]
                    when 'mgr' then '{owner,manager}'::public.staff_role[]
                    else '{}'::public.staff_role[] end,
       t.customer, t.system
from (values
  -- shop: bank transfer and COD paths
  ('shop', 'received', 'awaiting_payment', 'all', false, true),
  ('shop', 'received', 'confirmed', 'all', false, true),
  ('shop', 'awaiting_payment', 'payment_review', 'all', true, false),
  ('shop', 'payment_review', 'payment_confirmed', 'all', false, false),
  ('shop', 'payment_review', 'awaiting_payment', 'all', false, false),
  ('shop', 'payment_confirmed', 'packing', 'all', false, false),
  ('shop', 'confirmed', 'packing', 'all', false, false),
  ('shop', 'packing', 'ready', 'all', false, false),
  ('shop', 'packing', 'dispatched', 'all', false, false),
  ('shop', 'ready', 'completed', 'all', false, false),
  ('shop', 'dispatched', 'delivered', 'all', false, false),
  ('shop', 'delivered', 'completed', 'all', false, false),
  ('shop', 'received', 'cancelled', 'all', true, false),
  ('shop', 'awaiting_payment', 'cancelled', 'all', true, false),
  ('shop', 'payment_review', 'cancelled', 'all', true, false),
  ('shop', 'payment_confirmed', 'cancelled', 'all', false, false),
  ('shop', 'confirmed', 'cancelled', 'all', true, false),
  ('shop', 'packing', 'cancelled', 'mgr', false, false),
  ('shop', 'awaiting_payment', 'expired', 'none', false, true),
  -- quote
  ('quote', 'received', 'quote_ready', 'all', false, false),
  ('quote', 'received', 'declined', 'all', false, false),
  ('quote', 'quote_ready', 'quote_accepted', 'all', true, false),
  ('quote', 'quote_ready', 'expired', 'none', false, true),
  ('quote', 'quote_accepted', 'awaiting_payment', 'all', false, true),
  ('quote', 'quote_accepted', 'confirmed', 'all', false, true),
  ('quote', 'awaiting_payment', 'payment_review', 'all', true, false),
  ('quote', 'payment_review', 'payment_confirmed', 'all', false, false),
  ('quote', 'payment_review', 'awaiting_payment', 'all', false, false),
  ('quote', 'payment_confirmed', 'proofing', 'all', false, false),
  ('quote', 'confirmed', 'proofing', 'all', false, false),
  ('quote', 'proofing', 'printing', 'all', false, false),
  ('quote', 'printing', 'packing', 'all', false, false),
  ('quote', 'packing', 'ready', 'all', false, false),
  ('quote', 'packing', 'dispatched', 'all', false, false),
  ('quote', 'ready', 'completed', 'all', false, false),
  ('quote', 'dispatched', 'delivered', 'all', false, false),
  ('quote', 'delivered', 'completed', 'all', false, false),
  ('quote', 'received', 'cancelled', 'all', true, false),
  ('quote', 'quote_ready', 'cancelled', 'all', true, false),
  ('quote', 'quote_accepted', 'cancelled', 'all', true, false),
  ('quote', 'awaiting_payment', 'cancelled', 'all', true, false),
  ('quote', 'payment_review', 'cancelled', 'all', true, false),
  ('quote', 'payment_confirmed', 'cancelled', 'all', false, false),
  ('quote', 'confirmed', 'cancelled', 'all', true, false),
  ('quote', 'proofing', 'cancelled', 'all', false, false),
  ('quote', 'printing', 'cancelled', 'mgr', false, false),
  ('quote', 'packing', 'cancelled', 'mgr', false, false),
  ('quote', 'ready', 'cancelled', 'mgr', false, false),
  ('quote', 'awaiting_payment', 'expired', 'none', false, true),
  -- reload
  ('reload', 'received', 'awaiting_payment', 'all', false, true),
  ('reload', 'awaiting_payment', 'payment_review', 'all', true, false),
  ('reload', 'payment_review', 'payment_confirmed', 'all', false, false),
  ('reload', 'payment_review', 'awaiting_payment', 'all', false, false),
  ('reload', 'payment_confirmed', 'completed', 'all', false, false),
  ('reload', 'received', 'cancelled', 'all', true, false),
  ('reload', 'awaiting_payment', 'cancelled', 'all', true, false),
  ('reload', 'payment_review', 'cancelled', 'all', true, false),
  ('reload', 'payment_confirmed', 'cancelled', 'mgr', false, false),
  ('reload', 'awaiting_payment', 'expired', 'none', false, true)
) as t (kind, from_status, to_status, roles, customer, system);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default ('UP-' || nextval('public.order_code_seq')),
  kind public.order_kind not null,
  status public.order_status not null default 'received',
  customer_id uuid references public.customers (id) on delete set null,
  phone text not null check (phone ~ '^\+[1-9][0-9]{7,14}$' or phone ~ '^anon:[0-9a-f]{64}$'),
  name text not null,
  email text check (email is null or email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  fulfilment public.fulfilment,
  address jsonb,
  delivery_area_id uuid references public.delivery_areas (id) on delete restrict,
  subtotal_cents integer not null default 0 check (subtotal_cents >= 0),
  discount_cents integer not null default 0 check (discount_cents >= 0),
  delivery_fee_cents integer not null default 0 check (delivery_fee_cents >= 0),
  delivery_fee_pending boolean not null default false, -- courier fee "to be confirmed" by staff
  cod_fee_cents integer not null default 0 check (cod_fee_cents >= 0),
  total_cents integer not null default 0,
  fee_note text,
  pricing_snapshot jsonb not null default '{}'::jsonb,
  coupon_id uuid references public.coupons (id) on delete restrict,
  payment_method public.payment_method, -- null until chosen (quotes before acceptance)
  idempotency_key text unique,
  notes text,
  -- Mobile reload
  reload_provider text,
  reload_phone text check (reload_phone is null or reload_phone ~ '^\+[1-9][0-9]{7,14}$'),
  -- Dispatch details for the "dispatched" email
  courier_name text,
  tracking_number text,
  placed_at timestamptz not null default now(),
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (total_cents = subtotal_cents - discount_cents + delivery_fee_cents + cod_fee_cents),
  check (discount_cents <= subtotal_cents),
  check (not (fulfilment = 'courier' and payment_method = 'cod')),
  check (cod_fee_cents = 0 or (payment_method = 'cod' and fulfilment = 'local_delivery')),
  check ((kind = 'reload') = (reload_provider is not null and reload_phone is not null)),
  check (kind = 'reload' or fulfilment is not null),
  check (fulfilment is distinct from 'local_delivery' or delivery_area_id is not null)
);
create index orders_status_idx on public.orders (status, placed_at desc);
create index orders_kind_status_idx on public.orders (kind, status);
create index orders_customer_id_idx on public.orders (customer_id);
create index orders_phone_idx on public.orders (phone);
create index orders_placed_at_idx on public.orders (placed_at desc);
create index orders_expires_at_idx on public.orders (expires_at) where expires_at is not null;

-- Snapshot of each cart line at the time of the order.
create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  name text not null,
  unit_price_cents integer not null check (unit_price_cents >= 0),
  qty integer not null check (qty > 0),
  line_total_cents integer not null,
  created_at timestamptz not null default now(),
  check (line_total_cents = unit_price_cents * qty)
);
create index order_items_order_id_idx on public.order_items (order_id);
create index order_items_product_id_idx on public.order_items (product_id);

create table public.quotes (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders (id) on delete cascade,
  service_slug text not null references public.services (slug) on update cascade on delete restrict,
  design_id uuid references public.gallery_designs (id) on delete set null,
  spec jsonb not null default '{}'::jsonb, -- size, paper, finish, qty, language, deadline, event date
  status text not null default 'pending'
    check (status in ('pending', 'sent', 'accepted', 'declined', 'expired')),
  valid_until timestamptz,
  sent_at timestamptz,
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status <> 'sent' or valid_until is not null)
);
create index quotes_service_slug_idx on public.quotes (service_slug);
create index quotes_design_id_idx on public.quotes (design_id);

create table public.quote_lines (
  id uuid primary key default gen_random_uuid(),
  quote_id uuid not null references public.quotes (id) on delete cascade,
  label text not null,
  amount_cents integer not null check (amount_cents >= 0),
  sort integer not null default 0,
  created_at timestamptz not null default now()
);
create index quote_lines_quote_id_idx on public.quote_lines (quote_id, sort);

create table public.order_files (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  path text not null unique, -- private `orders` bucket
  kind public.order_file_kind not null,
  original_name text,
  mime text not null,
  size bigint not null check (size > 0),
  created_at timestamptz not null default now()
);
create index order_files_order_id_idx on public.order_files (order_id);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  method public.payment_method not null,
  status public.payment_status not null default 'pending',
  amount_cents integer not null check (amount_cents >= 0),
  slip_file_id uuid references public.order_files (id) on delete set null,
  reviewed_by uuid references public.staff_profiles (id) on delete set null,
  reviewed_at timestamptz,
  reject_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status <> 'rejected' or reject_reason is not null),
  check (status <> 'slip_uploaded' or slip_file_id is not null)
);
create index payments_order_id_idx on public.payments (order_id);
create index payments_status_idx on public.payments (status);

-- Append only (see prevent_mutation below).
create table public.order_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  from_status public.order_status,
  to_status public.order_status not null,
  actor_type text not null check (actor_type in ('staff', 'customer', 'system')),
  actor_id uuid references public.staff_profiles (id) on delete set null,
  note text,
  created_at timestamptz not null default now(),
  check (actor_type = 'staff' or actor_id is null)
);
create index order_events_order_id_idx on public.order_events (order_id, created_at);

create table public.order_messages (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  from_staff boolean not null default false,
  staff_id uuid references public.staff_profiles (id) on delete set null,
  body text not null check (length(body) between 1 and 2000),
  created_at timestamptz not null default now(),
  check (from_staff or staff_id is null)
);
create index order_messages_order_id_idx on public.order_messages (order_id, created_at);

alter table public.coupon_redemptions
  add constraint coupon_redemptions_order_id_fkey
  foreign key (order_id) references public.orders (id) on delete cascade;

-- Shared guard for append-only tables (order_events, audit_log).
create or replace function public.prevent_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception '% is append-only', tg_table_name using errcode = 'insufficient_privilege';
end;
$$;

create trigger order_events_append_only before update or delete on public.order_events
  for each row execute function public.prevent_mutation();

create trigger orders_set_updated_at before update on public.orders
  for each row execute function public.set_updated_at();
create trigger quotes_set_updated_at before update on public.quotes
  for each row execute function public.set_updated_at();
create trigger payments_set_updated_at before update on public.payments
  for each row execute function public.set_updated_at();

alter table public.order_transitions enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.quotes enable row level security;
alter table public.quote_lines enable row level security;
alter table public.order_files enable row level security;
alter table public.payments enable row level security;
alter table public.order_events enable row level security;
alter table public.order_messages enable row level security;
