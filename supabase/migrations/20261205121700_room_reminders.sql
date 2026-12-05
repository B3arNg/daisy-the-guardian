create table public.room_reminders (
  user_id uuid not null references auth.users (id) on delete cascade,
  id uuid not null,
  message text not null check (message ~ '[^[:space:]]' and char_length(message) <= 240),
  due_at timestamptz not null check (isfinite(due_at)),
  primary key (user_id, id)
);

create index room_reminders_due on public.room_reminders (user_id, due_at, id);

alter table public.room_reminders enable row level security;
revoke all on public.room_reminders from public, anon, authenticated;
grant select, insert, delete on public.room_reminders to authenticated;

create policy "Read own room reminders" on public.room_reminders
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Schedule own room reminders" on public.room_reminders
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Clear own room reminders" on public.room_reminders
  for delete to authenticated using ((select auth.uid()) = user_id);
