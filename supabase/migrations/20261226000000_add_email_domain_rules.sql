-- Custom email domain to Discord role mapping (for CMU + future partner universities)
alter table public.guild_settings
  add column if not exists email_domain_rules jsonb not null default '[]'::jsonb;

alter table public.verifications
  add column if not exists email_domain text;

-- Seed default rules (CMU active, Chula pre-configured on standby) for guilds with empty rules
update public.guild_settings
set
  email_domain_rules = jsonb_build_array(
    jsonb_build_object(
      'domain', 'cmu.ac.th',
      'label', 'Dek CMU',
      'role_id', dek_cmu_role_id,
      'allow_faculty_selection', true,
      'enabled', true
    ),
    jsonb_build_object(
      'domain', 'chula.ac.th',
      'label', 'Dek CU',
      'role_id', null,
      'allow_faculty_selection', false,
      'enabled', false
    )
  ),
  updated_at = now()
where email_domain_rules = '[]'::jsonb;
