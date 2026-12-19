BEGIN;
CREATE SCHEMA IF NOT EXISTS illusion;
CREATE TABLE IF NOT EXISTS illusion.topics (
 id TEXT PRIMARY KEY, name TEXT UNIQUE NOT NULL, description TEXT
);
CREATE TABLE IF NOT EXISTS illusion.sessions (
 id TEXT PRIMARY KEY, owner TEXT NOT NULL, topic TEXT REFERENCES illusion.topics(id),
 mode TEXT CHECK (mode IN ('practice','diagnostic')), level TEXT NOT NULL,
 created TEXT NOT NULL, items TEXT NOT NULL, result TEXT, due TEXT,
 parent TEXT UNIQUE REFERENCES illusion.sessions(id)
);
CREATE TABLE IF NOT EXISTS illusion.answers (
 session TEXT REFERENCES illusion.sessions(id), position INTEGER NOT NULL,
 question TEXT NOT NULL, answer TEXT NOT NULL,
 confidence DOUBLE PRECISION NOT NULL CHECK (confidence BETWEEN 0 AND 100),
 correct INTEGER NOT NULL CHECK (correct IN (0,1)),
 PRIMARY KEY (session, question), UNIQUE(session, position)
);
CREATE INDEX IF NOT EXISTS timeline ON illusion.sessions(owner,created DESC);
REVOKE ALL ON SCHEMA illusion FROM PUBLIC, anon, authenticated;
INSERT INTO illusion.topics(id,name,description) VALUES
 ('stacks','Stacks','Last-in, first-out operations'),
 ('recursion','Recursion','Recursive function calls'),
 ('binary-search','Binary Search','Searching ordered data')
ON CONFLICT (id) DO NOTHING;
COMMIT;
