-- Hotelnearby / 006 / Storage buckets and policies
--
-- Upload path convention (the policies depend on it):
--   listing-images/<user id>/<listing id>/<file name>
--   provider-logos/<user id>/<file name>
--   post-covers/<anything>            (admins only)
-- Buckets are public, so image URLs work for every visitor without signing in.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('listing-images', 'listing-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('provider-logos', 'provider-logos', true, 2097152, array['image/jpeg', 'image/png', 'image/webp']),
  ('post-covers',    'post-covers',    true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public             = excluded.public,
      file_size_limit    = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Providers: manage files inside their own folder, only while their trial/subscription is active.
create policy "provider files: read own"
  on storage.objects for select to authenticated
  using (
    bucket_id in ('listing-images', 'provider-logos')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "provider files: upload own"
  on storage.objects for insert to authenticated
  with check (
    bucket_id in ('listing-images', 'provider-logos')
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and public.provider_has_active_access((select auth.uid()))
  );

create policy "provider files: update own"
  on storage.objects for update to authenticated
  using (
    bucket_id in ('listing-images', 'provider-logos')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id in ('listing-images', 'provider-logos')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "provider files: delete own"
  on storage.objects for delete to authenticated
  using (
    bucket_id in ('listing-images', 'provider-logos')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Admins: everything in all three buckets (blog and journal covers live in post-covers).
create policy "admin files: manage"
  on storage.objects for all to authenticated
  using (bucket_id in ('listing-images', 'provider-logos', 'post-covers') and public.is_admin())
  with check (bucket_id in ('listing-images', 'provider-logos', 'post-covers') and public.is_admin());
