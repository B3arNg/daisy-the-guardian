# Signed-in room release

The release includes cross-device room refresh, device-local sign-out, Diary, the fridge, the calendar, reminders and idea jars. Database migrations for the room are versioned under [supabase/migrations](supabase/migrations).

The project uses `npm test`, `npm run lint`, TypeScript and `npm run build` for release checks. Hosted acceptance covers the exterior login, its authentication boundary and the shipped room assets. Authenticated write scenarios use an isolated backend.
