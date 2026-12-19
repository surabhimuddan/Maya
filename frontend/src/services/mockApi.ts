/**
 * MOCK adapter — implements IllusionApi entirely in the browser with clearly
 * labelled demo data. It mimics the contract's error semantics (404, 409,
 * 422) so the UI is exercised the same way as against the real backend.
 */
import { CONCEPT_EDGES, CONCEPTS, TOPICS } from "../mocks/fixtures";
import {
  REASSESSMENT_DELAY_DAYS,
  allScored,
  buildRecommendations,
  buildResult,
  conceptFromRecommendationId,
  conceptStats,
  dimensionMetrics,
  getQuestion,
  grade,
  selectQuestions,
  toHistoryEntry,
  toSession,
  topicName,
} from "../mocks/mockEngine";
import { MockStore, browserStorage, type KeyValueStorage, type MockAssessment, type MockDb, type MockReassessment } from "../mocks/mockStore";
import type {
  AnswerRequest,
  AnswerResponse,
  AssessmentCreate,
  AssessmentResult,
  AssessmentSession,
  Dashboard,
  HistoryEntry,
  HistoryQuery,
  ID,
  KnowledgeMap,
  Material,
  Reassessment,
  Topic,
} from "../types/api";
import { ApiRequestError, networkError } from "./errors";
import type { IllusionApi } from "./types";

export interface MockOptions {
  storage?: KeyValueStorage;
  latencyMs?: number;
  now?: () => Date;
  random?: () => number;
  /** Demo control: randomly drop ~30% of answer submissions (half after recording). */
  simulateFailures?: () => boolean;
}

const DAY = 24 * 60 * 60 * 1000;
export const DEMO_SETTINGS_KEY = "illusion.demo.settings.v1";

export interface DemoSettings {
  simulateFailures: boolean;
}

export function readDemoSettings(storage: KeyValueStorage = browserStorage()): DemoSettings {
  try {
    const raw = storage.getItem(DEMO_SETTINGS_KEY);
    if (raw) return { simulateFailures: Boolean(JSON.parse(raw).simulateFailures) };
  } catch {
    /* ignore */
  }
  return { simulateFailures: false };
}

export function writeDemoSettings(settings: DemoSettings, storage: KeyValueStorage = browserStorage()): void {
  storage.setItem(DEMO_SETTINGS_KEY, JSON.stringify(settings));
}

function fail(status: number, code: string, message: string, field?: string): never {
  throw new ApiRequestError(status, { code, message, field });
}

export class MockIllusionApi implements IllusionApi {
  readonly kind = "mock" as const;
  readonly capabilities = { materialUpload: false };

  private readonly store: MockStore;
  private readonly latencyMs: number;
  private readonly now: () => Date;
  private readonly random: () => number;
  private readonly simulateFailures: () => boolean;

  constructor(options: MockOptions = {}) {
    const storage = options.storage ?? browserStorage();
    this.store = new MockStore(storage);
    this.latencyMs = options.latencyMs ?? 250;
    this.now = options.now ?? (() => new Date());
    this.random = options.random ?? Math.random;
    this.simulateFailures = options.simulateFailures ?? (() => readDemoSettings(storage).simulateFailures);
  }

  private async delay<T>(fn: () => T): Promise<T> {
    if (this.latencyMs > 0) await new Promise((r) => setTimeout(r, this.latencyMs));
    // structuredClone so callers can never mutate stored state
    return structuredClone(fn());
  }

  private nowIso(): string {
    return this.now().toISOString();
  }

  private getAssessmentOr404(db: MockDb, id: ID): MockAssessment {
    const a = db.assessments[id];
    if (!a) fail(404, "assessment_not_found", "This assessment does not exist.");
    return a;
  }

  private reassessmentStatus(r: MockReassessment): Reassessment["status"] {
    if (r.completed) return "completed";
    return new Date(r.due_at).getTime() <= this.now().getTime() ? "due" : "upcoming";
  }

