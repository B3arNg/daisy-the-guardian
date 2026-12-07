# Daisy the Guardian schema provenance

Diary uses the historic `public.emotion_logs` table. Its initial creation predates the checked-in SQL. The [journal repository](../../src/hooks/useEmotionLogs.ts) shows fields and queries. The [2026-11-18 migration](../../supabase/migrations/20261118140000_emotion_logs_drop_open_policies.sql) removes the former open policies.

Profiles and the three newer room tables have versioned migrations. Each room table has a composite primary key tied to its owner, a cascading foreign key to Auth and owner-scoped policies. Authenticated users can read, insert and delete their own rows. Only idea text can be updated in place. [Profiles](../../supabase/migrations/20261117161232_profiles_username.sql) · [Period dates](../../supabase/migrations/20261204090000_period_days.sql) · [Reminders](../../supabase/migrations/20261205121700_room_reminders.sql) · [Idea slips](../../supabase/migrations/20261205160000_room_idea_slips.sql)

Hosted PostgreSQL committed the three room migrations in transaction `2063` on December 7, 2026. Read-only metadata matched all 23 recorded statements, ten owner policies, constraints, indexes and grants. [Verified receipt](../../temp-artifact/room-account-sync/hosted-activation/receipt.md)

[Project overview](../../PROJECT_OVERVIEW.md) · [Local verification](../../temp-artifact/room-diary/review.md)
