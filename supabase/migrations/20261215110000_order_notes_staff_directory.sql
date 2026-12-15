-- S10.2: what the order detail page needs beyond S10.1.
--
-- 1. order_notes: internal staff notes on an order (Plan §11.2 "internal notes"). Never shown
--    to the customer (order_messages is the customer thread). Append only; staff write as
--    themselves; audited like the other staff-writable tables.
-- 2. staff_directory(): id + name of every staff member, so the timeline, notes and payment
--    reviews can say who acted. staff_profiles RLS lets a staff member read only their own row
--    (§6 RLS matrix), and roles, emails and active flags stay private.

create table public.order_notes (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  staff_id uuid references public.staff_profiles (id) on delete set null,
  body text not null check (length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index order_notes_order_id_idx on public.order_notes (order_id, created_at);

alter table public.order_notes enable row level security;
revoke all on public.order_notes from anon;

create policy order_notes_staff_read on public.order_notes
  for select to authenticated
  using ((select public.is_staff()));
create policy order_notes_staff_insert on public.order_notes
  for insert to authenticated
  with check ((select public.is_staff()) and staff_id = (select public.current_staff_id()));

create trigger order_notes_append_only before update or delete on public.order_notes
  for each row execute function public.prevent_mutation();
create trigger order_notes_audit after insert or update or delete on public.order_notes
  for each row execute function public.audit_staff_write();

-- Every staff profile (active or not: old events still name who acted), staff callers only.
create or replace function public.staff_directory()
returns table (id uuid, name text)
language sql
stable
security definer
set search_path = ''
as $$
  select s.id, s.name from public.staff_profiles s where public.is_staff() order by s.name;
$$;

revoke all on function public.staff_directory() from public, anon;
grant execute on function public.staff_directory() to authenticated;
