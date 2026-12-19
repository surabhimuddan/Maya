import type { ConceptStatus, Dimension, Mode, StudyPhase } from "../types/api";

/** Below this many scored answers a metric is shown as low-evidence. */
export const MIN_EVIDENCE = 3;

export function formatPercent(value: number | null | undefined): string {
  return value === null || value === undefined ? "—" : `${Math.round(value)}%`;
}

/** Signed percentage points, e.g. "+12 pp", "−4 pp", "0 pp". */
export function formatPp(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—";
  const r = Math.round(value);
  if (r === 0) return "0 pp";
  return `${r > 0 ? "+" : "−"}${Math.abs(r)} pp`;
}

export function formatBrier(value: number | null | undefined): string {
  return value === null || value === undefined ? "—" : value.toFixed(2);
}

export function formatDate(iso: string | null | undefined, withTime = false): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
}

export function relativeDays(iso: string, now = new Date()): string {
  const days = Math.round((new Date(iso).getTime() - now.getTime()) / 86_400_000);
  if (days === 0) return "today";
  if (days > 0) return days === 1 ? "in 1 day" : `in ${days} days`;
  return days === -1 ? "1 day ago" : `${-days} days ago`;
}

export const DIMENSION_LABEL: Record<Dimension, string> = {
  recall: "Recall",
  comprehension: "Comprehension",
  application: "Application",
  transfer: "Transfer",
  retention: "Retention",
};

export const DIMENSION_HINT: Record<Dimension, string> = {
  recall: "Remembering facts and definitions",
  comprehension: "Explaining why something works",
  application: "Using the idea on a concrete problem",
  transfer: "Recognising the idea in an unfamiliar context",
  retention: "Performance on equivalent questions later",
};

export const MODE_LABEL: Record<Mode, string> = { diagnostic: "Diagnostic", practice: "Practice" };

export const PHASE_LABEL: Record<StudyPhase, string> = {
  pre_test: "Pre-test",
  post_test: "Post-test",
  delayed: "Delayed",
};

export const CONCEPT_STATUS_LABEL: Record<ConceptStatus, string> = {
  unassessed: "Not yet assessed",
  needs_practice: "Needs practice",
  developing: "Developing",
  demonstrated: "Demonstrated",
};

export type EvidenceLevel = "none" | "low" | "ok";

export function evidenceLevel(sampleCount: number): EvidenceLevel {
  if (sampleCount <= 0) return "none";
  return sampleCount < MIN_EVIDENCE ? "low" : "ok";
}

/**
 * Plain-language reading of a calibration gap. Deliberately tentative:
 * "may suggest", never a verdict about the student.
 */
export function describeGap(gap: number | null, scoredCount: number): string {
  if (gap === null || scoredCount === 0) return "Not enough scored answers yet to compare confidence with accuracy.";
  const caution = scoredCount < 5 ? ` This is based on only ${scoredCount} scored answer${scoredCount === 1 ? "" : "s"}, so treat it as a first signal.` : "";
  const r = Math.round(gap);
  if (Math.abs(r) <= 5) return `Your confidence closely matched your accuracy.${caution}`;
  if (r > 0) return `Your confidence was ${r} points higher than your accuracy, which may suggest some answers felt more familiar than they were.${caution}`;
  return `Your accuracy was ${-r} points higher than your confidence — you may know more than you expect.${caution}`;
}
