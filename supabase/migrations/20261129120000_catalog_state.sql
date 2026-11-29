create table if not exists public.catalog_state (
  id text primary key default 'main' check (id = 'main'),
  categories jsonb not null default '[]'::jsonb,
  products jsonb not null default '[]'::jsonb,
  settings jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.catalog_state enable row level security;
revoke all on public.catalog_state from anon;
revoke insert, update, delete, truncate, references, trigger on public.catalog_state from authenticated;
grant select on public.catalog_state to anon, authenticated;
grant insert, update on public.catalog_state to authenticated;

drop policy if exists "Catalog is public to read" on public.catalog_state;
create policy "Catalog is public to read"
  on public.catalog_state for select to anon, authenticated using (true);

drop policy if exists "UV Stylo owner can initialize catalog" on public.catalog_state;
create policy "UV Stylo owner can initialize catalog"
  on public.catalog_state for insert to authenticated
  with check (lower((select auth.jwt()->>'email')) = 'uvstylo@gmail.com');

drop policy if exists "UV Stylo owner can update catalog" on public.catalog_state;
create policy "UV Stylo owner can update catalog"
  on public.catalog_state for update to authenticated
  using (lower((select auth.jwt()->>'email')) = 'uvstylo@gmail.com')
  with check (lower((select auth.jwt()->>'email')) = 'uvstylo@gmail.com');

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('uv-stylo-media', 'uv-stylo-media', true, 8388608, array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Catalog media is public to read" on storage.objects;
create policy "Catalog media is public to read"
  on storage.objects for select to anon, authenticated using (bucket_id = 'uv-stylo-media');

drop policy if exists "UV Stylo owner can upload media" on storage.objects;
create policy "UV Stylo owner can upload media"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'uv-stylo-media' and lower((select auth.jwt()->>'email')) = 'uvstylo@gmail.com');

drop policy if exists "UV Stylo owner can update media" on storage.objects;
create policy "UV Stylo owner can update media"
  on storage.objects for update to authenticated
  using (bucket_id = 'uv-stylo-media' and lower((select auth.jwt()->>'email')) = 'uvstylo@gmail.com')
  with check (bucket_id = 'uv-stylo-media' and lower((select auth.jwt()->>'email')) = 'uvstylo@gmail.com');

drop policy if exists "UV Stylo owner can delete media" on storage.objects;
create policy "UV Stylo owner can delete media"
  on storage.objects for delete to authenticated
  using (bucket_id = 'uv-stylo-media' and lower((select auth.jwt()->>'email')) = 'uvstylo@gmail.com');
