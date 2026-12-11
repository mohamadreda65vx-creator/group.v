-- Each employee can have several models: a primary + ordered fallbacks. If one fails, the next takes over.
alter table public.agent_settings add column if not exists fallbacks jsonb not null default '[]'::jsonb;
alter table public.agent_settings add column if not exists auto_fallback boolean not null default true;
