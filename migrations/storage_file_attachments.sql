-- LumenOne Supabase Storage buckets.
-- Bucket IDs are the exact names used by the app:
--   file-attachments  -> BlockNote document uploads / attachments
--   file-banners      -> workspace, folder, and file banners
--   avatars           -> user profile pictures
--   workspace-logos   -> workspace logos
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('file-attachments', 'file-attachments', true, 52428800, null),
  ('file-banners', 'file-banners', true, 52428800, null),
  ('avatars', 'avatars', true, 52428800, null),
  ('workspace-logos', 'workspace-logos', true, 52428800, null)
on conflict (id) do update
  set name = excluded.name,
      public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "LumenOne public storage read" on storage.objects;
create policy "LumenOne public storage read"
  on storage.objects for select
  to public
  using (
    bucket_id in ('file-attachments', 'file-banners', 'avatars', 'workspace-logos')
  );

drop policy if exists "LumenOne authenticated storage upload" on storage.objects;
create policy "LumenOne authenticated storage upload"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id in ('file-attachments', 'file-banners', 'avatars', 'workspace-logos')
  );

drop policy if exists "LumenOne owner storage update" on storage.objects;
create policy "LumenOne owner storage update"
  on storage.objects for update
  to authenticated
  using (
    bucket_id in ('file-attachments', 'file-banners', 'avatars', 'workspace-logos')
    and owner = auth.uid()
  )
  with check (
    bucket_id in ('file-attachments', 'file-banners', 'avatars', 'workspace-logos')
    and owner = auth.uid()
  );

drop policy if exists "LumenOne owner storage delete" on storage.objects;
create policy "LumenOne owner storage delete"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id in ('file-attachments', 'file-banners', 'avatars', 'workspace-logos')
    and owner = auth.uid()
  );
