/**
 * Minimal Supabase Auth (GoTrue REST) client for real sign-in once the
 * backend enables it. Uses only the public anon/publishable key; the server
 * enforces access policies. Not exercised against a live project yet — see
 * docs/FRONTEND_HANDOFF.md.
 */
import { config } from "../config";

export interface AuthSession {
  access_token: string;
  refresh_token: string;
  expires_at: number; // epoch seconds
  user: { id: string; email?: string };
}

const STORAGE_KEY = "illusion.auth.session.v1";

export class AuthError extends Error {}

async function goTrue(path: string, body: unknown, accessToken?: string): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(`${config.supabaseUrl}/auth/v1${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: config.supabaseAnonKey,
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: JSON.stringify(body),
    });
  } catch {
    throw new AuthError("Could not reach the sign-in service. Check your connection.");
  }
  const text = await res.text();
  const data = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  if (!res.ok) {
    const msg = (data.error_description ?? data.msg ?? data.message ?? "Sign-in failed.") as string;
    throw new AuthError(msg);
  }
  return data;
}

function toSession(data: unknown): AuthSession | null {
  const d = data as { access_token?: string; refresh_token?: string; expires_in?: number; expires_at?: number; user?: { id: string; email?: string } };
  if (!d.access_token || !d.refresh_token || !d.user) return null;
  return {
    access_token: d.access_token,
    refresh_token: d.refresh_token,
    expires_at: d.expires_at ?? Math.floor(Date.now() / 1000) + (d.expires_in ?? 3600),
    user: { id: d.user.id, email: d.user.email },
  };
}

export function loadStoredSession(): AuthSession | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as AuthSession) : null;
  } catch {
    return null;
  }
}

function store(session: AuthSession | null) {
  try {
    if (session) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    else sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

export async function signInWithPassword(email: string, password: string): Promise<AuthSession> {
  const session = toSession(await goTrue("/token?grant_type=password", { email, password }));
  if (!session) throw new AuthError("The sign-in service returned no session.");
  store(session);
  return session;
}

/** Returns null when the project requires email confirmation first. */
export async function signUp(email: string, password: string): Promise<AuthSession | null> {
  const session = toSession(await goTrue("/signup", { email, password }));
  store(session);
  return session;
}

export async function signOut(session: AuthSession | null): Promise<void> {
  store(null);
  if (session) {
    try {
      await goTrue("/logout", {}, session.access_token);
    } catch {
      /* local sign-out still succeeds */
    }
  }
}

// Coalesce overlapping refreshes so a rotated refresh token is used once.
let refreshing: Promise<string | null> | null = null;

/** Returns a valid access token, refreshing if it expires within 60 s. */
export async function getValidAccessToken(): Promise<string | null> {
  const session = loadStoredSession();
  if (!session) return null;
  if (session.expires_at - 60 > Date.now() / 1000) return session.access_token;
  if (!refreshing) {
    refreshing = (async () => {
      try {
        const refreshed = toSession(await goTrue("/token?grant_type=refresh_token", { refresh_token: session.refresh_token }));
        // Do not restore a session after sign-out or a different login.
        if (loadStoredSession()?.refresh_token !== session.refresh_token) return null;
        store(refreshed);
        return refreshed?.access_token ?? null;
      } catch {
        if (loadStoredSession()?.refresh_token === session.refresh_token) store(null);
        return null;
      } finally {
        refreshing = null;
      }
    })();
  }
  return refreshing;
}
