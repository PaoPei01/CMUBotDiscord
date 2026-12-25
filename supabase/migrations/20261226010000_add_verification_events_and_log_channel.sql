-- Dedicated Verification Log channel + append-only Verification Audit Timeline
alter table public.guild_settings
  add column if not exists verify_log_channel_id text;

create table if not exists public.verification_events (
  id uuid primary key default gen_random_uuid(),
  guild_id text not null,
  discord_user_id text not null,
  event_type text not null,
  actor_id text,
  nickname text,
  user_type text,
  email_domain text,
  faculty_code text,
  year_level text,
  method text,
  note text,
  created_at timestamptz not null default now()
);

create index if not exists idx_verification_events_guild_created
  on public.verification_events (guild_id, created_at desc);

create index if not exists idx_verification_events_user
  on public.verification_events (guild_id, discord_user_id, created_at desc);

alter table public.verification_events enable row level security;
