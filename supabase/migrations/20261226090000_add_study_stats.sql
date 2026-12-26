-- Cumulative study hours & completed Pomodoro rounds per member (/study rank).
create table if not exists public.study_stats (
  guild_id text not null,
  discord_user_id text not null,
  total_minutes integer not null default 0 check (total_minutes >= 0),
  completed_rounds integer not null default 0 check (completed_rounds >= 0),
  updated_at timestamptz not null default now(),
  primary key (guild_id, discord_user_id)
);

create index if not exists idx_study_stats_leaderboard
  on public.study_stats (guild_id, total_minutes desc, completed_rounds desc);

drop trigger if exists study_stats_set_updated_at on public.study_stats;
create trigger study_stats_set_updated_at
  before update on public.study_stats
  for each row
  execute function public.set_updated_at();

alter table public.study_stats enable row level security;

notify pgrst, 'reload schema';
