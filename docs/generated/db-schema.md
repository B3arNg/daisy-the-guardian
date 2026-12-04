# Daisy the Guardian schema provenance

Diary uses the historic `public.emotion_logs` table. Its initial creation predates the checked-in SQL. The [journal repository](../../src/hooks/useEmotionLogs.ts) shows fields and queries. The [2026-11-18 migration](../../supabase/migrations/20261118140000_emotion_logs_drop_open_policies.sql) removes the former open policies.

[Profile creation](../../supabase/migrations/20261117161232_profiles_username.sql) and [period dates](../../supabase/migrations/20261204090000_period_days.sql) have versioned migrations. Period dates have a composite primary key, a foreign key to Auth and distinct policies for the owner's reads, inserts and deletes. The new migration is available to the isolated local Supabase fixture. Hosted rollout is pending.

[Project overview](../../PROJECT_OVERVIEW.md) · [Local verification](../../temp-artifact/room-diary/review.md)
