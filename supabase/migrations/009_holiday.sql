-- Christmas Eve and New Year's Eve ordering: a separate holiday page with a limited number of slots per item.

-- Holiday-only packages (Christmas Promo, Christmas Eve Lechon Package) stay off the regular menu.
alter table public.packages add column if not exists holiday boolean not null default false;

-- One row: is the holiday page open, and its payment rules.
create table if not exists public.holiday_settings (
  id integer primary key default 1 check (id = 1),
  enabled boolean not null default true,
  title text not null default 'Christmas & New Year',
  downpayment_min integer not null default 1000 check (downpayment_min >= 0),
  downpayment_min_bilao integer not null default 500 check (downpayment_min_bilao >= 0),
  pay_by date not null default '2026-12-20', -- balance must be paid by this day; no down payments after it
  updated_at timestamptz not null default now()
);
insert into public.holiday_settings (id) values (1) on conflict (id) do nothing;

-- Slots per holiday date. Several menu items can share one pool (whole lechon and the lechon package).
create table if not exists public.holiday_pools (
  event_date date not null,
  pool text not null,
  label text not null,
  slots integer not null default 0 check (slots >= 0),
  sort integer not null default 0,
  primary key (event_date, pool)
);

-- Which order items use up which pool. ref_id null means every option of that kind (all belly sizes).
create table if not exists public.holiday_items (
  pool text not null,
  kind text not null,
  ref_id text,
  unique (pool, kind, ref_id)
);

alter table public.holiday_settings enable row level security;
alter table public.holiday_pools enable row level security;
alter table public.holiday_items enable row level security;
drop policy if exists "read holiday settings" on public.holiday_settings;
create policy "read holiday settings" on public.holiday_settings for select using (true);
drop policy if exists "owner write holiday settings" on public.holiday_settings;
create policy "owner write holiday settings" on public.holiday_settings for update using (public.is_owner()) with check (public.is_owner());
drop policy if exists "read holiday pools" on public.holiday_pools;
create policy "read holiday pools" on public.holiday_pools for select using (true);
drop policy if exists "owner write holiday pools" on public.holiday_pools;
create policy "owner write holiday pools" on public.holiday_pools for update using (public.is_owner()) with check (public.is_owner());
drop policy if exists "read holiday items" on public.holiday_items;
create policy "read holiday items" on public.holiday_items for select using (true);

-- Slots used per pool, counted from every order (website and walk-in) that isn't cancelled.
-- security definer so the public holiday page can show "12 of 110 left" without reading orders.
create or replace function public.holiday_slots()
returns table (event_date date, pool text, label text, slots integer, used integer, sort integer)
language sql stable security definer set search_path = public as $$
  select p.event_date, p.pool, p.label, p.slots,
    coalesce((
      select sum(greatest(coalesce((i->>'qty')::int, 1), 0))
      from public.orders o, jsonb_array_elements(o.items) i
      where o.event_date = p.event_date and o.status <> 'cancelled'
        and exists (select 1 from public.holiday_items h where h.pool = p.pool and h.kind = i->>'kind' and (h.ref_id is null or h.ref_id = i->>'refId'))
    ), 0)::int as used,
    p.sort
  from public.holiday_pools p
  order by p.event_date, p.sort
$$;
grant execute on function public.holiday_slots() to anon, authenticated;

-- The two holiday-only packages.
insert into public.packages (id, code, name, price, pax_min, pax_max, summary, fixed, groups, freebies, pickup_only, add_ons, sort, holiday, dishes, available) values
('xmas-promo', 'XMAS-3500', 'Christmas Promo Menu', 3500, 15, 20, '3 kg lechon belly with four holiday favourites.',
  '[{"name": "Lechon Belly (3 kg)", "img": "/img/hero/lechon-belly.webp"}, {"name": "Pork Menudo", "img": "/img/dish/pork-menudo.webp"}, {"name": "Pork Humba", "img": "/img/dish/pork-humba.webp"}, {"name": "Spicy Chicken Buffalo", "img": "/img/dish/chicken-buffalo.webp"}, {"name": "Pork Lumpia (30 pcs)", "img": "/img/dish/pork-lumpia.webp"}]'::jsonb,
  '[]'::jsonb, '{}', false, '[]'::jsonb, 90, true, null, true),
('xmas-lechon', 'XMAS-LCH', 'Christmas Eve Lechon Package', 11500, 40, 40, 'A whole lechon with five side dishes.',
  '[{"name": "Whole Lechon (20 kg live weight)", "img": "/img/hero/lechon-whole.webp"}, {"name": "Pork Ribs Caldereta", "img": "/img/dish/beef-caldereta.webp"}, {"name": "Pork Humba", "img": "/img/dish/pork-humba.webp"}, {"name": "Lumpia (100 pcs)", "img": "/img/dish/pork-lumpia.webp"}, {"name": "Fried Chicken", "img": "/img/dish/fried-chicken.webp"}, {"name": "Bam-i", "img": "/img/dish/special-bami.webp"}]'::jsonb,
  '[]'::jsonb, '{}', false,
  '[{"id": "paluto-lamanloob", "name": "Paluto sa laman-loob", "price": 250, "options": ["Paklay", "Dinuguan", "Sha-i (Fried)"]}]'::jsonb, 91, true, null, true)
on conflict (id) do nothing;

insert into public.holiday_items (pool, kind, ref_id) values
  ('belly', 'belly', null),
  ('lechon', 'lechon', null),
  ('lechon', 'package', 'xmas-lechon'),
  ('promo', 'package', 'xmas-promo'),
  ('belly-bilao', 'package', 'bilao-belly'),
  ('bilao', 'package', 'three-bilao')
on conflict do nothing;

-- Lenlyn's slots: 200 bellies a day (110 alone + 60 in the promo + 30 in the belly bilao).
insert into public.holiday_pools (event_date, pool, label, slots, sort) values
  ('2026-12-24', 'belly', 'Lechon Belly', 110, 1),
  ('2026-12-24', 'promo', 'Christmas Promo ₱3,500', 60, 2),
  ('2026-12-24', 'lechon', 'Whole Lechon or Lechon Package', 30, 3),
  ('2026-12-24', 'belly-bilao', '3 Bilao with Lechon Belly', 30, 4),
  ('2026-12-24', 'bilao', '3 Bilao', 30, 5),
  ('2026-12-31', 'belly', 'Lechon Belly', 110, 1),
  ('2026-12-31', 'promo', 'Christmas Promo ₱3,500', 60, 2),
  ('2026-12-31', 'lechon', 'Whole Lechon or Lechon Package', 30, 3),
  ('2026-12-31', 'belly-bilao', '3 Bilao with Lechon Belly', 30, 4),
  ('2026-12-31', 'bilao', '3 Bilao', 30, 5)
on conflict do nothing;
