-- Year-level role mapping and annual auto-promotion settings
alter table public.guild_settings
  add column if not exists year_role_ids jsonb not null default '{}'::jsonb,
  add column if not exists year_auto_promote_enabled boolean not null default true,
  add column if not exists year_auto_promote_month integer not null default 6
    check (year_auto_promote_month between 1 and 12),
  add column if not exists last_year_promoted_academic_year integer;

create index if not exists idx_verifications_guild_year_level
  on public.verifications (guild_id, status, user_type, year_level);
