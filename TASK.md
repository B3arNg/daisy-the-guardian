# TASK.md — Daisy the Guardian

Live work board: current job, open items, decisions, handoff. Architecture is in `PROJECT_OVERVIEW.md`. Keep this at 8 KB or less; when a job finishes, archive it to `docs/archive/TASK-through-<date>.md`.

## Wall clock reminders (item 21, in progress)

Use the existing wooden GameWindow, native clock hotspot and Diary storage conventions. Save an owner-scoped UUID, text and absolute due instant in Supabase, with the same operations backed by separate per-profile keys in the fictional room. The device clock sets deadlines. Visible room tabs share a single due slip and recheck saved rows on return. There is no existing device notification or push implementation.

The [Web Locks API](https://developer.mozilla.org/en-US/docs/Web/API/LockManager/request), [Supabase lock implementation](https://github.com/supabase/supabase-js/blob/master/packages/core/auth-js/src/lib/locks.ts) and [TanStack focus manager](https://github.com/TanStack/query/blob/main/packages/query-core/src/focusManager.ts) informed exclusive tab delivery and visibility-based resumption. The application keeps its current dependencies. The [Supabase owner policies](https://supabase.com/docs/guides/database/postgres/row-level-security) match the calendar's explicit grants.

## Local integration

- The canonical Windows checkout is `D:/Code/daisy-the-guardian` on `develop`. The room redesign, open wheel and draggable standing lampshade are integrated local changes.
- Orca worktree `D:/Code/orca/worktrees/daisy-the-guardian/daisy-room` (branch `feature/daisy-room`) kept for follow-up work.
- Supabase `tyqvfgvxoiwkwrckzanu` is the only hosted project and holds production data.

## Local room for owner review

The owner accepted the room artwork, furniture, Diary and panel design. The fridge slip has a visible top edge and a plate of rice rolls for “Bánh cuốn nóng”. The fridge marker fits its exposed front above the wheel. Both curtains show their focus marks when used with the keyboard. [Matched photos and browser checks](temp-artifact/room-details/review.md)

The cabinet trim ends at the wheel’s rim. The wall calendar centers its month and day on separate painted bands above the weekday ticks. [Matched room views, dates and source-layer checks](temp-artifact/rim-calendar/review.md)

Open the red Diary on the small table below the window. Its cloth cover opens to three paper tabs. Daisy Ink supplies Vietnamese lettering for this book, the fridge menu, calendar and room shortcuts. The bowl still feeds Daisy. The review room starts with two fictional pages and keeps sample pages and calendar dates in this browser profile. Run `npm run preview:room` to serve it on loopback with Docker off. The ordinary signed-in room at port 3000 uses its configured backend.

[Open the daytime review room](http://127.0.0.1:3104/thu?hour=14) · [Reading table, lettering and matched screenshots](temp-artifact/room-diary-table/review.md) · [Ordinary room](http://localhost:3000/?hour=14) · [Offline preview verification](temp-artifact/room-diary/preview-repair/report.md) · [Original database acceptance](temp-artifact/room-diary/review.md).

Open:
- [ ] Hosted calendar activation requires separate approval for `20261204090000_period_days.sql`.
- [ ] Push `develop` and deploy (preview, then `main`) only with the owner's go-ahead.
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

- [Diary, fridge, calendar and legacy mapping](docs/archive/TASK-through-2026-12-04.md)

- [Username sign-in, Night Hearth, RLS fix, Vercel env (through 2026-11-23)](docs/archive/TASK-through-2026-11-23.md)
- [Earlier work](docs/archive/TASK-through-2026-10-18.md), [2026-10-17](docs/archive/TASK-through-2026-10-17.md)
