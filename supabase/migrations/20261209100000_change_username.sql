-- Change the sign-in name (username) from inside the room.
-- The username is both the login name and the name Daisy greets, and public.profiles has no
-- write policy, so a user cannot update it directly. This function is the only way: it runs as
-- the table owner but acts only on auth.uid()'s own row, validates the name with the same rule as
-- the profiles_username_format check, answers "taken" instead of raising, and allows one change
-- per hour (kept in the table, so it holds across devices and serverless instances).
-- An account with no profile (Google sign-in, older email accounts) gets one on its first call.
--
-- Additive: one nullable column and one function; no existing row or policy changes.
-- Rollback: drop function public.change_username(text);
--           alter table public.profiles drop column username_changed_at;

alter table public.profiles add column username_changed_at timestamptz;

create function public.change_username(new_username text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  wanted text := lower(trim(coalesce(new_username, '')));
  existing public.profiles%rowtype;
  cooldown constant interval := interval '1 hour';
  ready_at timestamptz;
begin
  if uid is null then
    return jsonb_build_object('ok', false, 'reason', 'unauthenticated');
  end if;
  if wanted !~ '^[a-z0-9_.]{3,20}$' then
    return jsonb_build_object('ok', false, 'reason', 'invalid');
  end if;

  select * into existing from public.profiles where user_id = uid for update;
  if found then
    if existing.username = wanted then
      return jsonb_build_object('ok', true, 'username', wanted);
    end if;
    ready_at := existing.username_changed_at + cooldown;
    if ready_at is not null and ready_at > now() then
      return jsonb_build_object(
        'ok', false, 'reason', 'cooldown',
        'retry_after_seconds', ceil(extract(epoch from (ready_at - now())))::int
      );
    end if;
    update public.profiles set username = wanted, username_changed_at = now() where user_id = uid;
  else
    insert into public.profiles (user_id, username, username_changed_at) values (uid, wanted, now());
  end if;
  return jsonb_build_object('ok', true, 'username', wanted);
exception
  when unique_violation then
    return jsonb_build_object('ok', false, 'reason', 'taken');
end;
$$;

revoke all on function public.change_username(text) from public, anon, authenticated;
grant execute on function public.change_username(text) to authenticated;
