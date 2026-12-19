/**
 * MOCK scoring engine — calculates example metrics from fixture answers so the
 * demo is internally consistent. The real calculations are backend-owned; this
 * module follows the metric definitions in the API contract so mock and real
 * numbers mean the same thing.
 */
import type {
  AssessmentResult,
  AssessmentSession,
  ConceptStatus,
  Difficulty,
  Dimension,
  DimensionMetric,
  Evidence,
  HistoryEntry,
  ID,
  Misconception,
  Question,
  Recommendation,
} from "../types/api";
import { DIMENSIONS } from "../types/api";
import { CONCEPTS, MISCONCEPTIONS, PRACTICE_COPY, QUESTIONS, TOPICS, type MockQuestion } from "./fixtures";
import type { MockAnswer, MockAssessment } from "./mockStore";

const QUESTION_BY_ID = new Map(QUESTIONS.map((q) => [q.id, q]));
const DIFFICULTY_RANK: Record<Difficulty, number> = { beginner: 0, intermediate: 1, advanced: 2 };
const CORE_DIMENSIONS: Dimension[] = ["recall", "comprehension", "application", "transfer"];

export const REASSESSMENT_DELAY_DAYS = 7;

export function getQuestion(id: ID): MockQuestion {
  const q = QUESTION_BY_ID.get(id);
  if (!q) throw new Error(`Unknown mock question ${id}`);
  return q;
}

export function topicName(topicId: ID): string {
  return TOPICS.find((t) => t.id === topicId)?.name ?? topicId;
}

export function recommendationIdFor(conceptId: ID): ID {
  return `rec_${conceptId}`;
}

export function conceptFromRecommendationId(recId: ID): ID | null {
  return recId.startsWith("rec_") ? recId.slice(4) : null;
}

const round1 = (n: number) => Math.round(n * 10) / 10;
const round3 = (n: number) => Math.round(n * 1000) / 1000;

/** Student-visible question: no answer key, explanation or concept. */
export function toPublicQuestion(q: MockQuestion): Question {
  const pub: Question = { id: q.id, kind: q.kind, prompt: q.prompt };
  if (q.options) pub.options = q.options.map((o) => ({ id: o.id, text: o.text }));
  if (q.code_snippet) pub.code_snippet = q.code_snippet;
  if (q.language) pub.language = q.language;
  if (!q.disguised) pub.dimension = q.dimension;
  return pub;
}

export function toSession(a: MockAssessment): AssessmentSession {
  const answered = new Set(a.answers.map((x) => x.question_id));
  const nextId = a.status === "completed" ? undefined : a.question_ids.find((id) => !answered.has(id));
  return {
    id: a.id,
    topic_id: a.topic_id,
    mode: a.mode,
    status: a.status,
    total_questions: a.question_ids.length,
    answered_count: a.answers.length,
    current_question: nextId ? toPublicQuestion(getQuestion(nextId)) : null,
    created_at: a.created_at,
  };
}

export function grade(q: MockQuestion, answer: string): boolean | null {
  if (q.answer === undefined) return null; // code answers: backend-evaluated only
  if (typeof q.answer === "string") return answer === q.answer;
  const normalised = answer.trim().toLowerCase().replace(/[.\s]+$/g, "");
  return q.answer.some((a) => a.toLowerCase() === normalised);
}

/** Spread questions across dimensions, then order recall → transfer. */
export function selectQuestions(params: {
  topicId: ID;
  count: number;
  difficulty: Difficulty;
  focusConceptId?: ID | null;
  retention?: boolean;
}): ID[] {
  const { topicId, count, difficulty, focusConceptId, retention } = params;
  const pool = QUESTIONS.filter((q) => q.topic_id === topicId && Boolean(q.retention_variant) === Boolean(retention));
  const byCloseness = (a: MockQuestion, b: MockQuestion) =>
    Math.abs(DIFFICULTY_RANK[a.difficulty] - DIFFICULTY_RANK[difficulty]) -
      Math.abs(DIFFICULTY_RANK[b.difficulty] - DIFFICULTY_RANK[difficulty]) || a.id.localeCompare(b.id);

  if (retention) return pool.sort((a, b) => a.id.localeCompare(b.id)).slice(0, count).map((q) => q.id);

  const chosen: MockQuestion[] = [];
  if (focusConceptId) {
    chosen.push(...pool.filter((q) => q.concept_id === focusConceptId).sort(byCloseness).slice(0, count));
  }
  const groups = CORE_DIMENSIONS.map((d) => pool.filter((q) => q.dimension === d && !chosen.includes(q)).sort(byCloseness));
  let added = true;
  while (chosen.length < count && added) {
    added = false;
    for (const group of groups) {
      const next = group.shift();
      if (next && chosen.length < count) {
        chosen.push(next);
        added = true;
      }
    }
  }
  const order = (q: MockQuestion) => DIMENSIONS.indexOf(q.dimension);
  return chosen.sort((a, b) => order(a) - order(b) || a.id.localeCompare(b.id)).map((q) => q.id);
}

interface Scored {
  q: MockQuestion;
  a: MockAnswer;
}

function scoredOf(answers: MockAnswer[]): Scored[] {
  return answers.map((a) => ({ q: getQuestion(a.question_id), a })).filter((s) => s.a.correct !== null);
}

export function summarise(scored: Scored[]) {
  if (scored.length === 0) {
    return { accuracy: null, mean_confidence: null, calibration_gap_pp: null, brier_score: null, scored_count: 0 };
  }
  const n = scored.length;
  const acc = (scored.filter((s) => s.a.correct).length / n) * 100;
  const conf = scored.reduce((sum, s) => sum + s.a.confidence, 0) / n;
  const brier = scored.reduce((sum, s) => sum + (s.a.confidence / 100 - (s.a.correct ? 1 : 0)) ** 2, 0) / n;
  return {
    accuracy: round1(acc),
    mean_confidence: round1(conf),
    calibration_gap_pp: round1(conf - acc),
    brier_score: round3(brier),
    scored_count: n,
  };
}

