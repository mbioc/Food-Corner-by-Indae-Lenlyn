-- How many dishes a package counts as for the white tupperware fee (₱150 per 5 dishes).
-- Null means: count the fixed dishes (not the lechon) plus the dishes the customer picks.
alter table public.packages add column if not exists dishes integer check (dishes is null or dishes >= 0);
