# TASK.md — Daisy the Guardian

Live work board: current job, open items, decisions, handoff. Architecture is in `PROJECT_OVERVIEW.md`. Keep this at 8 KB or less; when a job finishes, archive it to `docs/archive/TASK-through-<date>.md`.

## Local integration

- The canonical Windows checkout is `D:/Code/daisy-the-guardian` on `develop`. The room redesign, open wheel and draggable standing lampshade are integrated local changes.
- Orca worktree `D:/Code/orca/worktrees/daisy-the-guardian/daisy-room` (branch `feature/daisy-room`) kept for follow-up work.
- Supabase `tyqvfgvxoiwkwrckzanu` is the only hosted project and holds production data.

## Room interactions

The owner approved the lamp at `f1912b7`. Build the wheel, petting, emotion jars and dish on the same Canvas loop. Keep the painted frame, sprite likeness, Vietnamese dialogue and existing journal actions. Separate painted moving parts in Aseprite, pivot glass at the plank, and drive the wheel from signed hand motion and foot contact. Fixed pivots (Matter.js constraints), local deformation (PixiJS mesh plane) and The Coding Train steering examples informed the earlier comparison. Small independent motions fit the existing renderer and need no new dependency.

Verify in an isolated local room with Antigravity, integrate on canonical develop, then refresh the owner's existing signed-in localhost at a waking hour. Earlier room acceptance is [archived](docs/archive/TASK-through-2026-12-02.md).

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
