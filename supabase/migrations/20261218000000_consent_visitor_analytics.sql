create table if not exists public.site_visits (
  id uuid primary key default gen_random_uuid(),
  visitor_id uuid not null,
  session_id uuid not null unique,
  page_path text not null check (char_length(page_path) between 1 and 180),
  referrer_host text check (referrer_host is null or char_length(referrer_host) <= 180),
  device_type text not null check (device_type in ('Mobile', 'Tablet', 'Desktop')),
  browser text not null check (browser in ('Edge', 'Opera', 'Samsung Internet', 'Firefox', 'Chrome', 'Safari', 'Unknown')),
  city text check (city is null or char_length(city) <= 100),
  country_region text check (country_region is null or char_length(country_region) <= 100),
  country_code text check (country_code is null or country_code ~ '^[A-Z]{2}$'),
  visited_at timestamptz not null default now(),
  constraint site_visits_path_is_path check (page_path like '/%' and position('?' in page_path) = 0 and position('#' in page_path) = 0)
);

create index if not exists site_visits_visited_at_idx on public.site_visits (visited_at desc);
create index if not exists site_visits_visitor_id_idx on public.site_visits (visitor_id);

alter table public.site_visits enable row level security;
revoke all on public.site_visits from anon, authenticated;
grant insert (visitor_id, session_id, page_path, referrer_host, device_type, browser, city, country_region, country_code)
  on public.site_visits to anon;
grant select on public.site_visits to authenticated;

drop policy if exists "Visitors can insert consented visit records" on public.site_visits;
create policy "Visitors can insert consented visit records"
  on public.site_visits for insert to anon
  with check (
    page_path like '/%'
    and position('?' in page_path) = 0
    and position('#' in page_path) = 0
    and char_length(page_path) <= 180
  );

drop policy if exists "UV Stylo owner can view visitor analytics" on public.site_visits;
create policy "UV Stylo owner can view visitor analytics"
  on public.site_visits for select to authenticated
  using (lower((select auth.jwt()->>'email')) = 'uvstylowholesale@gmail.com');
