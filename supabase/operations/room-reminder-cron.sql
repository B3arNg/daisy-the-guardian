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

-- Pause or roll back (this job only; other jobs and run history stay):
--   select cron.unschedule('daisy-room-reminders');
