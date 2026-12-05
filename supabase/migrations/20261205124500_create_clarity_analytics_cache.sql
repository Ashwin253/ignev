-- Store Microsoft Clarity Data Export API snapshots in Supabase so `/team`
-- displays the latest saved data with its fetch timestamp instead of consuming
-- Clarity's 10 requests/project/day limit on every reload.

create table if not exists public.clarity_analytics_snapshots (
  id bigint generated always as identity primary key,
  num_of_days integer not null check (num_of_days in (1, 2, 3)),
  dimension1 text not null default '',
  dimension2 text not null default '',
  dimension3 text not null default '',
  metrics jsonb not null default '[]'::jsonb,
  fetched_by uuid references auth.users(id) on delete set null default auth.uid(),
  fetched_at timestamptz not null default now()
);

create index if not exists idx_clarity_snapshots_fetched_at
  on public.clarity_analytics_snapshots (fetched_at desc);

create index if not exists idx_clarity_snapshots_combo
  on public.clarity_analytics_snapshots (num_of_days, dimension1, dimension2, dimension3, fetched_at desc);

alter table public.clarity_analytics_snapshots enable row level security;

revoke all on table public.clarity_analytics_snapshots from anon, authenticated;
grant select, insert on table public.clarity_analytics_snapshots to authenticated;

drop policy if exists "Team can read Clarity analytics snapshots" on public.clarity_analytics_snapshots;
create policy "Team can read Clarity analytics snapshots"
  on public.clarity_analytics_snapshots for select
  to authenticated
  using (true);

drop policy if exists "Team can insert Clarity analytics snapshots" on public.clarity_analytics_snapshots;
create policy "Team can insert Clarity analytics snapshots"
  on public.clarity_analytics_snapshots for insert
  to authenticated
  with check (fetched_by is null or fetched_by = (select auth.uid()));

notify pgrst, 'reload schema';
