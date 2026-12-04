-- Baby Memory — Supabase Storage Buckets & Access Policies
-- Public buckets: products, banners, finished-products
-- Private buckets: customer-uploads, payment-proofs (accessed strictly via signed URLs or server-side Admin checks)

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('products', 'products', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('banners', 'banners', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('finished-products', 'finished-products', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('customer-uploads', 'customer-uploads', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('payment-proofs', 'payment-proofs', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Public read access ONLY for intended public catalog/gallery buckets
create policy "public_read_product_assets" on storage.objects
  for select using (bucket_id in ('products', 'banners', 'finished-products'));

-- Admin write/delete on public catalog/gallery buckets
create policy "admin_manage_public_buckets" on storage.objects
  for all
  using (
    bucket_id in ('products', 'banners', 'finished-products')
    and public.is_verified_admin()
  )
  with check (
    bucket_id in ('products', 'banners', 'finished-products')
    and public.is_verified_admin()
  );

-- Private buckets (customer-uploads, payment-proofs):
-- No direct public SELECT/INSERT/DELETE. Uploads & signed downloads go through validated server routes / Edge Functions.
create policy "admin_read_private_buckets" on storage.objects
  for select
  using (
    bucket_id in ('customer-uploads', 'payment-proofs')
    and public.is_verified_admin()
  );

create policy "admin_delete_private_buckets" on storage.objects
  for delete
  using (
    bucket_id in ('customer-uploads', 'payment-proofs')
    and public.is_verified_admin()
  );
