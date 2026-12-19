-- Run after 002_postgres.sql and backend/create_runtime_role.py.
-- RLS is enabled on these tables, so illusion_runtime needs explicit policies
-- in addition to its grants. RLS stays enabled. No rows are changed.
-- Per-user isolation is enforced by the API (owner = verified Supabase user ID).
BEGIN;
SET LOCAL lock_timeout = '5s';
CREATE POLICY runtime_topics_select ON illusion.topics FOR SELECT TO illusion_runtime USING (true);
CREATE POLICY runtime_sessions_select ON illusion.sessions FOR SELECT TO illusion_runtime USING (true);
CREATE POLICY runtime_sessions_insert ON illusion.sessions FOR INSERT TO illusion_runtime WITH CHECK (true);
CREATE POLICY runtime_sessions_update ON illusion.sessions FOR UPDATE TO illusion_runtime USING (true) WITH CHECK (true);
CREATE POLICY runtime_answers_select ON illusion.answers FOR SELECT TO illusion_runtime USING (true);
CREATE POLICY runtime_answers_insert ON illusion.answers FOR INSERT TO illusion_runtime WITH CHECK (true);
COMMIT;
