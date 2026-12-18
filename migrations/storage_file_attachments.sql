-- Create the Supabase Storage buckets used by LumenOne:
-- BlockNote attachments, banners, avatars, and workspace logos.
-- Run in the Supabase SQL editor. Safe to re-run if the buckets already exist.
insert into storage.buckets (id, name, public, file_size_limit)
values
  ('file-attachments', 'file-attachments', true, 52428800),
  ('file-banners', 'file-banners', true, 52428800),
  ('avatars', 'avatars', true, 52428800),
  ('workspace-logos', 'workspace-logos', true, 52428800)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit;

-- Public read access for URLs stored in documents, banners, avatars, and logos.
drop policy if exists "Public read file attachments" on storage.objects;
create policy "Public read file attachments"
  on storage.objects for select
  using (bucket_id in ('file-attachments', 'file-banners', 'avatars', 'workspace-logos'));

-- Authenticated users can upload files to the app buckets.
drop policy if exists "Authenticated upload file attachments" on storage.objects;
create policy "Authenticated upload file attachments"
  on storage.objects for insert
  to authenticated
  with check (bucket_id in ('file-attachments', 'file-banners', 'avatars', 'workspace-logos'));

-- Owners can update or remove their own uploaded files.
drop policy if exists "Owners update file attachments" on storage.objects;
create policy "Owners update file attachments"
  on storage.objects for update
  to authenticated
  using (bucket_id in ('file-attachments', 'file-banners', 'avatars', 'workspace-logos') and owner = auth.uid())
  with check (bucket_id in ('file-attachments', 'file-banners', 'avatars', 'workspace-logos') and owner = auth.uid());

drop policy if exists "Owners delete file attachments" on storage.objects;
create policy "Owners delete file attachments"
  on storage.objects for delete
  to authenticated
  using (bucket_id in ('file-attachments', 'file-banners', 'avatars', 'workspace-logos') and owner = auth.uid());
