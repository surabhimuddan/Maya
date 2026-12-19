# Supabase authentication update
This patch matches the existing root-level React app and backend. Extract at
the repository root and replace the matching files, but retain local .env files.

In backend/.env retain DATABASE_URL, SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY.
Set ILLUSION_DB_MODE=postgres and ILLUSION_AUTH_MODE=supabase.
In the repository root .env.local set:
    VITE_USE_MOCKS=false
    VITE_API_BASE_URL=http://127.0.0.1:8000/api/v1
    VITE_SUPABASE_URL=<project URL>
    VITE_SUPABASE_PUBLISHABLE_KEY=<publishable key>
The old VITE_SUPABASE_ANON_KEY variable also works. Never place a DB URI or secret
key in a VITE_ variable. Stop and restart both servers after editing env values.

From backend/: python -m app.local
From the repo root: npm run dev
Sign in with a confirmed test account. If email delivery is not available, use
Supabase Authentication > Users to create controlled development test accounts
and confirm them in the dashboard where that option is available. Do not disable
email confirmation for a public app. The existing browser client sends the
access token; FastAPI verifies it with the configured Supabase Auth service.
A failed Auth service returns 503. A valid authenticated user UUID determines
the owner for every private assessment API. No real patient/student data.

Verify with two distinct test accounts: complete a diagnostic on A, sign out,
sign into B, ensure the history is empty and A's saved assessment URL is denied.
Run in SQL Editor:
    SELECT owner, count(*) FROM illusion.sessions GROUP BY owner;
Existing demo records have owner 'local' and are not reassigned or deleted.

Run local regression tests:
    cd backend
    python -m unittest discover -s tests -v
Tests use temporary SQLite files and mocked Auth responses for isolation.
The PostgreSQL and Supabase Auth network paths must still be validated live.
From repository root, npm run typecheck; npm test; npm run build.
TypeScript check against the actual project's dependencies passed in a staging
copy; full frontend runtime and production build have not been run here.
Do not publish yet: rate limiting, least-privilege database role, deployment
configuration and production auth settings remain to be completed.
