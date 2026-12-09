# Completed feature work through 2026-12-08

## Item 27 · Personal fridge menu

Feature branch `B3arNg/room-fridge-menu` starts at local develop `19962a7`. The existing jar rows, Diary's retry-safe drafts, the room return listener and the fictional preview transport supply the patterns. Seed the existing dish names once per owner, use an ID for each explicit confirmation and save the displayed name with the database time. The migration and browser acceptance belong to this branch. Hosted activation and combined acceptance remain with the coordinator.

The signed-in room and browser-local trial use the same fridge UI. Twelve starter dishes appear once. The user can change or empty the list, draw, redraw or bring a named dish to the slip. **Chốt món** records the name and time. Separate intentional confirmations of the same dish remain separate events.

Feature code `8344218cc509575292c5095cf80bd0ff770e5b9f` includes the signed-in bundle from `84d1d7f7286b4cc3f8e98a231cd85b10bf806937` and the updated offline privacy notice. Antigravity tested Brave 158.1.100.62 on Windows at 1280 × 800 and touch-emulated 375 × 812. Two signed-in profiles shared one account's menu and dated choices. A second account started with its own menu and empty history. Double tapping and retrying a dropped HTTP 201 produced one receipt per intention. Renaming or deleting the dish preserved its original name in history. Account B's first 20-second sign-in wait expired and its subsequent run passed. Physical phones and Safari remain untested.

Native Supabase Auth 2.199.0, PostgREST 16.7 and PostgreSQL 17.11 ran on loopback with Docker off. Three concurrent initializations created one set of defaults. Owner restrictions, immutable history, replay after removing the dish, 103-row paging and preservation of an existing Diary row passed. All 51 Node tests, TypeScript and the production build passed. ESLint reported two existing warnings.

Local evidence lives in the feature worktree's `temp-artifact/fridge/`. [Report and screenshots](../../temp-artifact/fridge/report.md) · [Browser acceptance](../../temp-artifact/fridge/browser/report.md) · [Fixture cleanup](../../temp-artifact/fridge/cleanup.json)

## Item 29 — Mobile jar access and custom topic

The Hũ shortcut opens the shelf from either side of the room. The original `jar-go` key keeps every Đi đâu slip. An independent owner row stores its topic. The fictional room keeps one name per demo profile.

Antigravity verified `49934ed2c425565488bba06cddfd16919694cd63` on Brave 158.1.100.62 at 320 × 680, 390 × 844 and 1280 × 800. Both mobile views drew without moving the camera. All five shortcuts, keyboard focus, reduced motion, shelf shake and draft preservation passed. Two independent sessions read each other's edits on native GoTrue, PostgREST and PostgreSQL. The second account remained isolated. Retrying a lost topic-save response retained one owner name. The 50 tests, TypeScript and production build passed. ESLint reported two existing warnings. Cleanup left zero synthetic accounts, names or slips.

The feature awaits combined integration on `develop`. The additive `20261207161954_room_jar_topics.sql` needs separate approval for hosted activation. Physical phones, Safari and spoken screen-reader output remain untested. [Branch report](../../temp-artifact/item29/report.md) · [Mobile demo](../../temp-artifact/item29/browser/cand-320-mobile-jar-flow.mp4)

## Item 28 · Calendar and device reminders

The feature branch shares the existing owner reminder UUID and UTC deadline between calendar and clock. Use an empty, VAPID-authenticated Web Push wake and a device capability to recheck eligibility before showing a private notification. A minute scheduler runs separately from room tabs. The local host can call the dispatcher on loopback. Hosted activation uses Supabase Cron only when delivery is due. Vercel Hobby cron cannot meet minute deadlines. Keep the existing period-day table independent. [Design, sources and activation][item28-setup]

Brave 158.1.100.62 on Windows 11 received an ordinary FCM reminder with the app tab closed. Opening its native tile returned to the signed-in reminder slip. The 01:09 reminder reached Windows 0.53 seconds after its UTC deadline. Build `m_7ZlxnMUMw2XgoUu0fqb` served app revision `88b2e7bc5285d79fa7ce1ca244e675567d9bf348`. [Isolated evidence][item28-evidence]

[item28-setup]: ../exec-plans/completed/room-reminder-push.md
[item28-evidence]: ../../temp-artifact/reminder-push/report.md

## Room refinements on local develop

