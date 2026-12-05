create table public.room_idea_slips (
  user_id uuid not null references auth.users (id) on delete cascade,
  id uuid not null,
  jar text not null check (jar in ('jar-go', 'jar-watch', 'jar-do')),
  idea text not null check (idea ~ '[^[:space:]]' and char_length(idea) <= 160),
  primary key (user_id, id)
);

alter table public.room_idea_slips enable row level security;
revoke all on public.room_idea_slips from public, anon, authenticated;
grant select, insert, delete, update (idea) on public.room_idea_slips to authenticated;

create policy "Read own idea slips" on public.room_idea_slips
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Add own idea slips" on public.room_idea_slips
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Edit own idea slips" on public.room_idea_slips
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Remove own idea slips" on public.room_idea_slips
  for delete to authenticated using ((select auth.uid()) = user_id);
