<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

## Global workflow integration

The active global rules load first — Codex reads the global `AGENTS.md`, Claude Code reads the
global `CLAUDE.md` (this repo's `CLAUDE.md` is a one-line `@AGENTS.md` pointer, so both agents
land here). This file adds project-specific guidance and wins on direct conflicts.

- Follow the global CLI-first tool routing and use MCP only when an installed CLI cannot safely complete the task.
- Keep temporary artifacts, probes, and one-off helper scripts in the repository-root `temp-artifact/` directory.
- Read and maintain the tracked repository-root `PROJECT_OVERVIEW.md` and `TASK.md` for project status, active work, decisions, verification, and handoffs.
- The Next.js rule above overrides generic framework assumptions: consult the repository's installed Next.js documentation before external documentation or implementation changes.

## Supabase credentials

- Use this repository's private `.env.local` for application URL/API keys. Keep secret/service-role keys server-only.
- For CLI or Management API control, require an owning-account PAT in the Git-ignored, mode-0600 `.env.control.local`. Prefer a scoped PAT restricted to this project and permissions required by the authorized workflow; this is separate from application API keys.
- Clear inherited `SUPABASE_ACCESS_TOKEN` and `SUPABASE_PROJECT_REF` only in the child process before loading the local control file. Pass its PAT and explicit target only to that child command. Stop when the token is empty, masked or invalid; do not fall back to global login/keyring credentials or switch dashboard accounts.
- Verify the intended project reference and access before mutations. Pass project flags explicitly; `SUPABASE_PROJECT_REF` in the local file records the target and is not automatically consumed by every CLI command. Never dump env files or reveal keys in tool output.

Application variables: `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`. The server-only secret key is read solely by the four routes that need the admin API, `src/app/api/auth/sign-in/route.ts` and `src/app/api/auth/forgot-password/route.ts` (username to account), `src/app/api/auth/sign-up/route.ts` (username-only sign-up) and `src/app/api/account/email/route.ts` (adding an email), through `src/lib/server-supabase-key.ts` (via `src/lib/server-supabase-env.ts`): on Vercel only the app-owned `DAISY_SUPABASE_SECRET_KEY` (an `sb_secret_` key, never a managed integration variable); off Vercel it falls back to `SUPABASE_SERVICE_ROLE_KEY`. Never prefix it `NEXT_PUBLIC_` or import it from client code.
Read the intended target from `.env.control.local`, compare it with the app URL and TASK.md, and retain any staging/production identity guards.
Windows command details remain in the host's private `SUPABASE-CONTROL.md` when present. Preserve private env files and credential backups during cleanup.

## Guest mode and the sign-in-required flag

The site opens as a guest room (data in this browser, no Supabase calls); signing in is optional ([plan](docs/exec-plans/active/guest-mode.md)). Set the build-time variable `NEXT_PUBLIC_DAISY_REQUIRE_SIGN_IN=1` (or `true`, `yes`, `on`) to bring back the sign-in-required screen; it is off by default and a change needs a rebuild. Sign-up is username + password only (placeholder `.invalid` email); never mail such an address.

## Documentation navigation

Start with [the documentation map](docs/README.md) and [architecture](ARCHITECTURE.md). Existing linked sources retain their authority. Place new substantial plans under `docs/exec-plans/active/` and move them to `completed/` only after acceptance is verified. Keep current state in the existing coordination files under this project's tracking rules; keep substantive documentation under `docs/` and preserve append-only archives.

Root Markdown is limited to README, agent entry points, `ARCHITECTURE.md`, `PROJECT_OVERVIEW.md` and `TASK.md`. Store substantive design, product, plan and reference documents under `docs/`; keep private native agent state in its native directories.
