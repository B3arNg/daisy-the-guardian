# Guest mode, optional account, username-only sign-up

Branch `B3arNg/feat-guest-mode` (based on develop `afcda3c`, item 36 included). Status: code, 131 unit tests, tsc, lint and build pass; the migration is applied on production; the sign-up, sign-in, change-name, change-password, add-email-guard and guest-move API paths passed 31/31 on production with throwaway `zz.test.*` accounts (all deleted). Browser acceptance passed (see Evidence).

## What changed for people

- Opening the site goes straight to the room as a guest. Everything is saved in this browser. The sign-in card stays in the room (button "Đăng nhập" in the HUD) and the full sign-in screen is still there behind a flag.
- Signing in is optional and gives the old behaviour: data in the account, phone and computer in sync, push reminders.
- Sign-up needs only a username and a password. An email can be added later in the account card ("Thẻ khách quen").
- When someone signs in on a device that holds guest data, Daisy offers to copy it into the account. The local copy is removed only after the copy has been read back.

## Prior art

- Project code first: `src/lib/server-sign-in.ts` (injected deps), `rate-limit.ts`, `username.ts`, `account-security.ts` (item 36), `useRoomData`-style hooks that already take a `RoomClient`.
- Supabase Auth docs (Context7 `/supabase/auth`, read 2026-12-09):
  - Anonymous sign-ins exist and can later be converted by linking an identity. Rejected for guests: they need a Supabase write (a row in `auth.users`) for every visitor, are rate-limited per IP (`RATE_LIMIT_ANONYMOUS_USERS`, default 30), would need the hosted setting turned on (a production Auth change we may not make) and would put anonymous rows in the production database. The owner's brief says guest mode makes no Supabase writes.
  - Admin `createUser` with `email_confirm: true` confirms the user at once and does not depend on the public signup setting; so sign-up can go through a server route without touching "Confirm email".
  - Secure email change (`mailer_secure_email_change_enabled`, true on production) needs two confirmations: a link to the new address and one to the current address. `POST /admin/generate_link` supports `email_change_current` and `email_change_new`, which lets the server finish the placeholder's half.
- Local-first references (read for ideas only, no code taken, no dependency added): RxDB (Apache-2.0) replication model, a checkpointed push of local documents with a conflict handler (`first-on-server-wins` by default); and the common "guest cart merges into the account at login" pattern. Chosen: a one-shot, idempotent, chunked upsert with read-back instead of continuous replication, because the room has a few small tables and no multi-writer conflicts; conflict rule = account data wins, guest rows are added (dishes merge by lowercase name, the account jar topic is never overwritten).
- Hosted facts read from the production Auth config (read-only GET): `mailer_autoconfirm=false`, `mailer_secure_email_change_enabled=true`, `smtp_host=null`, `rate_limit_email_sent=2`, redirect allow-list holds only the Vercel domains.

## Decisions

1. **Storage layer.** One layer for both modes. `createLocalRoomClient` is a real `PostgrestClient` whose `fetch` emulates PostgREST over browser storage, so every panel and hook keeps its Supabase-shaped calls. `RoomDataContext` / `useRoomClient()` defaults to the real client. Guest user id is the fixed `00000000-0000-4000-8000-000000000000`; keys are prefixed `daisy:guest:v1:`. If browser storage is unavailable the guest falls back to memory and the dock says data will be lost on reload.
2. **Guest mode reuses the existing `offline` room mode** (no Supabase calls, in-room reminder slips). Q2 = A: guest reminders only show while the room is open or reopened; the sentence "Đăng nhập để nhận thông báo khi đã đóng tab" appears; push stays account-only.
3. **Guest → account move.** `moveGuestData(db, userId, snapshot)`: idempotent chunked upserts with read-back; the caller removes only the snapshot's keys after success; failure keeps the local copy and offers a retry. A decline is remembered per account (`daisy:guest-move-declined:<uid>`), and the move stays reachable from the account card. After sign-out only guest data is shown; account data is never cached on the device.
4. **Migration `20261210090000_import_room_meal_choices.sql` (decided by the worker, flag for the owner).** `room_meal_choices.chosen_at` is not insertable by `authenticated` (it is set by a trigger/DB time), so the move could not keep the original time of a fridge choice. The migration adds one `SECURITY DEFINER` function `import_room_meal_choices(jsonb)` (`search_path=""`, EXECUTE for `authenticated` only, refuses future dates). Additive; rollback in `temp-artifact/guest-mode/rollback-import_room_meal_choices.sql` (git-ignored). Applied to production on 2026-12-09 after checking remote history (only this migration pending; the former 20261118120000/20261118083721 drift is fixed: the local file is now named 20261118083721).
5. **Sign-up (`POST /api/auth/sign-up`).** Admin `createUser` with a placeholder address `u<hex>@noemail.daisy.invalid` (RFC 6761 `.invalid`, can never receive mail), `email_confirm: true`, `user_metadata.username`. Same `parseUsername` rules as `change_username`, same `passwordIssue` as change password, per-IP limit 8/hour, uniqueness through the existing `profiles` unique index with a clear "name taken" answer (case-insensitive). The production "Confirm email" setting is untouched. The response carries a session so the browser can `setSession`; if the follow-up sign-in fails the user is told to sign in.
6. **Owner answer Q1 = C: add an email later, no recovery code.** `POST /api/account/email`: Bearer token, current-password check, rate limit; the user-session `PUT /auth/v1/user` mails the new address; the server then completes the placeholder's "current" half with admin `generateLink(email_change_current)`, followed once with `redirect: manual`, so the placeholder never needs to receive mail. The address is only used after the owner opens the link sent to it. No migration. Until then the account has no recovery; sign-up and the account card say so in bold. Forgot-password skips placeholder addresses and still answers the same `ok` (no enumeration).
7. **Sign-in-required flag.** `NEXT_PUBLIC_DAISY_REQUIRE_SIGN_IN` (`1`, `true`, `yes` or `on`), read at build time in `src/app/page.tsx`, off by default. On: no session shows the old full-screen `<Auth />`.
8. **Secret-key routes.** The server-only secret key is now read by four routes: sign-in, forgot-password, sign-up and account/email.

