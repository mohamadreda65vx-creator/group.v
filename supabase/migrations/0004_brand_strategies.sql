-- Safe, additive storage for brand-level strategy documents.
-- This does not alter brands or existing tables.

create table if not exists public.brand_strategies (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references public.brands (id) on delete cascade,
  owner_ref text not null,
  strategy jsonb not null default '{}'::jsonb,
  status text not null default 'Draft',
  version text not null default 'v0.1',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (brand_id)
);

alter table public.brand_strategies enable row level security;

drop policy if exists "brand_strategies_select_own" on public.brand_strategies;
create policy "brand_strategies_select_own"
  on public.brand_strategies
  for select
  to authenticated
  using (owner_ref = auth.uid()::text);

drop policy if exists "brand_strategies_insert_own" on public.brand_strategies;
create policy "brand_strategies_insert_own"
  on public.brand_strategies
  for insert
  to authenticated
  with check (owner_ref = auth.uid()::text);

drop policy if exists "brand_strategies_update_own" on public.brand_strategies;
create policy "brand_strategies_update_own"
  on public.brand_strategies
  for update
  to authenticated
  using (owner_ref = auth.uid()::text)
  with check (owner_ref = auth.uid()::text);

drop policy if exists "brand_strategies_delete_own" on public.brand_strategies;
create policy "brand_strategies_delete_own"
  on public.brand_strategies
  for delete
  to authenticated
  using (owner_ref = auth.uid()::text);

revoke all on table public.brand_strategies from anon;
grant usage on schema public to authenticated;
grant select, insert, update, delete on table public.brand_strategies to authenticated;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists brand_strategies_set_updated_at on public.brand_strategies;
create trigger brand_strategies_set_updated_at
  before update on public.brand_strategies
  for each row
  execute function public.set_updated_at();
