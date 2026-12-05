# Task archive through 2026-12-05

## Wall clock reminders (item 21)

Use the existing wooden GameWindow, native clock hotspot and Diary storage conventions. Save an owner-scoped UUID, text and absolute due instant in Supabase, with the same operations backed by separate per-profile keys in the fictional room. The device clock sets deadlines. Visible room tabs share a single due slip and recheck saved rows on return. There is no existing device notification or push implementation.

The [Web Locks API](https://developer.mozilla.org/en-US/docs/Web/API/LockManager/request), [Supabase lock implementation](https://github.com/supabase/supabase-js/blob/master/packages/core/auth-js/src/lib/locks.ts) and [TanStack focus manager](https://github.com/TanStack/query/blob/main/packages/query-core/src/focusManager.ts) informed exclusive tab delivery and visibility-based resumption. The application keeps its current dependencies. The [Supabase owner policies](https://supabase.com/docs/guides/database/postgres/row-level-security) match the calendar's explicit grants.

The feature preview passed Antigravity's twelve Brave scenarios, including two tabs, exact device-local deadlines, missed reminders, acknowledgement, cancellation, a failed localStorage write and narrow touch emulation. The local SQL fixture checked owner SELECT/INSERT/DELETE, denial of cross-owner inserts and anonymous reads, and retry-safe writes. The ordinary Next room uses the Supabase client. The offline preview uses browser storage; neither path schedules a system notification. [Combined acceptance and screenshots](../../temp-artifact/room-clock/accepted/report.md)

## Hũ lúc rảnh

The owner chose three refillable jars named Đi đâu, Xem gì and Làm gì on the painted shelves. Keep the planks fixed, capture a single jar for a back-and-forth gesture, and provide the same draw from its paper window. Use the existing room pointer capture, dish picker and clock's owner-filtered storage patterns. A draft keeps its UUID through retries. The browser demo uses the existing per-profile transport. [Supabase upserts](https://supabase.com/docs/reference/javascript/upsert) · [Row security](https://supabase.com/docs/guides/database/postgres/row-level-security)

Acceptance covers mouse, narrow touch, keyboard, reduced motion, independent papers, exact text, duplicate submissions, account isolation, reload and the surrounding furniture. Use an isolated loopback fixture before refreshing the owner's preview. The database migration stays local.

Antigravity exercised the combined room in Brave 158.1.100.62. On the first revision a bottom corner of the tilted jar covered one logical row of wood. On `b205f48` both tilt directions changed the selected glass and papers, with zero changed pixels at the contact row, either plank or either neighbor. A real-time whole-room recording shows one slip falling and its exact text. Mouse, emulated narrow touch, keyboard, reduced motion and the wheel, calendar, clock and lamp checks passed. Two fictional signed-in users exercised the real app and Supabase client against an isolated HTTP fixture and PostgreSQL 17.5. A lost POST response and retry produced one stored slip. The fixture finished with zero rows. All 49 unit tests, TypeScript and the build passed.
