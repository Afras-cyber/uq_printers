-- S1.4 (Migration 10): storage buckets and storage.objects policies (Plan §6 Storage, D3).
-- Customer uploads use signed upload URLs created server-side (S7.1), so anon needs no policy.
-- application/octet-stream is allowed because browsers send it for AI/PSD/CDR; S7.1 verifies magic bytes.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('catalog', 'catalog', true, 2 * 1024 * 1024,
   array['image/webp', 'image/jpeg', 'image/png']),
  ('incoming', 'incoming', false, 20 * 1024 * 1024,
   array[
     'application/pdf', 'image/jpeg', 'image/png',
     'application/postscript', 'application/illustrator',
     'image/vnd.adobe.photoshop', 'application/x-photoshop',
     'application/vnd.corel-draw', 'application/x-cdr', 'image/x-cdr',
     'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/vnd.ms-excel',
     'text/csv', 'application/octet-stream'
   ]),
  ('orders', 'orders', false, 20 * 1024 * 1024,
   array[
     'application/pdf', 'image/jpeg', 'image/png',
     'application/postscript', 'application/illustrator',
     'image/vnd.adobe.photoshop', 'application/x-photoshop',
     'application/vnd.corel-draw', 'application/x-cdr', 'image/x-cdr',
     'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/vnd.ms-excel',
     'text/csv', 'application/octet-stream'
   ])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- catalog: public bucket (served by public URL); owner/manager upload and manage images.
create policy catalog_manager_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'catalog' and (select public.has_staff_role('{owner,manager}'::public.staff_role[])));
create policy catalog_manager_update on storage.objects
  for update to authenticated
  using (bucket_id = 'catalog' and (select public.has_staff_role('{owner,manager}'::public.staff_role[])))
  with check (bucket_id = 'catalog' and (select public.has_staff_role('{owner,manager}'::public.staff_role[])));
create policy catalog_manager_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'catalog' and (select public.has_staff_role('{owner,manager}'::public.staff_role[])));

-- orders: staff read (signed URLs) and upload proofs.
create policy orders_bucket_staff_read on storage.objects
  for select to authenticated
  using (bucket_id = 'orders' and (select public.is_staff()));
create policy orders_bucket_staff_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'orders' and (select public.is_staff()));

-- incoming: no policies; only the service role reads, moves and cleans it up.
