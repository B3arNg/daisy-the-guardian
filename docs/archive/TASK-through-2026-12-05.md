# Task archive through 2026-12-05

## Wall clock reminders (item 21)

Use the existing wooden GameWindow, native clock hotspot and Diary storage conventions. Save an owner-scoped UUID, text and absolute due instant in Supabase, with the same operations backed by separate per-profile keys in the fictional room. The device clock sets deadlines. Visible room tabs share a single due slip and recheck saved rows on return. There is no existing device notification or push implementation.

The [Web Locks API](https://developer.mozilla.org/en-US/docs/Web/API/LockManager/request), [Supabase lock implementation](https://github.com/supabase/supabase-js/blob/master/packages/core/auth-js/src/lib/locks.ts) and [TanStack focus manager](https://github.com/TanStack/query/blob/main/packages/query-core/src/focusManager.ts) informed exclusive tab delivery and visibility-based resumption. The application keeps its current dependencies. The [Supabase owner policies](https://supabase.com/docs/guides/database/postgres/row-level-security) match the calendar's explicit grants.

The feature preview passed Antigravity's twelve Brave scenarios, including two tabs, exact device-local deadlines, missed reminders, acknowledgement, cancellation, a failed localStorage write and narrow touch emulation. The local SQL fixture checked owner SELECT/INSERT/DELETE, denial of cross-owner inserts and anonymous reads, and retry-safe writes. The ordinary Next room uses the Supabase client. The offline preview uses browser storage; neither path schedules a system notification. [Combined acceptance and screenshots](../../temp-artifact/room-clock/accepted/report.md)
