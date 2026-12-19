# Supabase local integration

Extract this update at the repository root. It assumes the original Illusion backend.
Stop the old server before replacing the matching files. Keep your .env and existing
SQLite file. Run the 002_postgres.sql migration in Supabase SQL Editor only if you
have not already created and seeded the three tables in schema illusion.

In backend/.env set ILLUSION_DB_MODE=postgres and keep DATABASE_URL set to your
private transaction-pooler URI. Keep SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY
for later authentication. Do not commit the .env file. Use ILLUSION_DB_MODE=sqlite
to return to the prior local mode. No previous SQLite records are copied.

From backend/:
    python -m pip install "psycopg[binary]" python-dotenv
    python -m unittest discover -s tests -v
    python -m app.local

Then in another terminal in backend/ use python demo.py. It writes a sample
assessment to Supabase. View the illusion schema in Table Editor or run
SELECT id, topic, mode, created FROM illusion.sessions ORDER BY created DESC;
SELECT session, position, confidence, correct FROM illusion.answers;

Use fake answers only. All records still belong to one local profile; the switch
does not implement Supabase Auth. The server is for loopback development only.
Do not deploy or collect student information until authorization/data isolation
are implemented and tested.

The PostgreSQL adapter uses transaction-scoped schema selection and parameter
binding, and serializes writes through the sessions table lock. Read requests
use a repeatable read read-only transaction. The local app tests explicitly
force SQLite and do not touch Supabase. Five tests passed and one FastAPI test
was skipped here due to missing dependencies. Live PostgreSQL execution remains
unverified in this restricted environment. Verify locally with the demo.
