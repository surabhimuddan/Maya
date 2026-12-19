import type { ApiError } from "../types/api";

/**
 * Every adapter (mock and HTTP) throws this one error type so pages can
 * handle failures uniformly. `status` 0 means the request never got a
 * response (network failure, timeout, CORS) — the outcome is unknown.
 */
export class ApiRequestError extends Error {
  readonly status: number;
  readonly code: string;
  readonly field?: string;
  readonly retryAfterSeconds?: number;

  constructor(status: number, body: ApiError["error"], retryAfterSeconds?: number) {
    super(body.message);
    this.name = "ApiRequestError";
    this.status = status;
    this.code = body.code;
    this.field = body.field;
    this.retryAfterSeconds = retryAfterSeconds;
  }

  /** The request may or may not have reached the server. */
  get isAmbiguous(): boolean {
    return this.status === 0 || this.status >= 500;
  }
}

export function isApiRequestError(value: unknown): value is ApiRequestError {
  return value instanceof ApiRequestError;
}

export function networkError(message = "Could not reach the server. Check your connection and try again."): ApiRequestError {
  return new ApiRequestError(0, { code: "network_error", message });
}

/** Human-readable, non-judgemental description of a failure. */
export function describeError(err: unknown): { title: string; message: string } {
  if (!isApiRequestError(err)) {
    return { title: "Something went wrong", message: err instanceof Error ? err.message : "An unexpected error occurred." };
  }
  switch (true) {
    case err.status === 0:
      return { title: "Connection problem", message: err.message };
    case err.status === 401:
      return { title: "Please sign in again", message: "Your session has ended or is not valid." };
    case err.status === 403:
      return { title: "Not available", message: "You do not have access to this item." };
    case err.status === 404:
      return { title: "Not found", message: err.message || "This item does not exist or is no longer available." };
    case err.status === 409:
      return { title: "Conflict", message: err.message };
    case err.status === 422 || err.status === 400:
      return { title: "Please check your input", message: err.message };
    case err.status === 429:
      return {
        title: "Too many requests",
        message: err.retryAfterSeconds
          ? `Please wait about ${err.retryAfterSeconds} seconds and try again.`
          : "Please wait a moment and try again.",
      };
    default:
      return { title: "Server error", message: err.message || "The server could not complete the request." };
  }
}
