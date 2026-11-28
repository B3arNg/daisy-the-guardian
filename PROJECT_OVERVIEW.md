# Daisy the Guardian — Project Overview

> Living document. Re-derive after any refactor that changes stack, schema, or data flow.
> Sections 1-3 and 7-8 re-derived for the Daisy's Room redesign (branch `feature/daisy-room`, 2026-11-23).
>
> Trimmed 2026-10-17: dated credential checkpoints moved to `docs/archive/PROJECT_OVERVIEW-through-2026-10-17.md`; rewrite sections in place, never append dated entries.

## 1. What This Is

A private mood journal presented as a small pixel game in Vietnamese. Signed out, you stand in front of Daisy's house; signed in, you are in Daisy the hamster's room at your real local time. Making a treat in the kitchen logs a mood through the three-step wheel (core, secondary, tertiary) plus an optional note; Daisy walks to her bowl and eats it, and the treat becomes a jar on the shelf (history with filters) and a cell on the wall calendar (week and 30-day view). Single-user-scoped: everyone sees only their own rows.

Design system is **Daisy's Room** (`docs/DESIGN.md`): wood frames, paper windows, honey for the main action, Tiny5 + VT323 fonts (both with Vietnamese glyphs), canvas scenes scaled by whole device pixels.

## 2. Tech Stack

| Layer | Choice | Notes |
|---|---|---|
| Framework | **Next.js 16.2.6** (App Router) | `next dev` uses Turbopack. `next.config.ts` is empty |
| UI | **React 19.2.4** | Client components; scenes are `<canvas>` with HTML buttons over the objects |
| Styling | **Tailwind CSS v4** via `@tailwindcss/postcss` | Tokens and `.px-frame`, `.px-btn`, `.px-input`, `.px-plaque` in `src/app/globals.css` |
| Art | Layered Aseprite scenes + canvas sprites | Painted room/house exported from art/ to public/game/; lamp beams and floor highlights exported separately from the unlit room; live props, ambient lighting and exercise-wheel tread drawn in `src/game/`; Daisy sheet `public/game/daisy.png` (built by `scripts/build-daisy-sprites.py`); food sprites `public/pixel-assets/` |
| Language | **TypeScript 5** | |
| Backend | **Supabase** (`@supabase/supabase-js` 2.105.4) | Postgres + Auth + Realtime. One API route (`/api/auth/sign-in`, username sign-in); no server actions |
| Lint | ESLint 9 + `eslint-config-next` 16.2.6 | `npm run lint` runs bare `eslint` |
| Tests | `node --test` (`npm test`) | Username sign-in API helpers and room stats/labels; no UI tests, no CI workflow |
| Deploy | Vercel project `daisy-the-guardian` (Hobby team `b3arnqm`) | Live at `https://daisytheguardian.space` and `daisy-the-guardian.vercel.app` |

**Next.js 16 caveat:** `AGENTS.md` warns that this Next version has breaking changes versus
common training data. Consult `node_modules/next/dist/docs/` before writing framework code.

**Typography:** Google Fonts `<link>` in `src/app/layout.tsx`: Tiny5 (titles, labels) and VT323 (dialogue, body). `recharts` and `lucide-react` remain in `package.json` but are no longer imported.

## 3. Repository Layout

```
public/game/          Daisy sprite sheet (40x54 frames) and portrait
public/pixel-assets/  food sprites (one per core emotion) and source hamster art
scripts/              build-daisy-sprites.py (regenerates public/game from the source art)
src/app/              layout (lang vi, fonts), page.tsx (session gate), globals.css (tokens), api/auth/sign-in
src/components/
  Auth.tsx, OutsideScene.tsx      sign-in over the house scene
  room/DaisyHome.tsx              signed-in shell: HUD, scene, dialogue, bottom bar, windows
  room/RoomScene.tsx              canvas loop, camera, hotspots, Daisy button
  room/{Kitchen,Shelf,Calendar}Panel.tsx, GameWindow.tsx, DialogueBox.tsx, PixelIcon.tsx
src/game/             room.ts, outside.ts, sprites.ts, pixel.ts (drawing); daisy.ts (behaviour);
                      stats.ts (pure log maths); emotionMeta.ts (VN labels, colours); copy.ts (Daisy's lines)
src/hooks/useEmotionLogs.ts   fetch + realtime refetch + insert for the signed-in user
src/lib/              username sign-in helpers, rate limit, auth-messages (VN error text)
src/data/emotions.ts  emotion wheel; stored values stay English
test/                 node --test suites
```

## 4. Data Model

One table: **`emotion_logs`**.

| Column | Notes |
|---|---|
| `id` | uuid, primary key |
| `user_id` | uuid → `auth.users`; every query filters on it |
| `core_emotion` | required |
| `secondary_emotion` | required |
| `tertiary_emotion` | required |
| `notes` | free text — **plural**, easy to mistype as `note` |
| `created_at` | timestamptz; sort and filter key |

**Access surface is deliberately narrow.** The app only ever calls `.select()` and `.insert()`.
There is no update or delete path anywhere in `src/`, and RLS is documented as SELECT/INSERT
only (`auth.uid() = user_id`). **Adding edit or delete UI requires writing the matching RLS
policies first** — without them the calls fail silently at the policy layer.

## 5. Auth & Security

- Supabase Auth: sign-in by username or email + password, sign-up with username + email, and Google OAuth. A username (`public.profiles`, created by the `on_auth_user_created` trigger from signup metadata) is resolved to its account by `/api/auth/sign-in` with the server-only service-role key; the browser receives session tokens only and calls `setSession`. Email sign-in stays in the browser. Accounts without a profile (Google, older) sign in by email. Migration: `supabase/migrations/20261117161232_profiles_username.sql`.
- `src/app/page.tsx` is the gate: `getSession()` on mount plus an `onAuthStateChange`
  subscription; unauthenticated renders `<Auth />`.
- Tenancy is enforced by RLS (own-row SELECT/INSERT/UPDATE/DELETE on `emotion_logs`; the open "for all users" policies were dropped on 2026-11-18). The browser uses only the anon key. The server-only `SUPABASE_SERVICE_ROLE_KEY` is used solely by `/api/auth/sign-in`; never use it to work around a policy.
- `utils/supabase.ts` degrades to empty strings + a console warning when env is missing, so a
  build succeeds without credentials but the app cannot read or write.

## 6. Realtime

One Postgres-changes channel per signed-in user (`emotion_logs_<userId>`, filter `user_id=eq.<id>`) in `useEmotionLogs`; any change triggers a refetch. A new log is also added to local state from the insert response, so the shelf updates without waiting.

## 7. Run / Verify / Deploy

```bash
npm run dev     # Turbopack, http://localhost:3000
npm run lint    # bare eslint
npm test        # node --test test/**/*.test.mjs
npm run build   # next build
npm start
```

`npm test` runs the node test suites. Gate: lint + test + build, plus browser acceptance for UI changes. `?hour=0..23` previews another time of day. Branches: `develop` (integration) and `main` (production), both on `origin`; feature work in Orca worktrees. Vercel deploys via GitHub CI/CD.

## 8. Known Gaps

- Unit tests cover API helpers and stats only; UI is verified in the browser. No in-repo CI workflow.
- No light/dark toggle: the room follows the clock instead.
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
