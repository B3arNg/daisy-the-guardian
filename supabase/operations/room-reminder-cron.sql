-- Optional hosted minute wake. Run with the trusted scheduler role after pg_cron and pg_net are enabled
-- and the app at the literal URL below serves /api/reminders/wake.
--
-- pg_net grants ALL on net.http_request_queue and net._http_response to PUBLIC, so every SQL role can
-- read, change or add queued requests and read responses. The job therefore queues no credential,
-- Vault value, reminder, user or endpoint: only the fixed URL, '{}' headers and a '{}' body. The app
-- authenticates to the database with its own server secret; the database chooses due devices, leases
-- and destinations.
--
-- The guard is the `ready` predicate of daisy_push.claim plus a configured worker hash. Idle, not-yet-due,
-- leased, backed-off and unconfigured minutes queue nothing. A minute with work queues one wake.
-- cron.schedule replaces an existing job of the same name and leaves every other job untouched.
select cron.schedule('daisy-room-reminders', '* * * * *', $job$
  select net.http_post(url := 'https://daisytheguardian.space/api/reminders/wake',
    headers := '{}'::jsonb, body := '{}'::jsonb, timeout_milliseconds := 30000)
  where exists (select 1 from daisy_push.settings)
    and exists (select 1 from daisy_push.devices d where d.next_attempt <= now()
                and exists (select 1 from daisy_push.due(d)))
$job$);

-- Pause scheduling (this job only; other jobs and run history stay). The public wake can still claim:
--   select cron.unschedule('daisy-room-reminders');
-- Full stop: also revoke the sender's authorization so every wake answers 503 and no claim succeeds.
-- Run it as the scheduler role that applied this file. pg_cron unschedules a job by name only for its
-- owner and raises otherwise, which also rolls back the update. If scheduling is already paused, run
-- only the update. Note encode(worker_hash, 'hex') privately first to restore without rotating; keep
-- the settings row.
--   begin;
--   update daisy_push.settings
--      set worker_hash = sha256(convert_to(gen_random_uuid()::text || gen_random_uuid()::text, 'UTF8'));
--   select cron.unschedule('daisy-room-reminders');
--   commit;
