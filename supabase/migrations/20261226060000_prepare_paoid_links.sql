-- Prepare 1-to-1 Discord <-> PaoID account linking table (Zero Duplicate Accounts).
-- Paired with SALAPAO STUDIO migration 0029_core_discord_identity_ready.sql
-- (core.external_identities: UNIQUE(provider, provider_user_id) and UNIQUE(profile_id, provider)).
-- Feature remains dormant behind FEATURE_PAOID_LINK=false until explicitly enabled.

create table if not exists public.paoid_links (
  discord_user_id text primary key,
  paoid_sub uuid,
  paoid_handle text,
  link_status text not null default 'unlinked' check (link_status in ('pending', 'linked', 'unlinked')),
  linked_via text check (linked_via in ('discord_command', 'paoid_oauth', 'admin')),
  notify_prefs jsonb not null default '{"dm_sales":false,"dm_reminders":false,"dm_demands":false}'::jsonb,
  cmu_synced_at timestamptz,
  linked_at timestamptz,
  unlinked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Enforce strict 1-to-1 active mapping: 1 PaoID (paoid_sub) can only link to 1 active Discord account.
create unique index if not exists idx_paoid_links_active_sub
  on public.paoid_links (paoid_sub)
  where paoid_sub is not null and unlinked_at is null;

drop trigger if exists paoid_links_set_updated_at on public.paoid_links;
create trigger paoid_links_set_updated_at
  before update on public.paoid_links
  for each row
  execute function public.set_updated_at();

comment on table public.paoid_links is
  'Canonical 1-to-1 Discord <-> PaoID link registry (Zero Duplicate Accounts). Keyed strictly by discord_user_id <-> paoid_sub; never merge by @cmu.ac.th email.';

-- Enable RLS with no anon/authenticated policies (service_role only, matching 20261226050000).
alter table public.paoid_links enable row level security;

notify pgrst, 'reload schema';
