-- Each checkout sends one client_ref, so a retried send can never create a second order.
alter table public.orders add column if not exists client_ref text;
create unique index if not exists orders_client_ref_key on public.orders (client_ref) where client_ref is not null;

-- Website sends that never reached a saved order, to find out why (no customer details kept).
create table if not exists public.order_send_failures (
  id bigserial primary key,
  created_at timestamptz not null default now(),
  client_ref text,
  status integer,
  message text,
  attempts integer,
  user_agent text,
  bytes integer,
  holiday boolean
);
alter table public.order_send_failures enable row level security;
drop policy if exists "staff read send failures" on public.order_send_failures;
create policy "staff read send failures" on public.order_send_failures for select using (public.is_staff());
