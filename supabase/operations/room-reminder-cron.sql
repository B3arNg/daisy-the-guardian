-- Optional hosted scheduler. Run only after room_push_dispatch_url and
-- room_push_worker_secret have been provisioned in Vault, and pg_cron/pg_net enabled.
-- The URL is the trusted public Daisy origin followed by /api/reminders/dispatch.
create or replace function daisy_push.tick() returns void
language plpgsql security invoker set search_path = '' as $$
declare target text; secret text;
begin
  if not exists (select 1 from daisy_push.devices d where d.next_attempt <= now()
                 and exists (select 1 from daisy_push.due(d))) then return; end if;
  select decrypted_secret into strict target from vault.decrypted_secrets where name = 'room_push_dispatch_url';
  select decrypted_secret into strict secret from vault.decrypted_secrets where name = 'room_push_worker_secret';
  if target is distinct from 'https://daisytheguardian.space/api/reminders/dispatch' or coalesce(length(secret), 0) < 32 then
    raise exception 'Check the Daisy dispatch URL and credential';
  end if;
  perform net.http_post(url := target, headers := jsonb_build_object('Authorization','Bearer ' || secret),
                        body := '{}'::jsonb, timeout_milliseconds := 30000);
end $$;
revoke all on function daisy_push.tick() from public, anon, authenticated;
select cron.schedule('daisy-room-reminders', '* * * * *', 'select daisy_push.tick()');
