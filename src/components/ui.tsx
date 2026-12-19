import { AlertTriangle, CheckCircle2, CircleDashed, CircleHelp, Loader2, RefreshCw, XCircle } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { describeError, isApiRequestError } from "../services/errors";
import { evidenceLevel, MIN_EVIDENCE } from "../lib/format";

export function PageHeader({ title, description, actions, eyebrow }: { title: string; description?: ReactNode; actions?: ReactNode; eyebrow?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-col gap-4 sm:mb-8 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && <div className="eyebrow mb-1.5">{eyebrow}</div>}
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
        {description && <p className="mt-2 max-w-2xl text-ink-soft">{description}</p>}
      </div>
      {actions && <div className="no-print flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

export function LoadingState({ label = "Loading…" }: { label?: string }) {
  return (
    <div role="status" aria-live="polite" className="flex items-center justify-center gap-3 py-16 text-ink-soft">
      <Loader2 className="size-5 animate-spin motion-reduce:animate-none" aria-hidden />
      <span>{label}</span>
    </div>
  );
}

export function ErrorState({ error, onRetry, compact = false }: { error: unknown; onRetry?: () => void; compact?: boolean }) {
  const { title, message } = describeError(error);
  const unauthorized = isApiRequestError(error) && error.status === 401;
  return (
    <div role="alert" className={`rounded-2xl border border-bad/30 bg-bad-bg ${compact ? "p-4" : "p-6"}`}>
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 size-5 shrink-0 text-bad" aria-hidden />
        <div className="min-w-0">
          <p className="font-semibold text-bad">{title}</p>
          <p className="mt-1 text-sm text-ink">{message}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {onRetry && !unauthorized && (
              <button type="button" className="btn-secondary" onClick={onRetry}>
                <RefreshCw className="size-4" aria-hidden /> Try again
              </button>
            )}
            {unauthorized && (
              <Link to="/login" className="btn-secondary">
                Sign in
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function EmptyState({ icon, title, children, action }: { icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-line-strong bg-surface px-6 py-10 text-center">
      {icon && <div className="mb-3 text-accent-500">{icon}</div>}
      <p className="font-semibold">{title}</p>
      {children && <div className="mt-1 max-w-md text-sm text-ink-soft">{children}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

type Tone = "neutral" | "accent" | "good" | "warn" | "bad" | "info";
const TONE: Record<Tone, string> = {
  neutral: "bg-canvas text-ink-soft border-line",
  accent: "bg-accent-50 text-accent-700 border-accent-200",
  good: "bg-good-bg text-good border-good/25",
  warn: "bg-warn-bg text-warn border-warn/25",
  bad: "bg-bad-bg text-bad border-bad/25",
  info: "bg-info-bg text-ink border-line",
};

export function Badge({ tone = "neutral", children, className = "" }: { tone?: Tone; children: ReactNode; className?: string }) {
  const wrap = className.includes("whitespace-normal") ? "" : "whitespace-nowrap";
  return <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium ${wrap} ${TONE[tone]} ${className}`}>{children}</span>;
}

export function CorrectnessBadge({ correct }: { correct: boolean | null }) {
  if (correct === true)
    return (
      <Badge tone="good">
        <CheckCircle2 className="size-3.5" aria-hidden /> Correct
      </Badge>
    );
  if (correct === false)
    return (
      <Badge tone="bad">
        <XCircle className="size-3.5" aria-hidden /> Incorrect
      </Badge>
    );
  return (
    <Badge tone="neutral">
      <CircleHelp className="size-3.5" aria-hidden /> Not scored
    </Badge>
  );
}

/** Sample-size indicator so low evidence is never mistaken for a firm result. */
export function EvidenceBadge({ count, unit = "answer" }: { count: number; unit?: string }) {
  const level = evidenceLevel(count);
  if (level === "none")
    return (
      <Badge tone="neutral">
        <CircleDashed className="size-3.5" aria-hidden /> Not yet assessed
      </Badge>
    );
  const label = `n = ${count}`;
  return level === "low" ? (
    <Badge tone="warn" className="cursor-help">
      <span title={`Fewer than ${MIN_EVIDENCE} scored ${unit}s — insufficient evidence for a firm conclusion`}>{label} · limited evidence</span>
    </Badge>
  ) : (
    <Badge tone="neutral">{label}</Badge>
  );
}

export function StatTile({ label, value, hint, tone }: { label: string; value: ReactNode; hint?: ReactNode; tone?: "confidence" | "accuracy" | "gap" }) {
  const swatch = tone === "confidence" ? "bg-series-confidence" : tone === "accuracy" ? "bg-series-accuracy" : tone === "gap" ? "bg-ink" : "";
  return (
    <div className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
      <div className="flex items-center gap-2 text-sm text-ink-soft">
        {swatch && <span className={`size-2.5 rounded-full ${swatch}`} aria-hidden />}
        {label}
      </div>
      <div className="mt-1.5 text-3xl font-semibold tracking-tight tabular-nums">{value}</div>
      {hint && <div className="mt-1 text-xs text-ink-faint">{hint}</div>}
    </div>
  );
}

export function SectionTitle({ children, description, id }: { children: ReactNode; description?: ReactNode; id?: string }) {
  return (
    <div className="mb-4">
      <h2 id={id} className="text-lg font-semibold">
        {children}
      </h2>
      {description && <p className="mt-1 text-sm text-ink-soft">{description}</p>}
    </div>
  );
}
