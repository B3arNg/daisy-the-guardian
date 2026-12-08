# Daisy the Guardian architecture

Daisy’s pixel room houses Diary, a personal fridge menu with a dish picker and history, a manual period calendar, a reminder clock and three idea jars. The bowl feeds the hamster independently.

Stack: Next.js, React and Supabase. Dependency versions and commands are defined in [package.json](<package.json>).

## Source map

| Source | Responsibility |
|---|---|
| [src/app](<src/app>) | App Router pages, layout and styles |
| [src/components](<src/components>) | Sign-in screen and outside scene; `room/` holds the room scene, dialogue, HUD and Diary, the fridge and the period calendar |
| [src/game](<src/game>) | Canvas drawing (room, outside, sprites), Daisy's behaviour, pure stats over logs, Vietnamese copy and emotion labels |
| [src/hooks](<src/hooks>) | `useEmotionLogs`: owner-filtered paginated reads, realtime refetch and retry-safe inserts |
| [src/lib](<src/lib>) | Username sign-in helpers, auth message translation |
| [src/data](<src/data>) | Emotion wheel (stored English values) |
| [src/utils](<src/utils>) | Shared utilities and service integration |
| [public](<public>) | Static assets |

## Existing architecture and contracts

No separate architecture reference predates this map. The source paths above define the inspected checkout layout.

The calendar queries separate date-only rows in `public.period_days`. Their composite primary key and owner-only RLS policies are versioned in [the migration](supabase/migrations/20261204090000_period_days.sql).

The calendar and clock share pending reminders in owner-only `public.room_reminders`. An opted-in device belongs to one authenticated session. In each minute with due work, the scheduler sends one credential-free wake to `/api/reminders/wake`. The server authenticates to the database itself, the database leases due devices and supplies their enrolled endpoints, and the server sends an empty Web Push wake. The service worker fetches due reminder IDs using the device capability. The notification shows generic text. Its click opens the signed-in reminder panel. The standalone demo stores reminders per browser profile. [Reminder hook](src/hooks/useRoomReminders.ts) · [Push schema](supabase/migrations/20261207231028_room_reminder_push.sql) · [Service worker](public/reminder-sw.js)

The fridge seeds an account’s menu on its first opening. Confirming a dish stores its displayed name and database time so the choice is still readable after the dish changes. The third jar keeps its original slip collection when its name changes. [Fridge schema](supabase/migrations/20261207212700_room_fridge_menu.sql) · [Jar topics](supabase/migrations/20261207161954_room_jar_topics.sql)

Follow the Daisy's Room design system (scene objects and windows, Vietnamese copy) and keep mood entries scoped to their authenticated owner. Recheck the current implementation before treating an older overview as shipped behavior.

The shelf renders one captured pointer gesture per idea jar. Its paper window and the shake use the same per-jar picker. Signed-in writing stays in owner-only rows. The demo stores its slips per fictional profile. A device keeps the last slip ID per owner and jar to avoid repeating its writing on reload. [Jar panel](src/components/room/IdeaJarPanel.tsx) · [Owner queries](src/hooks/useIdeaSlips.ts)

## Documentation boundaries

[Documentation index](<docs/README.md>) routes to design decisions, product scope, plans, schema provenance and operational references. Detailed sources live under `docs/` and retain their existing authority. `PROJECT_OVERVIEW.md` and `TASK.md` hold host-local status under the project's existing tracking policy.

Source paths checked on 2026-11-23 (Daisy's Room redesign). Linked content keeps its own verification date; product behavior and runtime health were not revalidated.
