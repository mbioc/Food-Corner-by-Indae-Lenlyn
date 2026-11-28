-- Holiday changes from Lenlyn: a flat tupperware fee per package (the Christmas Promo's is ₱100),
-- and no paluto sa laman-loob on holiday orders.
alter table public.packages add column if not exists packaging_fee integer check (packaging_fee is null or packaging_fee >= 0);
update public.packages set packaging_fee = 100 where id = 'xmas-promo';
update public.packages set add_ons = '[]'::jsonb where id = 'xmas-lechon';
