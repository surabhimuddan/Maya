/**
 * Runtime configuration, read once from Vite env variables.
 *
 * Mock mode is used only when VITE_USE_MOCKS is "true", or when it is unset
 * during `vite dev`. A production build with VITE_USE_MOCKS unset always uses
 * the real API, so production never silently falls back to fake data.
 */
const env = import.meta.env;

function resolveUseMocks(): boolean {
  const raw = env.VITE_USE_MOCKS;
  if (raw === "true") return true;
  if (raw === "false") return false;
  return Boolean(env.DEV);
}

export const config = {
  useMocks: resolveUseMocks(),
  apiBaseUrl: (env.VITE_API_BASE_URL as string | undefined)?.replace(/\/+$/, "") || "http://localhost:8000/api/v1",
  supabaseUrl: (env.VITE_SUPABASE_URL as string | undefined)?.replace(/\/+$/, "") || "",
  supabaseAnonKey: (env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined) || (env.VITE_SUPABASE_ANON_KEY as string | undefined) || "",
  requestTimeoutMs: 20000,
  /** Accepted learning-material uploads (proposed; see handoff). */
  maxUploadBytes: 10 * 1024 * 1024,
} as const;

export const supabaseAuthConfigured = Boolean(config.supabaseUrl && config.supabaseAnonKey);
