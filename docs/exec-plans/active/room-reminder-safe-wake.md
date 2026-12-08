# Credential-free hosted reminder wake

Status: released 2026-12-08 as public main `27aa28b` (`dpl_EoCLZAR488q57Hre1xg8aeqaKhJC`) after its Preview; the native Windows delivery was verified on the same wake path. The worker secret is rotated and the single job is scheduled. Real idle ticks queue nothing and a hosted probe answered `204`. No device is enrolled yet, so the first hosted due delivery is still to be observed.

## Problem

The earlier hosted design had Supabase Cron read a dispatcher bearer from Vault and send it through pg_net to `/api/reminders/dispatch`. pg_net grants `USAGE` on schema `net`, `ALL PRIVILEGES` on `net.http_request_queue`, `net._http_response` and their sequence, and `EXECUTE` on its request functions to `PUBLIC`. On hosted Daisy these grants cannot be revoked. Any SQL role can therefore read a queued bearer, change a queued URL or insert requests. Isolating the Data API alone was declined.

## Design

1. One Supabase Cron job, `daisy-room-reminders`, runs every minute inside the database. It queues a request only when there is work: a configured worker hash and at least one device whose `next_attempt` has passed and for which `daisy_push.due()` returns a row. That is the same predicate `room_push_claim` uses, so it covers the valid session, opt-in, the one-hour lateness window, cancellation, leases and backoff. Idle, not-yet-due, leased, backed-off and unconfigured minutes queue nothing and cause no application request. [Operations SQL](../../../supabase/operations/room-reminder-cron.sql)
2. A minute with work queues exactly one `{}` POST with no headers to the literal `https://daisytheguardian.space/api/reminders/wake`. It reads no Vault value and holds no user data, credential or destination.
3. `POST /api/reminders/wake` reads nothing from the request. It replaces `/api/reminders/dispatch`, which is removed. [Route](../../../src/app/api/reminders/wake/route.ts)
4. The server authenticates to the database with its own `ROOM_PUSH_WORKER_SECRET`, using the existing `room_push_claim` and `room_push_finish` RPCs. The database checks that secret against `daisy_push.settings.worker_hash`.
5. The database leases each due device for two minutes with `FOR UPDATE SKIP LOCKED`, takes at most 24 per claim, and applies backoff and `Retry-After` in `finish`. Destinations come only from enrolled device rows. They pass the database allowlist and `isPushDestination` on the server.
6. Concurrent wakes on one server instance share one claim. A wake within ten seconds after a claim settles does no work and returns that claim's outcome, so a refused or failed claim keeps answering `503` until the cooldown ends. The VAPID key is validated before the claim, so a bad key burns no lease.
7. The response is an empty `204`, or `503` when the sender is unconfigured or the database refuses it. `net._http_response` therefore stores nothing useful.
8. The service-worker receipt flow is unchanged. Opt-in, cancellation, sign-out and repeat suppression stay in the database.

No migration, grant, RLS, history purge or new dependency is involved.

### Threat outcomes

| Abuse | Outcome |
|---|---|
| Read the queue or responses | Only the public wake URL, `{}` and empty bodies are exposed. Whether a wake was queued reveals that something was due that minute. |
| Rewrite the queued URL | The attacker receives `{}`. That minute's wake is lost; the guard queues again next minute while work stays due. |
| Forge or replay a wake | No credential is needed and nothing from the request is read. Leases send each due device at most once. |
| Flood `/wake` from the internet | Each instance does at most one claim per ten seconds. A forged wake in the cooldown can delay a real delivery by up to one minute. |
| Supply an endpoint, device or secret | Ignored. Destinations come only from enrolled rows. |
| Call the claim RPC directly | It is anon-executable but refused without the secret (`42501`), unchanged. |

### Cost and normal use

Normal Vercel use is one invocation per minute that has a due device, plus retries. The guard re-queues only after `next_attempt`: 120 s after success while unconfirmed, then backoff from 60 s up to 15 minutes. A household with three reminders a day and two devices makes about 6 wakes a day, roughly 200 a month. An unconditional job would make 43,200 a month. If the sender is misconfigured while work is due, the guard queues at most one wake a minute for that reminder's one-hour window, then stops.

Unsolicited requests to the public route each cost one function invocation, plus one claim RPC at most every ten seconds per instance. They cannot cause provider sends. Vercel Hobby includes free custom Firewall rules and one rate-limit rule. Hobby pauses the project at its included limits instead of billing overage. A per-IP rate-limit rule on `POST /api/reminders/wake` would block floods without affecting the scheduler's one request a minute. It is an optional owner platform step, not a release requirement. [Vercel Firewall](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting) · [Hobby limits](https://vercel.com/docs/limits)

## Alternatives considered

