-- Optional hosted minute wake. Run with the trusted scheduler role after pg_cron and pg_net are enabled
-- and the app at the literal URL below serves /api/reminders/wake.
--
-- pg_net grants ALL on net.http_request_queue and net._http_response to PUBLIC, so every SQL role can
-- read, change or add queued requests and read responses. This job therefore sends no credential,
-- no Vault value and no reminder data, and runs every minute regardless of eligibility so the queue
-- does not reveal when reminders fall due. The app authenticates to the database with its own server
-- secret; the database decides due devices, leases and destinations.
do $$ begin
  perform cron.unschedule(jobid) from cron.job where jobname in ('daisy-room-reminders', 'daisy-room-reminder-history');
end $$;
-- The earlier design read a dispatcher bearer from Vault inside this function.
drop function if exists daisy_push.tick();

select cron.schedule('daisy-room-reminders', '* * * * *', $job$
  select net.http_post(url := 'https://daisytheguardian.space/api/reminders/wake',
    headers := '{}'::jsonb, body := '{}'::jsonb, timeout_milliseconds := 30000)
$job$);
-- Each run adds a cron.job_run_details row (about 1,440 a day); keep three days.
select cron.schedule('daisy-room-reminder-history', '17 3 * * *', $job$
  delete from cron.job_run_details where end_time < now() - interval '3 days'
    and jobid in (select jobid from cron.job where jobname = 'daisy-room-reminders')
$job$);

-- Pause or roll back:
--   select cron.unschedule(jobid) from cron.job where jobname in ('daisy-room-reminders', 'daisy-room-reminder-history');
