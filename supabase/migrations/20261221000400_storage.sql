-- =====================================================================
-- BELLA NOVA · 4/4 · Stockage des photos (Supabase Storage)
-- Lecture publique, envoi et suppression réservés au back-office.
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880, array['image/webp','image/jpeg','image/png','image/avif']),
       ('site-images',    'site-images',    true, 8388608, array['image/webp','image/jpeg','image/png','image/avif'])
on conflict (id) do nothing;

create policy "photos : lecture publique" on storage.objects for select
  using (bucket_id in ('product-images','site-images'));
create policy "photos : envoi staff" on storage.objects for insert to authenticated
  with check (bucket_id in ('product-images','site-images') and public.is_staff());
create policy "photos : modification staff" on storage.objects for update to authenticated
  using (bucket_id in ('product-images','site-images') and public.is_staff());
create policy "photos : suppression staff" on storage.objects for delete to authenticated
  using (bucket_id in ('product-images','site-images') and public.is_staff());
