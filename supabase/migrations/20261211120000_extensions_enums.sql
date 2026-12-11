-- S1.1: extensions, enums, updated_at helper, order code sequence.

create extension if not exists pgcrypto with schema extensions;
create extension if not exists pg_trgm with schema extensions;

-- Enums (Architecture Plan §6 / §6.1)
create type public.order_kind as enum ('shop', 'quote', 'reload');
create type public.order_status as enum (
  'received', 'quote_ready', 'quote_accepted', 'awaiting_payment',
  'payment_review', 'payment_confirmed', 'confirmed', 'proofing', 'printing', 'packing', 'ready',
  'dispatched', 'delivered', 'completed', 'cancelled', 'declined', 'expired'
);
create type public.payment_method as enum ('cod', 'bank_transfer');
create type public.payment_status as enum ('pending', 'slip_uploaded', 'confirmed', 'rejected', 'refunded');
create type public.fulfilment as enum ('pickup', 'local_delivery', 'courier');
create type public.product_kind as enum ('stationery', 'school_book', 'story_book', 'past_paper');
create type public.offer_kind as enum ('percent', 'fixed', 'free_delivery');
create type public.staff_role as enum ('owner', 'manager', 'staff');
create type public.offer_target_type as enum (
  'all', 'all_services', 'all_products', 'service', 'product_kind', 'category', 'product', 'design'
);
create type public.closure_kind as enum ('poya', 'holiday', 'other');
create type public.order_file_kind as enum ('design', 'slip', 'proof');
create type public.design_event_kind as enum ('view', 'quote');

-- Shared trigger: keep updated_at current on edited tables.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- orders.code = 'UP-' || nextval('order_code_seq'); only RPCs (security definer) may advance it.
create sequence public.order_code_seq start 1001;
revoke all on sequence public.order_code_seq from anon, authenticated;
