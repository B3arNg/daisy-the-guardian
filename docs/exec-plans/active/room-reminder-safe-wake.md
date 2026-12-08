# Credential-free hosted reminder wake

Status: implemented and accepted in an isolated local fixture. Hosted scheduling, live sending and the secret rotation it depends on still need owner approval. Production sending stays paused.

## Problem

The earlier hosted design had Supabase Cron read a dispatcher bearer from Vault and send it through pg_net to `/api/reminders/dispatch`. pg_net grants `USAGE` on schema `net`, `ALL PRIVILEGES` on `net.http_request_queue`, `net._http_response` and their sequence, and `EXECUTE` on its request functions to `PUBLIC`. On hosted Daisy these grants cannot be revoked. Any SQL role can therefore read a queued bearer, change a queued URL or insert requests. Isolating the Data API alone was declined.

## Design

1. Supabase Cron runs `daisy-room-reminders` every minute, whether or not anything is due. The job posts `{}` with no headers to the literal `https://daisytheguardian.space/api/reminders/wake`. It reads no Vault value and holds no credential. A daily job keeps three days of `cron.job_run_details`. [Operations SQL](../../../supabase/operations/room-reminder-cron.sql)
2. `POST /api/reminders/wake` reads nothing from the request. It replaces `/api/reminders/dispatch`, which is removed. [Route](../../../src/app/api/reminders/wake/route.ts)
3. The server authenticates to the database with its own `ROOM_PUSH_WORKER_SECRET`, using the existing `room_push_claim` and `room_push_finish` RPCs. The database checks that secret against `daisy_push.settings.worker_hash`.
4. The database selects due, opted-in devices with `daisy_push.due()`. It leases each one for two minutes with `FOR UPDATE SKIP LOCKED`, takes at most 24 per claim, and applies backoff and `Retry-After` in `finish`.
5. Destinations come only from enrolled device rows. They pass the database allowlist and `isPushDestination` on the server.
6. The response is an empty `204`, or `503` when the sender is unconfigured or the database refuses it. `net._http_response` therefore stores nothing useful.
7. The service-worker receipt flow is unchanged. Opt-in, cancellation, sign-out and repeat suppression stay in the database.

No migration, grant, RLS or new dependency is involved.

### Threat outcomes

| Abuse | Outcome |
|---|---|
| Read the queue or responses | Only the public wake URL, `{}` and empty bodies are exposed. |
| Rewrite the queued URL | The attacker receives `{}`. That minute's wake is lost, which affects availability only. |
| Forge or replay a wake, through the queue or the internet | No credential is needed and nothing from the request is read. The database lease sends each due device at most once. Repeats add no sends. |
| Supply an endpoint, device or secret in a forged request | These values are ignored. Destinations come only from enrolled rows. |
| Call the claim RPC directly | It is anon-executable but refused without the secret (`42501`), unchanged from before. |

Each wake costs at most one claim RPC and 24 provider requests. Provider requests across all wakes are bounded by leases and `next_attempt`. The scheduled job adds about 43,200 Vercel function invocations a month, roughly 4.3% of Hobby's included million.

Residual risk: a SQL role that can write the queue can delay or suppress wakes. That is denial of service, not a disclosure or an unauthorized send.

## Alternatives considered

- **Supabase's documented Cron → Edge Function recipe.** It places a Vault-held key in pg_net headers, and those headers are readable by `PUBLIC`. Rejected. [Scheduling Edge Functions](https://supabase.com/docs/guides/functions/schedule-functions)
- **Building and signing Web Push requests in SQL through pg_net.** The VAPID JWT and the endpoint would sit in the queue, enabling about an hour of unauthorized sends. pgcrypto also lacks ECDSA. Rejected.
- **Vercel Cron.** Hobby schedules at most once a day, so a per-minute schedule needs a paid Pro plan. [Vercel cron limits](https://vercel.com/docs/cron-jobs/usage-and-pricing)
- **A third-party signed scheduler, such as QStash.** It breaks the requirement that Supabase does the scheduling and adds a vendor and cost decision. It remains an alternative if a signed wake is ever required.
- **Optional hardening.** A free Vercel Firewall rate-limit rule on `/api/reminders/wake` is an owner platform step. The design does not depend on it.

## Rollout (one release owner, after the item 31 rotation)

1. Review and release the tested candidate through the normal process: Preview with its own database and keys first, then production. Keep `dpl_2WmvbHX3QK2bvzsoRzg8dASsZFwL` (f9fd3ee, built with current credentials) as the safe production baseline.
2. In a trusted SQL session, unschedule any old Daisy reminder job. Look up `room_push_dispatch_url` and `room_push_worker_secret` by name in `vault.secrets`, without selecting decrypted values, and delete both if present. Confirm `daisy_push.tick` is absent.
3. Generate a new random worker secret of at least 32 characters, for example `node -e "console.log(require('crypto').randomBytes(40).toString('hex'))"`. Keep the existing VAPID pair, because a new pair would invalidate enrolled subscriptions. Set the secret only as Vercel's server-only `ROOM_PUSH_WORKER_SECRET`. Store its SHA-256 in `daisy_push.settings` in the same change window, then redeploy.
4. Verify the old secret is refused: `room_push_claim` returns `42501`, and `/api/reminders/dispatch` returns 404 on the new deployment.
5. Apply the operations SQL with the trusted scheduler role. Confirm `cron.job` shows only the two Daisy jobs and that their commands carry no credential.
6. Exercise one opted-in test device: Calendar → Clock → closed tab → native notification → click. Check that `net._http_response` shows empty `204` rows.
7. Optionally add the Vercel Firewall rate-limit rule.

## Pause and rollback

- **Pause:** `select cron.unschedule(jobid) from cron.job where jobname in ('daisy-room-reminders', 'daisy-room-reminder-history');`. Clearing `daisy_push.settings` also stops every sender.
- **Roll back the app:** move only to `dpl_2WmvbHX3QK2bvzsoRzg8dASsZFwL`, or to a verified post-rotation build of reviewed source with current bindings. Never move to a pre-rotation deployment or restore pre-rotation credentials. Once the worker secret has been rotated, the baseline's `/dispatch` route only holds a refused secret, so rolling back cannot re-enable the unsafe path. Keep the job unscheduled after a rollback.
- **Preserve:** the additive tables, VAPID backup and user rows.

## Evidence

The local fixture covered surface, opt-in, cancel, cross-account, duplicate, queue-tamper, secret-scan, retry, sign-out, rotation and natural minute-cron scenarios: 66 checks. It used PostgreSQL 17, GoTrue 2.199, PostgREST 16.7 and `next start`. pg_net and pg_cron were stand-ins that copy pg_net's PUBLIC grants. [Report](../../../temp-artifact/safe-sender/report.md)

Not yet tested: real pg_net and hosted Cron, real FCM through `/wake`, and phones.
