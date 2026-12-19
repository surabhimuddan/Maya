import type {
  AnswerRequest,
  AnswerResponse,
  AssessmentCreate,
  AssessmentResult,
  AssessmentSession,
  Dashboard,
  HealthStatus,
  HistoryEntry,
  HistoryQuery,
  ID,
  KnowledgeMap,
  Material,
  Reassessment,
  Topic,
} from "../types/api";

/**
 * One typed interface for every backend call. `HttpIllusionApi` and
 * `MockIllusionApi` both implement it; `services/index.ts` picks one from
 * configuration. Pages never import an adapter directly.
 */
export interface IllusionApi {
  readonly kind: "mock" | "http";
  readonly capabilities: {
    /** POST /materials is available. False in mock mode — uploads are never faked. */
    materialUpload: boolean;
  };

  health(): Promise<HealthStatus>;
  listTopics(): Promise<Topic[]>;
  uploadMaterial(file: File, topicId?: ID, signal?: AbortSignal): Promise<Material>;
  /** Optional endpoint; adapters throw a 404/405 ApiRequestError if unsupported. */
  getMaterial(id: ID): Promise<Material>;
  createAssessment(body: AssessmentCreate, signal?: AbortSignal): Promise<AssessmentSession>;
  getAssessment(id: ID): Promise<AssessmentSession>;
  submitAnswer(assessmentId: ID, body: AnswerRequest): Promise<AnswerResponse>;
  completeAssessment(id: ID): Promise<AssessmentResult>;
  getResults(id: ID): Promise<AssessmentResult>;
  getDashboard(): Promise<Dashboard>;
  getKnowledgeMap(topicId?: ID): Promise<KnowledgeMap>;
  listAssessments(query?: HistoryQuery): Promise<HistoryEntry[]>;
  listReassessments(): Promise<Reassessment[]>;
  startReassessment(id: ID): Promise<AssessmentSession>;
}

/** Supplies the bearer token for real API calls (Supabase session or other). */
export type AccessTokenProvider = () => string | null | Promise<string | null>;
