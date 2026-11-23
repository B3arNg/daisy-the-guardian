# TASK.md — Daisy the Guardian

Live work board: current job, open items, decisions, handoff. Architecture is in `PROJECT_OVERVIEW.md`. Keep this at 8 KB or less; when a job finishes, archive it to `docs/archive/TASK-through-<date>.md`.

## Repo state (2026-11-23)

- `develop` at `0768faf`: username sign-in, Night Hearth fixes, RLS fix migration, README cleanup (all committed, not pushed).
- Feature branch `feature/daisy-room` in Orca worktree `D:/Code/orca/worktrees/daisy-the-guardian/daisy-room`: the Daisy's Room redesign below.
- Supabase `tyqvfgvxoiwkwrckzanu` is the only hosted project and holds production data.

## Active: Daisy's Room redesign (direction 1)

Owner asked (2026-11-23) to replace the boxed dashboard, which looked simple and AI-made, with a real game scene, "làm hết khả năng". Plan and decisions: `docs/exec-plans/active/daisy-room-redesign.md`. Design rules: `docs/DESIGN.md`.

Done on the branch:
- Signed-out screen: Daisy's house at real time of day, Daisy peeking from the window, sign-in form as a wooden window; Vietnamese auth copy (`src/lib/auth-messages.ts`). Auth logic unchanged.
- Signed-in room (canvas, 320x180, integer scaling, camera on narrow screens): kitchen = make a treat, shelf = history (jars), calendar = week + 30 days. Daisy wanders, blinks, hops when petted, runs in the wheel, sleeps 23:00-06:00, walks to the bowl and eats the new treat; jars and calendar update without reload. Real HUD: cheese = log count, streak = consecutive days.
- One data hook with a per-user realtime channel; old Dashboard/WeeklyChart/EmotionSelector/Skeleton removed.
- Fonts Tiny5 + VT323 (Vietnamese glyphs). UI in Vietnamese; stored values stay English.
- Tests: `test/room-stats.test.mjs` (streak, buckets, filters, labels completeness, auth messages). lint 0 errors, 22/22 tests, build pass.
- Own browser checks in Orca (Chromium) with a throwaway seeded user: login by username, kitchen flow saved `Surprise/Amazed/Awe` + Vietnamese note (row verified in the DB), new jar sparkle, cheese 12 to 13, eating sequence; night, day, sleep and 390/768 px layouts by screenshot.

Open:
- [ ] Browser acceptance by Antigravity (delegated): keyboard, reduced motion, 390/768/1452, shelf filters, calendar counts, sign-up form, console.
- [ ] Delete the throwaway user `nighttest` after acceptance (`temp-artifact/fixture.mjs down` in the canonical checkout).
- [ ] Merge `feature/daisy-room` into `develop` after review; push and deploy only with the owner's go-ahead.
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

- [Username sign-in, Night Hearth, RLS fix, Vercel env (through 2026-11-23)](docs/archive/TASK-through-2026-11-23.md)
- [Earlier work](docs/archive/TASK-through-2026-10-18.md), [2026-10-17](docs/archive/TASK-through-2026-10-17.md)
