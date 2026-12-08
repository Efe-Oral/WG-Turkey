-- Saved searches: a daily email lists listings published since the last one.
-- Writes go through server actions; users can only read their own rows.
create table public.search_alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  province_id uuid not null references public.provinces (id) on delete cascade,
  district_ids uuid[] not null default '{}',
  -- The search filters as the results page parses them, without page and sort.
  filters jsonb not null,
  -- The results page address, for the "see all" link and duplicate checks.
  href text not null check (char_length(href) <= 2000),
  -- The page heading when saved, for example "Çankaya'da ev arkadaşı odaları".
  label text not null check (char_length(label) <= 300),
  last_sent_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, href)
);

create index search_alerts_user_idx on public.search_alerts (user_id);

alter table public.search_alerts enable row level security;

create policy "Users read own search alerts"
  on public.search_alerts for select
  to authenticated
  using (user_id = (select auth.uid()));

grant select on public.search_alerts to authenticated;
