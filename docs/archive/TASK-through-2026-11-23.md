# TASK archive through 2026-11-23

Verbatim copy of TASK.md when the username sign-in, Night Hearth, RLS and Vercel env work was closed (2026-11-23).

---

# TASK.md — Daisy the Guardian

Live work board: current job, open items, decisions, handoff. Architecture is in `PROJECT_OVERVIEW.md`. Keep this at 8 KB or less; when a job finishes, archive it to `docs/archive/TASK-through-<date>.md`. Full history through 2026-10-17: `docs/archive/TASK-through-2026-10-17.md` (read only when a pointer sends you there).

## Repo state (2026-10-20)

- Integration branch: `develop`, now including `feature/omarchy-continuation-20261020`. The feature branch is retained for traceability; `main` remains separate.
- Snapshot: the 16-bit Pixel Hearth redesign, source sprites, design/architecture/operations docs and agent navigation. Generated Supabase CLI state is excluded; private env files remain ignored.
- Verification (2026-10-20): lint passes with 20 non-blocking warnings, and build passes. Four lint errors were repaired: unknown auth errors are narrowed, loading changes run in asynchronous auth response callbacks, and chart time is stored outside render. No test suite exists.

## Active

No active implementation task. The reviewed continuation snapshot is integrated into `develop`; merge/pull receipts are maintained in workspace `docs/git-merge-windows-20261020.md`. Browser acceptance remains open below; hosted-data writes were not part of the repository checks.

## Open items

- [x] **Username sign-in (2026-11-18, applied to the hosted project, uncommitted).** Migrations `20261117161232_profiles_username.sql` and `20261118120000_profiles_username_allow_dot.sql` (allows a dot in usernames) applied via the Management API (history row `profiles_username`); `SUPABASE_SERVICE_ROLE_KEY` added to `.env.local` (mode 0600). Verified against the hosted project with throwaway users, all deleted afterwards (2 real users, 0 profiles remain): trigger creates lowercase profiles; username sign-in through `/api/auth/sign-in` returns only the two tokens; wrong password and unknown username give the same 401; email sign-in unchanged; duplicate and malformed usernames rejected at signup (UI maps the duplicate error); RLS: own row only, insert denied, anon sees nothing, later metadata edits do not change the profile; browser login by username in Orca. Header greeting now shows the username. **Still open before release:** add `SUPABASE_SERVICE_ROLE_KEY` to Vercel env (Preview + Production) before deploying; UI signup with a real email (confirmation mail) untested; no profile-creation path for Google or older accounts, so they sign in by email.

- [x] Night Hearth retheme (2026-11-18, uncommitted on `develop`): browser acceptance by Antigravity via Orca (Orca browser, Chromium 150) against local dev + the hosted Supabase project with a throwaway seeded user (deleted afterwards; 3 logs, 2 users, 2 profiles remain). Passed at 1452/768/390px: username sign-in and wrong-password error, treat crafter and realtime archive, filters and empty state, weekly chart, no horizontal scroll, contrast, no console errors. Three defects fixed and re-verified: focus-visible outline on inputs/select/textarea, mobile filter heights (buttons 47px; the select is 37px, below 44px), `#LOG-` footer contrast (>=5.16:1). Not tested: light mode (no toggle), Google OAuth, email signup with confirmation mail, repeated submits. Report and screenshots: `temp-artifact/browser-report.md`.

- [ ] Review the redesign in the browser before promoting it. The header cheddar/streak badges are static design values; no reward or streak persistence is implemented.
- [x] Existing Google accounts given usernames (email part before @: `b3ar.nqm`, `phuongmaivu2015`) and a password set by the owner's request (2026-11-18); Google identity kept. The password is weak by choice; change it.
- [x] **Security finding fixed (2026-11-18, Daisy's only hosted project tyqvfgvxoiwkwrckzanu, which serves production data, migration `20261118140000_emotion_logs_drop_open_policies.sql`, uncommitted):** dropped the open "Enable read/insert for all users" policies on `emotion_logs`. Verified with throwaway users (deleted; 3 logs, 2 users remain): anon select returns nothing, anon insert 401, user inserts own row, insert as another user 403, each user sees only own rows. Recovery SQL is in the migration comment.
- [x] **Vercel env (2026-11-18):** CLI logged in as b3arng; project linked (`.vercel/`, ignored). Production already had `SUPABASE_SERVICE_ROLE_KEY` (Supabase integration, 28d old; its `SUPABASE_URL` is `tyqvfgvxoiwkwrckzanu`, the same project as local); left untouched. Added `SUPABASE_SERVICE_ROLE_KEY` to Preview (sensitive) from `.env.local`. Sensitive values are unreadable, so the Production key and the Preview `NEXT_PUBLIC_SUPABASE_URL` target are unverified: Preview verified (2026-11-18): `vercel deploy` of the local tree (preliminary, uncommitted files) to https://daisy-the-guardian-579senl54-b3arnqm.vercel.app; `/api/auth/sign-in` with a throwaway user returned tokens (200) for the right password and the generic 401 for a wrong one; user deleted. Production key still untested: `vercel deploy --prod --skip-domain` was rejected with "Not authorized" for account b3arng (no workaround tried); verify on the first real production deployment from `main`.
- [x] Windows synced over SSH (2026-11-18): `develop` at `2dae5a1` pulled on D:\Code\daisy-the-guardian, service key and new control PAT installed (hashes match), lint/tests/build pass there. Windows `TASK.md`/`PROJECT_OVERVIEW.md` untouched. SSH: `b3arn@100.123.90.71` with `~/.ssh/id_ed25519_b3ar` over Tailscale; Windows shell is cmd, run PowerShell with `-File` scripts copied by scp (inline quoting breaks).
- [x] README rewritten and `lint_results.txt` / `design_base64.txt` moved to `temp-artifact/` (2026-11-18, uncommitted).
- [ ] Untested: database writes, migrations, deployment from the new credential setup; the Supabase project had been reported paused before 2026-10-09, re-check before relying on it.

## Decisions

- Project documentation and the redesign are tracked in Git. Keep Windows' own coordination files rather than replacing them with another host's working notes.
- `CLAUDE.md` stays a one-line `@AGENTS.md` pointer; write rules into `AGENTS.md`.
- No service-role key. Security is RLS-only; the app only `select`s and `insert`s, so edit/delete UI needs RLS policies first.
- Next.js is 16.2.6, which diverges from common training data: read `node_modules/next/dist/docs/` before writing framework code.
- Credentials: private `.env.local` (app) and `.env.control.local` (project-scoped control token), both Git-ignored. Use them per project in a child process with an explicit project ref; no global login. Never copy values into docs.

## Documentation layout

Project documents consolidated under `docs/`. [Completed task and verification](docs/archive/TASK-through-2026-10-18.md).
