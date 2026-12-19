import { describe, expect, it } from "vitest";
import { makeMockApi } from "./helpers";

/** Guards the JSON shape the frontend relies on (keys from the v1 contract). */
const sortedKeys = (o: object) => Object.keys(o).sort();

describe("API contract shape (mock adapter output)", () => {
  it("AssessmentSession, AnswerResponse and AssessmentResult keys", async () => {
    const api = makeMockApi();
    const s = await api.createAssessment({ topic_id: "dsa-stacks", mode: "practice", difficulty: "beginner", question_count: 1 });
    expect(sortedKeys(s)).toEqual(["answered_count", "created_at", "current_question", "id", "mode", "status", "topic_id", "total_questions"]);
    expect(new Date(s.created_at).toISOString()).toBe(s.created_at);
    const res = await api.submitAnswer(s.id, { question_id: s.current_question!.id, answer: "a", confidence: 50 });
    expect(sortedKeys(res)).toEqual(["feedback", "recorded", "session"]);
    expect(sortedKeys(res.feedback!)).toEqual(["correct", "expected_answer", "explanation"]);
    const r = await api.completeAssessment(s.id);
    expect(sortedKeys(r)).toEqual([
      "accuracy", "assessment_id", "brier_score", "calibration_gap_pp", "completed_at", "dimensions", "evidence",
      "mean_confidence", "misconceptions", "reassessment_due_at", "recommendations", "scored_count", "topic_id", "transfer_gap_pp",
    ]);
    expect(r.dimensions.map((d) => d.dimension)).toEqual(["recall", "comprehension", "application", "transfer", "retention"]);
    expect(sortedKeys(r.evidence[0])).toEqual(expect.arrayContaining(["confidence", "correct", "explanation", "prompt", "question_id", "submitted_answer"]));
  });

  it("Dashboard, KnowledgeMap, HistoryEntry and Reassessment keys", async () => {
    const api = makeMockApi();
    api.loadSampleHistory();
    const d = await api.getDashboard();
    expect(sortedKeys(d)).toEqual(expect.arrayContaining([
      "accuracy", "calibration_gap_pp", "dimensions", "mean_confidence", "recent_assessments", "recommendations", "scored_count", "upcoming_reassessments",
    ]));
    expect(sortedKeys(d.recommendations[0])).toEqual(["concept_id", "description", "id", "title", "topic_id"]);
    expect(sortedKeys(d.upcoming_reassessments[0])).toEqual(["due_at", "id", "source_assessment_id", "status", "topic_id", "topic_name"]);
    const [h] = await api.listAssessments();
    expect(sortedKeys(h)).toEqual(expect.arrayContaining([
      "accuracy", "completed_at", "created_at", "id", "mean_confidence", "mode", "scored_count", "status", "topic_id", "topic_name",
    ]));
    const m = await api.getKnowledgeMap("dsa-binary-search");
    expect(sortedKeys(m.nodes[0])).toEqual(["accuracy", "id", "label", "sample_count", "status"]);
    expect(sortedKeys(m.edges[0])).toEqual(["source", "target"]);
    const ids = new Set(m.nodes.map((n) => n.id));
    for (const e of m.edges) expect(ids.has(e.source) && ids.has(e.target)).toBe(true);
  });
});
