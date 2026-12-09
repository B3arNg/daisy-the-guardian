# Daisy the Guardian — Project Overview

> On Windows, `D:/Code/daisy-the-guardian` is on `develop`. The current feature worktrees are listed in [the work board](TASK.md).

## 1. What This Is

A private Vietnamese pixel room. Diary holds entries and 7/30-day summaries. The fridge keeps a menu and dated choices. The calendar keeps manual period marks and shares reminders with the clock. Three jars hold ideas, and the bowl feeds Daisy.

The [room design](docs/DESIGN.md) uses painted wood, cloth and paper, with canvas art scaled by whole device pixels. Diary rests on a small table beside its old seat. Both curtains can be dragged quietly or adjusted by keyboard with visible focus and a spoken opening percentage.

## 2. Tech Stack

| Layer | Choice | Notes |
|---|---|---|
| Framework | **Next.js 16.2.6** (App Router) | `next dev` uses Turbopack. `next.config.ts` is empty |
| UI | **React 19.2.4** | Client components; scenes are `<canvas>` with HTML buttons over the objects |
| Styling | **Tailwind CSS v4** via `@tailwindcss/postcss` | Shared tokens in `globals.css`, signed-in scene in `room.css`, bound pages and panel controls in `room-paper.css`. |
| Art | Aseprite scenes and Canvas 2D | `public/game/` holds the painted wheel rim and calendar bands. Canvas draws the spokes and date. Curtains move independently along the rod. Daisy’s sheet comes from `scripts/build-daisy-sprites.py`. |
| Language | **TypeScript 5** | |
| Backend | **Supabase** (`@supabase/supabase-js` 2.105.4) | Postgres, Auth and Realtime. Next route handlers serve username sign-in, the credential-free reminder wake and device receipts. |
| Lint | ESLint 9 + `eslint-config-next` 16.2.6 | `npm run lint` runs bare `eslint` |
| Tests | `node --test` (`npm test`) | Sign-in, room stats, labels, lamp, wheel inertia, rocking, petting and plant sway. Browser acceptance runs separately. |
| Deploy | Vercel project `daisy-the-guardian` (Hobby team `b3arnqm`) | Live at `https://daisytheguardian.space` and `daisy-the-guardian.vercel.app` |

**Typography.** The room ships its own Vietnamese pixel face, Daisy Ink. Tiny5 signs the room and Diary. VT323 remains the exterior body face and fallback.

## 3. Repository layout

`src/app/` contains the session gate, CSS and API routes. `src/components/room/` holds the canvas shell, camera, five shortcuts and panel components. Drawing and room behavior live in `src/game/`; account reads and writes live in `src/hooks/`. `public/game/` and `public/pixel-assets/` hold the room art. The fictional client and its browser storage adapter are in `scripts/room-preview/`. [Architecture and source map](ARCHITECTURE.md)

## 4. Data model

**`emotion_logs`** stores the account UUID, entry UUID, core, secondary and tertiary emotions, `notes` and `created_at`. Reads are scoped to the signed-in owner.

Diary reads owner pages in batches. Choices can change before saving. Insert retries reuse the draft UUID. Saved pages keep their UUID, values, note and timestamp.

**Fridge** starts with 12 dishes. Edits and empty lists persist. **Chốt món** records the displayed name and database time once per confirmation, including retries. [Migration](supabase/migrations/20261207212700_room_fridge_menu.sql)

**`period_days`** stores one date per `(user_id, day)`. The calendar reads a month at a time. Owners can mark and unmark their dates. [Migration](supabase/migrations/20261204090000_period_days.sql)

**`room_reminders`** shares owner text, UTC deadlines and actions between calendar and clock. With push active, opted-in devices receive generic system notifications after the tab closes. `daisy_push` binds devices to sessions and records display receipts. The trial uses in-room slips. [Schema](supabase/migrations/20261205121700_room_reminders.sql) · [Activation](docs/exec-plans/completed/room-reminder-push.md)

**`room_idea_slips`** stores editable ideas per owner and jar. Draws keep the row. [Migration](supabase/migrations/20261205160000_room_idea_slips.sql)

The hosted calendar, clock and jars have ten owner policies. [Hosted catalog and migration history](temp-artifact/room-account-sync/hosted-activation/receipt.md)

**Hũ** opens the three jars from anywhere in the room. The custom jar keeps its `jar-go` slips. Its name lives in `room_jar_topics` or in the trial profile. [Migration](supabase/migrations/20261207161954_room_jar_topics.sql)

## 5. Auth & Security

