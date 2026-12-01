-- Lenlyn's new ₱3,500 Christmas Promo: Pork Igado, Pork Humba, Chicken Afritada and 3 kg belly.
-- Holiday tupperware: ₱100 for the promo, ₱150 for the Christmas Eve Lechon Package, none for bilao.
update public.packages set
  fixed = '[{"name": "Lechon Belly (3 kg)", "img": "/img/hero/lechon-belly.webp"}, {"name": "Pork Igado", "img": "/img/holiday/xmas-promo-real.webp"}, {"name": "Pork Humba", "img": "/img/dish/pork-humba.webp"}, {"name": "Chicken Afritada", "img": "/img/dish/chicken-afritada.webp"}]'::jsonb,
  summary = '3 kg lechon belly with Pork Igado, Pork Humba and Chicken Afritada.',
  packaging_fee = 100
where id = 'xmas-promo';
update public.packages set packaging_fee = 150 where id = 'xmas-lechon';
