-- Phase D: Temporary Voice Channels Schema + Guild Settings Columns

alter table public.guild_settings
  add column if not exists temp_voice_category_id text,
  add column if not exists temp_voice_creator_channel_id text,
  add column if not exists temp_voice_study_channel_id text;

create table if not exists public.temp_voice_channels (
  channel_id text primary key,
  guild_id text not null,
  owner_id text not null,
  mode text not null default 'general' check (mode in ('general', 'study')),
  is_locked boolean not null default false,
  user_limit integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_temp_voice_guild_owner
  on public.temp_voice_channels (guild_id, owner_id);

alter table public.temp_voice_channels enable row level security;
