# Daisy the Guardian architecture

Daisy’s pixel room houses a private journal named Diary, a dining-out dish picker and a manual period calendar. The bowl feeds the hamster independently.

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

Follow the Daisy's Room design system (scene objects and windows, Vietnamese copy) and keep mood entries scoped to their authenticated owner. Recheck the current implementation before treating an older overview as shipped behavior.

## Documentation boundaries

[Documentation index](<docs/README.md>) routes to design decisions, product scope, plans, schema provenance and operational references. Detailed sources live under `docs/` and retain their existing authority. `PROJECT_OVERVIEW.md` and `TASK.md` hold host-local status under the project's existing tracking policy.

Source paths checked on 2026-11-23 (Daisy's Room redesign). Linked content keeps its own verification date; product behavior and runtime health were not revalidated.
