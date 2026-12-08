# Daisy the Guardian

Daisy’s pixel room has a Vietnamese interface. Write and revisit feelings in Diary, edit your fridge menu and keep a history of the dishes you choose. Open **Hũ** to draw an idea from **Làm gì**, **Xem gì** or a third jar you can name. Tap the bowl to feed Daisy.

The calendar keeps period marks and lets you set one-time reminders. The clock shows upcoming and overdue reminders. Choose **Bật thông báo** on a supported device to receive a generic system notification when the room tabs are closed. Opening it returns you to the reminder after sign-in. The offline trial keeps reminders inside the room.

Stack: Next.js 16 (App Router), React 19, Tailwind CSS v4, Supabase (Postgres, Auth, Realtime). Scenes are drawn on `<canvas>` (`src/game/`). Fonts are Google Fonts `<link>` tags in `src/app/layout.tsx` (Tiny5, VT323). Add `?hour=22` to the URL to preview another time of day.

## Run

```bash
npm install
npm run dev     # http://localhost:3000
npm run lint
npm test
npm run build
npm run art     # re-export art/*.aseprite to public/game (needs Aseprite; set ASEPRITE)
```

Create `.env.local` (Git-ignored) with `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and a server-only Supabase secret key (`sb_secret_…`) in `DAISY_SUPABASE_SECRET_KEY`, used only by `/api/auth/sign-in` for username sign-in. Locally, `SUPABASE_SERVICE_ROLE_KEY` is still accepted as a fallback. On Vercel, the route reads only `DAISY_SUPABASE_SECRET_KEY`; the Supabase integration manages `SUPABASE_SERVICE_ROLE_KEY` there. Set it per environment and keep production keys out of Preview. Never commit or expose these values.

## Docs

- [Documentation map](docs/README.md)
- [Architecture](ARCHITECTURE.md)
- [Project overview](PROJECT_OVERVIEW.md) and [current task](TASK.md)

Next.js 16 differs from older versions; consult `node_modules/next/dist/docs/` before writing framework code.
