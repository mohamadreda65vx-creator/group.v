-- Safe, repeatable permission correction for public.brands.
-- RLS remains enabled. No public/anon write access is granted.

grant usage on schema public to authenticated;

grant select, insert, update, delete
  on table public.brands
  to authenticated;
