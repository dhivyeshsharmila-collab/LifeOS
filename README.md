# LifeOS

One Life. One System. Infinite Possibilities.

See [RUN_IN_VSCODE.md](RUN_IN_VSCODE.md) to run it, and [PROJECT_STATUS.md](PROJECT_STATUS.md) for what is done and pending.

## Layout

    client/    React + Vite + TypeScript + Tailwind web app
      src/lib         calculations, planner, store, sync (tested)
      src/components  layout and reusable UI
      src/pages       screens
    server/    Express API: Gemini, admin, and the built app in production
    supabase/  SQL migration with Row Level Security

## Design notes

- Local-first: the app works with no backend. With Supabase configured it adds sign-in and sync.
- Money is stored as integer paise.
- Sync keeps the newest version of each record.
- The Day Architect and built-in assistant are rule-based, not a language model.
- API: `GET /api/health`, `POST /api/ai/chat`, spec at `GET /api/openapi.json`.
