-- 012 : logo de l'agence (phase 4d)
-- Bucket public : un logo n'est pas une donnée sensible et doit s'afficher
-- sur la page client sans compte. Les fichiers des clients restent dans
-- le bucket privé "onboarding-files".
-- Idempotent et additif : peut être relancé sans risque.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'agency-logos',
  'agency-logos',
  true,
  1048576,                                   -- 1 Mo max, appliqué par Supabase
  array['image/png', 'image/jpeg', 'image/webp'] -- pas de SVG (risque XSS)
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Chaque agence n'écrit que dans son dossier : agency-logos/<son user id>/...
drop policy if exists "agence_read_own_logo" on storage.objects;
create policy "agence_read_own_logo" on storage.objects
  for select to authenticated
  using (bucket_id = 'agency-logos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "agence_insert_own_logo" on storage.objects;
create policy "agence_insert_own_logo" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'agency-logos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "agence_delete_own_logo" on storage.objects;
create policy "agence_delete_own_logo" on storage.objects
  for delete to authenticated
  using (bucket_id = 'agency-logos' and (storage.foldername(name))[1] = auth.uid()::text);
