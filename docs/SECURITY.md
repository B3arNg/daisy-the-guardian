# Daisy the Guardian security references

The project instructions require private application credentials and prohibit browser exposure of secret keys. Hosted row isolation was not tested in this documentation task.

## Existing evidence and boundaries

- [src/components/Auth.tsx](<../src/components/Auth.tsx>)
- [src/utils](<../src/utils>)

Follow [project instructions](../AGENTS.md) for credentials, environment selection and authorization. Keep secrets in private project configuration, never in documentation or generated artifacts. No security audit, credential test, hosted access check or remediation was performed by this layout update.

## Supabase keys, Vercel bindings and production rollback

Current as of 2026-12-08 (item 31 key rotation and the released reminder sender). Moved from `PROJECT_OVERVIEW.md`; only link prefixes changed for this folder.

- Supabase keys (since item 31, 2026-12-08): the legacy HS256 JWT secret is revoked and legacy anon/service_role API keys are disabled. Apps use the publishable key (in `NEXT_PUBLIC_SUPABASE_ANON_KEY`) and named `sb_secret_` keys. Sign-in reads `DAISY_SUPABASE_SECRET_KEY` on Vercel (Production-only), else `SUPABASE_SERVICE_ROLE_KEY`; non-`sb_secret_` values fail closed. Each host or environment has its own secret key: Vercel Production uses `web_server_20261208`, and the Windows `.env.local` (shared by `:3000` and `:3136`) uses `owner_local_20261208`. App code does no local JWT verification.
- The Supabase–Vercel integration owns the Production `SUPABASE_SERVICE_ROLE_KEY` and may overwrite it (it wrote a legacy JWT on 2026-12-08). Builds from `6efa6db` onward ignore it on Vercel; don't edit it by hand. A Preview that needs username sign-in requires a branch-scoped, isolated `DAISY_SUPABASE_SECRET_KEY`.
- Production ships through GitHub `main` and serves `27aa28b` (the credential-free reminder wake) as `dpl_EoCLZAR488q57Hre1xg8aeqaKhJC` on both domains since 2026-12-08 ~10:19 UTC. Its pre-sender fallback is `dpl_CgGXom8m7R9Zj7akz2cSrv8p91B4` (`6efa6db`, auth fix, nonexistent-user probe 401). `dpl_2WmvbHX3QK2bvzsoRzg8dASsZFwL` (`f9fd3ee`) is the first post-rotation build; it reads the managed name and predates the sender plan's rollback floor. [Auth hotfix](../temp-artifact/room-refinements-public/auth-hotfix/report.md) Deployments built before 2026-12-08 embed dead keys. **Never alias-swap or Instant-Rollback to them.** To recover, run the sender full stop first, then use Instant Rollback or alias only to `dpl_CgGXom8m7R9Zj7akz2cSrv8p91B4` or a later verified deployment. Before or after any new build, confirm the Production Daisy variable metadata (production only, sensitive, not managed) and probe a nonexistent username on both domains (expect 401). Never Redeploy pre-`6efa6db` code; Instant Rollback only. [Rotation report](../temp-artifact/room-refinements-public/rotation-item31/report.md) · [Sender rollback](exec-plans/active/room-reminder-safe-wake.md#pause-and-rollback) · [Earlier release receipt](../temp-artifact/room-production-release/receipt.md)

## Guest mode and username-only accounts

Guest mode writes nothing to Supabase; data stays in browser storage. The server-only secret key is read by four routes: `/api/auth/sign-in`, `/api/auth/forgot-password`, `/api/auth/sign-up` and `/api/account/email`. Sign-up creates users with the admin API (`email_confirm: true`, placeholder `u<hex>@noemail.daisy.invalid`) and a per-IP limit; production "Confirm email" is unchanged. An email added later is used only after its confirmation link is opened; the route requires the Bearer session and the current password. Details and release needs: [guest-mode plan](exec-plans/active/guest-mode.md).
