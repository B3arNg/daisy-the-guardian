# Daisy task archive through December 6, 2026

## Account access on the tailnet

The owner needs the same existing Daisy account on both devices. The private `/thu?hour=14` entry serves the fictional, browser-local room. Keep that origin and its storage intact. Serve the signed-in Next app at a separate private HTTPS address, using the existing Supabase account and owner policies. No automatic import or upload of trial entries.

The December 6 read-only catalog check on `tyqvfgvxoiwkwrckzanu` found `profiles` and `emotion_logs` with RLS, and none of the calendar, reminder or idea-slip tables or migration versions. Approval for those three migrations has been requested. Test cross-device navigation, refocus, retry and owner isolation on a separate database and keep the running trial, existing sessions and Docker state intact. [Working evidence](temp-artifact/room-account-sync/)

### Local result

The private owner entry on port 8443 runs the signed-in Next app from develop revision `bdef937ba25b701d322d836e7898736c95e1cc96`. The original private trial and its localStorage origin stayed available. The owner login page was tested signed out. Read-only hosted metadata confirmed that email sign-in and multiple concurrent sessions are available.

Antigravity tested the same revision on temporary private HTTPS port 8444 with GoTrue 2.199.0, PostgREST 16.7 and PostgreSQL 17.11. Headless Windows Brave 158.1.100.62 used separate user-data directories for a desktop and a touch-emulated phone. Diary, marked dates, reminders and the three jars persisted across sessions. Refocusing an open panel picked up external changes. Retry preserved a draft and produced one row. Both accounts saw their own data, including simultaneously active reminders. The other device could refresh its session after local sign-out. The eleven scenarios and two follow-up assertions passed. An earlier fixed-delay check ran before a reminder read completed and passed when the test waited for the actual result. All 49 automated tests, TypeScript and both environment builds passed. Lint reported two existing warnings.

QA cleanup removed two synthetic accounts and four remaining Diary entries. All four application tables had zero rows, and the QA HTTPS mapping was removed. Docker remained stopped. Production acceptance did not use an owner session or write hosted fixtures. Physical phones and the Google sign-in round trip remain untested. The [owner report](../../temp-artifact/room-account-sync/report.md) links the browser observations, SQL policies, build fingerprints, cleanup receipt and local service restart procedure.
