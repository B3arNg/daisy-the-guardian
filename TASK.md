# TASK.md — Daisy the Guardian

Live work board: current job, open items, decisions, handoff. Architecture is in `PROJECT_OVERVIEW.md`. Keep this at 8 KB or less; when a job finishes, archive it to `docs/archive/TASK-through-<date>.md`.

## Repo state (2026-11-23)

- `develop` at the merge of `feature/daisy-room` (Daisy's Room redesign) on top of `0768faf` (username sign-in, Night Hearth fixes, RLS migration). Nothing pushed; `main` and production unchanged.
- Orca worktree `D:/Code/orca/worktrees/daisy-the-guardian/daisy-room` (branch `feature/daisy-room`) kept for follow-up work.
- Supabase `tyqvfgvxoiwkwrckzanu` is the only hosted project and holds production data.

## Daisy's Room redesign (direction 1): merged into develop, awaiting owner review

Owner asked (2026-11-23) to replace the boxed dashboard, which looked simple and AI-made, with a real game scene, "làm hết khả năng". Plan and decisions: `docs/exec-plans/completed/daisy-room-redesign.md`. Design rules: `docs/DESIGN.md`.

Done on the branch:
- Signed-out screen: Daisy's house at real time of day, Daisy peeking from the window, sign-in form as a wooden window; Vietnamese auth copy (`src/lib/auth-messages.ts`). Auth logic unchanged.
- Signed-in room (canvas, 320x180, integer scaling, camera on narrow screens): kitchen = make a treat, shelf = history (jars), calendar = week + 30 days. Daisy wanders, blinks, hops when petted, runs in the wheel, sleeps 23:00-06:00, walks to the bowl and eats the new treat; jars and calendar update without reload. Real HUD: cheese = log count, streak = consecutive days.
- One data hook with a per-user realtime channel; old Dashboard/WeeklyChart/EmotionSelector/Skeleton removed.
- Fonts Tiny5 + VT323 (Vietnamese glyphs). UI in Vietnamese; stored values stay English.
- Tests: `test/room-stats.test.mjs` (streak, buckets, filters, labels completeness, auth messages). lint 0 errors, 22/22 tests, build pass.
- Own browser checks in Orca (Chromium) with a throwaway seeded user: login by username, kitchen flow saved `Surprise/Amazed/Awe` + Vietnamese note (row verified in the DB), new jar sparkle, cheese 12 to 13, eating sequence; night, day, sleep and 390/768 px layouts by screenshot.

- Browser acceptance by Antigravity via Orca (Orca browser, Electron 43 / Chromium 150, isolated profile, 1452/768/390 with mobile emulation at device scale 1): all 10 items passed (sign-in and Vietnamese error, HUD and hotspots, kitchen flow 13 to 14 with jar and shelf entry, shelf filters and chip counts, calendar counts, night/sleep, keyboard focus/trap/return, reduced motion, no horizontal scroll, 0 console errors). Report: worktree `temp-artifact/acceptance-report.md`. One follow-up fix: the greeting used the email prefix before the profile loaded; the room now waits for the username (re-checked).
- Merged revision re-checked in the canonical checkout: lint 0 errors, 22/22 tests, build pass. Throwaway user deleted (3 logs, 2 users, 2 profiles remain); test browser profiles deleted.

- 2026-11-24, owner said the art still looked like MS Paint: room and house redrawn with shaded pixel art (hue-shifted ramps in `src/game/palette.ts`, coloured outlines, bevels, contact shadows, anti-aliased curves, texture). Checked by screenshots at day, dawn, night, 390 and 768 px with a throwaway user (deleted); lint, 22/22 tests, build pass. Drawing only; behaviour unchanged, so the earlier acceptance still applies. Merged into `develop`.

- 2026-11-24, Aseprite pipeline: static art now lives in `art/room.aseprite` and `art/outside.aseprite` (layered); `npm run art` exports to `public/game` (needs `ASEPRITE`, e.g. `D:/Utilities/Aseprite/Aseprite.v1.3.14.2/Aseprite.exe`). Export verified pixel-identical to the code-drawn art, then the fridge and the basket bed were redrawn (before/after in the worktree `temp-artifact/before-after-room.png`). Sleep overlay re-checked. Palette reduction via indexed mode rejected (breaks translucent shadows).

- 2026-11-25, owner: code-drawn art still looked like line drawing. Scenes replaced with AI-painted pixel art (Antigravity `image-generator`, owner picked variant 3), pixelized to 256x144 / 64 colours, hand-edited (wallpaper, planks, clock), split into Aseprite layers with front/mask layers; Daisy 32x43. Checked in Orca: sign-in house (day), room day and night (sleep overlay, night sky in the window), feeding flow (row saved, cheese 12 to 13, jar added), 390 and 768 px. lint, 22/22 tests, build pass. Antigravity image quota hit once (resets in hours); wall texture was added by hand instead.

- Local follow-up at 117b8d8: wheel tread animates during exercise and a dusk/night floor overlay softens painted sunlight. Codex checked RoomScene with fixture props in Orca (Electron 43.8.10 / Chromium 150.0.7871.250): moving tread, static wheel at night with reduced motion, day/night floor pixels and kitchen callback. Sleeping Daisy still breathes. No backend or phone acceptance this pass. Build passed, 22 tests passed, ESLint reported two existing warnings.

- Room lamp at 75cd77a: click or keyboard toggles a warm 100-pixel radial light centred in the shade. Follows dusk/night until manually toggled for the current visit. Codex checked integrated RoomScene in Orca Chromium 150.0.7871.250 with local fixture props: click off, Enter on, sampled pixels at distances 0/24/52/84/108, unchanged beyond the radius. Localhost served the updated bundle. Build and 22 tests passed; lint had two existing warnings.

- Open wheel at 39c6859 supersedes the enclosed drum. Original painted frame, rotating spokes, four running strides, and animated entry and exit. Codex checked integrated RoomScene with local fixtures in Orca Chromium 150.0.7871.250, capturing entry, all strides and exit. At bdcb313 the wheel poses use Daisy's actual face, coat and paws, with gradual scale and corrected facing. Codex checked all four strides and both crossings in the integrated browser fixture. State checks passed for feeding, petting, bedtime and reduced-motion feeding during exercise. Build and all 22 tests passed; lint had two existing warnings.

Open:
- [ ] Owner review of the new look; push `develop` and deploy (preview, then `main`) only with the owner's go-ahead.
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

- [Username sign-in, Night Hearth, RLS fix, Vercel env (through 2026-11-23)](docs/archive/TASK-through-2026-11-23.md)
- [Earlier work](docs/archive/TASK-through-2026-10-18.md), [2026-10-17](docs/archive/TASK-through-2026-10-17.md)
