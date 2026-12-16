-- Favorites become a board: users make their own columns ("Beğendim",
-- "Mesaj attım"...) and drag saved listings between them. A favorite without
-- a column sits in the fixed first column, "Yeni kaydedilenler".

create table public.favorite_columns (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  position integer not null default 0,
  created_at timestamptz not null default now()
);

create index favorite_columns_user_idx on public.favorite_columns (user_id, position);

alter table public.favorite_columns enable row level security;
create policy "Users manage their board columns"
  on public.favorite_columns for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
grant select, insert, update, delete on public.favorite_columns to authenticated;

alter table public.favorites
  add column column_id uuid references public.favorite_columns (id) on delete set null,
  add column position integer not null default 0;
