# Deploy Illusion on Vercel (two projects)
This update matches the existing root-level Vite app and backend/app/main.py.
Extract at repository root. No credentials, real .env or database files are
included. Stop local servers and preserve the current working .env files.

## Create a database runtime role
In backend/ run python create_runtime_role.py with the existing administrator
transaction-pooler DATABASE_URL in backend/.env. It provisions a separate
login, grants only usage and needed operations on Illusion tables, verifies the
login, and saves its new URI in backend/.env.runtime. Keep this file private.
If the runtime role or file exists, stop and use the existing credentials.
If verification fails after creation, preserve the generated file and diagnose
the error. Do not recreate roles or rotate passwords blindly.

## Upload source
Ren handles GitHub uploads manually. Do not upload .env files, .env.runtime,
test_connection.py, .sqlite3 files, node_modules, .venv, caches or build output.
The patch extends .gitignore. Check GitHub's visible tree and history for secrets.

## API project
In Vercel, Add New > Project, import surabhimuddan/illusion.
Name illusion-api or pick an available name; set Root Directory to backend.
Choose FastAPI preset, leave build/install/output fields at detected defaults.
Set production environment variables:
    ILLUSION_DB_MODE=postgres
    ILLUSION_AUTH_MODE=supabase
    ILLUSION_DEPLOYMENT=hosted
    DATABASE_URL=<URI only from backend/.env.runtime>
    SUPABASE_URL=<Miren project URL>
    SUPABASE_PUBLISHABLE_KEY=<Miren publishable key>
    ILLUSION_CORS_ORIGINS=https://illusion-miren.vercel.app
Choose the actual planned frontend origin. If name differs later, edit origin
and redeploy API. Use exact HTTPS origins, comma separated for controlled
additional origins. Do not use wildcard or expose DB credentials to the frontend.
Enable sensitive variable handling for DATABASE_URL.
Visit backend URL /api/v1/health. Expect {"status":"ok","environment":"local"}
(the existing environment label is historical). /api/v1/dashboard without a
token must return 401. Use the Vercel function logs for errors.
If available choose the function region nearest the Supabase region.

## Web project
Import the same GitHub repository into a second project. Name illusion-miren,
or choose an available name. Root Directory is repository root, not frontend.
Preset Vite; build npm run build; output dist; install npm ci.
Production variables:
    VITE_USE_MOCKS=false
    VITE_API_BASE_URL=https://<actual-api-project>.vercel.app/api/v1
    VITE_SUPABASE_URL=<Miren project URL>
    VITE_SUPABASE_PUBLISHABLE_KEY=<publishable key>
The included vercel.json handles SPA route refresh.
After deploying, set Supabase Authentication > URL Configuration Site URL to
the actual web URL and add the exact deployed redirect URL. Retain local dev
redirect as needed. Update ILLUSION_CORS_ORIGINS on API and redeploy if needed.

## Verify
Sign in with controlled test account A, complete a diagnostic, review dashboard
and refresh a deep link. Sign in with separate test account B and verify no
records or access to A's URLs. Check Supabase rows and use Vercel logs.
Before broader trials configure abuse controls/rate limits and an appropriate
email delivery and privacy/consent setup. Keep this a small noncommercial demo.
No deployment has been performed here. Ten local tests passed; FastAPI test
skipped because the installed runner lacks FastAPI. Role creation, actual
Supabase connectivity and Vercel build/deploy must be verified in your account.
