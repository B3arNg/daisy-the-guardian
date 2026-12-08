# Daisy the Guardian — Project Overview

> Current commands and architecture for the canonical Windows checkout at `D:/Code/daisy-the-guardian` on `develop`.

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

- Supabase Auth: sign-in by username or email + password, sign-up with username + email, and Google OAuth. A username (`public.profiles`, created by the `on_auth_user_created` trigger from signup metadata) is resolved to its account by `/api/auth/sign-in` with the server-only service-role key; the browser receives session tokens only and calls `setSession`. Email sign-in stays in the browser. Accounts without a profile (Google, older) sign in by email. Migration: `supabase/migrations/20261117161232_profiles_username.sql`.
- `src/app/page.tsx` is the gate: `getSession()` on mount plus an `onAuthStateChange`
  subscription; unauthenticated renders `<Auth />`.
- Tenancy is enforced by RLS (own-row SELECT/INSERT/UPDATE/DELETE on `emotion_logs`; the open "for all users" policies were dropped on 2026-11-18). The browser uses only the anon key. The server-only `SUPABASE_SERVICE_ROLE_KEY` is used solely by `/api/auth/sign-in`; never use it to work around a policy.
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

The Windows host serves the signed-in build on private HTTPS port 8443. The original private `/thu` trial uses browser-local fictional profiles. Account and trial data stay separate. [Owner links and host details](temp-artifact/room-account-sync/report.md)

Local develop integrates the fridge menu, mobile jar picker and device reminders. Hosted reminder push runs from public main `27aa28b` with the guarded minute job. The Windows test room runs at loopback 35841. Its Node minute timer delivered a Calendar reminder through Windows Notification Center on Brave. The phone demo on 3114 serves the accepted offline bundle from `850a66d`. [Phone manifest](temp-artifact/phone-preview/850a66d87f90-20261208-0048/manifest.json) [Combined acceptance](temp-artifact/room-refinements-integration/joint/report.md)

Run lint, tests, build and browser acceptance for UI changes. `?hour=0..23` previews room lighting. Use Orca feature worktrees, integrate on `develop` and release from `main` through GitHub and Vercel.

## 8. Known Gaps

- No in-repo CI or error tracking. See [roadmap ideas](docs/references/implementation-summary.md).

## 9. Status and credentials

- Supabase `tyqvfgvxoiwkwrckzanu` holds production data. Use an isolated backend for test accounts. Hosted fixtures require separate approval.
- Application keys live in the private, Git-ignored `.env.local`; a project-scoped control token lives in `.env.control.local` (expires 2027-01-07; Windows holds a matching copy). Never copy values into docs.
- Control commands: use the repo-local token in a child process, clear any inherited `SUPABASE_ACCESS_TOKEN`, and pass the explicit project ref. No global login fallback.
- Vercel: CLI account `b3arng` can make preview deployments; `vercel deploy --prod` is refused ("Not authorized"), so production deploys go through `main` on GitHub. Current work and open items: `TASK.md`.

## Documentation map

[Documentation index](docs/README.md) · [Architecture](ARCHITECTURE.md) · [Quality status](docs/QUALITY_SCORE.md)
