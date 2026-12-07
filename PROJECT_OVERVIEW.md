# Daisy the Guardian

Daisy is a Vietnamese pixel-art room for a signed-in user. Diary records feelings, the fridge suggests a dish, the calendar marks dates, the clock keeps reminders and three glass jars hold ideas. Each account can use the same room from multiple devices.

The Next.js App Router serves the exterior sign-in view and the room. React handles forms and dialogs. Canvas renders the room and its interactive objects. Supabase Auth manages sessions, and row-level security restricts journal entries, dates, reminders and ideas to their owner. Username sign-in uses the server route at `/api/auth/sign-in`.

The Git integration builds Preview deployments and publishes production from `main`. The commands for running and checking this project are in the [README](README.md). The [architecture](ARCHITECTURE.md) and [design](docs/DESIGN.md) describe the room in more detail.
