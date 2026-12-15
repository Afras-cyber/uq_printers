-- S10.3: orders and payments are published to Realtime, and only staff may read them
-- (postgres_changes applies the subscriber's select policies).
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(4);

select ok(
  exists (select 1 from pg_publication_tables
          where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'orders'),
  'orders is in the supabase_realtime publication'
);
select ok(
  exists (select 1 from pg_publication_tables
          where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'payments'),
  'payments is in the supabase_realtime publication'
);
select ok(
  not exists (select 1 from pg_policies
              where schemaname = 'public' and tablename in ('orders', 'payments')
                and cmd in ('SELECT', 'ALL') and 'anon' = any(roles)),
  'anon has no select policy on orders or payments'
);
select ok(
  not exists (select 1 from pg_publication_tables
              where pubname = 'supabase_realtime' and schemaname = 'public'
                and tablename in ('order_notes', 'customers', 'notification_outbox')),
  'staff-only and contact tables are not published'
);

select * from finish();
rollback;
