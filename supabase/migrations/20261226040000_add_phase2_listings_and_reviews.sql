create table if not exists public.partner_listings (
  id uuid primary key default gen_random_uuid(),
  guild_id text not null,
  listing_type text not null check (listing_type in ('sheet', 'dorm')),
  source text not null default 'discord' check (source in ('discord', 'paolearn', 'paotown')),
  external_id text,
  category text not null default 'other',
  sub_type text not null default 'sell',
  title text not null,
  course_code text,
  price_thb numeric,
  description text not null default '',
  url text,
  discord_user_id text,
  is_verified_cmu boolean not null default false,
  forum_thread_id text,
  status text not null default 'active' check (status in ('active', 'closed', 'removed')),
  created_at timestamptz not null default now()
);

create index if not exists idx_partner_listings_lookup
  on public.partner_listings (guild_id, listing_type, status, created_at desc);

alter table public.partner_listings enable row level security;

create table if not exists public.course_reviews (
  id uuid primary key default gen_random_uuid(),
  guild_id text not null,
  course_code text not null,
  course_name text not null,
  rating integer not null check (rating between 1 and 5),
  grade_ease text not null default 'ปานกลาง',
  review_text text not null,
  discord_user_id text not null,
  status text not null default 'active' check (status in ('active', 'removed')),
  created_at timestamptz not null default now()
);

create index if not exists idx_course_reviews_lookup
  on public.course_reviews (guild_id, course_code, status, created_at desc);

alter table public.course_reviews enable row level security;
