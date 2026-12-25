create table if not exists public.planners (
  id uuid primary key references auth.users on delete cascade,
  revision integer not null default 0,
  data jsonb not null
);
alter table public.planners enable row level security;
revoke all on public.planners from anon, authenticated;
grant select, insert, update on public.planners to authenticated;
drop policy if exists own_planner on public.planners;
create policy own_planner on public.planners for all to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
