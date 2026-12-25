-- Phase A: Official CMU Faculties/Majors Master Data + Automated Verification Schema

create table if not exists public.faculties (
  code text primary key,
  name_th text not null,
  name_en text not null,
  cluster text not null check (cluster in ('health', 'sci_tech', 'hum_soc')),
  unit_type text not null check (unit_type in ('faculty', 'college', 'institute')),
  official_url text,
  discord_role_id text,
  discord_channel_id text,
  display_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.majors (
  id uuid primary key default gen_random_uuid(),
  faculty_code text not null references public.faculties(code) on delete cascade,
  code text,
  name_th text not null,
  name_en text,
  degree_level text not null default 'bachelor' check (degree_level in ('bachelor', 'master', 'doctoral', 'other')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_majors_faculty_code on public.majors (faculty_code);

create table if not exists public.guild_settings (
  guild_id text primary key,
  verify_channel_id text,
  verify_review_channel_id text,
  dek_cmu_role_id text,
  outsider_role_id text,
  unverified_role_id text,
  ticket_category_id text,
  ticket_log_channel_id text,
  outsider_auto_approve boolean not null default true,
  allowed_email_domains text[] not null default array['cmu.ac.th'],
  updated_at timestamptz not null default now()
);

create table if not exists public.verifications (
  id uuid primary key default gen_random_uuid(),
  guild_id text not null,
  discord_user_id text not null,
  user_type text not null check (user_type in ('dek_cmu', 'outsider')),
  email_hash text,
  nickname text not null,
  faculty_code text references public.faculties(code) on delete set null,
  major_id uuid references public.majors(id) on delete set null,
  year_level text,
  source_note text,
  method text not null check (method in ('cmu_otp', 'outsider_auto', 'manual_admin')),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reviewed_by text,
  review_note text,
  created_at timestamptz not null default now(),
  verified_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (guild_id, discord_user_id)
);

create unique index if not exists idx_verifications_guild_email_hash
  on public.verifications (guild_id, email_hash)
  where email_hash is not null and status = 'approved';

create index if not exists idx_verifications_guild_status
  on public.verifications (guild_id, status, created_at desc);

create table if not exists public.verification_otps (
  id uuid primary key default gen_random_uuid(),
  guild_id text not null,
  discord_user_id text not null,
  email_hash text not null,
  nickname text not null,
  otp_hash text not null,
  attempts integer not null default 0,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_verification_otps_lookup
  on public.verification_otps (guild_id, discord_user_id, created_at desc);

-- Seed 29 Official Chiang Mai University (CMU) Academic Units
-- 21 Faculties + 4 Colleges + 4 Institutes/Graduate School
insert into public.faculties (code, name_th, name_en, cluster, unit_type, official_url, display_order)
values
  -- Health Sciences (7 Faculties + 1 Institute)
  ('MED', 'คณะแพทยศาสตร์', 'Faculty of Medicine', 'health', 'faculty', 'https://www.med.cmu.ac.th', 1),
  ('DENT', 'คณะทันตแพทยศาสตร์', 'Faculty of Dentistry', 'health', 'faculty', 'https://www.dent.cmu.ac.th', 2),
  ('NU', 'คณะพยาบาลศาสตร์', 'Faculty of Nursing', 'health', 'faculty', 'https://www.nurse.cmu.ac.th', 3),
  ('RX', 'คณะเภสัชศาสตร์', 'Faculty of Pharmacy', 'health', 'faculty', 'https://www.pharmacy.cmu.ac.th', 4),
  ('AMS', 'คณะเทคนิคการแพทย์', 'Faculty of Associated Medical Sciences', 'health', 'faculty', 'https://www.ams.cmu.ac.th', 5),
  ('VET', 'คณะสัตวแพทยศาสตร์', 'Faculty of Veterinary Medicine', 'health', 'faculty', 'https://www.vet.cmu.ac.th', 6),
  ('PH', 'คณะสาธารณสุขศาสตร์', 'Faculty of Public Health', 'health', 'faculty', 'https://www.ph.cmu.ac.th', 7),
  ('RIHES', 'สถาบันวิจัยวิทยาศาสตร์สุขภาพ', 'Research Institute for Health Sciences', 'health', 'institute', 'https://www.rihes.cmu.ac.th', 8),

  -- Science, Technology & Agriculture (5 Faculties + 2 Colleges + 1 Institute)
  ('SCI', 'คณะวิทยาศาสตร์', 'Faculty of Science', 'sci_tech', 'faculty', 'https://www.science.cmu.ac.th', 9),
  ('ENG', 'คณะวิศวกรรมศาสตร์', 'Faculty of Engineering', 'sci_tech', 'faculty', 'https://eng.cmu.ac.th', 10),
  ('AGRO', 'คณะเกษตรศาสตร์', 'Faculty of Agriculture', 'sci_tech', 'faculty', 'https://www.agri.cmu.ac.th', 11),
  ('AGRO-IND', 'คณะอุตสาหกรรมเกษตร', 'Faculty of Agro-Industry', 'sci_tech', 'faculty', 'https://www.agro.cmu.ac.th', 12),
  ('ARCH', 'คณะสถาปัตยกรรมศาสตร์', 'Faculty of Architecture', 'sci_tech', 'faculty', 'https://www.arc.cmu.ac.th', 13),
  ('CAMT', 'วิทยาลัยศิลปะ สื่อ และเทคโนโลยี', 'College of Arts, Media and Technology', 'sci_tech', 'college', 'https://www.camt.cmu.ac.th', 14),
  ('ICDI', 'วิทยาลัยนานาชาตินวัตกรรมดิจิทัล', 'International College of Digital Innovation', 'sci_tech', 'college', 'https://icdi.cmu.ac.th', 15),
  ('BMEI', 'สถาบันวิศวกรรมชีวการแพทย์', 'Biomedical Engineering Institute', 'sci_tech', 'institute', 'https://bmei.cmu.ac.th', 16),

  -- Humanities, Social Sciences & Interdisciplinary (9 Faculties + 2 Colleges + 2 Institutes)
  ('HU', 'คณะมนุษยศาสตร์', 'Faculty of Humanities', 'hum_soc', 'faculty', 'https://www.human.cmu.ac.th', 17),
  ('SOC', 'คณะสังคมศาสตร์', 'Faculty of Social Sciences', 'hum_soc', 'faculty', 'https://www.soc.cmu.ac.th', 18),
  ('EDU', 'คณะศึกษาศาสตร์', 'Faculty of Education', 'hum_soc', 'faculty', 'https://www.edu.cmu.ac.th', 19),
  ('FA', 'คณะวิจิตรศิลป์', 'Faculty of Fine Arts', 'hum_soc', 'faculty', 'https://www.finearts.cmu.ac.th', 20),
  ('ECON', 'คณะเศรษฐศาสตร์', 'Faculty of Economics', 'hum_soc', 'faculty', 'https://www.econ.cmu.ac.th', 21),
  ('CMUBS', 'คณะบริหารธุรกิจ', 'Chiang Mai University Business School', 'hum_soc', 'faculty', 'https://www.ba.cmu.ac.th', 22),
  ('MASSCOMM', 'คณะการสื่อสารมวลชน', 'Faculty of Mass Communication', 'hum_soc', 'faculty', 'https://www.masscomm.cmu.ac.th', 23),
  ('LW', 'คณะนิติศาสตร์', 'Faculty of Law', 'hum_soc', 'faculty', 'https://www.law.cmu.ac.th', 24),
  ('POL', 'คณะรัฐศาสตร์และรัฐประศาสนศาสตร์', 'Faculty of Political Science and Public Administration', 'hum_soc', 'faculty', 'https://www.pol.cmu.ac.th', 25),
  ('MIDS', 'วิทยาลัยพหุวิทยาการและสหวิทยาการ', 'Multidisciplinary and Interdisciplinary School', 'hum_soc', 'college', 'https://www.mids.cmu.ac.th', 26),
  ('CMU-SM', 'วิทยาลัยการศึกษาและการจัดการทางทะเล', 'College of Maritime Studies and Management', 'hum_soc', 'college', 'https://www.cmsm.cmu.ac.th', 27),
  ('GRAD', 'บัณฑิตวิทยาลัย', 'Graduate School', 'hum_soc', 'institute', 'https://www.grad.cmu.ac.th', 28),
  ('SPP', 'สถาบันนโยบายสาธารณะ', 'School of Public Policy', 'hum_soc', 'institute', 'https://spp.cmu.ac.th', 29)
on conflict (code) do nothing;
