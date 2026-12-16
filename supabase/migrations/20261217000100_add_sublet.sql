-- "Alt kiralama": a tenant lets their own room while away (semester breaks).
-- Like a fixed term it needs an end date; the tenant also confirms the
-- landlord agreed, since Turkish law (TBK 322) asks for that consent.
alter type public.rental_term add value if not exists 'sublet';

alter table public.listings
  add column sublet_permission boolean not null default false;
