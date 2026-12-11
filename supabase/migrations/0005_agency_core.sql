-- Agency core: projects (briefs/plans), tasks (employees' work), content items (the 30-day calendar),
-- visual references, and per-user model overrides. Additive; touches nothing existing.

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_ref text not null default auth.uid()::text,
  brand_id uuid not null references public.brands (id) on delete cascade,
  title text not null,
  brief text not null default '',
  goals text not null default '',
  duration_days int not null default 30 check (duration_days between 1 and 120),
  start_date date not null default current_date,
  platforms jsonb not null default '["instagram","facebook"]'::jsonb,
  accounts jsonb not null default '{}'::jsonb,      -- client social accounts / links given in the brief
  options jsonb not null default '{}'::jsonb,       -- e.g. {"videos_per_week":2,"designs_per_week":5}
  status text not null default 'draft',             -- draft | running | review | delivered | paused
  research jsonb not null default '{}'::jsonb,
  visual_dna jsonb not null default '{}'::jsonb,
  strategy jsonb not null default '{}'::jsonb,
  design_system jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.content_items (
  id uuid primary key default gen_random_uuid(),
  owner_ref text not null default auth.uid()::text,
  project_id uuid not null references public.projects (id) on delete cascade,
  day int not null,
  publish_date date,
  platform text not null default 'instagram',
  format text not null default 'post',              -- post | carousel | story | reel | video
  pillar text not null default '',
  topic text not null default '',
  hook text not null default '',
  cta text not null default '',
  visual_direction text not null default '',
  caption text not null default '',
  hashtags jsonb not null default '[]'::jsonb,
  design_spec jsonb not null default '{}'::jsonb,   -- template + text + palette; composed in the browser
  image_urls jsonb not null default '[]'::jsonb,    -- final composed images
  raw_image_urls jsonb not null default '[]'::jsonb,-- AI backgrounds before composing
  video jsonb not null default '{}'::jsonb,         -- {status, operation, url, script, shots}
  review jsonb not null default '{}'::jsonb,        -- {score, verdict, issues[], fixes[]}
  status text not null default 'planned',           -- planned | in_progress | in_review | approved | needs_changes
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  owner_ref text not null default auth.uid()::text,
  project_id uuid not null references public.projects (id) on delete cascade,
  content_id uuid references public.content_items (id) on delete cascade,
  agent text not null,
  kind text not null,
  title text not null,
  status text not null default 'queued',            -- queued | working | needs_compose | delivered | approved | revision | failed
  depends_on uuid[] not null default '{}',
  input jsonb not null default '{}'::jsonb,
  output jsonb not null default '{}'::jsonb,
  error text,
  attempts int not null default 0,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz
);
create index if not exists tasks_project_idx on public.tasks (project_id, status);

create table if not exists public.visual_references (
  id uuid primary key default gen_random_uuid(),
  owner_ref text not null default auth.uid()::text,
  brand_id uuid not null references public.brands (id) on delete cascade,
  project_id uuid references public.projects (id) on delete cascade,
  source text not null,                             -- unsplash | pexels | pixabay | client | competitor | manual
  url text not null,
  thumb_url text,
  credit text,
  note text,
  analysis jsonb not null default '{}'::jsonb,      -- palette, composition, lighting, mood from the vision model
  created_at timestamptz not null default now()
);

create table if not exists public.agent_settings (
  owner_ref text not null default auth.uid()::text,
  agent_id text not null,
  model text not null,                              -- "provider:model-id"
  primary key (owner_ref, agent_id)
);

do $$
declare t text;
begin
  foreach t in array array['projects','content_items','tasks','visual_references','agent_settings'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "%1$s_own" on public.%1$I', t);
    execute format('create policy "%1$s_own" on public.%1$I for all to authenticated using (owner_ref = auth.uid()::text) with check (owner_ref = auth.uid()::text)', t);
    execute format('revoke all on table public.%I from anon', t);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', t);
  end loop;
end $$;

drop trigger if exists projects_set_updated_at on public.projects;
create trigger projects_set_updated_at before update on public.projects
  for each row execute function public.set_updated_at();
drop trigger if exists content_items_set_updated_at on public.content_items;
create trigger content_items_set_updated_at before update on public.content_items
  for each row execute function public.set_updated_at();

-- Realtime so the office floor updates live.
do $$ begin
  begin alter publication supabase_realtime add table public.tasks; exception when others then null; end;
  begin alter publication supabase_realtime add table public.content_items; exception when others then null; end;
  begin alter publication supabase_realtime add table public.projects; exception when others then null; end;
end $$;

-- Storage bucket for generated + uploaded assets (public read so designs can be exported in the browser).
insert into storage.buckets (id, name, public) values ('agency-assets', 'agency-assets', true)
  on conflict (id) do nothing;
drop policy if exists "agency_assets_read" on storage.objects;
create policy "agency_assets_read" on storage.objects for select using (bucket_id = 'agency-assets');
drop policy if exists "agency_assets_write" on storage.objects;
create policy "agency_assets_write" on storage.objects for insert to authenticated
  with check (bucket_id = 'agency-assets' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "agency_assets_update" on storage.objects;
create policy "agency_assets_update" on storage.objects for update to authenticated
  using (bucket_id = 'agency-assets' and (storage.foldername(name))[1] = auth.uid()::text);
