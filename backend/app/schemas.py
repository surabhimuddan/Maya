from typing import Literal
from pydantic import BaseModel, ConfigDict, Field
ID = str
class Schema(BaseModel):
    model_config = ConfigDict(extra='forbid', strict=True, allow_inf_nan=False)

Mode = Literal["diagnostic", "practice"]
Difficulty = Literal["beginner", "intermediate", "advanced"]
Dimension = Literal["recall", "comprehension", "application", "transfer", "retention"]
QuestionKind = Literal["mcq", "text", "code"]
AssessmentStatus = Literal["in_progress", "completed"]
ConceptStatus = Literal["unassessed", "needs_practice", "developing", "demonstrated"]

class Topic(Schema):
    id: ID
    subject: str
    name: str
    description: str

class Material(Schema):
    id: ID
    filename: str
    status: Literal["processing", "ready", "failed"]

class AssessmentCreate(Schema):
    topic_id: ID
    mode: Mode
    difficulty: Difficulty
    question_count: int = Field(ge=1, le=8)
    material_id: ID | None = None
    recommendation_id: ID | None = None

class Option(Schema):
    id: ID
    text: str

class Question(Schema):
    id: ID
    kind: QuestionKind
    prompt: str
    options: list[Option] | None = None
    code_snippet: str | None = None
    language: str | None = None
    dimension: Dimension | None = None

class AssessmentSession(Schema):
    id: ID
    topic_id: ID
    mode: Mode
    status: AssessmentStatus
    total_questions: int
    answered_count: int
    current_question: Question | None
    practice_difficulty: Difficulty | None = None
    created_at: str

class AnswerRequest(Schema):
    question_id: ID
    answer: str
    confidence: float = Field(ge=0, le=100)

class PracticeFeedback(Schema):
    correct: bool | None
    explanation: str
    expected_answer: str | None = None

class AnswerResponse(Schema):
    recorded: bool
    session: AssessmentSession
    feedback: PracticeFeedback | None = None

class DimensionMetric(Schema):
    dimension: Dimension
    accuracy: float | None
    mean_confidence: float | None
    sample_count: int

class Evidence(Schema):
    question_id: ID
    prompt: str
    submitted_answer: str
    confidence: float = Field(ge=0, le=100)
    correct: bool | None
    explanation: str

class Misconception(Schema):
    id: ID
    concept_id: ID
    title: str
    explanation: str
    evidence_question_ids: list[ID]

class Recommendation(Schema):
    id: ID
    concept_id: ID
    title: str
    description: str
    topic_id: ID

class AssessmentResult(Schema):
    assessment_id: ID
    topic_id: ID
    accuracy: float | None
    mean_confidence: float | None
    calibration_gap_pp: float | None
    brier_score: float | None
    transfer_gap_pp: float | None
    scored_count: int
    dimensions: list[DimensionMetric]
    evidence: list[Evidence]
    misconceptions: list[Misconception]
    recommendations: list[Recommendation]
    reassessment_due_at: str | None
    completed_at: str

class ConceptNode(Schema):
    id: ID
    label: str
    status: ConceptStatus
    accuracy: float | None
    sample_count: int

class Edge(Schema):
    source: ID
    target: ID

class KnowledgeMap(Schema):
    nodes: list[ConceptNode]
    edges: list[Edge]

class HistoryEntry(Schema):
    id: ID
    topic_id: ID
    topic_name: str
    mode: Mode
    status: AssessmentStatus
    created_at: str
    completed_at: str | None
    accuracy: float | None
    mean_confidence: float | None
    scored_count: int

class Reassessment(Schema):
    id: ID
    topic_id: ID
    topic_name: str
    due_at: str
    status: Literal["upcoming", "due", "completed"]
    source_assessment_id: ID

class Dashboard(Schema):
    accuracy: float | None
    mean_confidence: float | None
    calibration_gap_pp: float | None
    scored_count: int
    dimensions: list[DimensionMetric]
    recent_assessments: list[HistoryEntry]
    recommendations: list[Recommendation]
    upcoming_reassessments: list[Reassessment]

