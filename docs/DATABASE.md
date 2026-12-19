# Local schema
Startup applies database/migrations/001.sql to version zero and replays the idempotent topic seed. SQLite foreign keys bind responses and follow-ups. The owner/time index serves history. A unique parent allows one follow-up. Each session stores an ordered JSON snapshot of questions, private keys and explanations so a bank revision cannot change an active test. Session ID plus question ID and session ID plus position are unique. Writes use BEGIN IMMEDIATE to serialize retries. Completion stores a result snapshot and optional UTC due date atomically.

This is one local owner. The database contains plaintext answers and keys. Keep it private and out of Git. No real student records. Supabase migrations and RLS are deferred until identity integration.
