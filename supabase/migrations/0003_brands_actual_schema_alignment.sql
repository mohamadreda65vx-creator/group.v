-- Safe, additive alignment to the actual public.brands schema.
-- This migration does not drop or rename columns, and does not delete data.

-- Ensure the actual columns exist. Existing columns are left untouched.
alter table public.brands add column if not exists owner_ref text;
alter table public.brands add column if not exists business_category text not null default '';
alter table public.brands add column if not exists country text not null default '';
alter table public.brands add column if not exists target_city_region text;
alter table public.brands add column if not exists language text not null default 'en';
alter table public.brands add column if not exists dialect text;
alter table public.brands add column if not exists tone text;
alter table public.brands add column if not exists brand_guidelines text;
alter table public.brands add column if not exists brand_colors jsonb not null default '{}'::jsonb;
alter table public.brands add column if not exists typography jsonb not null default '{}'::jsonb;
alter table public.brands add column if not exists restricted_topics jsonb not null default '{}'::jsonb;
alter table public.brands add column if not exists social_urls jsonb not null default '{}'::jsonb;
alter table public.brands add column if not exists status text not null default 'ACTIVE';
alter table public.brands add column if not exists profile jsonb not null default '{}'::jsonb;

-- Backfill owner_ref from the legacy owner_id column when that column exists.
do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'brands'
      and column_name = 'owner_id'
  ) then
    update public.brands
    set owner_ref = owner_id::text
    where owner_ref is null
      and owner_id is not null;
  end if;
end $$;

-- Make owner_ref required only when every existing row has a value.
do $$
begin
  if not exists (select 1 from public.brands where owner_ref is null) then
    alter table public.brands alter column owner_ref set not null;
  end if;
end $$;

alter table public.brands alter column owner_ref set default auth.uid()::text;

-- RLS remains enabled. Owner-based access only.
alter table public.brands enable row level security;

drop policy if exists "brands_select_own" on public.brands;
create policy "brands_select_own"
  on public.brands
  for select
  to authenticated
  using (owner_ref = auth.uid()::text);

drop policy if exists "brands_insert_own" on public.brands;
create policy "brands_insert_own"
  on public.brands
  for insert
  to authenticated
  with check (owner_ref = auth.uid()::text);

drop policy if exists "brands_update_own" on public.brands;
create policy "brands_update_own"
  on public.brands
  for update
  to authenticated
  using (owner_ref = auth.uid()::text)
  with check (owner_ref = auth.uid()::text);

drop policy if exists "brands_delete_own" on public.brands;
create policy "brands_delete_own"
  on public.brands
  for delete
  to authenticated
  using (owner_ref = auth.uid()::text);

-- Permissions: authenticated only. No anon write access.
revoke all on table public.brands from anon;
grant usage on schema public to authenticated;
grant select, insert, update, delete on table public.brands to authenticated;

-- Keep updated_at maintained.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists brands_set_updated_at on public.brands;
create trigger brands_set_updated_at
  before update on public.brands
  for each row
  execute function public.set_updated_at();
