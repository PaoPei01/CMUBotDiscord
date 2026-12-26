-- Study Pomodoro sessions (/study), LFG party posts (/lfg), and indexes for /ask rate limiting & 60-day partner listing auto-archive.

create table if not exists public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  guild_id text not null,
  channel_id text not null,
  message_id text,
  host_user_id text not null,
  participant_ids text[] not null default '{}',
  topic text,
  focus_minutes integer not null check (focus_minutes between 5 and 120),
  break_minutes integer not null check (break_minutes between 1 and 60),
  phase text not null default 'focus' check (phase in ('focus', 'break')),
  round_number integer not null default 1 check (round_number >= 1),
  status text not null default 'running' check (status in ('running', 'completed', 'cancelled')),
  ends_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_study_sessions_due
  on public.study_sessions (status, ends_at asc)
  where status = 'running';

create index if not exists idx_study_sessions_channel_active
  on public.study_sessions (guild_id, channel_id)
  where status = 'running';

drop trigger if exists study_sessions_set_updated_at on public.study_sessions;
create trigger study_sessions_set_updated_at
  before update on public.study_sessions
  for each row
  execute function public.set_updated_at();

alter table public.study_sessions enable row level security;

create table if not exists public.lfg_posts (
  id uuid primary key default gen_random_uuid(),
  guild_id text not null,
  channel_id text not null,
  message_id text,
  host_user_id text not null,
  category text not null check (category in ('study', 'game', 'ride', 'activity')),
  title text not null,
  note text,
  max_slots integer not null default 4 check (max_slots between 2 and 20),
  member_ids text[] not null default '{}',
  status text not null default 'open' check (status in ('open', 'full', 'closed', 'expired')),
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_lfg_posts_expiring
  on public.lfg_posts (status, expires_at asc)
  where status in ('open', 'full');

create index if not exists idx_lfg_posts_guild_status
  on public.lfg_posts (guild_id, status, created_at desc);

drop trigger if exists lfg_posts_set_updated_at on public.lfg_posts;
create trigger lfg_posts_set_updated_at
  before update on public.lfg_posts
  for each row
  execute function public.set_updated_at();

alter table public.lfg_posts enable row level security;

-- Performance indexes for /ask per-user rate limit & 60-day partner_listings auto-archive
create index if not exists idx_question_logs_user_created
  on public.question_logs (discord_user_id, created_at desc)
  where discord_user_id is not null;

create index if not exists idx_partner_listings_active_age
  on public.partner_listings (status, created_at asc)
  where status = 'active';

notify pgrst, 'reload schema';
