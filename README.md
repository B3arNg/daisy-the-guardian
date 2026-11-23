# Daisy the Guardian

A private emotional-wellness sanctuary in a cozy 16-bit retro style. Craft a mood treat through a three-step emotion wheel, attach a note, and review your history as a filterable archive and a weekly rhythm chart.

Stack: Next.js 16 (App Router), React 19, Tailwind CSS v4, Supabase (Postgres, Auth, Realtime). Fonts are Google Fonts `<link>` tags in `src/app/layout.tsx`.

## Run

```bash
npm install
npm run dev     # http://localhost:3000
npm run lint
npm test
npm run build
```

Create `.env.local` (Git-ignored) with `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and the server-only `SUPABASE_SERVICE_ROLE_KEY` (used only by `/api/auth/sign-in` for username sign-in). Never commit or expose these values.

## Docs

- [Documentation map](docs/README.md)
- [Architecture](ARCHITECTURE.md)
- [Project overview](PROJECT_OVERVIEW.md) and [current task](TASK.md)

Next.js 16 differs from older versions; consult `node_modules/next/dist/docs/` before writing framework code.
