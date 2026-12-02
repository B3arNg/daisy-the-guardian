# TASK.md — Daisy the Guardian

Live work board: current job, open items, decisions, handoff. Architecture is in `PROJECT_OVERVIEW.md`. Keep this at 8 KB or less; when a job finishes, archive it to `docs/archive/TASK-through-<date>.md`.

## Local integration

- The canonical Windows checkout is `D:/Code/daisy-the-guardian` on `develop`. The room redesign, open wheel and draggable standing lampshade are integrated local changes.
- Orca worktree `D:/Code/orca/worktrees/daisy-the-guardian/daisy-room` (branch `feature/daisy-room`) kept for follow-up work.
- Supabase `tyqvfgvxoiwkwrckzanu` is the only hosted project and holds production data.

## Local room for owner review

The approved lamp at `f1912b7` is the baseline. The wheel responds to the hand and Daisy's feet, strokes bend her existing sprite, and each occupied jar and the painted dish rock at their own base. The first Brave pass caught Chromium's synthesized click dropping taps. The corrected buttons consume one matching press/release, and a treat's exposed edge is included until it is eaten. Feeding in acceptance uses fixture-local logs. The owner preview uses the existing signed-in session at [14:00](http://localhost:3000/?hour=14).

[Local review and verification evidence](temp-artifact/room-interactions/review.md) · [Earlier work and design decisions](docs/archive/TASK-through-2026-12-02.md).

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
