import { config } from "../config";
import type {
  AnswerRequest,
  AnswerResponse,
  ApiError,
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
import { ApiRequestError, networkError } from "./errors";
import type { AccessTokenProvider, IllusionApi } from "./types";

type FetchLike = typeof fetch;

interface HttpOptions {
  baseUrl?: string;
  fetchImpl?: FetchLike;
  getAccessToken?: AccessTokenProvider;
  timeoutMs?: number;
  /** Called on any 401 so the app can clear its session and show sign-in. */
  onUnauthorized?: () => void;
}

interface RequestOptions {
  method?: "GET" | "POST";
  json?: unknown;
  form?: FormData;
  query?: Record<string, string | undefined>;
  signal?: AbortSignal;
}

function isApiErrorBody(value: unknown): value is ApiError {
  return (
    typeof value === "object" &&
    value !== null &&
    "error" in value &&
    typeof (value as ApiError).error?.code === "string" &&
    typeof (value as ApiError).error?.message === "string"
  );
}

/**
 * Real backend adapter. Paths are relative to VITE_API_BASE_URL and follow
 * the v1 contract exactly. Errors are never converted into success values.
 */
export class HttpIllusionApi implements IllusionApi {
  readonly kind = "http" as const;
  readonly capabilities = { materialUpload: false };

  private readonly baseUrl: string;
  private readonly fetchImpl: FetchLike;
  private readonly timeoutMs: number;
  private getAccessToken: AccessTokenProvider;
  private onUnauthorized?: () => void;

  constructor(options: HttpOptions = {}) {
    this.baseUrl = (options.baseUrl ?? config.apiBaseUrl).replace(/\/+$/, "");
    this.fetchImpl = options.fetchImpl ?? ((...args) => fetch(...args));
    this.timeoutMs = options.timeoutMs ?? config.requestTimeoutMs;
    this.getAccessToken = options.getAccessToken ?? (() => null);
    this.onUnauthorized = options.onUnauthorized;
  }

  /** Auth extension point: the auth layer registers its token source here. */
  setAccessTokenProvider(provider: AccessTokenProvider): void {
    this.getAccessToken = provider;
  }

  setUnauthorizedHandler(handler: () => void): void {
    this.onUnauthorized = handler;
  }

  private async request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const url = new URL(this.baseUrl + path);
    for (const [key, value] of Object.entries(options.query ?? {})) {
      if (value !== undefined && value !== "") url.searchParams.set(key, value);
    }

    const headers: Record<string, string> = { Accept: "application/json" };
    let body: BodyInit | undefined;
    if (options.json !== undefined) {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(options.json);
    } else if (options.form) {
      body = options.form; // browser sets the multipart boundary
    }

    const token = await this.getAccessToken();
    if (token) headers.Authorization = `Bearer ${token}`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort("timeout"), this.timeoutMs);
    const onAbort = () => controller.abort(options.signal?.reason);
    options.signal?.addEventListener("abort", onAbort);

    let response: Response;
    try {
      response = await this.fetchImpl(url.toString(), {
        method: options.method ?? "GET",
        headers,
        body,
        signal: controller.signal,
      });
    } catch {
      if (options.signal?.aborted) {
        throw new ApiRequestError(0, { code: "aborted", message: "The request was cancelled." });
      }
      if (controller.signal.aborted) {
        throw networkError("The server took too long to respond. Your answer may or may not have been saved — retrying is safe.");
      }
      throw networkError();
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", onAbort);
    }

    const text = await response.text();
    let parsed: unknown = undefined;
    if (text) {
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = undefined;
      }
    }

    if (!response.ok) {
      if (response.status === 401) this.onUnauthorized?.();
      const retryAfterHeader = response.headers.get("Retry-After");
      const retryAfter = retryAfterHeader && /^\d+$/.test(retryAfterHeader) ? Number(retryAfterHeader) : undefined;
      if (isApiErrorBody(parsed)) throw new ApiRequestError(response.status, parsed.error, retryAfter);
      throw new ApiRequestError(
        response.status,
        { code: `http_${response.status}`, message: response.statusText || `Request failed with status ${response.status}.` },
        retryAfter,
      );
    }

    if (parsed === undefined && text) {
      throw new ApiRequestError(response.status, { code: "invalid_response", message: "The server returned a response that is not JSON." });
    }
    return parsed as T;
  }

  health() {
    return this.request<HealthStatus>("/health");
  }
  listTopics() {
    return this.request<Topic[]>("/topics");
  }
  uploadMaterial(file: File, topicId?: ID, signal?: AbortSignal) {
    const form = new FormData();
    form.append("file", file);
    if (topicId) form.append("topic_id", topicId);
    return this.request<Material>("/materials", { method: "POST", form, signal });
  }
  getMaterial(id: ID) {
    return this.request<Material>(`/materials/${encodeURIComponent(id)}`);
  }
  createAssessment(body: AssessmentCreate, signal?: AbortSignal) {
    return this.request<AssessmentSession>("/assessments", { method: "POST", json: body, signal });
  }
  getAssessment(id: ID) {
    return this.request<AssessmentSession>(`/assessments/${encodeURIComponent(id)}`);
  }
  submitAnswer(assessmentId: ID, body: AnswerRequest) {
    return this.request<AnswerResponse>(`/assessments/${encodeURIComponent(assessmentId)}/answers`, { method: "POST", json: body });
  }
  completeAssessment(id: ID) {
    return this.request<AssessmentResult>(`/assessments/${encodeURIComponent(id)}/complete`, { method: "POST", json: {} });
  }
  getResults(id: ID) {
    return this.request<AssessmentResult>(`/assessments/${encodeURIComponent(id)}/results`);
  }
  getDashboard() {
    return this.request<Dashboard>("/dashboard");
  }
  getKnowledgeMap(topicId?: ID) {
    return this.request<KnowledgeMap>("/knowledge-map", { query: { topic_id: topicId } });
  }
  listAssessments(query: HistoryQuery = {}) {
    return this.request<HistoryEntry[]>("/assessments", {
      query: { topic_id: query.topic_id, mode: query.mode, status: query.status },
    });
  }
  listReassessments() {
    return this.request<Reassessment[]>("/reassessments");
  }
  startReassessment(id: ID) {
    return this.request<AssessmentSession>(`/reassessments/${encodeURIComponent(id)}/start`, { method: "POST", json: {} });
  }
}