  private toReassessment(r: MockReassessment): Reassessment {
    return {
      id: r.id,
      topic_id: r.topic_id,
      topic_name: topicName(r.topic_id),
      due_at: r.due_at,
      status: this.reassessmentStatus(r),
      source_assessment_id: r.source_assessment_id,
    };
  }

  private dueDateFor(db: MockDb, a: MockAssessment): string | null {
    const r = Object.values(db.reassessments).find((x) => x.source_assessment_id === a.id);
    return r ? r.due_at : null;
  }

  // ───────────────────────── IllusionApi ─────────────────────────

  health() {
    return this.delay(() => ({ status: "ok (mock)" }));
  }

  listTopics(): Promise<Topic[]> {
    return this.delay(() => TOPICS);
  }

  async uploadMaterial(): Promise<Material> {
    // Never simulate a successful real upload.
    return this.delay(() =>
      fail(501, "not_supported_in_mock", "Learning-material upload needs the backend and is not available in demo mode."),
    );
  }

  async getMaterial(): Promise<Material> {
    return this.delay(() => fail(404, "material_not_found", "Materials are not available in demo mode."));
  }

  createAssessment(body: AssessmentCreate): Promise<AssessmentSession> {
    return this.delay(() =>
      this.store.update((db) => {
        if (!TOPICS.some((t) => t.id === body.topic_id)) fail(422, "invalid_topic", "Choose a topic from the list.", "topic_id");
        if (body.mode !== "diagnostic" && body.mode !== "practice") fail(422, "invalid_mode", "Mode must be diagnostic or practice.", "mode");
        if (!Number.isInteger(body.question_count) || body.question_count < 1 || body.question_count > 20) {
          fail(422, "invalid_question_count", "Question count must be between 1 and 20.", "question_count");
        }
        if (body.material_id) fail(422, "material_not_supported", "Materials are not available in demo mode.", "material_id");
        const focus = body.recommendation_id ? conceptFromRecommendationId(body.recommendation_id) : null;
        const question_ids = selectQuestions({
          topicId: body.topic_id,
          count: body.question_count,
          difficulty: body.difficulty,
          focusConceptId: focus,
        });
        const hasPriorDiagnostic = Object.values(db.assessments).some(
          (x) => x.topic_id === body.topic_id && x.mode === "diagnostic" && !x.reassessment_id,
        );
        const a: MockAssessment = {
          id: this.store.nextId(db, "asm"),
          topic_id: body.topic_id,
          mode: body.mode,
          difficulty: body.difficulty,
          question_ids,
          answers: [],
          status: "in_progress",
          created_at: this.nowIso(),
          completed_at: null,
          recommendation_id: body.recommendation_id,
          phase: body.mode === "diagnostic" ? (hasPriorDiagnostic ? "post_test" : "pre_test") : null,
        };
        db.assessments[a.id] = a;
        return toSession(a);
      }),
    );
  }

  getAssessment(id: ID): Promise<AssessmentSession> {
    return this.delay(() => toSession(this.getAssessmentOr404(this.store.read(), id)));
  }

