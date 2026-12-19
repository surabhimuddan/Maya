import { Loader2, LogOut } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { useAuth } from "../auth/AuthContext";
import { Badge, PageHeader, SectionTitle } from "../components/ui";
import { config } from "../config";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { useApi } from "../services/ApiContext";
import { describeError } from "../services/errors";
import { MockIllusionApi, readDemoSettings, writeDemoSettings } from "../services/mockApi";

export function SettingsPage() {
  useDocumentTitle("Settings");
  const api = useApi();
  const { user, mode, signOut } = useAuth();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);
  const [health, setHealth] = useState<{ state: "idle" | "checking" | "ok" | "error"; message?: string }>({ state: "idle" });

  async function checkHealth() {
    setHealth({ state: "checking" });
    try {
      const h = await api.health();
      setHealth({ state: "ok", message: h.status });
    } catch (err) {
      setHealth({ state: "error", message: describeError(err).message });
    }
  }

  return (
    <>
      <PageHeader title="Account and settings" />
      <div className="flex max-w-2xl flex-col gap-6">
        <section className="card" aria-labelledby="acct-title">
          <SectionTitle id="acct-title">Account</SectionTitle>
          <dl className="grid grid-cols-[7rem_minmax(0,1fr)] gap-x-2 gap-y-2 text-sm">
            <dt className="text-ink-soft">Name</dt>
            <dd>{user?.displayName}</dd>
            {user?.email && (
              <>
                <dt className="text-ink-soft">Email</dt>
                <dd>{user.email}</dd>
              </>
            )}
            <dt className="text-ink-soft">Session</dt>
            <dd>
              {mode === "demo" && <Badge tone="accent" className="whitespace-normal">Demo identity — not a real authenticated session</Badge>}
              {mode === "supabase" && <Badge tone="good">Signed in with Supabase Auth</Badge>}
              {mode === "none" && <Badge tone="warn">No authentication configured</Badge>}
            </dd>
          </dl>
          <button
            type="button"
            className="btn-secondary mt-5"
            disabled={signingOut}
            onClick={async () => {
              setSigningOut(true);
              await signOut();
              navigate("/login", { replace: true });
            }}
          >
            {signingOut ? <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden /> : <LogOut className="size-4" aria-hidden />}
            Sign out
          </button>
        </section>

        <section className="card" aria-labelledby="conn-title">
          <SectionTitle id="conn-title">Connection</SectionTitle>
          <dl className="grid grid-cols-[7rem_minmax(0,1fr)] gap-x-2 gap-y-2 text-sm">
            <dt className="text-ink-soft">Data source</dt>
            <dd>{api.kind === "mock" ? "Mock adapter (in-browser demo data)" : "Backend API"}</dd>
            {api.kind === "http" && (
              <>
                <dt className="text-ink-soft">API base URL</dt>
                <dd className="font-mono text-xs break-all">{config.apiBaseUrl}</dd>
              </>
            )}
          </dl>
          <button type="button" className="btn-secondary mt-4" onClick={checkHealth} disabled={health.state === "checking"}>
            {health.state === "checking" && <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden />}
            Check connection
          </button>
          <p aria-live="polite" className="mt-2 text-sm">
            {health.state === "ok" && <span className="text-good">Connected: {health.message}</span>}
            {health.state === "error" && <span className="text-bad">{health.message}</span>}
          </p>
        </section>

        {api instanceof MockIllusionApi && <DemoTools api={api} />}
      </div>
    </>
  );
}

function DemoTools({ api }: { api: MockIllusionApi }) {
  const [simulate, setSimulate] = useState(() => readDemoSettings().simulateFailures);
  const [message, setMessage] = useState("");
  return (
    <section className="card border-accent-200" aria-labelledby="demo-title">
      <SectionTitle id="demo-title" description="Only available in demo mode. These change the sample data in this browser.">
        Demo tools
      </SectionTitle>
      <div className="flex flex-col gap-4 text-sm">
        <label className="flex items-start gap-3">
          <input
            type="checkbox"
            className="mt-1 accent-accent-600"
            checked={simulate}
            onChange={(e) => {
              setSimulate(e.target.checked);
              writeDemoSettings({ simulateFailures: e.target.checked });
            }}
          />
          <span>
            <span className="font-medium">Simulate unreliable network</span>
            <span className="block text-ink-soft">About 30% of answer submissions fail (some after being recorded) to demonstrate safe retries.</span>
          </span>
        </label>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-secondary" onClick={() => { api.loadSampleHistory(); setMessage("Sample history loaded (replaces existing demo data)."); }}>
            Load sample history
          </button>
          <button type="button" className="btn-secondary" onClick={() => { const n = api.makeReassessmentsDue(); setMessage(n ? `${n} follow-up check${n === 1 ? " is" : "s are"} now due.` : "No upcoming follow-ups to change."); }}>
            Make follow-ups due now
          </button>
          <button
            type="button"
            className="btn-secondary text-bad"
            onClick={() => {
              if (window.confirm("Delete all demo assessments and results in this browser?")) {
                api.resetDemoData();
                setMessage("Demo data cleared.");
              }
            }}
          >
            Reset demo data
          </button>
        </div>
        <p aria-live="polite" className="text-ink-soft">{message}</p>
      </div>
    </section>
  );
}