## Verified on production (API level, 2026-12-09, 31/31)

Sign-up: invalid name, weak password, success (placeholder email, profile username), name taken, case-insensitive duplicate. Sign-in by username, wrong password refused. Change username and change password on a no-email account (old password refused afterwards). Forgot-password for a no-email account answers `ok`. Add-email guards: 401, invalid email, placeholder refused, wrong password refused, has-email. An email-style account still signs in by email and username. Guest → account move with read-back, `chosen_at` preserved, second move adds nothing, anon RPC denied, a future-dated receipt refused, another account cannot read the moved diary. Cleanup left 0 profiles and 0 auth users under the prefix. Evidence: `temp-artifact/guest-mode/prod-api-results.json`.

## Evidence (browser, 2026-12-09)

Run by an Antigravity worker through Orca in Orca's built-in browser 1.4.299 (Chrome/156.0.8078.129), localhost against the production backend, throwaway `zz.test.*` accounts, revision `adc39ad` (docs-only commits after). Phase A (flag off, 13 checks: guest use of diary, fridge, calendar, jar and clock; reload; 0 requests to supabase.co out of 150 in guest mode; sign-up invalid/weak/success/taken/case; move prompt and move; sign-out; sign-in; second profile sync; change password; add-email notice; email account by email and username; declined move; 390 px) all PASS, no defects: `temp-artifact/guest-mode/browser/A/results.md`. Phase B (flag on: full-screen sign-in, no guest room, sign-up, sign-in/out, forgot-password answers the same for real and made-up names, 390 px) all PASS: `temp-artifact/guest-mode/browser/B/results.md`. The "existing email account" was created with the admin API for the test. All test accounts and their rows were then deleted (3 users, 0 profiles and 0 room rows left, none orphaned). Schema fact: `emotion_logs.user_id` references `auth.users` with no cascade, so deleting any account that has diary rows fails ("Database error deleting user") until its rows are removed first.

## Not verified

- Real mail: there is no SMTP and no inbox we control, so the email-add success path was not run against production, and neither was a delivered reset mail. Token behaviour was probed earlier with admin `generateLink` on throwaway accounts only.
- Whether GoTrue tries to mail the `.invalid` current address once SMTP exists (the route completes that half through `generateLink` first, but this needs one check after SMTP is set up; otherwise the owner decides on `mailer_secure_email_change_enabled`).
- An expired email-change link lands on the reset card (`otp_expired` is treated as reset).
- Real phones, Google sign-in, `npm run preview:room` in a browser (it served `/thu` with 200 only).

## Before release (this work and item 36 together)

1. Migrations `20261209100000_change_username` and `20261210090000_import_room_meal_choices` are already applied on production; nothing else is pending.
2. Vercel Production needs `DAISY_SUPABASE_SECRET_KEY` (an `sb_secret_` key; already set for sign-in and forgot-password, and now also used by sign-up and account/email). Leave `NEXT_PUBLIC_DAISY_REQUIRE_SIGN_IN` unset (guest mode). Setting it needs a rebuild.
3. Auth settings (not changed by this work; the owner decides): redirect allow-list must include `https://daisytheguardian.space/reset-password` and `https://daisytheguardian.space/` (and the `.vercel.app` equivalents); custom SMTP (host, port, user, password, sender name and address) because built-in mail is 2 per hour to team addresses; keep "Confirm email" as it is (sign-up uses the admin API); `mailer_secure_email_change_enabled` stays true.
4. After SMTP: add an email to a throwaway no-email account, open the link, then use forgot-password; check no mail goes to the `.invalid` address.
5. Rate limits are in memory per serverless instance.
