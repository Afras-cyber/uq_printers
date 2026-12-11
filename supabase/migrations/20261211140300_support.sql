-- S1.3 (Migration 8): audit log, rate limits, idempotency keys, notification outbox.

-- Append only.
create table public.audit_log (
  id uuid primary key default gen_random_uuid(),
  actor uuid references public.staff_profiles (id) on delete set null,
  actor_label text not null default 'system', -- kept when the staff row is gone
  action text not null,
  table_name text,
  row_id text,
  diff jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index audit_log_created_at_idx on public.audit_log (created_at desc);
create index audit_log_table_row_idx on public.audit_log (table_name, row_id);
create index audit_log_actor_idx on public.audit_log (actor);

create trigger audit_log_append_only before update or delete on public.audit_log
  for each row execute function public.prevent_mutation();

create table public.rate_limits (
  key text not null,
  window_start timestamptz not null,
  count integer not null default 1 check (count >= 0),
  primary key (key, window_start)
);
create index rate_limits_window_start_idx on public.rate_limits (window_start);

create table public.idempotency_keys (
  key text primary key,
  scope text not null, -- e.g. place_order, submit_quote, place_reload
  response jsonb,
  created_at timestamptz not null default now()
);
create index idempotency_keys_created_at_idx on public.idempotency_keys (created_at);

create table public.notification_outbox (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references public.orders (id) on delete cascade,
  channel text not null default 'email' check (channel = 'email'),
  template text not null check (template in (
    'order_received', 'quote_ready', 'slip_rejected', 'payment_confirmed', 'dispatched', 'ready_for_pickup'
  )),
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'pending' check (status in ('pending', 'sent', 'failed')),
  attempts integer not null default 0 check (attempts >= 0),
  last_error text,
  next_attempt_at timestamptz not null default now(),
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index notification_outbox_due_idx on public.notification_outbox (next_attempt_at)
  where status = 'pending';
create index notification_outbox_order_id_idx on public.notification_outbox (order_id);

create trigger notification_outbox_set_updated_at before update on public.notification_outbox
  for each row execute function public.set_updated_at();

alter table public.audit_log enable row level security;
alter table public.rate_limits enable row level security;
alter table public.idempotency_keys enable row level security;
alter table public.notification_outbox enable row level security;