- **Supabase's documented Cron → Edge Function recipe.** It places a Vault-held key in pg_net headers, and those headers are readable by `PUBLIC`. Rejected. [Scheduling Edge Functions](https://supabase.com/docs/guides/functions/schedule-functions)
- **Building and signing Web Push requests in SQL through pg_net.** The VAPID JWT and the endpoint would sit in the queue, enabling about an hour of unauthorized sends. pgcrypto also lacks ECDSA. Rejected.
- **An unconditional every-minute wake.** Simpler, but it makes about 43,200 application requests a month while idle. Rejected in review.
- **Vercel Cron.** Hobby schedules at most once a day. [Vercel cron limits](https://vercel.com/docs/cron-jobs/usage-and-pricing)
- **A third-party signed scheduler, such as QStash.** It adds a vendor and a cost decision. It remains an alternative if a signed wake is ever required.

## Rollout (one release owner, after coordinator release)

The sender stays paused until step 5. A deployed `/wake` can only claim when the server's secret matches `daisy_push.settings.worker_hash`, so the new secret goes to Vercel before the merge and its hash goes to the database last.

1. Release the reviewed candidate through Preview with its own isolated database and keys, on top of the current verified public baseline.
2. Before merging, generate a new random worker secret of at least 32 characters and set it only as Vercel's production, sensitive, server-only `ROOM_PUSH_WORKER_SECRET`. Keep the existing VAPID pair, because a new pair invalidates enrolled subscriptions.
3. Merge and let production deploy. Check both aliases, username sign-in and that `/api/reminders/dispatch` returns 404. `POST /api/reminders/wake` must answer `503`: the hash does not match yet, so nothing is leased or sent.
4. In a trusted SQL session, check that `cron.job` has no other Daisy reminder job and that `daisy_push.tick` is absent. If `room_push_dispatch_url` or `room_push_worker_secret` exist in `vault.secrets`, look them up by name only and delete them. A dry run of the guard query must return no row in an empty minute.
5. Unpause in one change window: store the new secret's SHA-256 in `daisy_push.settings`, then apply the operations SQL, both as the same trusted scheduler role. Confirm `cron.job` has one Daisy job, owned by that role, with no credential in its command. Leave every other job and all run history untouched.
6. Confirm idle minutes in `cron.job_run_details` succeed with no new `net._http_response` row. Prefer passive evidence: the first due minute's run, its single `net._http_response` row and the device's delivery. Send one manual idle transport probe, right after a guard check returns no row, only if no real device can be notified during cutover.
7. Optionally add the Vercel rate-limit rule.

## Pause and rollback

- **Pause scheduling:** `select cron.unschedule('daisy-room-reminders');`. This removes only this job; other jobs and run history stay. The public `/wake` route still claims with the server's secret, so anyone can still trigger delivery of due reminders.
- **Full stop:** also revoke the sender's database authorization, in one transaction, so `/wake` answers `503` and no claim succeeds. Run it as the scheduler role that applied the job: pg_cron unschedules by name only for the job's owner and otherwise raises, which also rolls back the update. If scheduling is already paused, run only the update. First note the current `encode(worker_hash, 'hex')` privately; the hash is not a credential, and keeping it allows a restore without rotation.
  ```sql
  begin;
  update daisy_push.settings
     set worker_hash = sha256(convert_to(gen_random_uuid()::text || gen_random_uuid()::text, 'UTF8'));
  select cron.unschedule('daisy-room-reminders');
  commit;
  ```
  The settings row stays, so opt-in keeps working. Reminders, devices, receipts, VAPID keys, other jobs and run history are untouched. Do not delete the settings row: that would also block new opt-ins.
- **Restore:** write back the noted hash, or rotate the worker secret through rollout steps 2–5. Then re-run the operations SQL; `cron.schedule` replaces the job by name. Rotate if the stop was for a suspected secret exposure.
- **Roll back the app:** only to a verified deployment built with the current, rotated credentials, currently the auth-fixed `dpl_CgGXom8m7R9Zj7akz2cSrv8p91B4` (`6efa6db`). Never move an alias to a pre-rotation build; those embed retired keys. After the worker secret is rotated, an older build's `/dispatch` route cannot claim. Do a full stop before an app rollback.
- **Preserve:** the additive tables, VAPID backup, subscriptions and user rows.

## Evidence

The isolated fixture passed 121 checks. It used PostgreSQL 17.11, GoTrue 2.199 with an ES256 signing key and no HS256 acceptance, PostgREST 16.7, publishable and secret API keys, and `next start`. The job ran as a non-superuser `BYPASSRLS` owner, matching the hosted scheduler role. Covered cases: current-key binding and secret scan of the client bundle; idle, opted-out, not-yet-due, cancelled, late, leased, backed-off, expired-session and unconfigured minutes queuing nothing; one wake and one send for a due minute; overlapping, repeated and retried ticks; invalid configuration failing closed; queue tampering; cooldown; and scoped rollback. pg_cron, pg_net and the API gateway were stand-ins that copy pg_net's PUBLIC grants and run each job as its owner. [Report](../../../temp-artifact/safe-sender/report.md)

The Git-linked Preview of RC `8482bcd` passed 21 checks against an isolated Sandbox backend (ES256 GoTrue, PostgREST with JWKS, branch-only publishable and secret keys): synthetic username sign-in, legacy-key refusal, idle and due guard states, cancellation and sign-out suppression, and six concurrent wakes making one real FCM claim. On Windows Brave, one guarded wake per due minute reached real FCM, the OS notification arrived 0.9 s after due with no tab open, and its tile opened the due slip. A fixture secret mismatch answered 503 with no lease or send.

After review, `1f73cfa` makes the cooldown return the last settled claim's outcome. Before, a wake within ten seconds of a refused claim answered `204`. One `next start` instance of that exact commit passed 15 HTTP checks against the loopback fixture: with a dummy wrong secret, six concurrent wakes answered `503` with one claim, a wake inside the cooldown answered `503` with no claim, and a wake after it claimed and was refused again. The documented full-stop SQL kept the settings row, reminders, devices, history and another job; wakes then answered `503`. After the noted hash was restored, the cooldown first kept the refusal, then six wakes answered `204` with one claim. Its Git-linked Preview passed 23 checks, including full stop and restore. `27aa28b` changes only the runbook: the full stop unschedules by name as the job owner, since pg_cron shows a non-superuser only its own jobs. Its instance passed 17 checks, including a non-owner stop that raised and rolled back the hash change, and its Preview passed 23.

Not yet tested: real pg_net and hosted Cron, phones.
