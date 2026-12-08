# Room menus, jars and reminders

The release includes owner-editable menus and confirmed dish history, mobile access to three idea jars, and Calendar reminders with opt-in device notifications. The custom jar preserves its existing slips. [Database migrations](supabase/migrations) · [Hosted reminder schedule](supabase/operations/room-reminder-cron.sql)

The project uses `npm test`, `npm run lint`, TypeScript and `npm run build` for release checks. Hosted acceptance covers the exterior login, its authentication boundary and the shipped room assets. Authenticated write scenarios use an isolated backend.
