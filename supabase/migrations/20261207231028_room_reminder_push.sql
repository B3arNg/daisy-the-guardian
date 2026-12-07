-- No scheduler, keys or subscriptions are enabled by this migration.
create schema daisy_push;
revoke all on schema daisy_push from public, anon, authenticated;
grant usage on schema daisy_push to anon, authenticated;

create table daisy_push.settings (
  singleton boolean primary key default true check (singleton),
  worker_hash bytea not null check (octet_length(worker_hash) = 32)
);
create table daisy_push.devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  session_id uuid not null unique references auth.sessions on delete cascade,
  token_hash bytea not null unique,
  endpoint text not null unique check (octet_length(endpoint) between 16 and 2048),
  enabled_at timestamptz not null default now(),
  next_attempt timestamptz not null default now(),
  attempts integer not null default 0,
  lease uuid,
  unique (id, user_id)
);
create index room_push_owner on daisy_push.devices (user_id);
create table daisy_push.receipts (
  device_id uuid not null,
  user_id uuid not null,
  reminder_id uuid not null,
  primary key (device_id, reminder_id),
  foreign key (device_id, user_id) references daisy_push.devices (id, user_id) on delete cascade,
  foreign key (user_id, reminder_id) references public.room_reminders (user_id, id) on delete cascade
);
create index room_push_receipt_reminder on daisy_push.receipts (user_id, reminder_id);
revoke all on all tables in schema daisy_push from public, anon, authenticated;

