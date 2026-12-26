create table if not exists public.community_feedback (
  id uuid primary key default gen_random_uuid(),
  guild_id text not null,
  discord_user_id text,
  category text not null default 'other' check (category in ('feature', 'bug', 'data', 'praise', 'other')),
  rating integer check (rating between 1 and 5),
  message text not null,
  is_anonymous boolean not null default false,
  status text not null default 'new' check (status in ('new', 'reviewed', 'done', 'archived')),
  reviewed_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_community_feedback_guild_status
  on public.community_feedback (guild_id, status, created_at desc);

drop trigger if exists community_feedback_set_updated_at on public.community_feedback;
create trigger community_feedback_set_updated_at
  before update on public.community_feedback
  for each row
  execute function public.set_updated_at();

alter table public.community_feedback enable row level security;

notify pgrst, 'reload schema';