Local executable `850a66d87f90aa639919928585e9b8771c1094c3` integrates the fridge (`9616b0c`, item 27) and mobile jars (`9d2933c`, item 29). Brave verified an off-shelf jar draw, one dated meal after a double tap, and calendar and clock changes across two signed-in profiles. [Evidence and local previews](temp-artifact/room-refinements-integration/report.md) · [Feature acceptance](docs/archive/TASK-through-2026-12-08.md)

The notification worker owns the frozen revision and delivery evidence for the next merge. The two new migrations have run only in the native test backend.

## Joint local integration

The frozen fridge and jar integration at `6005ac3` and device reminder branch at `823fde2` are joined in the canonical Windows checkout. Verify the same Calendar-created reminder through Clock, closed tabs, the native Windows tile and the signed-in room. Check the off-shelf jar and cross-profile meal history on this revision. The three migrations await separate hosted authorization. [Combined evidence](temp-artifact/room-refinements-integration/joint/report.md) · [Activation guide](docs/exec-plans/completed/room-reminder-push.md)

The integrated executable `7e455e0cb6862c55f7fea6c71835dea29c222852` shares both accepted branches. On Brave 158.1.100.62 the Windows tile arrived 0.563 seconds after the Calendar deadline. Its click reopened the original signed-in Clock reminder. Two later minute boundaries produced no duplicate. Two signed-in profiles also verified the mobile jar, legacy paper, preserved camera and single dated meal choice. All 55 tests, TypeScript and the production build passed. ESLint reported two existing warnings. Real phone and hosted scheduler behavior require separate acceptance. [Joint Windows report and branch receipts](../../temp-artifact/room-refinements-integration/joint/report.md)

## Room review and combined executable (moved 2026-12-08)

Moved verbatim from `TASK.md` during item 32; only link prefixes changed for this folder.

The accepted combined executable is `7e455e0cb6862c55f7fea6c71835dea29c222852`. A Calendar-created reminder reopened the authenticated Clock through its Windows tile. The signed-in owner trial runs on loopback 35841. This release candidate and the offline phone bundle are available for review. [Evidence, owner entry and start/stop](../../temp-artifact/room-refinements-integration/joint/report.md) · [Phone manifest](../../temp-artifact/phone-preview/7e455e0cb686-joint/manifest.json)

The owner accepted the room artwork, furniture, Diary and panel design. The fridge slip has a visible top edge and a plate of rice rolls for “Bánh cuốn nóng”. The fridge marker fits its exposed front above the wheel. Both curtains show their focus marks when used with the keyboard. [Matched photos and browser checks](../../temp-artifact/room-details/review.md)

The cabinet trim ends at the wheel’s rim. The wall calendar centers its month and day on separate painted bands above the weekday ticks. [Matched room views, dates and source-layer checks](../../temp-artifact/rim-calendar/review.md)

Open the wall clock to set a one-time reminder in device-local time. Daisy keeps an overdue slip for the next visit. The offline room saves reminders per fictional profile. [Clock panel, due slip and verification](../../temp-artifact/room-clock/accepted/report.md)

Tap one of the three glass jars on the shelf to write, edit or remove an idea. Shake that jar back and forth or choose “Rút một mẩu” to draw from it. The paper stays available for the next visit. [Clip, storage boundaries and combined verification](../../temp-artifact/room-idea-jars/accepted/report.md)

Open the red Diary on the small table below the window. Its cloth cover opens to three paper tabs. Daisy Ink supplies Vietnamese lettering for this book, the fridge menu, calendar and room shortcuts. The bowl still feeds Daisy. The review room starts with two fictional pages and keeps sample pages and calendar dates in this browser profile. Run `npm run preview:room` to serve it on loopback with Docker off. The ordinary signed-in room at port 3000 uses its configured backend.

## Resolved items moved from TASK.md (2026-12-09)

- [x] Canonical `develop` fast-forwarded to the private branch `f079adb` (item 32, 2026-12-08). Its code, assets and operations SQL equal public `27aa28b`; only one migration comment and one test literal keep the owner's real example username, which `main` replaced with a fictional one.
- [x] The release-time 502 on the phone trial was resolved. Port 3114 serves the verified offline bundle; 8443 serves the account room. [Phone recovery](temp-artifact/phone-preview/850a66d87f90-20261208-0048/report.md)
