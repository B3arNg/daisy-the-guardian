# Daisy the Guardian

Daisy is a Vietnamese pixel-art room for a signed-in user. Diary records feelings. The fridge keeps a personal menu and records each confirmed choice with its name and time. The calendar marks dates and creates reminders that the clock can review or cancel. Two fixed idea jars and a third jar with an editable name are available from the shelf and the room navigation. Each account can use the same room from multiple devices.

The Next.js App Router serves the exterior sign-in view and the room. React handles forms and dialogs. Canvas renders the room and its interactive objects. Supabase Auth manages sessions, and row-level security restricts journal entries, dates, reminders and ideas to their owner. Username sign-in uses the server route at `/api/auth/sign-in`.

Devices can opt in to Web Push. In minutes with due work, a credential-free wake lets the server notify the devices the database selects. The service worker checks which reminders are still due before showing a generic notification. The Git integration builds Preview deployments and publishes production from `main`. [Development commands](README.md) · [Architecture](ARCHITECTURE.md) · [Design](docs/DESIGN.md)
