# Illusion — frontend

*Understand how well you understand.*

The React frontend for Illusion, an educational diagnostic that compares a student's **pre-feedback confidence** with their **demonstrated performance** across recall, comprehension, application, transfer and retention. Then it recommends targeted practice and schedules a delayed check.

The frontend runs end to end on a built-in **mock adapter**, which keeps clearly labelled demo data in the browser. It switches to the real FastAPI backend through configuration. See [`../docs/FRONTEND_HANDOFF.md`](../docs/FRONTEND_HANDOFF.md) for the integration contract.

## Prerequisites

- Node.js **20.19+** or **22.12+** (developed and tested with Node 22)
- npm 10+

## Install and run (mock / demo mode)

```bash
cd frontend
npm ci
npm run dev
```

Open http://localhost:5173 and choose **Continue with demo account**. During `npm run dev`, mock mode is on by default. A purple banner shows on every page whenever demo data is in use.

Demo tips:

- **Dashboard → Load sample history** fills in a labelled pre-test → practice → post-test history and a delayed check that is due.
- **Settings → Demo tools** has three controls:
  - **Simulate unreliable network** shows the safe-retry behaviour.
  - **Make follow-ups due now** lets you try a delayed reassessment.
  - **Reset demo data** clears everything.

## Configuration

Copy `.env.example` to `.env.local` and edit it. Every `VITE_*` value is bundled into public client code, so **never put secrets or service-role keys here**.

| Variable | Purpose | Example |
|---|---|---|
| `VITE_USE_MOCKS` | `true` uses the mock adapter, `false` uses the real API. If unset, dev uses mocks and production builds use the real API. | `true` |
| `VITE_API_BASE_URL` | Backend base URL (v1 contract) | `http://localhost:8000/api/v1` |
| `VITE_SUPABASE_URL` | Optional. Enables real Supabase Auth sign-in | `https://your-project-ref.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | Optional. Public anon/publishable key only | `your-public-anon-key` |

## Live mode (real backend)

```bash
# .env.local
VITE_USE_MOCKS=false
VITE_API_BASE_URL=http://localhost:8000/api/v1
```

Then run `npm run dev`. If the Supabase variables are set, `/login` and `/register` use Supabase email and password sign-in, and the access token is sent as `Authorization: Bearer …`. Without them, the login page offers **Continue without signing in**. Use that only for a local backend that has auth disabled. The backend must allow CORS from the dev origin (`http://localhost:5173`).

API errors are always shown as errors. The app never falls back to mock data in live mode.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Vite dev server |
| `npm run lint` | ESLint (TypeScript and React hooks rules) |
| `npm run typecheck` | `tsc -b --noEmit` across app and tests |
| `npm test` | Vitest and React Testing Library (jsdom) |
| `npm run build` | Typecheck, then production build into `dist/` |
| `npm run preview` | Serve the production build locally |

## Project structure

```
src/
  types/api.ts          Shared v1 contract types (single source on the frontend)
  services/
    types.ts            IllusionApi interface implemented by both adapters
    api.ts              HTTP adapter (fetch, bearer token, timeouts, error mapping)
    mockApi.ts          Mock adapter + demo controls
    errors.ts           ApiRequestError and friendly messages
    index.ts            Chooses the adapter from config
    ApiContext.tsx      React context / useApi()
  mocks/                Fixture topics, questions, concept graph, mock scoring
  auth/                 Demo / Supabase / no-auth session handling
  pages/                Route screens
  components/           UI building blocks, charts, confidence input
  layouts/              App shell (sidebar / mobile nav), auth guard
  hooks/ lib/ styles/
tests/                  Vitest suites
```

## Stack

React 19, TypeScript 5.9, Vite 8, React Router 7, Tailwind CSS 4, Recharts 3, React Flow (`@xyflow/react` 12), Lucide icons, Vitest 5 and Testing Library. Motion was left out on purpose: the few transitions are CSS-only and respect `prefers-reduced-motion`.
