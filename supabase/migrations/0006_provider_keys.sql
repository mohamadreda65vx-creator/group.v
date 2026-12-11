-- API keys the user pastes inside the platform. Stored encrypted (AES-256-GCM) by the server.
-- RLS is on with NO policies and all client roles are revoked: only the server (service role) can read/write.
create table if not exists public.provider_keys (
  owner_ref text not null,
  provider text not null,            -- anthropic | openai | google | fal | unsplash | pexels | pixabay
  key_enc text not null,
  last4 text not null default '',
  verified boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (owner_ref, provider)
);
alter table public.provider_keys enable row level security;
revoke all on table public.provider_keys from anon, authenticated;
