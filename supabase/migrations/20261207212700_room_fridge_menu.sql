-- The list header survives deleting the last dish. First opens on two devices
-- race on its primary key, and only the winning transaction plants the menu.
create table public.room_meal_lists (
  user_id uuid primary key references auth.users (id) on delete cascade
);
create table public.room_meals (
  user_id uuid not null references public.room_meal_lists (user_id) on delete cascade,
  id uuid not null default gen_random_uuid(),
  name text not null check (name = btrim(name) and name ~ '[^[:space:]]' and char_length(name) <= 80),
  primary key (user_id, id)
);
create unique index room_meals_owner_name on public.room_meals (user_id, lower(name));

-- meal_id identifies the source without a foreign key: the receipt outlives
-- later edits and removals. Its time comes from the database.
create table public.room_meal_choices (
  user_id uuid not null references auth.users (id) on delete cascade,
  id uuid not null,
  meal_id uuid not null,
  meal_name text not null,
  chosen_at timestamptz not null default now(),
  primary key (user_id, id)
);
create index room_meal_choices_by_time on public.room_meal_choices (user_id, chosen_at desc, id desc);

alter table public.room_meal_lists enable row level security;
alter table public.room_meals enable row level security;
alter table public.room_meal_choices enable row level security;
revoke all on public.room_meal_lists, public.room_meals, public.room_meal_choices from public, anon, authenticated;
grant select, insert on public.room_meal_lists to authenticated;
grant select, insert, delete, update (name) on public.room_meals to authenticated;
grant select, insert (user_id, id, meal_id, meal_name) on public.room_meal_choices to authenticated;

create policy "Read own meal list" on public.room_meal_lists for select to authenticated using ((select auth.uid()) = user_id);
create policy "Start own meal list" on public.room_meal_lists for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Manage own meals" on public.room_meals for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Read own meal choices" on public.room_meal_choices for select to authenticated using ((select auth.uid()) = user_id);
create policy "Choose an existing own meal" on public.room_meal_choices for insert to authenticated
  with check ((select auth.uid()) = user_id and exists (
    select 1 from public.room_meals m where m.user_id = room_meal_choices.user_id
      and m.id = room_meal_choices.meal_id and m.name = room_meal_choices.meal_name
  ));

create function public.open_room_meal_list(starter_names text[])
returns void language sql security invoker set search_path = '' as $$
  with new_list as (
    insert into public.room_meal_lists (user_id) values ((select auth.uid()))
    on conflict (user_id) do nothing returning user_id
  )
  insert into public.room_meals (user_id, name)
  select new_list.user_id, dish.name from new_list cross join unnest(starter_names) as dish(name);
$$;
revoke all on function public.open_room_meal_list(text[]) from public, anon, authenticated;
grant execute on function public.open_room_meal_list(text[]) to authenticated;