- Guest first: with no session `page.tsx` renders `GuestRoom` (browser-local storage, no Supabase calls); sign-in is optional and offers to move guest data into the account. `NEXT_PUBLIC_DAISY_REQUIRE_SIGN_IN=1` (build time, off by default) restores the sign-in-required screen. [Plan](docs/exec-plans/active/guest-mode.md)
- Supabase Auth: sign-in by username or email + password, sign-up with username + password only (`/api/auth/sign-up`, admin API, `.invalid` placeholder email; an email can be added later in the account card), and Google OAuth. A username (`public.profiles`, from signup metadata) is resolved by `/api/auth/sign-in` with the server-only secret key; the browser receives session tokens only. Accounts without a profile (Google, older) sign in by email.
- Account settings (branch work, [plan](docs/exec-plans/active/account-enhancements.md)): the room's name tag opens name and password changes. `POST /api/account/password` re-checks the current password on the server and signs out other sessions; `public.change_username` is the only write path to `profiles.username`; `POST /api/auth/forgot-password` answers the same for every account and the emailed link lands on `/reset-password`. Password policy: 8 characters.
- `src/app/page.tsx` is the gate: `getSession()` plus `onAuthStateChange`; no session renders `<GuestRoom />` (or `<Auth />` when the flag is on).
- Tenancy is enforced by RLS (own-row SELECT/INSERT/UPDATE/DELETE on `emotion_logs`; the open "for all users" policies were dropped on 2026-11-18). The browser uses only the anon key. The server-only secret key (selected by `src/lib/server-supabase-key.ts`) is used solely by the four admin routes: sign-in, forgot-password, sign-up and account/email; never use it to work around a policy.
- `utils/supabase.ts` requires a valid app URL and anon key to initialize.

## 6. Cross-device reads

Panels reread account data on open, return and reconnect. Diary also refreshes its reading tabs and subscribes to filtered Postgres changes. The calendar reloads the visible month after writes. The clock checks every minute while visible. Signing out ends the device session.

## 7. Run / Verify / Deploy

```bash
npm run dev     # Turbopack, http://localhost:3000
npm run preview:room  # fictional room, http://127.0.0.1:3104/thu
npm run lint    # bare eslint
npm test        # node --test test/**/*.test.mjs
npm run build   # next build
npm start
```

Private HTTPS port 8443 serves the account room. The offline trial uses browser-local profiles. Loopback port 3104 responds. The Tailscale trial target on 3114 was restored after release. [Host details](temp-artifact/room-account-sync/report.md)

The owner approved public activation of the fridge, jars and reminders with Supabase Cron. [PR #3](https://github.com/B3arNg/daisy-the-guardian/pull/3) is merged and released. Its branch-preview sandbox expired (HTTP 410). Hosted reminder push and the room camera fix (the camera follows Daisy on her pixel grid) run from public main `29266c5` ([PR #6](https://github.com/B3arNg/daisy-the-guardian/pull/6), released 2026-12-09) with the guarded minute job. The Windows fixture on 35841 demonstrated native delivery on Brave. The offline phone demo uses 3114. [Combined acceptance](temp-artifact/room-refinements-integration/joint/report.md) · [Release evidence](temp-artifact/room-refinements-public/) · [Sender plan](docs/exec-plans/active/room-reminder-safe-wake.md)

Run lint, tests, build and browser acceptance for UI changes. `?hour=0..23` previews room lighting. Use Orca feature worktrees, integrate on `develop` and release from `main` through GitHub and Vercel.

## 8. Known Gaps

- No in-repo CI or error tracking. See [roadmap ideas](docs/references/implementation-summary.md).

## 9. Status and credentials

- Supabase `tyqvfgvxoiwkwrckzanu` holds production data. Use an isolated backend for test accounts. Hosted fixtures require separate approval.
- Application keys live in the private, Git-ignored `.env.local`; a project-scoped control token lives in `.env.control.local` (expires 2027-01-07; Windows holds a matching copy). Never copy values into docs.
- Control commands: use the repo-local token in a child process, clear any inherited `SUPABASE_ACCESS_TOKEN`, and pass the explicit project ref. No global login fallback.
- Keys and production rollback (item 31 and the released sender, 2026-12-08): the legacy JWT secret is revoked; apps use the publishable key and per-host `sb_secret_` keys; on Vercel sign-in reads only `DAISY_SUPABASE_SECRET_KEY`. Production serves `29266c5` as `dpl_EpYu9BVeLhZHqiCYHwiEXXT5DjHK` (2026-12-09); after a sender full stop, roll back only to `dpl_EoCLZAR488q57Hre1xg8aeqaKhJC` (`27aa28b`), `dpl_CgGXom8m7R9Zj7akz2cSrv8p91B4` or a later verified build. [Keys, bindings and rollback](docs/SECURITY.md#supabase-keys-vercel-bindings-and-production-rollback)
- Vercel CLI cannot deploy production (`vercel deploy --prod` is refused), so production deploys go through `main` on GitHub. Current work and open items: `TASK.md`.

## Documentation map

[Documentation index](docs/README.md) · [Architecture](ARCHITECTURE.md) · [Quality status](docs/QUALITY_SCORE.md)
