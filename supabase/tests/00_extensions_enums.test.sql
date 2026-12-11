begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(19);

select has_extension('pgcrypto');
select has_extension('pg_trgm');

select enum_has_labels('public', 'order_kind', array['shop', 'quote', 'reload']);
select enum_has_labels('public', 'order_status', array[
  'received', 'quote_ready', 'quote_accepted', 'awaiting_payment',
  'payment_review', 'payment_confirmed', 'confirmed', 'proofing', 'printing', 'packing', 'ready',
  'dispatched', 'delivered', 'completed', 'cancelled', 'declined', 'expired'
]);
select enum_has_labels('public', 'payment_method', array['cod', 'bank_transfer']);
select enum_has_labels('public', 'payment_status', array['pending', 'slip_uploaded', 'confirmed', 'rejected', 'refunded']);
select enum_has_labels('public', 'fulfilment', array['pickup', 'local_delivery', 'courier']);
select enum_has_labels('public', 'product_kind', array['stationery', 'school_book', 'story_book', 'past_paper']);
select enum_has_labels('public', 'offer_kind', array['percent', 'fixed', 'free_delivery']);
select enum_has_labels('public', 'staff_role', array['owner', 'manager', 'staff']);
select enum_has_labels('public', 'offer_target_type', array[
  'all', 'all_services', 'all_products', 'service', 'product_kind', 'category', 'product', 'design'
]);
select enum_has_labels('public', 'closure_kind', array['poya', 'holiday', 'other']);
select enum_has_labels('public', 'order_file_kind', array['design', 'slip', 'proof']);
select enum_has_labels('public', 'design_event_kind', array['view', 'quote']);

select has_function('public', 'set_updated_at', array[]::text[]);
select function_returns('public', 'set_updated_at', array[]::text[], 'trigger');

select has_sequence('public', 'order_code_seq', 'order_code_seq exists');
select is(
  (select start_value from pg_sequences where schemaname = 'public' and sequencename = 'order_code_seq'),
  1001::bigint,
  'order_code_seq starts at 1001'
);
select ok(
  not has_sequence_privilege('anon', 'public.order_code_seq', 'usage'),
  'anon cannot use order_code_seq'
);

select * from finish();
rollback;
