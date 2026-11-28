-- The delivery spot the customer pinned on the map (optional).
alter table public.orders add column if not exists pin_lat double precision check (pin_lat is null or pin_lat between -90 and 90);
alter table public.orders add column if not exists pin_lng double precision check (pin_lng is null or pin_lng between -180 and 180);
