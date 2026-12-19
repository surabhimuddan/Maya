import { FlaskConical, Loader2 } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router";
import { useAuth } from "../auth/AuthContext";
import { Logo } from "../components/Logo";
import { useDocumentTitle } from "../hooks/useDocumentTitle";

function Shell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex justify-center">
          <Logo />
        </div>
        <div className="card">
          <h1 className="text-xl font-semibold">{title}</h1>
          {children}
        </div>
        <p className="mt-4 text-center text-xs text-ink-faint">An educational feedback tool — not a test of ability or intelligence.</p>
      </div>
    </main>
  );
}

function useRedirectTarget() {
  const location = useLocation();
  return (location.state as { from?: string } | null)?.from ?? "/";
}

function CredentialsForm({ submitLabel, onSubmit, minPassword = 1 }: { submitLabel: string; onSubmit: (email: string, password: string) => Promise<void>; minPassword?: number }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handle(e: FormEvent) {
    e.preventDefault();
    if (pending) return;
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError("Enter a valid email address.");
    if (password.length < minPassword) return setError(minPassword > 1 ? `Use at least ${minPassword} characters for your password.` : "Enter your password.");
    setPending(true);
    setError(null);
    try {
      await onSubmit(email.trim(), password);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={handle} className="mt-5 flex flex-col gap-4" noValidate>
      <div>
        <label htmlFor="email" className="field-label">Email</label>
        <input id="email" type="email" autoComplete="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={Boolean(error)} />
      </div>
      <div>
        <label htmlFor="password" className="field-label">Password</label>
        <input id="password" type="password" autoComplete={minPassword > 1 ? "new-password" : "current-password"} className="input" value={password} onChange={(e) => setPassword(e.target.value)} aria-invalid={Boolean(error)} />
      </div>
      {error && <p role="alert" className="text-sm font-medium text-bad">{error}</p>}
      <button type="submit" className="btn-primary" disabled={pending}>
        {pending && <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden />}
        {pending ? "Please wait…" : submitLabel}
      </button>
    </form>
  );
}

export function LoginPage() {
  useDocumentTitle("Sign in");
  const { mode, user, ready, signInDemo, signIn, continueWithoutAuth } = useAuth();
  const navigate = useNavigate();
  const target = useRedirectTarget();
  if (ready && user) return <Navigate to={target} replace />;

  if (mode === "demo") {
    return (
      <Shell title="Try Illusion">
        <div className="mt-3 flex gap-3 rounded-xl bg-accent-50 p-3 text-sm">
          <FlaskConical className="mt-0.5 size-4 shrink-0 text-accent-600" aria-hidden />
          <p>
            This is a <strong>demo build</strong>. Continuing creates a local demo identity in this browser — it is not a real account, and no
            sign-in details are needed or stored.
          </p>
        </div>
        <button
          type="button"
          className="btn-primary mt-5 w-full"
          onClick={() => {
            signInDemo();
            navigate(target, { replace: true });
          }}
        >
          Continue with demo account
        </button>
      </Shell>
    );
  }

  if (mode === "none") {
    return (
      <Shell title="Sign in">
        <p className="mt-3 text-sm text-ink-soft">
          Authentication is not configured for this build (no Supabase settings). Continue only when connecting to a local development backend that
          does not require sign-in.
        </p>
        <button
          type="button"
          className="btn-secondary mt-5 w-full"
          onClick={() => {
            continueWithoutAuth();
            navigate(target, { replace: true });
          }}
        >
          Continue without signing in
        </button>
      </Shell>
    );
  }

  return (
    <Shell title="Sign in">
      <CredentialsForm
        submitLabel="Sign in"
        onSubmit={async (email, password) => {
          await signIn(email, password);
          navigate(target, { replace: true });
        }}
      />
      <p className="mt-4 text-sm text-ink-soft">
        New here? <Link to="/register" className="font-medium text-accent-700 hover:underline">Create an account</Link>
      </p>
    </Shell>
  );
}

export function RegisterPage() {
  useDocumentTitle("Create account");
  const { mode, user, ready, register } = useAuth();
  const navigate = useNavigate();
  const [confirm, setConfirm] = useState(false);
  if (ready && user) return <Navigate to="/" replace />;
  if (mode !== "supabase") return <Navigate to="/login" replace />;

  if (confirm) {
    return (
      <Shell title="Check your email">
        <p className="mt-3 text-sm text-ink-soft">We sent a confirmation link. After confirming, return here to sign in.</p>
        <Link to="/login" className="btn-primary mt-5 w-full">Go to sign in</Link>
      </Shell>
    );
  }

  return (
    <Shell title="Create an account">
      <p className="mt-2 text-sm text-ink-soft">Only an email and password are needed. We keep personal data to a minimum.</p>
      <CredentialsForm
        submitLabel="Create account"
        minPassword={8}
        onSubmit={async (email, password) => {
          const outcome = await register(email, password);
          if (outcome === "confirm_email") setConfirm(true);
          else navigate("/", { replace: true });
        }}
      />
      <p className="mt-4 text-sm text-ink-soft">
        Already have an account? <Link to="/login" className="font-medium text-accent-700 hover:underline">Sign in</Link>
      </p>
    </Shell>
  );
}
