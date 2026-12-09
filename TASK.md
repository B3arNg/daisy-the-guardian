# TASK.md — Daisy the Guardian

Live work board: current job, open items, decisions, handoff. Architecture is in `PROJECT_OVERVIEW.md`. Keep this at 8 KB or less; when a job finishes, archive it to `docs/archive/TASK-through-<date>.md`.

## Local develop and real-account activation

The owner selected **Bật trên web chính** for item 30. This covers the public room, three additive migrations, production Web Push and one Supabase minute job. [PR #3](https://github.com/B3arNg/daisy-the-guardian/pull/3) packages the accepted code as `f9fd3ee` on the prior public commit. The three migrations are live (ledger 9 rows). Item 31 (2026-12-08): the leaked legacy HS256 secret is revoked and legacy API keys are disabled. Production, the owner-app and `:3000` (rebuilt at `714b42a` via `temp-artifact/ordinary-room-3000/app.mjs`) use the publishable key and new per-host secret keys. On Vercel, username sign-in reads only the app-owned, Production-only `DAISY_SUPABASE_SECRET_KEY`, so the integration-managed `SUPABASE_SERVICE_ROLE_KEY` can no longer break it ([PR #4](https://github.com/B3arNg/daisy-the-guardian/pull/4), `6efa6db`). [Auth hotfix (VI)](temp-artifact/room-refinements-public/auth-hotfix/report.md) Generic Preview username sign-in fails closed; a Preview needs its own branch-scoped key. Linux is hypothetical. [Rotation report (VI)](temp-artifact/room-refinements-public/rotation-item31/report.md) The Supabase Preview check fails on known migration timestamp drift. [Status (VI)](temp-artifact/room-refinements-public/takeover/report.md) · [Release evidence](temp-artifact/room-refinements-public/) · [Activation and rollback](docs/exec-plans/completed/room-reminder-push.md)

## Room camera jitter (branch `B3arNg/fix-room-camera-jitter`, local only)

Cause: hover replaced Daisy as the camera target, and the hotspot buttons move with the camera, so recentring slid the object off the resting cursor, ended the hover and swung back (100–169 reversals per walk at 640 px). A tap's compatibility hover also stuck on phones (42 px off Daisy). Fix: `src/game/roomCamera.ts` gives one Daisy target; pointer hover only reveals a cut-off object, capped to stay under the cursor and keep Daisy 20 px in view, after a 0.12 s dwell and 0.25 s grace; touch hover never steers; frame-rate-independent critically damped spring. `RoomScene.tsx` uses it; tests in `test/room-camera.test.mjs`. Checks: 79/79 tests, tsc, lint 0 errors, build (placeholder public env). Brave 158 probe: 0 reversals in walks, phone follow error 0. [Evidence](temp-artifact/camera-jitter/report.md) · [Preview](http://127.0.0.1:3135/thu?hour=14). Untested: real phones and mouse, Orca browser, `:3000`.

## Item 30: guarded credential-free hosted reminder wake

pg_net's queue grants `ALL` to `PUBLIC` and cannot be revoked on hosted Daisy, so the one minute job queues a credential-free wake to `/api/reminders/wake` only when a device has due work, using the claim's own due predicate. Idle minutes make no application request. The app authenticates to the database with its own secret; the database chooses leased, due, opted-in devices and their destinations. `/dispatch`, the Vault-reading tick and the history purge are gone. [Plan, cost, rollout and rollback](docs/exec-plans/active/room-reminder-safe-wake.md) · [Evidence](../orca/worktrees/daisy-the-guardian/room-reminder-safe-sender/temp-artifact/safe-sender/report.md)

Live since 2026-12-08 10:19 UTC: public main `27aa28b` (tree `eebf86f`; PR #5 merged by fast-forward) serves both aliases as `dpl_EoCLZAR488q57Hre1xg8aeqaKhJC`. The production worker secret was rotated, its hash stored and the one `postgres`-owned job `daisy-room-reminders` scheduled; old sender Vault entries were deleted. Real idle ticks succeed with 0 rows and no request; one hosted pg_net probe got 204. Production has 0 enrolled devices. Before release: one instance 17/17, Preview `dpl_GBJFRZDvTV8Lg1MHX4eDxS6Qavuk` 23/23, native Windows notification and 121 fixture checks (pg_cron/pg_net stand-ins).

Open:
- [ ] First real due delivery is unobserved (no devices yet); check `cron.job_run_details` and one `net._http_response` then.
- Rollback: full stop (plan) as `postgres`, then only `dpl_CgGXom8m7R9Zj7akz2cSrv8p91B4` or newer; the noted hash is in the private safe-sender folder.

## Account access on the tailnet

The signed-in room on private HTTPS port 8443 uses hosted account storage for Diary, calendar, clock and all three jars. The original `/thu?hour=14` trial keeps its browser-local data. The approved migrations and their three matching history rows committed together on `tyqvfgvxoiwkwrckzanu` in transaction `2063`. [Owner instructions](temp-artifact/room-account-sync/report.md) · [Hosted receipt](temp-artifact/room-account-sync/hosted-activation/receipt.md)

## Local integration

- The canonical Windows checkout is `D:/Code/daisy-the-guardian` on `develop`. The room redesign, open wheel and draggable standing lampshade are integrated local changes.
- The registered Orca feature worktrees are `room-fridge-menu`, `room-mobile-jars`, `room-reminder-push`, `room-refinements-production` and `room-reminder-safe-sender` (its `temp-artifact/safe-sender/rc` holds the public release branch `B3arNg/room-reminder-safe-sender-rc`). The earlier clock, detail-fix and jar worktrees have a [Windows recovery receipt](temp-artifact/retired-worktrees/2026-12-07-clock-details-jars/khoi-phuc.md).
- Supabase `tyqvfgvxoiwkwrckzanu` is the only hosted project and holds production data.

## Local room for owner review

Accepted room features moved to [the 2026-12-08 archive](docs/archive/TASK-through-2026-12-08.md#room-review-and-combined-executable-moved-2026-12-08).

[Open the daytime review room](http://127.0.0.1:3104/thu?hour=14) · [Reading table, lettering and matched screenshots](temp-artifact/room-diary-table/review.md) · [Ordinary room](http://localhost:3000/?hour=14) · [Offline preview verification](temp-artifact/room-diary/preview-repair/report.md) · [Original database acceptance](temp-artifact/room-diary/review.md).

Open:
- [ ] Not covered: real phones (iOS Safari, dpr 3), Google OAuth, sign-up submission.
- [ ] Unused dependencies `recharts` and `lucide-react` can be removed in a later change.

## Open items carried over

- [ ] A real-account hosted sign-in is unverified (owner's private-tab check). Production passes the nonexistent-user probe (401).
- [ ] Not tested: Google OAuth round trip, email sign-up with a real confirmation mail, accounts without a profile (they sign in by email).
- [ ] The two Google accounts were given a weak password at the owner's request; change it.
- [ ] Local migration `20261118120000_profiles_username_allow_dot.sql` is recorded remotely as `20261118083721`; rename before any `supabase db push`.

## Decisions

- `CLAUDE.md` stays a one-line `@AGENTS.md` pointer; write rules into `AGENTS.md`.
- Security is RLS. The browser uses only the anon key; the server secret key (`DAISY_SUPABASE_SECRET_KEY` on Vercel) is used solely by `/api/auth/sign-in`.
- Next.js is 16.2.6: read `node_modules/next/dist/docs/` before writing framework code.
- Credentials: private `.env.local` and `.env.control.local`, Git-ignored; use per project in a child process with an explicit project ref. Never copy values into docs.
- Hosts keep their own `TASK.md` / `PROJECT_OVERVIEW.md`; compare before copying.

## Archive

- [Hosted calendar, reminder and jar activation](docs/archive/TASK-through-2026-12-07.md)
- [Private account room and isolated two-device acceptance](docs/archive/TASK-through-2026-12-06.md)
- [Wall clock reminders and Hũ lúc rảnh](docs/archive/TASK-through-2026-12-05.md)
- [Diary, fridge, calendar and legacy mapping](docs/archive/TASK-through-2026-12-04.md)

- [Username sign-in, Night Hearth, RLS fix, Vercel env (through 2026-11-23)](docs/archive/TASK-through-2026-11-23.md)
- [Earlier work](docs/archive/TASK-through-2026-10-18.md), [2026-10-17](docs/archive/TASK-through-2026-10-17.md)
