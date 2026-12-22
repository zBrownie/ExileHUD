-- PoETips Minimalist Usage Analytics (Supabase)
-- Run this SQL in the Supabase SQL Editor to create the table, RLS policy, and helper views.
--
-- Environment variables required at build time for the Tauri/Rust backend:
--   POETIPS_SUPABASE_URL=https://<your-project-ref>.supabase.co
--   POETIPS_SUPABASE_ANON_KEY=<your-supabase-anon-key>

create table if not exists public.usage_events (
  id bigint generated always as identity primary key,
  install_id text not null,
  event_name text not null,
  count integer not null default 1,
  app_version text not null,
  os text not null,
  locale text not null,
  created_at timestamptz not null default now()
);

-- Index for fast aggregation by feature and date
create index if not exists idx_usage_events_event_created
  on public.usage_events (event_name, created_at desc);

-- Enable Row Level Security: anon clients can ONLY insert valid rows, never read/update/delete.
alter table public.usage_events enable row level security;

create policy "Allow anonymous usage insert"
  on public.usage_events
  for insert
  to anon
  with check (
    count > 0
    and count <= 100000
    and char_length(install_id) = 36
    and char_length(event_name) between 1 and 64
  );

-- Example query: Most used vs. least used features (last 30 days)
-- select
--   event_name,
--   sum(count) as total_uses,
--   count(distinct install_id) as unique_installs
-- from public.usage_events
-- where created_at >= now() - interval '30 days'
-- group by event_name
-- order by total_uses desc;
