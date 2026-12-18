-- Create a public Supabase Storage bucket for BlockNote file/image uploads.
-- Run in the Supabase SQL editor if the bucket does not already exist.
insert into storage.buckets (id, name, public, file_size_limit)
values ('file-attachments', 'file-attachments', true, 52428800)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit;

-- Public read access for attachment URLs stored in document blocks.
drop policy if exists "Public read file attachments" on storage.objects;
create policy "Public read file attachments"
  on storage.objects for select
  using (bucket_id = 'file-attachments');

-- Authenticated users can upload attachments.
drop policy if exists "Authenticated upload file attachments" on storage.objects;
create policy "Authenticated upload file attachments"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'file-attachments');

-- Owners can update/remove their own uploaded attachments.
drop policy if exists "Owners update file attachments" on storage.objects;
create policy "Owners update file attachments"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'file-attachments' and owner = auth.uid())
  with check (bucket_id = 'file-attachments' and owner = auth.uid());

drop policy if exists "Owners delete file attachments" on storage.objects;
create policy "Owners delete file attachments"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'file-attachments' and owner = auth.uid());
