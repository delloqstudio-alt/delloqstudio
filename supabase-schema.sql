-- =========================================================================
-- DELLOQ STUDIO — SUPABASE SCHEMA
-- Paste this into Supabase Dashboard -> SQL Editor -> New query -> Run
-- Project: https://eajnrzhsnqsxrgzrgjza.supabase.co
-- =========================================================================

create table if not exists public.contact_inquiries (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 200),
  company text check (company is null or char_length(company) <= 200),
  email text not null check (char_length(trim(email)) between 3 and 254),
  budget text check (budget is null or char_length(budget) <= 100),
  service text check (service is null or char_length(service) <= 120),
  message text not null check (char_length(trim(message)) between 1 and 5000),
  created_at timestamptz not null default now()
);

-- Index for browsing newest inquiries first in Table Editor / dashboards
create index if not exists contact_inquiries_created_at_idx
  on public.contact_inquiries (created_at desc);

-- Enable Row Level Security (required on all tables in public)
alter table public.contact_inquiries enable row level security;

-- Ensure Data API role can insert (separate from RLS)
revoke all on table public.contact_inquiries from anon, authenticated;
grant insert on table public.contact_inquiries to anon, authenticated;

-- Allow website visitors to submit inquiries (INSERT only — no public SELECT/UPDATE/DELETE)
drop policy if exists "Allow public contact inquiry inserts" on public.contact_inquiries;
create policy "Allow public contact inquiry inserts"
  on public.contact_inquiries
  for insert
  to anon, authenticated
  with check (
    char_length(trim(name)) > 0
    and char_length(trim(email)) > 2
    and char_length(trim(message)) > 0
  );

-- =========================================================================
-- VISITOR TRACKING (anonymous page views — no raw IPs stored)
-- =========================================================================

create table if not exists public.page_views (
  id uuid primary key default gen_random_uuid(),
  path text not null check (char_length(trim(path)) between 1 and 500),
  referrer text check (referrer is null or char_length(referrer) <= 500),
  visitor_hash text check (visitor_hash is null or char_length(visitor_hash) <= 64),
  device text check (device is null or device in ('desktop', 'mobile', 'tablet', 'bot')),
  user_agent text check (user_agent is null or char_length(user_agent) <= 500),
  country text check (country is null or char_length(country) <= 10),
  created_at timestamptz not null default now()
);

-- Indexes for browsing newest visits and filtering by path
create index if not exists page_views_created_at_idx
  on public.page_views (created_at desc);

create index if not exists page_views_path_created_at_idx
  on public.page_views (path, created_at desc);

-- Enable Row Level Security (required on all tables in public)
alter table public.page_views enable row level security;

-- Ensure Data API role can insert only (separate from RLS)
revoke all on table public.page_views from anon, authenticated;
grant insert on table public.page_views to anon, authenticated;

-- Allow server/public inserts only — no public SELECT/UPDATE/DELETE
drop policy if exists "Allow public page view inserts" on public.page_views;
create policy "Allow public page view inserts"
  on public.page_views
  for insert
  to anon, authenticated
  with check (
    char_length(trim(path)) > 0
  );

-- Helpful query to run in SQL Editor for daily stats (excludes bots):
-- select
--   date_trunc('day', created_at)::date as day,
--   count(*) as total_views,
--   count(distinct visitor_hash) as unique_visitors
-- from public.page_views
-- where device is distinct from 'bot'
-- group by 1
-- order by 1 desc;
