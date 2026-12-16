-- "Post on behalf": an admin enters a real owner's listing with their consent,
-- before the owner has used the site. The listing belongs to the owner from the
-- start; this table only records who entered it and how the owner agreed.

create table public.proxy_listings (
  listing_id uuid primary key references public.listings (id) on delete cascade,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  posted_by uuid references public.profiles (id) on delete set null,
  consent_channel text not null
    check (consent_channel in ('whatsapp', 'instagram', 'facebook', 'email', 'phone', 'in_person', 'other')),
  consent_on date not null,
  consent_note text check (char_length(consent_note) <= 500),
  owner_notified_at timestamptz,
  created_at timestamptz not null default now()
);

create index proxy_listings_owner_idx on public.proxy_listings (owner_id);

-- Admin pages read and write it with the service role only.
alter table public.proxy_listings enable row level security;
