-- Enable Row Level Security (RLS) on all 19 core public tables that did not yet have it.
-- All application code (Cloudflare Worker, Render Gateway Bot, and Admin Web) connects via
-- the Supabase service_role key, which bypasses RLS. Enabling RLS with no public anon policies
-- blocks direct unauthenticated/anon PostgREST access without affecting any app feature.

alter table if exists public.sources enable row level security;
alter table if exists public.faqs enable row level security;
alter table if exists public.faq_aliases enable row level security;
alter table if exists public.faq_keywords enable row level security;
alter table if exists public.faq_embeddings enable row level security;
alter table if exists public.faq_relations enable row level security;
alter table if exists public.question_logs enable row level security;
alter table if exists public.feedback enable row level security;
alter table if exists public.knowledge_sources enable row level security;
alter table if exists public.ingestion_jobs enable row level security;
alter table if exists public.draft_faqs enable row level security;
alter table if exists public.draft_keywords enable row level security;
alter table if exists public.knowledge_reviews enable row level security;
alter table if exists public.knowledge_import_logs enable row level security;
alter table if exists public.faculties enable row level security;
alter table if exists public.majors enable row level security;
alter table if exists public.guild_settings enable row level security;
alter table if exists public.verifications enable row level security;
alter table if exists public.verification_otps enable row level security;
alter table if exists public.tickets enable row level security;
