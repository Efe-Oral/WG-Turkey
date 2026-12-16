-- A reusable introduction ("Merhaba, ben ODTÜ'de okuyan...") that appears in
-- grey in every new message, like the standard text WG-Gesucht users keep.
alter table public.profiles
  add column application_message text
    check (char_length(application_message) <= 3000);

grant update (application_message) on public.profiles to authenticated;
