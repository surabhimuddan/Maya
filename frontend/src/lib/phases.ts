import type { HistoryEntry, ID, StudyPhase } from "../types/api";

export interface PhaseComparison {
  topic_id: ID;
  topic_name: string;
  pre?: HistoryEntry;
  post?: HistoryEntry;
  delayed?: HistoryEntry;
  /** True when at least one phase was inferred because `phase` was absent. */
  derived: boolean;
}

/**
 * Group completed diagnostics per topic into pre / post / delayed.
 * Uses the (proposed) `phase` field when present; otherwise the earliest
 * diagnostic is treated as the pre-test and the latest later one as the
 * post-test. A delayed result is never inferred — retention is only shown
 * when the server labels a delayed reassessment.
 */
export function comparePhases(entries: HistoryEntry[]): PhaseComparison[] {
  const byTopic = new Map<ID, HistoryEntry[]>();
  for (const e of entries) {
    if (e.mode !== "diagnostic" || e.status !== "completed") continue;
    byTopic.set(e.topic_id, [...(byTopic.get(e.topic_id) ?? []), e]);
  }
  const out: PhaseComparison[] = [];
  for (const [topicId, list] of byTopic) {
    const sorted = [...list].sort((a, b) => (a.completed_at ?? a.created_at).localeCompare(b.completed_at ?? b.created_at));
    const withPhase = (p: StudyPhase) => sorted.filter((e) => e.phase === p);
    let derived = false;
    let pre = withPhase("pre_test")[0];
    let post = withPhase("post_test").at(-1);
    const delayed = withPhase("delayed").at(-1);
    const unlabelled = sorted.filter((e) => e.phase === undefined || e.phase === null);
    if (!pre && unlabelled.length) {
      pre = unlabelled[0];
      derived = true;
    }
    if (!post) {
      const later = unlabelled.filter((e) => e !== pre);
      if (later.length) {
        post = later.at(-1);
        derived = true;
      }
    }
    out.push({ topic_id: topicId, topic_name: sorted[0].topic_name, pre, post, delayed, derived });
  }
  return out.sort((a, b) => a.topic_name.localeCompare(b.topic_name));
}
