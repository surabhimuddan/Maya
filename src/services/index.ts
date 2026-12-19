import { config } from "../config";
import { HttpIllusionApi } from "./api";
import { MockIllusionApi } from "./mockApi";
import type { IllusionApi } from "./types";

/**
 * The single place that chooses the adapter. Mock mode is explicit
 * (VITE_USE_MOCKS=true, or unset during `vite dev`); errors from the HTTP
 * adapter are never replaced with mock data.
 */
export function createApi(): IllusionApi {
  return config.useMocks ? new MockIllusionApi() : new HttpIllusionApi();
}

export { HttpIllusionApi, MockIllusionApi };
export type { IllusionApi };