  async submitAnswer(assessmentId: ID, body: AnswerRequest): Promise<AnswerResponse> {
    const dropBefore = this.simulateFailures() && this.random() < 0.15;
    const dropAfter = !dropBefore && this.simulateFailures() && this.random() < 0.15;
    if (dropBefore) {
      await this.delay(() => null);
      throw networkError("Simulated network failure (demo setting). Nothing was recorded — retrying is safe.");
    }
    const response = await this.delay(() =>
      this.store.update((db): AnswerResponse => {
        const a = this.getAssessmentOr404(db, assessmentId);
        if (a.status === "completed") fail(409, "assessment_completed", "This assessment is already complete; answers are locked.");
        if (!a.question_ids.includes(body.question_id)) fail(422, "unknown_question", "This question is not part of the assessment.", "question_id");
        if (typeof body.confidence !== "number" || !Number.isInteger(body.confidence) || body.confidence < 0 || body.confidence > 100) {
          fail(422, "invalid_confidence", "Confidence must be a whole number from 0 to 100.", "confidence");
        }
        const q = getQuestion(body.question_id);
        const answer = typeof body.answer === "string" ? body.answer : "";
        if (!answer.trim()) fail(422, "empty_answer", "Please provide an answer.", "answer");
        if (q.kind === "mcq" && !q.options?.some((o) => o.id === answer)) fail(422, "invalid_option", "Choose one of the options.", "answer");

        const existing = a.answers.find((x) => x.question_id === body.question_id);
        const feedbackFor = (correct: boolean | null) =>
          a.mode === "practice" ? { correct, explanation: q.explanation, expected_answer: q.expected_answer } : undefined;
        if (existing) {
          if (existing.answer === answer && existing.confidence === body.confidence) {
            // Duplicate identical request (e.g. retry after a lost response): safe, no new record.
            return { recorded: true, session: toSession(a), feedback: feedbackFor(existing.correct) };
          }
          fail(409, "answer_conflict", "A different answer to this question has already been recorded.");
        }
        const session = toSession(a);
        if (session.current_question?.id !== body.question_id) {
          fail(409, "not_current_question", "Please answer the current question first.");
        }
        const correct = grade(q, answer);
        a.answers.push({ question_id: q.id, answer, confidence: body.confidence, correct, answered_at: this.nowIso() });
        return { recorded: true, session: toSession(a), feedback: feedbackFor(correct) };
      }),
    );
    if (dropAfter) throw networkError("Simulated lost response (demo setting). The answer may have been recorded — retrying is safe.");
    return response;
  }

  completeAssessment(id: ID): Promise<AssessmentResult> {
    return this.delay(() =>
      this.store.update((db) => {
        const a = this.getAssessmentOr404(db, id);
        if (a.status === "completed") return buildResult(a, this.dueDateFor(db, a));
        if (a.answers.length < a.question_ids.length) {
          fail(409, "assessment_incomplete", `Answer all questions before finishing (${a.answers.length} of ${a.question_ids.length} answered).`);
        }
        a.status = "completed";
        a.completed_at = this.nowIso();

        let dueAt: string | null = null;
        if (a.reassessment_id) {
          const r = db.reassessments[a.reassessment_id];
          if (r) r.completed = true;
        } else if (a.mode === "diagnostic") {
          dueAt = new Date(this.now().getTime() + REASSESSMENT_DELAY_DAYS * DAY).toISOString();
          // One open follow-up per topic: the newest diagnostic supersedes earlier ones.
          for (const r of Object.values(db.reassessments)) {
            if (r.topic_id === a.topic_id && !r.completed && !r.assessment_id) delete db.reassessments[r.id];
          }
          const r: MockReassessment = {
            id: this.store.nextId(db, "rea"),
            topic_id: a.topic_id,
            due_at: dueAt,
            completed: false,
            source_assessment_id: a.id,
          };
          db.reassessments[r.id] = r;
        }
        return buildResult(a, dueAt);
      }),
    );
  }

  getResults(id: ID): Promise<AssessmentResult> {
    return this.delay(() => {
      const db = this.store.read();
      const a = this.getAssessmentOr404(db, id);
      if (a.status !== "completed") fail(409, "assessment_not_completed", "Results are available after the assessment is finished.");
      return buildResult(a, this.dueDateFor(db, a));
    });
  }

  getDashboard(): Promise<Dashboard> {
    return this.delay(() => {
      const db = this.store.read();
      const all = Object.values(db.assessments).sort((x, y) => y.created_at.localeCompare(x.created_at));
      const completed = all.filter((a) => a.status === "completed");
      const answers = completed.flatMap((a) => a.answers);
      const s = allScored(answers);
      const latest = completed[0];
      const recommendations = latest ? buildRecommendations(latest.topic_id, latest.answers) : [];
      const topic_breakdown = TOPICS.map((t) => ({
        topic_id: t.id,
        topic_name: t.name,
        dimensions: dimensionMetrics(completed.filter((a) => a.topic_id === t.id).flatMap((a) => a.answers)),
      })).filter((t) => t.dimensions.some((d) => d.sample_count > 0));
      return {
        accuracy: s.accuracy,
        mean_confidence: s.mean_confidence,
        calibration_gap_pp: s.calibration_gap_pp,
        scored_count: s.scored_count,
        dimensions: dimensionMetrics(answers),
        recent_assessments: all.slice(0, 5).map(toHistoryEntry),
        recommendations,
        upcoming_reassessments: Object.values(db.reassessments)
          .filter((r) => !r.completed)
          .sort((x, y) => x.due_at.localeCompare(y.due_at))
          .map((r) => this.toReassessment(r)),
        topic_breakdown,
      };
    });
  }

