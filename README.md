# TableTurn (React)

[![tests](https://github.com/adityavish-02/tableturn-react/actions/workflows/tests.yml/badge.svg)](https://github.com/adityavish-02/tableturn-react/actions/workflows/tests.yml)

React 19 + Vite SPA for **TableTurn** — managing restaurant floor tables, live waitlists, guest wait tracking via party code & QR, audit logs, runtime settings, and manager analytics backed by the FastAPI + PostgreSQL API.

## Live Deployment

- **App (Vercel Hobby)**: [https://tableturn-react.vercel.app](https://tableturn-react.vercel.app)
- **Backend API Docs**: [https://tableturn-api-u0ck.onrender.com/docs](https://tableturn-api-u0ck.onrender.com/docs)

> **Cold-start note**: The free Render backend sleeps after ~15 minutes of inactivity and can take 30–60s on first load; the UI handles this with a retry banner and automatic SSE reconnect.

## Features

- **Role-Based Access**: JWT login (`/login`) with `host`, `staff`, and `manager` views (`RequireAuth` route guards) plus team management (`/manager/users`).
- **Guest Self-Service (`/guest?code=...`)**: No account required; look up queue position, estimated wait, and table assignment via unguessable 8-character code or QR scan (`GuestQr`), with phone numbers excluded.
- **Real-Time Sync (SSE)**: `useRealtimeSync` subscribes to `/stream/staff` and `/stream/guest/{code}` with exponential-backoff reconnect, reconnect resync, and `Live` / `Reconnecting…` / `Offline` header indicator.
- **Resilience & UX**: Centralized API client (`VITE_API_BASE_URL`), `snake_case <-> camelCase` wire mapper, TanStack Query caching, skeleton loaders, inline backend validation errors, toast notifications, and light/dark theme tokens.

## Environment Variables

Copy `.env.example` to `.env`:

- `VITE_API_BASE_URL` — Backend URL without trailing slash (default `http://localhost:8001`)
- `VITE_ENABLE_DEMO_LOGIN` — Set `false` in production (`true` locally only if setting `VITE_DEMO_*_PASSWORD` vars)

## Run & Test

```bash
npm install
npm run lint           # ESLint (src, tests, e2e)
npm run test:coverage  # Vitest + Testing Library + MSW + vitest-axe (165 tests, 92.67% line coverage)
npm run test:e2e       # Playwright full-stack E2E suite (4 tests against FastAPI + SQLite)
npm run build          # Production build to dist/
npm run dev            # Vite dev server on http://localhost:5173
```

## Built with

React 19 · React Router 7 · TanStack Query 5 · Vite 7 · `qrcode` · Vitest + MSW + `vitest-axe` · Playwright · ESLint + Prettier
