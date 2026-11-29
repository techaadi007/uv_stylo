drop policy if exists "UV Stylo owner can initialize catalog" on public.catalog_state;
create policy "UV Stylo owner can initialize catalog"
  on public.catalog_state for insert to authenticated
  with check (lower((select auth.jwt()->>'email')) = 'uvstylowholesale@gmail.com');

drop policy if exists "UV Stylo owner can update catalog" on public.catalog_state;
create policy "UV Stylo owner can update catalog"
  on public.catalog_state for update to authenticated
  using (lower((select auth.jwt()->>'email')) = 'uvstylowholesale@gmail.com')
  with check (lower((select auth.jwt()->>'email')) = 'uvstylowholesale@gmail.com');

drop policy if exists "UV Stylo owner can upload media" on storage.objects;
create policy "UV Stylo owner can upload media"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'uv-stylo-media' and lower((select auth.jwt()->>'email')) = 'uvstylowholesale@gmail.com');

drop policy if exists "UV Stylo owner can update media" on storage.objects;
create policy "UV Stylo owner can update media"
  on storage.objects for update to authenticated
  using (bucket_id = 'uv-stylo-media' and lower((select auth.jwt()->>'email')) = 'uvstylowholesale@gmail.com')
  with check (bucket_id = 'uv-stylo-media' and lower((select auth.jwt()->>'email')) = 'uvstylowholesale@gmail.com');

drop policy if exists "UV Stylo owner can delete media" on storage.objects;
create policy "UV Stylo owner can delete media"
  on storage.objects for delete to authenticated
  using (bucket_id = 'uv-stylo-media' and lower((select auth.jwt()->>'email')) = 'uvstylowholesale@gmail.com');
