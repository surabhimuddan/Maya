BEGIN;
CREATE TABLE IF NOT EXISTS topics(id TEXT PRIMARY KEY,name TEXT UNIQUE,description TEXT);
CREATE TABLE IF NOT EXISTS sessions(
 id TEXT PRIMARY KEY, owner TEXT NOT NULL, topic TEXT REFERENCES topics(id),
 mode TEXT CHECK(mode IN ('practice','diagnostic')), level TEXT NOT NULL,
 created TEXT NOT NULL, items TEXT NOT NULL, result TEXT,
 due TEXT, parent TEXT UNIQUE REFERENCES sessions(id));
CREATE INDEX IF NOT EXISTS timeline ON sessions(owner,created DESC);
CREATE TABLE IF NOT EXISTS answers(
 session TEXT REFERENCES sessions(id), position INTEGER NOT NULL,
 question TEXT NOT NULL, answer TEXT NOT NULL, confidence REAL NOT NULL CHECK(confidence BETWEEN 0 AND 100),
 correct INTEGER NOT NULL CHECK(correct IN (0,1)),
 PRIMARY KEY(session,question), UNIQUE(session,position));
PRAGMA user_version=1;
COMMIT;
