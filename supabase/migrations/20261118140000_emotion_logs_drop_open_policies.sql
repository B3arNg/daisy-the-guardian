-- Remove the two permissive policies that let anyone with the anon key read every
-- user's emotion logs and insert logs for any user_id. The per-user policies remain.
-- Recovery:
--   create policy "Enable read for all users" on public.emotion_logs for select to public using (true);
--   create policy "Enable insert for all users" on public.emotion_logs for insert to public with check (true);
drop policy if exists "Enable read for all users" on public.emotion_logs;
drop policy if exists "Enable insert for all users" on public.emotion_logs;
