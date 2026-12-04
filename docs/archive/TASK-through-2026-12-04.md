# Task archive through 2026-12-04

## Diary, tủ lạnh và lịch ngày dâu

- Move the kitchen's three-level emotion wheel, editable draft choices, optional note and retry to Diary. Move the shelf's grouped history, date and emotion filters, room count/streak and wall calendar's 7/30-day summaries into the same book. Current application queries select and insert; there is no saved-entry editor. Keep the original table, values, UUIDs, local dates, notes, subscriptions and owner filters.
- Retire the room's mood-coloured calendar marks, record-derived jars, counter and personal nudges. Keep the physical glass on the shelf, touching Daisy, rocking the bowl and feeding independently. Put a book on a low stool below the window, narrow the old kitchen hit area to the fridge and give the three windows matching keyboard and dock entrances.
- The fridge draws a concrete dish locally, excluding the last draw. The wall calendar holds manual SQL dates in a separate table with a composite owner/date key and owner-only select/insert/delete policies, following the existing profiles RLS pattern. Keep sensitive marks inside its window. Verify the new migration in an isolated backend; hosted schema activation is outside this change.
- Reference checks: installed Next client-components guide, [Supabase's RLS guide](https://supabase.com/docs/guides/database/postgres/row-level-security), [Supabase todo policies](https://github.com/supabase/supabase/tree/master/examples/todo-list/sveltejs-todo-list) and [date-fns local month arithmetic](https://github.com/date-fns/date-fns/blob/v4.1.0/src/startOfMonth/index.ts). Use local date parts and native buttons with the existing paper dialog; no new application dependencies.

### Browser follow-up

Antigravity verified the three room flows and account isolation on local Supabase. Widening the live room from 390×844 to 1280×800 on `41b6c12` left a 366 px dock in desktop columns and collapsed the canvas to 256×1. The dock now stacks its children according to its own available width. [Browser evidence and final local build](../../temp-artifact/room-diary/review.md)
