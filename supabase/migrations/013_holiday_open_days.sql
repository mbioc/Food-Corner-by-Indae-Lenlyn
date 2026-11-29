-- Lenlyn opens holiday days one at a time (Christmas first, New Year later), and the holiday down payment is ₱500 for everything.
alter table public.holiday_pools add column if not exists open boolean not null default true;
update public.holiday_pools set open = false where event_date = '2026-12-31';
update public.holiday_settings set downpayment_min = 500, downpayment_min_bilao = 500, updated_at = now() where id = 1;

drop function if exists public.holiday_slots();
create function public.holiday_slots()
returns table (event_date date, pool text, label text, slots integer, used integer, sort integer, open boolean)
language sql stable security definer set search_path = public as $$
  select p.event_date, p.pool, p.label, p.slots,
    coalesce((
      select sum(greatest(coalesce((i->>'qty')::int, 1), 0))
      from public.orders o, jsonb_array_elements(o.items) i
      where o.event_date = p.event_date and o.status <> 'cancelled'
        and exists (select 1 from public.holiday_items h where h.pool = p.pool and h.kind = i->>'kind' and (h.ref_id is null or h.ref_id = i->>'refId'))
    ), 0)::int as used,
    p.sort, p.open
  from public.holiday_pools p
  order by p.event_date, p.sort
$$;
grant execute on function public.holiday_slots() to anon, authenticated;
