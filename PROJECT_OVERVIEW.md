# Daisy the Guardian — Project Overview

> Current commands and architecture for the canonical Windows checkout at `D:/Code/daisy-the-guardian` on `develop`.

## 1. What This Is

A private Vietnamese pixel room. Signed in, open Diary under the window to write, read older pages or review 7/30-day summaries. The yellow fridge suggests a dish for eating out. The wall calendar records manual period dates. Tapping the bowl feeds Daisy. Both kinds of saved data are scoped to the signed-in account.

The [room design](docs/DESIGN.md) uses painted wood, cloth and paper, with canvas art scaled by whole device pixels. Diary rests on a small table beside its old seat. Both curtains can be dragged quietly or adjusted by keyboard with visible focus and a spoken opening percentage.

## 2. Tech Stack

| Layer | Choice | Notes |
|---|---|---|
| Framework | **Next.js 16.2.6** (App Router) | `next dev` uses Turbopack. `next.config.ts` is empty |
| UI | **React 19.2.4** | Client components; scenes are `<canvas>` with HTML buttons over the objects |
| Styling | **Tailwind CSS v4** via `@tailwindcss/postcss` | Shared tokens in `globals.css`, signed-in scene in `room.css`, bound pages and panel controls in `room-paper.css`. |
| Art | Aseprite scenes and Canvas 2D | `public/game/` holds the painted wheel rim and calendar bands. Canvas draws the spokes and date. Curtains move independently along the rod. Panes and the tilting lamp light the dust. Plant blades turn at painted joints. Daisy’s sheet comes from `scripts/build-daisy-sprites.py`. |
| Language | **TypeScript 5** | |
| Backend | **Supabase** (`@supabase/supabase-js` 2.105.4) | Postgres + Auth + Realtime. One API route (`/api/auth/sign-in`, username sign-in); no server actions |
| Lint | ESLint 9 + `eslint-config-next` 16.2.6 | `npm run lint` runs bare `eslint` |
| Tests | `node --test` (`npm test`) | Sign-in, room stats, labels, lamp, wheel inertia, rocking, petting and plant sway. Browser acceptance runs separately. |
| Deploy | Vercel project `daisy-the-guardian` (Hobby team `b3arnqm`) | Live at `https://daisytheguardian.space` and `daisy-the-guardian.vercel.app` |

**Next.js 16 caveat:** `AGENTS.md` warns that this Next version has breaking changes versus
common training data. Consult `node_modules/next/dist/docs/` before writing framework code.

**Typography.** The room ships its own Vietnamese pixel face, Daisy Ink. Tiny5 signs the room and Diary. VT323 remains the exterior body face and fallback.

## 3. Repository Layout

```
public/game/          Room, bindings, lettering, Daisy sheet (32×43 frames) and portrait
public/pixel-assets/  food sprites (one per core emotion) and source hamster art
scripts/              build-daisy-sprites.py (regenerates public/game from the source art)
src/app/              layout (lang vi, fonts), page.tsx (session gate), globals.css (tokens), api/auth/sign-in
src/components/
  Auth.tsx, OutsideScene.tsx      sign-in over the house scene
  room/DaisyHome.tsx              signed-in shell: HUD, scene, dialogue, bottom bar, windows
  room/RoomScene.tsx              canvas loop, camera, hotspots, Daisy button
  room/Diary{Panel,Entry,History,Summary}.tsx, FridgePanel.tsx, CalendarPanel.tsx, GameWindow.tsx
src/game/             room.ts, outside.ts, sprites.ts, pixel.ts (drawing); daisy.ts (behaviour);
                      stats.ts (pure log maths); emotionMeta.ts (VN labels, colours); copy.ts (Daisy's lines)
src/hooks/useEmotionLogs.ts   fetch + realtime refetch + insert for the signed-in user
src/lib/              username sign-in helpers, rate limit, auth-messages (VN error text)
src/data/emotions.ts  emotion wheel; stored values stay English
test/                 node --test suites
```

## 4. Data Model

**`emotion_logs`** keeps the original journal schema.

