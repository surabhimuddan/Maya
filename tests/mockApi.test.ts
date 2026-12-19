import { describe, expect, it } from "vitest";
import { QUESTIONS } from "../src/mocks/fixtures";
import { ApiRequestError } from "../src/services/errors";
import { makeMockApi } from "./helpers";

const key = (qid: string) => QUESTIONS.find((q) => q.id === qid)!;
const correctAnswer = (qid: string) => {
  const q = key(qid);
  return typeof q.answer === "string" ? q.answer : Array.isArray(q.answer) ? q.answer[0] : "some code";
};

async function expectApiError(p: Promise<unknown>, status: number, code?: string) {
  const err = await p.then(() => null, (e: unknown) => e);
  expect(err).toBeInstanceOf(ApiRequestError);
  expect((err as ApiRequestError).status).toBe(status);
  if (code) expect((err as ApiRequestError).code).toBe(code);
}

describe("mock adapter", () => {
  it("never exposes answer keys or explanations in student-visible questions", async () => {
    const api = makeMockApi();
    const s = await api.createAssessment({ topic_id: "dsa-binary-search", mode: "diagnostic", difficulty: "intermediate", question_count: 8 });
    const q = s.current_question!;
    expect(Object.keys(q).sort()).toEqual(expect.arrayContaining(["id", "kind", "prompt"]));
    for (const forbidden of ["answer", "expected_answer", "explanation", "concept_id", "misconception_by_option"]) {
      expect(q).not.toHaveProperty(forbidden);
    }
  });

  it("omits the dimension on disguise questions", async () => {
    const api = makeMockApi();
    const s = await api.createAssessment({ topic_id: "dsa-binary-search", mode: "diagnostic", difficulty: "intermediate", question_count: 8 });
    let session = s;
    const seen: { id: string; dimension?: string }[] = [];
    while (session.current_question) {
      const q = session.current_question;
      seen.push({ id: q.id, dimension: q.dimension });
      session = (await api.submitAnswer(s.id, { question_id: q.id, answer: correctAnswer(q.id), confidence: 70 })).session;
    }
    for (const item of seen) {
      if (key(item.id).disguised) expect(item.dimension).toBeUndefined();
      else expect(item.dimension).toBe(key(item.id).dimension);
    }
  });

  it("returns no feedback in diagnostic mode and feedback in practice mode", async () => {
    const api = makeMockApi();
    const d = await api.createAssessment({ topic_id: "dsa-stacks", mode: "diagnostic", difficulty: "beginner", question_count: 4 });
    const r1 = await api.submitAnswer(d.id, { question_id: d.current_question!.id, answer: "a", confidence: 60 });
    expect(r1.feedback).toBeUndefined();
    const p = await api.createAssessment({ topic_id: "dsa-stacks", mode: "practice", difficulty: "beginner", question_count: 4 });
    const r2 = await api.submitAnswer(p.id, { question_id: p.current_question!.id, answer: "a", confidence: 60 });
    expect(r2.feedback).toBeDefined();
    expect(r2.feedback!.explanation.length).toBeGreaterThan(0);
  });

  it("treats identical duplicate submissions as safe and rejects conflicting ones", async () => {
    const api = makeMockApi();
    const s = await api.createAssessment({ topic_id: "dsa-stacks", mode: "diagnostic", difficulty: "beginner", question_count: 4 });
    const req = { question_id: s.current_question!.id, answer: "a", confidence: 55 };
    const first = await api.submitAnswer(s.id, req);
    const again = await api.submitAnswer(s.id, req);
    expect(again.recorded).toBe(true);
    expect(again.session.answered_count).toBe(first.session.answered_count);
    await expectApiError(api.submitAnswer(s.id, { ...req, confidence: 90 }), 409, "answer_conflict");
  });

  it("validates confidence and answers", async () => {
    const api = makeMockApi();
    const s = await api.createAssessment({ topic_id: "dsa-stacks", mode: "diagnostic", difficulty: "beginner", question_count: 4 });
    const qid = s.current_question!.id;
    await expectApiError(api.submitAnswer(s.id, { question_id: qid, answer: "a", confidence: 101 }), 422, "invalid_confidence");
    await expectApiError(api.submitAnswer(s.id, { question_id: qid, answer: " ", confidence: 50 }), 422, "empty_answer");
    await expectApiError(api.submitAnswer("nope", { question_id: qid, answer: "a", confidence: 50 }), 404);
  });

  it("requires every answer before completion and calculates consistent metrics", async () => {
    const api = makeMockApi();
    const s = await api.createAssessment({ topic_id: "dsa-binary-search", mode: "diagnostic", difficulty: "intermediate", question_count: 8 });
    await expectApiError(api.completeAssessment(s.id), 409, "assessment_incomplete");
    await expectApiError(api.getResults(s.id), 409, "assessment_not_completed");

    // Recall correct, transfer wrong, code unscored; varied confidence.
    const plan: Record<string, [string, number]> = {
      "q-bs-01": ["a", 90], "q-bs-02": ["a", 80], "q-bs-03": ["d", 85], "q-bs-04": ["8", 70],
      "q-bs-05": ["a", 75], "q-bs-06": ["def f(): pass", 60], "q-bs-07": ["a", 80], "q-bs-08": ["c", 90],
    };
    let session = s;
    while (session.current_question) {
      const [answer, confidence] = plan[session.current_question.id];
      session = (await api.submitAnswer(s.id, { question_id: session.current_question.id, answer, confidence })).session;
    }
    const r = await api.completeAssessment(s.id);
    expect(r.scored_count).toBe(7); // code answer excluded
    expect(r.accuracy).toBeCloseTo((4 / 7) * 100, 0);
    expect(r.mean_confidence).toBeCloseTo(570 / 7, 0);
    expect(r.calibration_gap_pp).toBeCloseTo(570 / 7 - 400 / 7, 0);
    expect(r.transfer_gap_pp).toBe(100);
    expect(r.brier_score).toBeGreaterThan(0);
    expect(r.brier_score).toBeLessThan(1);
    expect(r.dimensions.find((d) => d.dimension === "retention")).toMatchObject({ accuracy: null, sample_count: 0 });
    expect(r.evidence.find((e) => e.question_id === "q-bs-06")!.correct).toBeNull();
    expect(r.misconceptions.map((m) => m.id)).toEqual(expect.arrayContaining(["mc-bs-midpoint-reuse", "mc-bs-answer-space"]));
    expect(r.recommendations[0].concept_id).toBe("bs-answer-space");
    expect(r.reassessment_due_at).not.toBeNull();

    // Same numbers everywhere: results endpoint, history and dashboard.
    expect(await api.getResults(s.id)).toEqual(r);
    const [h] = await api.listAssessments();
    expect(h).toMatchObject({ accuracy: r.accuracy, mean_confidence: r.mean_confidence, scored_count: 7, phase: "pre_test" });
    const dash = await api.getDashboard();
    expect(dash).toMatchObject({ accuracy: r.accuracy, mean_confidence: r.mean_confidence, scored_count: 7 });
  });

  it("runs a delayed reassessment with retention questions only when due", async () => {
    let now = new Date("2026-01-01T10:00:00Z");
    const api = makeMockApi({ now: () => now });
    const s = await api.createAssessment({ topic_id: "dsa-recursion", mode: "diagnostic", difficulty: "beginner", question_count: 4 });
    let session = s;
    while (session.current_question) {
      session = (await api.submitAnswer(s.id, { question_id: session.current_question.id, answer: correctAnswer(session.current_question.id), confidence: 80 })).session;
    }
    await api.completeAssessment(s.id);
    const [re] = await api.listReassessments();
    expect(re.status).toBe("upcoming");
    await expectApiError(api.startReassessment(re.id), 409, "reassessment_not_due");
    now = new Date("2026-01-09T10:00:00Z");
    expect((await api.listReassessments())[0].status).toBe("due");
    const delayed = await api.startReassessment(re.id);
    expect(delayed.current_question!.id).toMatch(/-r\d$/);
    let ds = delayed;
    while (ds.current_question) {
      ds = (await api.submitAnswer(delayed.id, { question_id: ds.current_question.id, answer: correctAnswer(ds.current_question.id), confidence: 70 })).session;
    }
    const r = await api.completeAssessment(delayed.id);
    expect(r.dimensions.find((d) => d.dimension === "retention")!.sample_count).toBeGreaterThan(0);
    expect((await api.listReassessments())[0].status).toBe("completed");
    expect((await api.listAssessments({ topic_id: "dsa-recursion" }))[0].phase).toBe("delayed");
  });

  it("never fakes a material upload", async () => {
    const api = makeMockApi();
    expect(api.capabilities.materialUpload).toBe(false);
    await expectApiError(api.uploadMaterial(), 501);
  });

  it("returns null metrics (not zero) with no data", async () => {
    const dash = await makeMockApi().getDashboard();
    expect(dash).toMatchObject({ accuracy: null, mean_confidence: null, calibration_gap_pp: null, scored_count: 0, recent_assessments: [] });
  });
});
