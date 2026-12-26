-- สาย A Super Bot features: Self-Role Panels, CMU Academic Calendar, Weekly Server Health Digest
alter table public.guild_settings
  add column if not exists calendar_channel_id text,
  add column if not exists weekly_digest_channel_id text,
  add column if not exists last_weekly_digest_week text;

create table if not exists public.role_panels (
  id uuid primary key default gen_random_uuid(),
  guild_id text not null,
  slug text not null,
  title text not null,
  description text not null default '',
  color integer not null default 8141549,
  channel_id text,
  message_id text,
  max_values integer not null default 5 check (max_values between 1 and 25),
  options jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (guild_id, slug)
);

create index if not exists idx_role_panels_guild
  on public.role_panels (guild_id, created_at desc);

alter table public.role_panels enable row level security;

create table if not exists public.academic_events (
  id uuid primary key default gen_random_uuid(),
  guild_id text not null,
  title text not null,
  category text not null default 'academic',
  event_date date not null,
  end_date date,
  description text,
  source_url text,
  notify_days_before integer[] not null default array[3, 1, 0],
  last_notified_offset integer,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_academic_events_guild_date
  on public.academic_events (guild_id, is_active, event_date asc);

alter table public.academic_events enable row level security;
