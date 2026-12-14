-- A New Year Lechon Package for Dec 31 (same food and price); the Christmas Eve one is Dec 24 only.
insert into public.packages (id, code, name, price, pax_min, pax_max, summary, fixed, groups, freebies, pickup_only, add_ons, sort, holiday, holiday_days, packaging_fee, dishes, available)
select 'ny-lechon', 'NY-LCH', 'New Year Lechon Package', price, pax_min, pax_max, summary,
  jsonb_set(fixed, '{0,img}', '"/img/hero/lechon-whole.webp"'), groups, freebies, pickup_only, add_ons, sort + 2, true, '{2026-12-31}', packaging_fee, dishes, true
from public.packages where id = 'xmas-lechon'
on conflict (id) do nothing;
update public.packages set holiday_days = '{2026-12-24}' where id = 'xmas-lechon';
insert into public.holiday_items (pool, kind, ref_id) values ('lechon', 'package', 'ny-lechon') on conflict do nothing;
