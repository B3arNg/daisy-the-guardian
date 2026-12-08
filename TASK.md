# TASK.md — Daisy the Guardian

Live work board: current job, open items, decisions, handoff. Architecture is in `PROJECT_OVERVIEW.md`. Keep this at 8 KB or less; when a job finishes, archive it to `docs/archive/TASK-through-<date>.md`.

## Local develop and real-account activation

The accepted combined executable is `7e455e0cb6862c55f7fea6c71835dea29c222852`. A Calendar-created reminder reopened the authenticated Clock through its Windows tile. The signed-in owner trial runs on loopback 35841. This release candidate and the offline phone bundle are available for review. [Evidence, owner entry and start/stop](temp-artifact/room-refinements-integration/joint/report.md) · [Phone manifest](temp-artifact/phone-preview/7e455e0cb686-joint/manifest.json)

Open decision: approve a real-account origin and its scheduler. The options are the private Windows minute tick while the host is awake or the public origin with Supabase Cron. The three new migrations, real VAPID configuration, hosted job and any public release still need approval. The read-only hosted catalog showed Vault installed and pg_cron and pg_net available to enable. [Activation and rollback](docs/exec-plans/completed/room-reminder-push.md)

## Item 30: guarded credential-free hosted reminder wake

pg_net's queue grants `ALL` to `PUBLIC` and cannot be revoked on hosted Daisy, so the one minute job queues a credential-free wake to `/api/reminders/wake` only when a device has due work, using the claim's own due predicate. Idle minutes make no application request. The app authenticates to the database with its own secret; the database chooses leased, due, opted-in devices and their destinations. `/dispatch`, the Vault-reading tick and the history purge are gone. [Plan, cost, rollout and rollback](docs/exec-plans/active/room-reminder-safe-wake.md) · [Evidence](temp-artifact/safe-sender/report.md)

Live since 2026-12-08 10:19 UTC: public main `27aa28b` (tree `eebf86f`; PR #5 merged by fast-forward) serves both aliases as `dpl_EoCLZAR488q57Hre1xg8aeqaKhJC`. The production worker secret was rotated, its hash stored and the one `postgres`-owned job `daisy-room-reminders` scheduled; old sender Vault entries were deleted. Real idle ticks succeed with 0 rows and no request; one hosted pg_net probe got 204. Production has 0 enrolled devices. Before release: one instance 17/17, Preview `dpl_GBJFRZDvTV8Lg1MHX4eDxS6Qavuk` 23/23, native Windows notification and 121 fixture checks (pg_cron/pg_net stand-ins).

Open:
- [ ] Merge this branch into canonical develop once its uncommitted coordination edits are settled (fast-forward ready).
- [ ] First real due delivery is unobserved (no devices yet); check `cron.job_run_details` and one `net._http_response` then.
- Rollback: full stop (plan) as `postgres`, then only `dpl_CgGXom8m7R9Zj7akz2cSrv8p91B4` or newer; the noted hash is in the private safe-sender folder.

## Account access on the tailnet

The signed-in room on private HTTPS port 8443 uses hosted account storage for Diary, calendar, clock and all three jars. The original `/thu?hour=14` trial keeps its browser-local data. The approved migrations and their three matching history rows committed together on `tyqvfgvxoiwkwrckzanu` in transaction `2063`. [Owner instructions](temp-artifact/room-account-sync/report.md) · [Hosted receipt](temp-artifact/room-account-sync/hosted-activation/receipt.md)

## Local integration

- The canonical Windows checkout is `D:/Code/daisy-the-guardian` on `develop`. The room redesign, open wheel and draggable standing lampshade are integrated local changes.
- The registered Orca feature worktrees are `room-fridge-menu`, `room-mobile-jars` and `room-reminder-push`. The earlier clock, detail-fix and jar worktrees have a [Windows recovery receipt](temp-artifact/retired-worktrees/2026-12-07-clock-details-jars/khoi-phuc.md).
- Supabase `tyqvfgvxoiwkwrckzanu` is the only hosted project and holds production data.

## Local room for owner review

The owner accepted the room artwork, furniture, Diary and panel design. The fridge slip has a visible top edge and a plate of rice rolls for “Bánh cuốn nóng”. The fridge marker fits its exposed front above the wheel. Both curtains show their focus marks when used with the keyboard. [Matched photos and browser checks](temp-artifact/room-details/review.md)

The cabinet trim ends at the wheel’s rim. The wall calendar centers its month and day on separate painted bands above the weekday ticks. [Matched room views, dates and source-layer checks](temp-artifact/rim-calendar/review.md)

Open the wall clock to set a one-time reminder in device-local time. Daisy keeps an overdue slip for the next visit. The offline room saves reminders per fictional profile. [Clock panel, due slip and verification](temp-artifact/room-clock/accepted/report.md)

Tap one of the three glass jars on the shelf to write, edit or remove an idea. Shake that jar back and forth or choose “Rút một mẩu” to draw from it. The paper stays available for the next visit. [Clip, storage boundaries and combined verification](temp-artifact/room-idea-jars/accepted/report.md)

Open the red Diary on the small table below the window. Its cloth cover opens to three paper tabs. Daisy Ink supplies Vietnamese lettering for this book, the fridge menu, calendar and room shortcuts. The bowl still feeds Daisy. The review room starts with two fictional pages and keeps sample pages and calendar dates in this browser profile. Run `npm run preview:room` to serve it on loopback with Docker off. The ordinary signed-in room at port 3000 uses its configured backend.

[Open the daytime review room](http://127.0.0.1:3104/thu?hour=14) · [Reading table, lettering and matched screenshots](temp-artifact/room-diary-table/review.md) · [Ordinary room](http://localhost:3000/?hour=14) · [Offline preview verification](temp-artifact/room-diary/preview-repair/report.md) · [Original database acceptance](temp-artifact/room-diary/review.md).

Open:
- [ ] Push `develop` and deploy (preview, then `main`) only with the owner's go-ahead.
- [ ] Not covered: real phones (iOS Safari, dpr 3), Google OAuth, sign-up submission.
- [ ] Unused dependencies `recharts` and `lucide-react` can be removed in a later change.

## Open items carried over

- [ ] Production `SUPABASE_SERVICE_ROLE_KEY` on Vercel is unverified (CLI cannot deploy production); check username sign-in on the first production deploy from `main`.
- [ ] Not tested: Google OAuth round trip, email sign-up with a real confirmation mail, accounts without a profile (they sign in by email).
- [ ] The two Google accounts were given a weak password at the owner's request; change it.
- [ ] Local migration `20261118120000_profiles_username_allow_dot.sql` is recorded remotely as `20261118083721`; rename before any `supabase db push`.

## Decisions

- `CLAUDE.md` stays a one-line `@AGENTS.md` pointer; write rules into `AGENTS.md`.
- Security is RLS. The browser uses only the anon key; the service-role key is server-only and used solely by `/api/auth/sign-in`.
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
