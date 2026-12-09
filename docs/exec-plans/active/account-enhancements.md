# Account features: change name, change password, forgot password

Branch `B3arNg/feature-account-enhancements`. Status: code, 98 unit tests, tsc, lint, build and an in-memory Postgres (PGlite) check of the SQL pass. `tyqvfgvxoiwkwrckzanu` (production) is the only hosted project, so on 2026-12-09 the owner approved applying the migration there and testing with throwaway `zz.test.*` accounts (all deleted afterwards). Verified on the real backend: `change_username` (invalid, success, cooldown, taken, no direct UPDATE, anon denied) and, in a browser, change name, change password (wrong current, weak, mismatch, success, old password refused, other sessions revoked) and the reset link (used link refused, reset works once, old password refused). Not tested: reset mail delivery (no inbox we control; links came from `admin.generateLink`), Google sign-in, real phones.

## Prior art

- Project code: `src/lib/server-sign-in.ts` (injected-deps pattern), `src/lib/rate-limit.ts`, `src/lib/server-supabase-key.ts`.
- Supabase docs: `auth.updateUser`, `resetPasswordForEmail`, the recovery link (`#access_token=…&type=recovery`, or `#error_code=otp_expired`), `POST /auth/v1/logout?scope=others`. GoTrue's `current_password` check is a hosted setting (off here), so the app verifies it itself.

## Decisions

- Password policy: 8 characters minimum, 72 bytes maximum (bcrypt), the same for sign-up, change and reset. The hosted minimum is 6.
- `POST /api/account/password`: Bearer token verified with `auth.getUser`, per-account limit, current password re-checked with a throwaway `signInWithPassword`, `PUT /user`, then other sessions revoked. Response codes only, never raw upstream text.
- `POST /api/auth/forgot-password`: username or email, always `200 {ok:true}` unless the request is malformed or limited (per IP and per identifier). The lookup and the mail run after the reply (`after()`), so timing does not reveal an account. The secret key is used only to map a username to its email.
- `/reset-password`: only a recovery session created from the link may set a password; expired, reused or missing links show an "ask again" card; success signs out every session. A recovery link that lands on `/` is routed to the same form.
- `public.change_username(text)`: security definer, `auth.uid()` only, `^[a-z0-9_.]{3,20}$`, row lock, 1 hour cooldown, `unique_violation` becomes `taken`. Migration `20261209100000_change_username.sql` is additive (one nullable column and one function).
- UI: the name tag in the room HUD opens "Thẻ khách quen" (name and password); hidden in the offline trial. Forgot-password lives on the sign-in card.
- Rate limits are in memory per serverless instance, so they slow a single client down but do not bound a distributed one. The username cooldown is enforced in the database.

## Before release

1. Done on production (see Status). Still to try with a real inbox after SMTP exists: the forgot-password form for an existing account, end to end.
2. The migration is already applied, so the code can be deployed any time. Confirmed on production: localhost is not in the Auth redirect allow list, so a link requested with `redirectTo` on another host lands on the Vercel site URL instead. An expired sign-up confirmation link that lands on `/` (`error_code=otp_expired`) also shows the reset card; its copy ("link expired, used or wrong; go back to the door") fits both.
3. Production: apply the migration; add `https://daisytheguardian.space/reset-password` (and the other hosts) to the Supabase redirect allow list; set up custom SMTP (built-in mail is limited to 2 per hour and team addresses); optionally enable "require current password" in Auth settings; consider an email template using `token_hash` plus `verifyOtp` against link scanners.
