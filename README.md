# Daisy the Guardian

A private mood journal as a small pixel game (Vietnamese UI). In Daisy the hamster's room, making a treat in the kitchen logs how you feel; Daisy eats it, the treat becomes a jar on her shelf (history) and a mark on the wall calendar (week and month).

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

Create `.env.local` (Git-ignored) with `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and the server-only `SUPABASE_SERVICE_ROLE_KEY` (used only by `/api/auth/sign-in` for username sign-in). Never commit or expose these values.

## Docs

- [Documentation map](docs/README.md)
- [Architecture](ARCHITECTURE.md)
- [Project overview](PROJECT_OVERVIEW.md) and [current task](TASK.md)

Next.js 16 differs from older versions; consult `node_modules/next/dist/docs/` before writing framework code.
