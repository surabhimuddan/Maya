import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { supabaseAuthConfigured } from "../config";
import { HttpIllusionApi } from "../services/api";
import { useApi } from "../services/ApiContext";
import * as supabase from "./supabaseAuth";

/**
 * Auth modes:
 *  - "demo":     mock adapter; a local demo identity that is NOT a real session.
 *  - "supabase": real Supabase Auth; the bearer token is attached to API calls.
 *  - "none":     real API without auth configured (local backend development).
 */
export type AuthMode = "demo" | "supabase" | "none";

export interface AuthUser {
  id: string;
  displayName: string;
  email?: string;
  isDemo: boolean;
}

interface AuthState {
  mode: AuthMode;
  user: AuthUser | null;
  ready: boolean;
  signInDemo(): void;
  signIn(email: string, password: string): Promise<void>;
  register(email: string, password: string): Promise<"signed_in" | "confirm_email">;
  continueWithoutAuth(): void;
  signOut(): Promise<void>;
}

const DEMO_KEY = "illusion.demo.session.v1";
const ANON_KEY = "illusion.anon.session.v1";
const DEMO_USER: AuthUser = { id: "demo-student", displayName: "Demo student", isDemo: true };

const AuthContext = createContext<AuthState | null>(null);

function restoreUser(mode: AuthMode): AuthUser | null {
  try {
    if (mode === "demo") return localStorage.getItem(DEMO_KEY) ? DEMO_USER : null;
    if (mode === "supabase") {
      const s = supabase.loadStoredSession();
      return s ? { id: s.user.id, email: s.user.email, displayName: s.user.email ?? "Student", isDemo: false } : null;
    }
    return sessionStorage.getItem(ANON_KEY) ? { id: "local", displayName: "Local (no auth)", isDemo: false } : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const api = useApi();
  const mode: AuthMode = api.kind === "mock" ? "demo" : supabaseAuthConfigured ? "supabase" : "none";
  const [user, setUser] = useState<AuthUser | null>(() => restoreUser(mode));
  const ready = true; // restoration is synchronous (local/session storage)

  // Auth extension point for the real API.
  useEffect(() => {
    if (!(api instanceof HttpIllusionApi)) return;
    api.setAccessTokenProvider(mode === "supabase" ? supabase.getValidAccessToken : () => null);
    api.setUnauthorizedHandler(() => {
      if (mode === "supabase") void supabase.signOut(null).then(() => setUser(null));
    });
  }, [api, mode]);

  const signInDemo = useCallback(() => {
    localStorage.setItem(DEMO_KEY, "1");
    setUser(DEMO_USER);
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const s = await supabase.signInWithPassword(email, password);
    setUser({ id: s.user.id, email: s.user.email, displayName: s.user.email ?? "Student", isDemo: false });
  }, []);

  const register = useCallback(async (email: string, password: string) => {
    const s = await supabase.signUp(email, password);
    if (!s) return "confirm_email" as const;
    setUser({ id: s.user.id, email: s.user.email, displayName: s.user.email ?? "Student", isDemo: false });
    return "signed_in" as const;
  }, []);

  const continueWithoutAuth = useCallback(() => {
    sessionStorage.setItem(ANON_KEY, "1");
    setUser({ id: "local", displayName: "Local (no auth)", isDemo: false });
  }, []);

  const signOut = useCallback(async () => {
    if (mode === "demo") localStorage.removeItem(DEMO_KEY);
    else if (mode === "supabase") await supabase.signOut(supabase.loadStoredSession());
    else sessionStorage.removeItem(ANON_KEY);
    setUser(null);
  }, [mode]);

  const value = useMemo(
    () => ({ mode, user, ready, signInDemo, signIn, register, continueWithoutAuth, signOut }),
    [mode, user, ready, signInDemo, signIn, register, continueWithoutAuth, signOut],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