| Column | Notes |
|---|---|
| `id` | uuid, primary key |
| `user_id` | uuid → `auth.users`; every query filters on it |
| `core_emotion` | required |
| `secondary_emotion` | required |
| `tertiary_emotion` | required |
| `notes` | free text — **plural**, easy to mistype as `note` |
| `created_at` | timestamptz; sort and filter key |

Diary selects and inserts owner rows. Draft choices can be revised before save. Existing pages keep their UUID, original values, note and timestamp. An insert retry reuses its draft UUID. Reads page through history.

**`period_days`** stores a SQL date per `(user_id, day)`. Owners can read, mark and unmark their dates. The calendar loads one month at a time. The [migration](supabase/migrations/20261204090000_period_days.sql) passed on isolated Postgres. Hosted activation awaits approval.

## 5. Auth & Security

- Supabase Auth: sign-in by username or email + password, sign-up with username + email, and Google OAuth. A username (`public.profiles`, created by the `on_auth_user_created` trigger from signup metadata) is resolved to its account by `/api/auth/sign-in` with the server-only service-role key; the browser receives session tokens only and calls `setSession`. Email sign-in stays in the browser. Accounts without a profile (Google, older) sign in by email. Migration: `supabase/migrations/20261117161232_profiles_username.sql`.
- `src/app/page.tsx` is the gate: `getSession()` on mount plus an `onAuthStateChange`
  subscription; unauthenticated renders `<Auth />`.
- Tenancy is enforced by RLS (own-row SELECT/INSERT/UPDATE/DELETE on `emotion_logs`; the open "for all users" policies were dropped on 2026-11-18). The browser uses only the anon key. The server-only `SUPABASE_SERVICE_ROLE_KEY` is used solely by `/api/auth/sign-in`; never use it to work around a policy.
- `utils/supabase.ts` requires a valid app URL and anon key to initialize.

## 6. Realtime

Opening Diary fetches its owner’s pages and subscribes to filtered Postgres changes until the book closes. Saving displays the returned row immediately. The calendar fetches on open, month navigation and retry.

## 7. Run / Verify / Deploy

```bash
npm run dev     # Turbopack, http://localhost:3000
npm run preview:room  # fictional room, http://127.0.0.1:3104/thu
npm run lint    # bare eslint
npm test        # node --test test/**/*.test.mjs
npm run build   # next build
npm start
```

The loopback preview bundles the room UI and artwork with fictional profiles. Both host spellings share browser localStorage for sample Diary pages and calendar marks. It runs offline without Docker or credentials.

Run lint, tests, build and browser acceptance for UI changes. `?hour=0..23` previews room lighting. Use Orca feature worktrees, integrate on `develop` and release from `main` through GitHub and Vercel.

## 8. Known Gaps

- No in-repo CI workflow. Room interaction acceptance uses an actual browser.
- No error tracking (no Sentry/PostHog).
- Roadmap ideas (AI mood insights, streaks, mood triggers, PDF export) live in `docs/references/implementation-summary.md`
  and are unstarted.

## 9. Status and credentials

- Supabase `tyqvfgvxoiwkwrckzanu` is the only hosted project and holds production data; there is no separate test project. Test with throwaway users and delete them afterwards.
- Application keys live in the private, Git-ignored `.env.local`; a project-scoped control token lives in `.env.control.local` (expires 2027-01-07; Windows holds a matching copy). Never copy values into docs.
- Control commands: use the repo-local token in a child process, clear any inherited `SUPABASE_ACCESS_TOKEN`, and pass the explicit project ref. No global login fallback.
- Vercel: CLI account `b3arng` can make preview deployments; `vercel deploy --prod` is refused ("Not authorized"), so production deploys go through `main` on GitHub. Current work and open items: `TASK.md`.

## Documentation map

See [the documentation index](docs/README.md) for the shared knowledge-base structure, [architecture](ARCHITECTURE.md) for source layers and existing references, and [quality status](docs/QUALITY_SCORE.md) for unassessed areas. Design, product and operational sources are consolidated under `docs/`; historical archives remain append-only.
