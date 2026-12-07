-- The custom jar is the existing jar-go. Its owner can name it even while it is empty.
create table public.room_jar_topics (
  user_id uuid primary key references auth.users (id) on delete cascade,
  topic text not null check (char_length(topic) <= 40 and (topic = '' or topic ~ '[^[:space:]]'))
);

alter table public.room_jar_topics enable row level security;
revoke all on public.room_jar_topics from public, anon, authenticated;
grant select, insert, update on public.room_jar_topics to authenticated;

create policy "Read own jar topic" on public.room_jar_topics
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Add own jar topic" on public.room_jar_topics
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Rename own jar" on public.room_jar_topics
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
