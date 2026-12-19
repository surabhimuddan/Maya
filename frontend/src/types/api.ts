/**
 * Illusion — shared v1 API contract (frontend copy).
 *
 * These types mirror the proposed v1 contract in the implementation brief
 * (docs/API_CONTRACT.md is the shared source of truth once agreed with the
 * backend). Field names are the JSON field names the backend will send.
 *
 * Fields marked `PROPOSED v1.1` are NOT part of the agreed v1 contract. They are
 * optional, the UI works without them, and they are listed in
 * docs/FRONTEND_HANDOFF.md §4 for the backend to accept or reject.
 */

export type ID = string;
export type Mode = "diagnostic" | "practice";
export type Difficulty = "beginner" | "intermediate" | "advanced";
export type Dimension = "recall" | "comprehension" | "application" | "transfer" | "retention";
export type QuestionKind = "mcq" | "text" | "code";
export type AssessmentStatus = "in_progress" | "completed";
export type ConceptStatus = "unassessed" | "needs_practice" | "developing" | "demonstrated";

export interface Topic {
  id: ID;
  subject: string;
  name: string;
  description: string;
}

export interface Material {
  id: ID;
  filename: string;
  status: "processing" | "ready" | "failed";
}

export interface AssessmentCreate {
  topic_id: ID;
  mode: Mode;
  difficulty: Difficulty;
  question_count: number;
  material_id?: ID;
  recommendation_id?: ID;
}

export interface Question {
  id: ID;
  kind: QuestionKind;
  prompt: string;
  options?: { id: ID; text: string }[];
  code_snippet?: string;
  language?: string;
  /** Omitted when it would reveal the tested concept (disguise questions). */
  dimension?: Dimension;
}

export interface AssessmentSession {
  id: ID;
  topic_id: ID;
  mode: Mode;
  status: AssessmentStatus;
  total_questions: number;
  answered_count: number;
  current_question: Question | null;
  /** Active practice question difficulty; omitted for fixed diagnostics and demo. */
  practice_difficulty?: Difficulty;
  created_at: string;
}

export interface AnswerRequest {
  question_id: ID;
  /** Option ID for MCQ, plain text otherwise. */
  answer: string;
  /** 0–100, locked before feedback. */
  confidence: number;
}

export interface PracticeFeedback {
  correct: boolean | null;
  explanation: string;
  expected_answer?: string;
}

export interface AnswerResponse {
  recorded: boolean;
  session: AssessmentSession;
  /** Practice mode only. */
  feedback?: PracticeFeedback;
}

export interface DimensionMetric {
  dimension: Dimension;
  accuracy: number | null;
  mean_confidence: number | null;
  sample_count: number;
}

export interface Evidence {
  question_id: ID;
  prompt: string;
  submitted_answer: string;
  confidence: number;
  correct: boolean | null;
  explanation: string;
  /** PROPOSED v1.1 — concept tested; lets the report link a wrong answer to practice. */
  concept_id?: ID;
  /** PROPOSED v1.1 — dimension tested; revealed only after completion. */
  dimension?: Dimension;
}

export interface Misconception {
  id: ID;
  concept_id: ID;
  title: string;
  explanation: string;
  evidence_question_ids: ID[];
}

export interface Recommendation {
  id: ID;
  concept_id: ID;
  title: string;
  description: string;
  topic_id: ID;
}

export interface AssessmentResult {
  assessment_id: ID;
  topic_id: ID;
  accuracy: number | null;
  mean_confidence: number | null;
  calibration_gap_pp: number | null;
  brier_score: number | null;
  transfer_gap_pp: number | null;
  scored_count: number;
  dimensions: DimensionMetric[];
  evidence: Evidence[];
  misconceptions: Misconception[];
  recommendations: Recommendation[];
  reassessment_due_at: string | null;
  completed_at: string;
}

export interface ConceptNode {
  id: ID;
  label: string;
  status: ConceptStatus;
  accuracy: number | null;
  sample_count: number;
}

export interface KnowledgeMap {
  nodes: ConceptNode[];
  edges: { source: ID; target: ID }[];
}

/** PROPOSED v1.1 — study phase used by the evaluation comparison. */
export type StudyPhase = "pre_test" | "post_test" | "delayed";

export interface HistoryEntry {
  id: ID;
  topic_id: ID;
  topic_name: string;
  mode: Mode;
  status: AssessmentStatus;
  created_at: string;
  completed_at: string | null;
  accuracy: number | null;
  mean_confidence: number | null;
  scored_count: number;
  /** PROPOSED v1.1 — set when the backend knows the study phase. */
  phase?: StudyPhase | null;
}

export interface Reassessment {
  id: ID;
  topic_id: ID;
  topic_name: string;
  due_at: string;
  status: "upcoming" | "due" | "completed";
  source_assessment_id: ID;
}

/** PROPOSED v1.1 — per-topic dimension breakdown for the dashboard. */
export interface TopicBreakdown {
  topic_id: ID;
  topic_name: string;
  dimensions: DimensionMetric[];
}

export interface Dashboard {
  accuracy: number | null;
  mean_confidence: number | null;
  calibration_gap_pp: number | null;
  scored_count: number;
  dimensions: DimensionMetric[];
  recent_assessments: HistoryEntry[];
  recommendations: Recommendation[];
  upcoming_reassessments: Reassessment[];
  /** PROPOSED v1.1 */
  topic_breakdown?: TopicBreakdown[];
}

export interface ApiError {
  error: { code: string; message: string; field?: string };
}

/** Query filters for GET /assessments (all optional). */
export interface HistoryQuery {
  topic_id?: ID;
  mode?: Mode;
  status?: AssessmentStatus;
}

export interface HealthStatus {
  status: string;
}

export const DIMENSIONS: Dimension[] = ["recall", "comprehension", "application", "transfer", "retention"];
