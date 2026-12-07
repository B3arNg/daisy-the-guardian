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
