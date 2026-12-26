-- Audit Fixes (P0 + P1): Atomic Study Leaderboard RPC, per-member academic year promo tracking,
-- unique feedback vote index, persistent anti-spam columns/indexes, and OTP daily cap index.

-- 1. Study stats: add last_studied_at + atomic increment RPC
alter table public.study_stats
  add column if not exists last_studied_at timestamptz;

create or replace function public.increment_study_stats(
  p_guild_id text,
  p_user_ids text[],
  p_minutes integer
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id text;
begin
  if p_guild_id is null or btrim(p_guild_id) = '' or p_minutes is null or p_minutes <= 0 then
    return;
  end if;

  for v_user_id in
    select distinct btrim(u)
    from unnest(coalesce(p_user_ids, array[]::text[])) as u
    where u is not null and btrim(u) <> ''
  loop
    insert into public.study_stats (
      guild_id,
      discord_user_id,
      total_minutes,
      completed_rounds,
      last_studied_at,
      updated_at
    )
    values (
      p_guild_id,
      v_user_id,
      p_minutes,
      1,
      now(),
      now()
    )
    on conflict (guild_id, discord_user_id) do update set
      total_minutes = public.study_stats.total_minutes + excluded.total_minutes,
      completed_rounds = public.study_stats.completed_rounds + 1,
      last_studied_at = now(),
      updated_at = now();
  end loop;
end;
$$;

revoke all on function public.increment_study_stats(text, text[], integer) from public, anon, authenticated;
grant execute on function public.increment_study_stats(text, text[], integer) to service_role;

-- 2. Per-member academic year promotion tracking (prevents Workers Free 50-subrequest double-promote)
alter table public.verifications
  add column if not exists last_promoted_academic_year integer;

create index if not exists idx_verifications_year_promo
  on public.verifications (guild_id, status, user_type, last_promoted_academic_year)
  where year_level is not null;

-- 3. Deduplicate and enforce unique vote per (question_log_id, discord_user_id) on public.feedback
delete from public.feedback a
using public.feedback b
where a.question_log_id = b.question_log_id
  and a.discord_user_id = b.discord_user_id
  and a.discord_user_id is not null
  and a.ctid < b.ctid;

create unique index if not exists idx_feedback_unique_user_vote
  on public.feedback (question_log_id, discord_user_id)
  where discord_user_id is not null;

-- 4. Persistent anti-spam columns & indexes
alter table public.community_feedback
  add column if not exists submitter_hash text;

create index if not exists idx_community_feedback_rate_limit
  on public.community_feedback (submitter_hash, created_at desc)
  where submitter_hash is not null;

create unique index if not exists idx_partner_listings_guild_external_id
  on public.partner_listings (guild_id, external_id)
  where external_id is not null;

create index if not exists idx_partner_listings_author_recent
  on public.partner_listings (discord_user_id, created_at desc)
  where discord_user_id is not null;

create index if not exists idx_course_reviews_author_recent
  on public.course_reviews (discord_user_id, created_at desc)
  where discord_user_id is not null;

-- 5. Daily OTP cap index
create index if not exists idx_verification_otps_user_daily
  on public.verification_otps (discord_user_id, created_at desc);

notify pgrst, 'reload schema';
