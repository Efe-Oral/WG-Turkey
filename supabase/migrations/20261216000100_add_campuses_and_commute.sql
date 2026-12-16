-- Campuses for distance info and the "near my campus" filter, plus the
-- owner's own commute note ("ODTÜ: 15 min by metro").
-- Coordinates come from OpenStreetMap (Nominatim), looked up 2026-12-16.

create table public.campuses (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name text not null,
  province_id uuid not null references public.provinces (id),
  lat double precision not null,
  lng double precision not null,
  sort_order smallint not null default 0
);

alter table public.campuses enable row level security;
create policy "Anyone reads campuses" on public.campuses for select using (true);
grant select on public.campuses to anon, authenticated;

insert into public.campuses (slug, name, province_id, lat, lng, sort_order)
select v.slug, v.name, p.id, v.lat, v.lng, v.sort_order
from (values
  ('odtu', 'ODTÜ', 39.89586, 32.78322, 1),
  ('bilkent', 'Bilkent', 39.87047, 32.75392, 2),
  ('hacettepe-beytepe', 'Hacettepe Beytepe', 39.86531, 32.74132, 3),
  ('hacettepe-sihhiye', 'Hacettepe Sıhhiye', 39.93133, 32.86256, 4),
  ('ankara-tandogan', 'Ankara Üni. Tandoğan', 39.93669, 32.82997, 5),
  ('ankara-cebeci', 'Ankara Üni. Cebeci', 39.92802, 32.87326, 6),
  ('ankara-dtcf', 'Ankara Üni. DTCF', 39.92966, 32.85568, 7),
  ('ankara-golbasi', 'Ankara Üni. Gölbaşı (50. Yıl)', 39.78010, 32.82252, 8),
  ('gazi', 'Gazi', 39.93954, 32.82054, 9),
  ('gazi-ahbv-golbasi', 'Gazi / Hacı Bayram Veli Gölbaşı', 39.78038, 32.80968, 10),
  ('hacibayram', 'Hacı Bayram Veli', 39.94254, 32.81878, 11),
  ('aybu-cinnah', 'Yıldırım Beyazıt Cinnah', 39.89906, 32.85849, 12),
  ('asbu', 'Sosyal Bilimler (ASBÜ)', 39.94339, 32.85577, 13),
  ('mgu', 'Müzik ve Güzel Sanatlar (MGÜ)', 39.85534, 32.84618, 14),
  ('tobb-etu', 'TOBB ETÜ', 39.92017, 32.79732, 15),
  ('ted', 'TED', 39.92372, 32.86100, 16),
  ('baskent', 'Başkent', 39.88750, 32.65481, 17),
  ('atilim', 'Atılım', 39.81651, 32.72747, 18),
  ('cankaya', 'Çankaya', 39.82019, 32.56269, 19),
  ('ufuk', 'Ufuk', 39.91041, 32.81501, 20),
  ('ostim-teknik', 'OSTİM Teknik', 39.96912, 32.74365, 21),
  ('lokman-hekim', 'Lokman Hekim', 39.91111, 32.78759, 22),
  ('ankara-bilim', 'Ankara Bilim', 39.95223, 32.77199, 23),
  ('ankara-medipol', 'Ankara Medipol', 39.93266, 32.84625, 24),
  ('thk', 'Türk Hava Kurumu', 39.94593, 32.68974, 25)
) as v (slug, name, lat, lng, sort_order)
join public.provinces p on p.slug = 'ankara';

-- Straight-line distance; routes are longer, so the UI says "kuş uçuşu".
create function public.distance_km(
  lat1 double precision, lng1 double precision,
  lat2 double precision, lng2 double precision
) returns double precision
language sql immutable parallel safe
set search_path = ''
as $$
  select 6371 * 2 * asin(sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2)
    + cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2)
  ))
$$;

-- The owner's commute note: one campus, a mode and minutes.
alter table public.listings
  add column commute_campus_id uuid references public.campuses (id) on delete set null,
  add column commute_mode text
    check (commute_mode in ('walk', 'bus', 'metro', 'dolmus', 'bike', 'car')),
  add column commute_min smallint check (commute_min between 1 and 180),
  add constraint listings_commute_complete check (
    (commute_campus_id is null and commute_mode is null and commute_min is null)
    or (commute_campus_id is not null and commute_mode is not null and commute_min is not null)
  );

-- Same view as before with the commute columns appended (create or replace
-- only allows new columns at the end).
create or replace view public.public_listings
with (security_barrier = true) as
select
  l.id,
  l.public_number,
  l.owner_id,
  l.status,
  l.category,
  l.rental_term,
  l.title,
  l.slug,
  l.province_id,
  p.name as province_name,
  p.slug as province_slug,
  l.district_id,
  d.name as district_name,
  d.slug as district_slug,
  l.neighborhood,
  l.street,
  l.public_lat,
  l.public_lng,
  l.available_from,
  l.available_to,
  l.building_type,
  l.floor,
  l.room_size_m2,
  l.flat_size_m2,
  l.size_m2,
  l.room_layout,
  l.transit_walk_min,
  l.building_age,
  l.rent,
  l.dues,
  l.utilities_estimate,
  l.other_costs,
  l.deposit,
  l.utilities_included,
  l.total_monthly,
  l.household_size,
  l.residents_female,
  l.residents_male,
  l.residents_age_min,
  l.residents_age_max,
  l.wanted_gender,
  l.wanted_age_min,
  l.wanted_age_max,
  l.smoking,
  l.has_pets,
  l.languages,
  l.household_types,
  public.mask_contact_info(l.desc_room) as desc_room,
  public.mask_contact_info(l.desc_location) as desc_location,
  public.mask_contact_info(l.desc_household) as desc_household,
  public.mask_contact_info(l.desc_other) as desc_other,
  l.furnishing,
  l.heating,
  l.internet_type,
  l.internet_speed,
  l.bathroom,
  l.flooring,
  l.amenities,
  l.show_phone,
  l.photo_count,
  l.published_at,
  l.paused_at,
  l.rented_at,
  l.boosted_until > now() as is_boosted,
  (
    select ph.storage_path from public.listing_photos ph
    where ph.listing_id = l.id
    order by ph.sort_order
    limit 1
  ) as cover_path,
  pr.display_name as owner_name,
  pr.avatar_url as owner_avatar_url,
  pr.account_type as owner_account_type,
  pr.phone_verified as owner_phone_verified,
  pr.member_since as owner_member_since,
  l.commute_campus_id,
  l.commute_mode,
  l.commute_min
from public.listings l
join public.provinces p on p.id = l.province_id
join public.districts d on d.id = l.district_id
join public.public_profiles pr on pr.id = l.owner_id
where l.status in ('active', 'paused', 'rented');

-- Active listings within max_km of a campus, measured from the public point.
create function public.listing_ids_near_campus(campus_slug text, max_km double precision)
returns setof uuid
language sql stable
set search_path = ''
as $$
  select l.id
  from public.public_listings l
  join public.campuses c on c.slug = campus_slug
  where l.status = 'active'
    and l.public_lat is not null
    and public.distance_km(l.public_lat, l.public_lng, c.lat, c.lng) <= max_km
$$;

grant execute on function public.listing_ids_near_campus(text, double precision) to anon, authenticated;