  getKnowledgeMap(topicId?: ID): Promise<KnowledgeMap> {
    return this.delay(() => {
      const db = this.store.read();
      if (topicId && !TOPICS.some((t) => t.id === topicId)) fail(404, "topic_not_found", "This topic does not exist.");
      const answers = Object.values(db.assessments)
        .filter((a) => a.status === "completed")
        .flatMap((a) => a.answers);
      const stats = conceptStats(answers);
      const concepts = topicId ? CONCEPTS.filter((c) => c.topic_ids.includes(topicId)) : CONCEPTS;
      const ids = new Set(concepts.map((c) => c.id));
      return {
        nodes: concepts.map((c) => ({ id: c.id, label: c.label, ...stats.get(c.id)! })),
        edges: CONCEPT_EDGES.filter((e) => ids.has(e.source) && ids.has(e.target)),
      };
    });
  }

  listAssessments(query: HistoryQuery = {}): Promise<HistoryEntry[]> {
    return this.delay(() =>
      Object.values(this.store.read().assessments)
        .filter((a) => (!query.topic_id || a.topic_id === query.topic_id) && (!query.mode || a.mode === query.mode) && (!query.status || a.status === query.status))
        .sort((x, y) => y.created_at.localeCompare(x.created_at))
        .map(toHistoryEntry),
    );
  }

  listReassessments(): Promise<Reassessment[]> {
    return this.delay(() =>
      Object.values(this.store.read().reassessments)
        .sort((x, y) => x.due_at.localeCompare(y.due_at))
        .map((r) => this.toReassessment(r)),
    );
  }

  startReassessment(id: ID): Promise<AssessmentSession> {
    return this.delay(() =>
      this.store.update((db) => {
        const r = db.reassessments[id];
        if (!r) fail(404, "reassessment_not_found", "This follow-up does not exist.");
        const status = this.reassessmentStatus(r);
        if (r.assessment_id && db.assessments[r.assessment_id]?.status === "in_progress") {
          return toSession(db.assessments[r.assessment_id]); // idempotent resume
        }
        if (status === "completed") fail(409, "reassessment_completed", "This follow-up has already been completed.");
        if (status === "upcoming") fail(409, "reassessment_not_due", "This follow-up is not due yet.");
        const a: MockAssessment = {
          id: this.store.nextId(db, "asm"),
          topic_id: r.topic_id,
          mode: "diagnostic",
          difficulty: "intermediate",
          question_ids: selectQuestions({ topicId: r.topic_id, count: 5, difficulty: "intermediate", retention: true }),
          answers: [],
          status: "in_progress",
          created_at: this.nowIso(),
          completed_at: null,
          reassessment_id: r.id,
          phase: "delayed",
        };
        db.assessments[a.id] = a;
        r.assessment_id = a.id;
        return toSession(a);
      }),
    );
  }

  // ───────────────────────── Demo controls (mock only) ─────────────────────────

  /** Clear all demo progress. */
  resetDemoData(): void {
    this.store.reset();
  }

  /** Make every upcoming follow-up due now, to demonstrate delayed reassessment. */
  makeReassessmentsDue(): number {
    return this.store.update((db) => {
      let changed = 0;
      for (const r of Object.values(db.reassessments)) {
        if (!r.completed && new Date(r.due_at).getTime() > this.now().getTime()) {
          r.due_at = new Date(this.now().getTime() - 60_000).toISOString();
          changed += 1;
        }
      }
      return changed;
    });
  }

