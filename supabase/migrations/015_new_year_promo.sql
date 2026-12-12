-- New Year promo (Dec 31): 3 kg belly, Pork Menudo, Pork Humba, Pork Sinuglaw and 30 pcs lumpia.
-- Holiday packages can be limited to some holiday days; the Christmas promo is Dec 24 only.
alter table public.packages add column if not exists holiday_days date[];
update public.packages set holiday_days = '{2026-12-24}' where id = 'xmas-promo';
insert into public.packages (id, code, name, price, pax_min, pax_max, summary, fixed, groups, freebies, pickup_only, add_ons, sort, holiday, holiday_days, packaging_fee, available) values
('ny-promo', 'NY-3500', 'New Year Promo Menu', 3500, 15, 20, '3 kg lechon belly with Pork Menudo, Pork Humba, Pork Sinuglaw and 30 pcs Lumpia.',
  '[{"name": "Lechon Belly (3 kg)", "img": "/img/hero/lechon-belly.webp"}, {"name": "Pork Menudo", "img": "/img/dish/pork-menudo.webp"}, {"name": "Pork Humba", "img": "/img/dish/pork-humba.webp"}, {"name": "Pork Sinuglaw", "img": "/img/holiday/ny-promo.webp"}, {"name": "Pork Lumpia (30 pcs)", "img": "/img/dish/pork-lumpia.webp"}]'::jsonb,
  '[]'::jsonb, '{}', false, '[]'::jsonb, 92, true, '{2026-12-31}', 100, true)
on conflict (id) do nothing;
insert into public.holiday_items (pool, kind, ref_id) values ('promo', 'package', 'ny-promo') on conflict do nothing;
update public.holiday_pools set label = 'New Year Promo ₱3,500' where event_date = '2026-12-31' and pool = 'promo';
