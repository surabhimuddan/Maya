# V1 API
 Shared v1 API contract (proposed)

Base URL is configured through `VITE_API_BASE_URL` (local default `http://localhost:8000/api/v1`). For mock mode, `VITE_USE_MOCKS=true`. Add an `.env.example` showing safe placeholder values. Use one typed service interface for both mock and HTTP calls, selected by configuration. Production must not silently switch to fake success responses on errors.

**General conventions:** JSON, except multipart file upload. IDs are opaque strings. Date-time strings are ISO 8601 UTC. Confidence and accuracy are numbers from 0–100; calibration gap is signed percentage points. Missing metrics are `null`, not zero. An authenticated real API uses a bearer access token; never expose privileged server keys. Public frontend Supabase URL/anon or publishable key may be configured only when needed with server-enforced policies. Endpoint paths below are relative to the base URL.

| Method and endpoint | Purpose |
|---|---|
| GET /health | Backend readiness |
| GET /topics | Topics and supported concepts |
| POST /materials | Upload learning material (multipart field file, optional topic_id) |
| POST /assessments | Create a diagnostic or practice assessment |
| GET /assessments/{id} | Current student-visible assessment state |
| POST /assessments/{id}/answers | Submit a student's answer with pre-feedback confidence |
| POST /assessments/{id}/complete | Explicitly finalise assessment |
| GET /assessments/{id}/results | Fetch completed results and recommendations |
| GET /dashboard | Summary of this student's learning |
| GET /knowledge-map?topic_id=... | Concept graph and student-specific evidence |
| GET /assessments | Assessment history (query filters optional) |
| GET /reassessments | List upcoming/due/completed follow-ups |
| POST /reassessments/{id}/start | Start due reassessment; returns an assessment session |

### TypeScript contract

Implement these types in one file, e.g. `src/types/api.ts`. The backend will use matching JSON fields.

```ts
type ID = string;
type Mode = "diagnostic" | "practice";
type Difficulty = "beginner" | "intermediate" | "advanced";
type Dimension = "recall" | "comprehension" | "application" | "transfer" | "retention";
type QuestionKind = "mcq" | "text" | "code";
type AssessmentStatus = "in_progress" | "completed";
type ConceptStatus = "unassessed" | "needs_practice" | "developing" | "demonstrated";

interface Topic {
  id: ID;
  subject: string;
  name: string;
  description: string;
}
interface Material {
  id: ID;
  filename: string;
  status: "processing" | "ready" | "failed";
}
interface AssessmentCreate {
  topic_id: ID;
  mode: Mode;
  difficulty: Difficulty;
  question_count: number;
  material_id?: ID;
  recommendation_id?: ID;
}
interface Question {
  id: ID;
  kind: QuestionKind;
  prompt: string;
  options?: { id: ID; text: string }[];
  code_snippet?: string;
  language?: string;
  dimension?: Dimension; // Omitted when it would reveal the tested concept
}
interface AssessmentSession {
  id: ID;
  topic_id: ID;
  mode: Mode;
  status: AssessmentStatus;
  total_questions: number;
  answered_count: number;
  current_question: Question | null;
  created_at: string;
}
interface AnswerRequest {
  question_id: ID;
  answer: string; // Option ID for MCQ, plain text otherwise
  confidence: number; // 0–100, locked before feedback
}
interface PracticeFeedback {
  correct: boolean | null;
  explanation: string;
  expected_answer?: string;
}
interface AnswerResponse {
  recorded: boolean;
  session: AssessmentSession;
  feedback?: PracticeFeedback; // Practice mode only
}
interface DimensionMetric {
  dimension: Dimension;
  accuracy: number | null;
  mean_confidence: number | null;
  sample_count: number;
}
interface Evidence {
  question_id: ID;
  prompt: string;
  submitted_answer: string;
  confidence: number;
  correct: boolean | null;
  explanation: string;
}
interface Misconception {
  id: ID;
  concept_id: ID;
  title: string;
  explanation: string;
  evidence_question_ids: ID[];
}
interface Recommendation {
  id: ID;
  concept_id: ID;
  title: string;
  description: string;
  topic_id: ID;
}
interface AssessmentResult {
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
interface ConceptNode {
  id: ID;
  label: string;
  status: ConceptStatus;
  accuracy: number | null;
  sample_count: number;
}
interface KnowledgeMap {
  nodes: ConceptNode[];
  edges: { source: ID; target: ID }[];
}
interface HistoryEntry {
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
}
interface Reassessment {
  id: ID;
  topic_id: ID;
  topic_name: string;
  due_at: string;
  status: "upcoming" | "due" | "completed";
  source_assessment_id: ID;
}
interface Dashboard {
  accuracy: number | null;
  mean_confidence: number | null;
  calibration_gap_pp: number | null;
  scored_count: number;
  dimensions: DimensionMetric[];
  recent_assessments: HistoryEntry[];
  recommendations: Recommendation[];
  upcoming_reassessments: Reassessment[];
}
interface ApiError {
  error: { code: string; message: string; field?: string };
}
```

### Request/response mapping and implementation rules

- GET /topics returns `Topic[]`. POST /materials returns `Material`; GET /materials/{id} may be used to poll processing, if implemented. Until then, disable material-dependent generation while processing.
- POST /assessments returns `AssessmentSession`. Do not expose answer keys in student-visible questions.
- GET /assessments/{id} returns the latest `AssessmentSession` including current question or null. It must support resuming.
- POST /assessments/{id}/answers accepts `AnswerRequest` and returns `AnswerResponse`. An accepted answer must be unique per session/question. Duplicate identical requests should be safe; conflicting submissions should return an explicit conflict. Backend handles ownership and validation.
- POST /assessments/{id}/complete returns `AssessmentResult`. Require all questions to be accepted before finalising in MVP. GET /assessments/{id}/results returns the same type after completion. If evaluations are pending, show a pending state based on the actual API response; do not invent a score.
- GET /dashboard returns `Dashboard`. GET /knowledge-map returns `KnowledgeMap`. GET /assessments returns `HistoryEntry[]`. GET /reassessments returns `Reassessment[]`. Starting a reassessment returns `AssessmentSession`.
- Support network errors, validation errors, unauthorized responses (401), missing resources (404), duplicate/conflicting answers (409) and rate limits (429).
- Do not call the Groq API from React. All AI requests and secret credentials are backend-only.
- Add a concise integration note for endpoints/types that require review. Do not implement imaginary live API functionality.

### Metric meanings — frontend must preserve these semantics

- **Accuracy:** objective correctness across scored answers (percent). Uncertain or ungraded responses are excluded and the count is shown.
- **Mean confidence:** average of pre-feedback confidence over the same scored answers.
- **Calibration gap:** mean confidence minus accuracy, reported in percentage points. Positive/negative differences may suggest over-/under-confidence, with context and evidence.
- **Brier score:** average squared difference between confidence/100 and binary correctness. Range 0–1; lower is better. Only use eligible binary-scored answers.
- **Transfer gap:** recall accuracy minus transfer accuracy in percentage points, only if both exist. Difficulty and sample size may influence the result.
- **Retention:** performance on later equivalent questions. Do not treat an immediate test as retention.
- All metrics are backend-owned. The frontend formats returned values. Mock adapters may calculate example values from fixed fixture answers to keep demo results consistent; clearly label them as mock results.
