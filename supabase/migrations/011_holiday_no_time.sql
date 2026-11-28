-- Holiday orders don't ask for a time (Lenlyn confirms pick-up), and their tupperware is a ₱100 promo per package.
alter table public.orders alter column event_time drop not null;
update public.packages set packaging_fee = 100 where id in ('xmas-promo', 'xmas-lechon');