export function dimensionMetrics(answers: MockAnswer[]): DimensionMetric[] {
  const scored = scoredOf(answers);
  return DIMENSIONS.map((dimension) => {
    const s = summarise(scored.filter((x) => x.q.dimension === dimension));
    return { dimension, accuracy: s.accuracy, mean_confidence: s.mean_confidence, sample_count: s.scored_count };
  });
}

function displayAnswer(q: MockQuestion, answer: string): string {
  if (q.kind === "mcq") return q.options?.find((o) => o.id === answer)?.text ?? answer;
  return answer;
}

export function buildRecommendations(topicId: ID, answers: MockAnswer[]): Recommendation[] {
  const wrongByConcept = new Map<ID, number>();
  for (const { q, a } of scoredOf(answers)) {
    if (!a.correct) wrongByConcept.set(q.concept_id, (wrongByConcept.get(q.concept_id) ?? 0) + 1);
  }
  let concepts = [...wrongByConcept.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([c]) => c);
  if (concepts.length === 0) {
    // Nothing incorrect: suggest the most advanced concept of the topic as a stretch.
    const topicConcepts = CONCEPTS.filter((c) => c.topic_ids.includes(topicId) && PRACTICE_COPY[c.id]);
    const last = topicConcepts[topicConcepts.length - 1];
    concepts = last ? [last.id] : [];
  }
  return concepts.slice(0, 3).map((conceptId) => ({
    id: recommendationIdFor(conceptId),
    concept_id: conceptId,
    topic_id: topicId,
    title: PRACTICE_COPY[conceptId]?.title ?? `Practise: ${conceptId}`,
    description: PRACTICE_COPY[conceptId]?.description ?? "Targeted practice questions.",
  }));
}

export function buildResult(a: MockAssessment, reassessmentDueAt: string | null): AssessmentResult {
  const scored = scoredOf(a.answers);
  const s = summarise(scored);
  const dims = dimensionMetrics(a.answers);
  const recall = dims.find((d) => d.dimension === "recall")!;
  const transfer = dims.find((d) => d.dimension === "transfer")!;
  const transferGap = recall.accuracy !== null && transfer.accuracy !== null ? round1(recall.accuracy - transfer.accuracy) : null;

  const evidence: Evidence[] = a.answers.map((ans) => {
    const q = getQuestion(ans.question_id);
    return {
      question_id: q.id,
      prompt: q.prompt,
      submitted_answer: displayAnswer(q, ans.answer),
      confidence: ans.confidence,
      correct: ans.correct,
      explanation: ans.correct === true ? q.explanation : `${q.explanation} Expected: ${q.expected_answer}`,
      concept_id: q.concept_id,
      dimension: q.dimension,
    };
  });

  const misconceptionEvidence = new Map<ID, ID[]>();
  for (const { q, a: ans } of scored) {
    if (ans.correct) continue;
    const mcId = q.misconception_by_option?.[ans.answer];
    if (mcId) misconceptionEvidence.set(mcId, [...(misconceptionEvidence.get(mcId) ?? []), q.id]);
  }
  const misconceptions: Misconception[] = [...misconceptionEvidence.entries()].map(([id, qIds]) => {
    const mc = MISCONCEPTIONS.find((m) => m.id === id)!;
    return { id: mc.id, concept_id: mc.concept_id, title: mc.title, explanation: mc.explanation, evidence_question_ids: qIds };
  });

  return {
    assessment_id: a.id,
    topic_id: a.topic_id,
    accuracy: s.accuracy,
    mean_confidence: s.mean_confidence,
    calibration_gap_pp: s.calibration_gap_pp,
    brier_score: s.brier_score,
    transfer_gap_pp: transferGap,
    scored_count: s.scored_count,
    dimensions: dims,
    evidence,
    misconceptions,
    recommendations: buildRecommendations(a.topic_id, a.answers),
    reassessment_due_at: reassessmentDueAt,
    completed_at: a.completed_at ?? new Date().toISOString(),
  };
}

export function toHistoryEntry(a: MockAssessment): HistoryEntry {
  const s = summarise(scoredOf(a.status === "completed" ? a.answers : []));
  return {
    id: a.id,
    topic_id: a.topic_id,
    topic_name: topicName(a.topic_id),
    mode: a.mode,
    status: a.status,
    created_at: a.created_at,
    completed_at: a.completed_at,
    accuracy: s.accuracy,
    mean_confidence: s.mean_confidence,
    scored_count: s.scored_count,
    phase: a.phase,
  };
}

export function conceptStats(answers: MockAnswer[]): Map<ID, { accuracy: number | null; sample_count: number; status: ConceptStatus }> {
  const scored = scoredOf(answers);
  const out = new Map<ID, { accuracy: number | null; sample_count: number; status: ConceptStatus }>();
  for (const c of CONCEPTS) {
    const s = summarise(scored.filter((x) => x.q.concept_id === c.id));
    let status: ConceptStatus = "unassessed";
    if (s.scored_count > 0 && s.accuracy !== null) {
      status = s.accuracy >= 80 ? "demonstrated" : s.accuracy >= 50 ? "developing" : "needs_practice";
    }
    out.set(c.id, { accuracy: s.accuracy, sample_count: s.scored_count, status });
  }
  return out;
}

export function allScored(answers: MockAnswer[]) {
  return summarise(scoredOf(answers));
}
