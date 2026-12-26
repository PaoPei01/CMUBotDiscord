create table if not exists public.vocab_scores (
  guild_id text not null,
  discord_user_id text not null,
  display_name text not null default '',
  correct_count integer not null default 0,
  total_count integer not null default 0,
  streak integer not null default 0,
  best_streak integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (guild_id, discord_user_id)
);

create index if not exists idx_vocab_scores_rank
  on public.vocab_scores (guild_id, correct_count desc, best_streak desc);

alter table public.vocab_scores enable row level security;
