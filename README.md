# Maya: See beyond the illusion of understanding

*Confidence is a feeling. Understanding is something we can test.*

Maya is a full-stack educational diagnostic that compares a student's **pre-feedback confidence** with their **demonstrated performance** across recall, comprehension, application, transfer and retention. Then it recommends targeted practice and schedules a delayed check.

**Live prototype:** [maya-miren.vercel.app](https://maya-miren.vercel.app) | **Built by Surabhi Muddan**

The current deployed UI uses the legacy name Illusion.

The frontend runs end to end on a built-in **mock adapter**, which keeps clearly labelled demo data in the browser. It switches to the real FastAPI backend through configuration. See [`docs/API_CONTRACT.md`](docs/API_CONTRACT.md) for the integration contract.


## How Maya measures understanding

Maya is a functional prototype covering **Stacks, Recursion and Binary Search**. Its curated, deterministic question engine assesses five dimensions: recall (remembering a rule), comprehension (understanding why it works), application (using it), transfer (using it in a new setting), and retention (demonstrating knowledge in a delayed follow-up). Initial assessments cover the first four dimensions; retention is measured separately through delayed reassessments, scheduled three days later by default.

### Scoring and confidence calibration

Before seeing correctness feedback, the learner submits an answer and a confidence rating from 0 to 100. The backend checks the submitted answer (with surrounding whitespace removed) against a private answer key and records correctness as 0 or 1. Diagnostic sessions withhold feedback until completion; practice sessions provide immediate feedback.

For the same N scored answers, Maya calculates:

| Metric | Calculation |
| --- | --- |
| Accuracy (%) | 100 × correct answers / N |
| Mean confidence (%) | Sum of confidence ratings / N |
| Calibration gap (percentage points) | Mean confidence − accuracy |
| Brier score | Mean of (confidence / 100 − correctness)²; lower is better |
| Transfer gap (percentage points) | Recall accuracy − transfer accuracy, only if both are available |

For example, two answers rated 80% and 60% confident, with the first correct and the second incorrect, produce **50% accuracy**, **70% mean confidence**, a **+20 percentage-point calibration gap**, and a **0.20 Brier score**. Positive calibration gaps indicate overconfidence in the observed answers; negative gaps indicate underconfidence. A near-zero aggregate gap does not necessarily mean mastery or perfect item-level calibration. Metrics without observed answers are left unavailable, not treated as zero.

### How misconceptions are flagged

Specific incorrect options and numeric errors are mapped to predefined patterns, such as confusing FIFO with LIFO, omitting a recursive base-case call, or retaining an already-rejected midpoint in binary search. A possible misconception is reported only when **at least two distinct incorrect questions in the assessment match the same pattern**. A single wrong answer, an unrecognized error, or a confidence rating alone cannot trigger a misconception flag. Each flag includes its supporting question IDs and is presented as a tentative observation, not a diagnosis.

Recommendations prioritize dimensions with more mistakes, breaking ties using the highest confidence on a mistaken answer. In practice mode, an incorrect answer reduces the next question's difficulty by one level; a correct answer with confidence of at least 75% raises it by one level; a correct lower-confidence answer leaves difficulty unchanged. Difficulty stays within beginner, intermediate and advanced. Diagnostics and delayed reassessments remain fixed-difficulty.

The knowledge map uses provisional thresholds only when a topic has at least three scored answers: demonstrated at 80% or higher, developing at 60% to below 80%, and needs practice below 60%. Topics with one or two observations remain developing; unassessed concepts are not presumed mastered.

The implementation is rule-based and requires no paid LLM API. These metrics and thresholds are exploratory heuristics, not validated psychometric measures. See [scoring implementation](backend/app/metrics.py), [adaptive rules](backend/app/adaptive.py), [assessment service](backend/app/service.py), and [adaptive practice documentation](docs/ADAPTIVE_PRACTICE.md).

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

Inside the frontend directory, copy `.env.example` to `.env.local` and edit it. Every `VITE_*` value is bundled into public client code, so **never put secrets or service-role keys here**.

| Variable | Purpose | Example |
|---|---|---|
| `VITE_USE_MOCKS` | `true` uses the mock adapter, `false` uses the real API. If unset, dev uses mocks and production builds use the real API. | `true` |
| `VITE_API_BASE_URL` | Backend base URL (v1 contract) | `http://localhost:8000/api/v1` |
| `VITE_SUPABASE_URL` | Optional. Enables real Supabase Auth sign-in | `https://your-project-ref.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | Optional. Public anon/publishable key only | `your-public-anon-key` |

## Live mode (real backend)

Follow [backend setup](docs/SETUP.md) to run the Python API locally, or [Vercel deployment](docs/VERCEL_DEPLOYMENT.md) for hosting both services. For signed-in accounts, see [Supabase authentication](docs/SUPABASE_AUTH.md) and [local Supabase setup](docs/SUPABASE_LOCAL.md).

```bash
# .env.local
VITE_USE_MOCKS=false
VITE_API_BASE_URL=http://localhost:8000/api/v1
```

Then run `npm run dev`. If the Supabase variables are set, `/login` and `/register` use Supabase email and password sign-in, and the access token is sent as `Authorization: Bearer <access_token>`. Without them, the login page offers **Continue without signing in**. Use that only for a local backend that has auth disabled. The backend must allow CORS from the dev origin (`http://localhost:5173`).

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
