-- One manual mark per owner and civil date. A mark carries no mood or prediction.
create table public.period_days (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  primary key (user_id, day)
);

alter table public.period_days enable row level security;
revoke all on public.period_days from public, anon, authenticated;
grant select, insert, delete on public.period_days to authenticated;

create policy "Read own period dates" on public.period_days
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Mark own period dates" on public.period_days
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Unmark own period dates" on public.period_days
  for delete to authenticated using ((select auth.uid()) = user_id);
