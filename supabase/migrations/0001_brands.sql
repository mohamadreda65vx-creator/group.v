-- Base brands table (matches the schema the app uses; 0003 is idempotent on top of it).
create extension if not exists "pgcrypto";

create table if not exists public.brands (
  id uuid primary key default gen_random_uuid(),
  owner_ref text not null default auth.uid()::text,
  name text not null,
  business_category text not null default '',
  country text not null default '',
  target_city_region text,
  language text not null default 'ar',
  dialect text,
  tone text,
  brand_guidelines text,
  brand_colors jsonb not null default '{}'::jsonb,
  typography jsonb not null default '{}'::jsonb,
  restricted_topics jsonb not null default '{}'::jsonb,
  social_urls jsonb not null default '{}'::jsonb,
  status text not null default 'ACTIVE',
  profile jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.brands enable row level security;
