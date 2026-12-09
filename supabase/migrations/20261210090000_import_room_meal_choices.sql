-- Moving a guest's fridge history into an account keeps each receipt's own time.
-- The table's insert grant leaves chosen_at out on purpose (the database stamps it), so this
-- narrow function is the only way to bring older receipts in. It adds rows for the signed-in
-- person only, never changes or deletes one, and a repeated call adds nothing.
-- No membership check against room_meals: a receipt outlives the dish it came from.
create function public.import_room_meal_choices(items jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  refused integer;
  added integer;
begin
  if me is null then
    raise exception 'sign in first' using errcode = '42501';
  end if;
  if items is null or jsonb_typeof(items) <> 'array' or jsonb_array_length(items) > 500 then
    raise exception 'items must be an array of at most 500' using errcode = '22023';
  end if;

  select count(*) into refused
  from (
    select (e ->> 'id')::uuid as id, (e ->> 'meal_id')::uuid as meal_id,
           e ->> 'meal_name' as meal_name, (e ->> 'chosen_at')::timestamptz as chosen_at
    from jsonb_array_elements(items) as e
  ) r
  where r.id is null or r.meal_id is null or r.chosen_at is null
     or r.meal_name is null or char_length(r.meal_name) not between 1 and 80
     or not isfinite(r.chosen_at) or r.chosen_at > now() + interval '1 minute';
  if refused > 0 then
    raise exception 'a receipt is not valid' using errcode = '22023';
  end if;

  insert into public.room_meal_choices (user_id, id, meal_id, meal_name, chosen_at)
  select me, r.id, r.meal_id, r.meal_name, r.chosen_at
  from (
    select (e ->> 'id')::uuid as id, (e ->> 'meal_id')::uuid as meal_id,
           e ->> 'meal_name' as meal_name, (e ->> 'chosen_at')::timestamptz as chosen_at
    from jsonb_array_elements(items) as e
  ) r
  on conflict (user_id, id) do nothing;
  get diagnostics added = row_count;
  return added;
end;
$$;

revoke all on function public.import_room_meal_choices(jsonb) from public, anon, authenticated;
grant execute on function public.import_room_meal_choices(jsonb) to authenticated;