-- Only the authenticated session may manage its device. An uncertain enrollment
-- can repeat with the same capability without resetting the eligibility cutoff.
create function daisy_push.device(p_owner uuid, p_action text, p_token uuid, p_endpoint text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  owner_id uuid := auth.uid();
  sid uuid := (auth.jwt()->>'session_id')::uuid;
  token_key bytea := sha256(convert_to(p_token::text, 'UTF8'));
begin
  if owner_id is distinct from p_owner or not exists (select 1 from auth.sessions s where s.id = sid and s.user_id = owner_id
                 and (s.not_after is null or s.not_after > now())) or p_token is null then
    raise insufficient_privilege;
  end if;
  if p_action = 'disable' then
    delete from daisy_push.devices where session_id = sid and user_id = owner_id and token_hash = token_key;
    return true;
  elsif p_action = 'status' then
    return exists (select 1 from daisy_push.devices where session_id = sid and user_id = owner_id
                   and token_hash = token_key and endpoint = p_endpoint);
  elsif p_action is distinct from 'enable' or not exists (select 1 from daisy_push.settings) then
    return false;
  end if;
  if p_endpoint is null or octet_length(p_endpoint) > 2048 or p_endpoint !~
     '^https://(fcm\.googleapis\.com/(fcm/send|wp)/|updates\.push\.services\.mozilla\.com/wpush/v[12]/|([a-z0-9-]+\.)?push\.apple\.com/|[a-z0-9-]+\.notify\.windows\.com/)[A-Za-z0-9_~.:%/?=&-]+$' then
    return false;
  end if;
  -- A lost cache or a rotated browser subscription can be replaced only by its live session.
  delete from daisy_push.devices where session_id = sid and user_id = owner_id
    and (token_hash <> token_key or endpoint <> p_endpoint);
  insert into daisy_push.devices (user_id, session_id, token_hash, endpoint)
    values (owner_id, sid, token_key, p_endpoint) on conflict do nothing;
  return exists (select 1 from daisy_push.devices where session_id = sid and user_id = owner_id
                 and token_hash = token_key and endpoint = p_endpoint);
end $$;

-- This is the single eligibility check for scheduling, showing and confirming.
create function daisy_push.due(d daisy_push.devices)
returns table (id uuid) language sql stable set search_path = '' as $$
  select r.id from public.room_reminders r join auth.sessions s on s.id = d.session_id and s.user_id = r.user_id
  where r.user_id = d.user_id and (s.not_after is null or s.not_after > now())
    and r.due_at between greatest(d.enabled_at, now() - interval '1 hour') and now()
    and not exists (select 1 from daisy_push.receipts a where a.device_id = d.id and a.reminder_id = r.id)
  order by r.due_at, r.id limit 8
$$;

create function daisy_push.receipt(p_token uuid, p_shown uuid[])
returns uuid[] language plpgsql security definer set search_path = '' as $$
declare d daisy_push.devices; due_ids uuid[];
begin
  select * into d from daisy_push.devices where token_hash = sha256(convert_to(p_token::text, 'UTF8')) for update;
  if not found then return '{}'; end if;
  select coalesce(array_agg(q.id), '{}'::uuid[]) into due_ids from daisy_push.due(d) q;
  if p_shown is not null then
    insert into daisy_push.receipts (device_id, user_id, reminder_id)
      select d.id, d.user_id, x from unnest(due_ids) x where x = any(p_shown) on conflict do nothing;
    if found then
      update daisy_push.devices set attempts = 0, lease = null, next_attempt = now() where id = d.id;
    end if;
    return '{}';
  end if;
  return due_ids;
end $$;

create function daisy_push.authorize_worker(p_secret text)
returns void language plpgsql stable set search_path = '' as $$
begin
  if not exists (select 1 from daisy_push.settings where worker_hash = sha256(convert_to(p_secret, 'UTF8'))) then
    raise insufficient_privilege;
  end if;
end $$;
create function daisy_push.claim(p_secret text)
returns table (device_id uuid, lease_id uuid, endpoint text) language plpgsql security definer set search_path = '' as $$
begin
  perform daisy_push.authorize_worker(p_secret);
  return query
    with ready as (
      select d.id from daisy_push.devices d where d.next_attempt <= now()
        and exists (select 1 from daisy_push.due(d))
      order by d.next_attempt, d.id limit 24 for update of d skip locked
    )
    update daisy_push.devices d set lease = gen_random_uuid(), next_attempt = now() + interval '2 minutes',
      attempts = least(d.attempts + 1, 8) from ready where ready.id = d.id returning d.id, d.lease, d.endpoint;
end $$;

create function daisy_push.finish(p_secret text, p_device uuid, p_lease uuid, p_code int, p_retry int)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform daisy_push.authorize_worker(p_secret);
  if p_code in (404, 410) then
    delete from daisy_push.devices where id = p_device and lease = p_lease;
  else
    -- Provider acceptance is not a display receipt. Retry an unconfirmed wake after its lease.
    update daisy_push.devices set lease = null, next_attempt = now() + make_interval(secs =>
      greatest(least(coalesce(p_retry, 0), 3600), least(900, (2 ^ attempts)::int * 30),
               case when p_code between 200 and 299 then 120 else 60 end))
      where id = p_device and lease = p_lease;
  end if;
end $$;

-- PostgREST exposes only these invoker wrappers. Private tables have no API grants.
create function public.room_push_device(p_owner uuid, p_action text, p_token uuid, p_endpoint text default null)
returns boolean language sql security invoker set search_path = '' as $$ select daisy_push.device(p_owner, p_action, p_token, p_endpoint) $$;
create function public.room_push_receipt(p_token uuid, p_shown uuid[] default null)
returns uuid[] language sql security invoker set search_path = '' as $$ select daisy_push.receipt(p_token, p_shown) $$;
create function public.room_push_claim(p_secret text)
returns table (device_id uuid, lease_id uuid, endpoint text) language sql security invoker set search_path = '' as $$ select * from daisy_push.claim(p_secret) $$;
create function public.room_push_finish(p_secret text, p_device uuid, p_lease uuid, p_code int, p_retry int)
returns void language sql security invoker set search_path = '' as $$ select daisy_push.finish(p_secret, p_device, p_lease, p_code, p_retry) $$;

revoke all on all functions in schema daisy_push from public, anon, authenticated;
revoke all on function public.room_push_device(uuid,text,uuid,text), public.room_push_receipt(uuid,uuid[]),
  public.room_push_claim(text), public.room_push_finish(text,uuid,uuid,int,int) from public, anon, authenticated;
grant execute on function public.room_push_device(uuid,text,uuid,text), daisy_push.device(uuid,text,uuid,text) to authenticated;
grant execute on function public.room_push_receipt(uuid,uuid[]), daisy_push.receipt(uuid,uuid[]),
  public.room_push_claim(text), daisy_push.claim(text),
  public.room_push_finish(text,uuid,uuid,int,int), daisy_push.finish(text,uuid,uuid,int,int) to anon;
