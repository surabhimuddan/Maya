/**
 * Persistence for the mock adapter. Stores only demo progress — no personal
 * information — in localStorage (or memory in tests), so refresh and resume
 * behave deterministically.
 */
import type { Difficulty, ID, Mode, StudyPhase } from "../types/api";

export interface MockAnswer {
  question_id: ID;
  answer: string;
  confidence: number;
  correct: boolean | null;
  answered_at: string;
}

export interface MockAssessment {
  id: ID;
  topic_id: ID;
  mode: Mode;
  difficulty: Difficulty;
  question_ids: ID[];
  answers: MockAnswer[];
  status: "in_progress" | "completed";
  created_at: string;
  completed_at: string | null;
  recommendation_id?: ID;
  reassessment_id?: ID;
  phase: StudyPhase | null;
}

export interface MockReassessment {
  id: ID;
  topic_id: ID;
  due_at: string;
  completed: boolean;
  source_assessment_id: ID;
  assessment_id?: ID;
}

export interface MockDb {
  version: 1;
  seq: number;
  assessments: Record<ID, MockAssessment>;
  reassessments: Record<ID, MockReassessment>;
}

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const MOCK_DB_KEY = "illusion.mock.db.v1";

export function emptyDb(): MockDb {
  return { version: 1, seq: 0, assessments: {}, reassessments: {} };
}

export function memoryStorage(): KeyValueStorage {
  const data = new Map<string, string>();
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

export function browserStorage(): KeyValueStorage {
  try {
    if (typeof window !== "undefined" && window.localStorage) return window.localStorage;
  } catch {
    /* storage may be blocked (private mode); fall back to memory */
  }
  return memoryStorage();
}

export class MockStore {
  constructor(private readonly storage: KeyValueStorage) {}

  read(): MockDb {
    const raw = this.storage.getItem(MOCK_DB_KEY);
    if (!raw) return emptyDb();
    try {
      const parsed = JSON.parse(raw) as MockDb;
      if (parsed?.version === 1 && parsed.assessments && parsed.reassessments) return parsed;
    } catch {
      /* corrupted demo data — start again */
    }
    return emptyDb();
  }

  write(db: MockDb): void {
    this.storage.setItem(MOCK_DB_KEY, JSON.stringify(db));
  }

  /** Read–modify–write helper. */
  update<T>(fn: (db: MockDb) => T): T {
    const db = this.read();
    const result = fn(db);
    this.write(db);
    return result;
  }

  reset(): void {
    this.storage.removeItem(MOCK_DB_KEY);
  }

  nextId(db: MockDb, prefix: string): ID {
    db.seq += 1;
    return `${prefix}_${String(db.seq).padStart(4, "0")}`;
  }
}