  /**
   * Load a labelled sample history (fixed fixture answers, past dates):
   * binary-search pre-test → targeted practice → post-test, a due follow-up,
   * and a stacks pre-test. Replaces existing demo data.
   */
  loadSampleHistory(): void {
    const now = this.now().getTime();
    const at = (daysAgo: number, minutes = 0) => new Date(now - daysAgo * DAY + minutes * 60_000).toISOString();
    const db: MockDb = { version: 1, seq: 0, assessments: {}, reassessments: {} };
    const make = (
      topicId: ID,
      mode: MockAssessment["mode"],
      daysAgo: number,
      phase: MockAssessment["phase"],
      answers: [ID, string, number][],
      recommendationId?: ID,
    ) => {
      db.seq += 1;
      const id = `asm_${String(db.seq).padStart(4, "0")}`;
      const a: MockAssessment = {
        id,
        topic_id: topicId,
        mode,
        difficulty: "intermediate",
        question_ids: answers.map(([q]) => q),
        answers: answers.map(([qid, ans, confidence], i) => ({
          question_id: qid,
          answer: ans,
          confidence,
          correct: grade(getQuestion(qid), ans),
          answered_at: at(daysAgo, i + 1),
        })),
        status: "completed",
        created_at: at(daysAgo),
        completed_at: at(daysAgo, answers.length + 2),
        recommendation_id: recommendationId,
        phase,
      };
      db.assessments[id] = a;
      return a;
    };
    // Pre-test: strong recall, weaker transfer, high confidence throughout.
    make("dsa-binary-search", "diagnostic", 21, "pre_test", [
      ["q-bs-01", "a", 90],
      ["q-bs-02", "a", 85],
      ["q-bs-03", "d", 80],
      ["q-bs-04", "8", 85],
      ["q-bs-05", "a", 75],
      ["q-bs-06", "lo, hi = 0, len(arr)\nwhile lo < hi:\n    mid = (lo + hi) // 2\n    if arr[mid] < x:\n        lo = mid + 1\n    else:\n        hi = mid\nreturn lo", 70],
      ["q-bs-07", "a", 80],
      ["q-bs-08", "c", 85],
    ]);
    make(
      "dsa-binary-search",
      "practice",
      19,
      null,
      [
        ["q-bs-07", "b", 55],
        ["q-bs-08", "a", 60],
        ["q-bs-03", "a", 65],
        ["q-bs-01", "a", 90],
      ],
      "rec_bs-answer-space",
    );
    const post = make("dsa-binary-search", "diagnostic", 14, "post_test", [
      ["q-bs-01", "a", 90],
      ["q-bs-02", "a", 85],
      ["q-bs-03", "a", 75],
      ["q-bs-04", "8", 85],
      ["q-bs-05", "c", 70],
      ["q-bs-07", "b", 70],
      ["q-bs-08", "a", 75],
    ]);
    const stacks = make("dsa-stacks", "diagnostic", 4, "pre_test", [
      ["q-st-01", "a", 95],
      ["q-st-02", "3", 80],
      ["q-st-03", "a", 85],
      ["q-st-05", "b", 70],
      ["q-st-06", "a", 60],
    ]);
    db.seq += 1;
    db.reassessments[`rea_${String(db.seq).padStart(4, "0")}`] = {
      id: `rea_${String(db.seq).padStart(4, "0")}`,
      topic_id: "dsa-binary-search",
      due_at: new Date(new Date(post.completed_at!).getTime() + REASSESSMENT_DELAY_DAYS * DAY).toISOString(),
      completed: false,
      source_assessment_id: post.id,
    };
    db.seq += 1;
    db.reassessments[`rea_${String(db.seq).padStart(4, "0")}`] = {
      id: `rea_${String(db.seq).padStart(4, "0")}`,
      topic_id: "dsa-stacks",
      due_at: new Date(new Date(stacks.completed_at!).getTime() + REASSESSMENT_DELAY_DAYS * DAY).toISOString(),
      completed: false,
      source_assessment_id: stacks.id,
    };
    this.store.write(db);
  }

  hasAnyData(): boolean {
    return Object.keys(this.store.read().assessments).length > 0;
  }
}
