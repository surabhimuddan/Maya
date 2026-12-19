import { History as HistoryIcon, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router";
import { TrendChart, type TrendPoint } from "../components/charts";
import { HistoryTable } from "../components/HistoryTable";
import { ReassessmentList } from "../components/ReassessmentList";
import { EmptyState, ErrorState, LoadingState, PageHeader, SectionTitle } from "../components/ui";
import { useAsync } from "../hooks/useAsync";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { useStartActions } from "../hooks/useStartActions";
import { formatPercent, formatPp, MODE_LABEL, PHASE_LABEL } from "../lib/format";
import { comparePhases } from "../lib/phases";
import { useApi } from "../services/ApiContext";
import type { AssessmentStatus, HistoryEntry, Mode } from "../types/api";

export function HistoryPage() {
  useDocumentTitle("History");
  const api = useApi();
  const [topicId, setTopicId] = useState("");
  const [mode, setMode] = useState<Mode | "">("");
  const [status, setStatus] = useState<AssessmentStatus | "">("");
  const [from, setFrom] = useState("");
  const topics = useAsync(() => api.listTopics(), [api]);
  const filtered = useAsync(
    () => api.listAssessments({ topic_id: topicId || undefined, mode: mode || undefined, status: status || undefined }),
    [api, topicId, mode, status],
  );
  const all = useAsync(() => api.listAssessments(), [api]);
  const follow = useAsync(() => api.listReassessments(), [api]);
  const actions = useStartActions();

  const entries = useMemo(() => {
    if (filtered.status !== "success") return [];
    if (!from) return filtered.data;
    const t = new Date(from).getTime();
    return filtered.data.filter((e) => new Date(e.created_at).getTime() >= t);
  }, [filtered, from]);

  const trend: TrendPoint[] = entries
    .filter((e) => e.status === "completed" && e.completed_at)
    .sort((a, b) => a.completed_at!.localeCompare(b.completed_at!))
    .map((e) => ({
      id: e.id,
      date: e.completed_at!,
      label: `${e.topic_name} · ${e.phase ? PHASE_LABEL[e.phase] : MODE_LABEL[e.mode]}`,
      accuracy: e.accuracy,
      confidence: e.mean_confidence,
      n: e.scored_count,
    }));

  if (all.status === "loading") return <LoadingState label="Loading history…" />;
  if (all.status === "error")
    return (
      <>
        <PageHeader title="Learning history" />
        <ErrorState error={all.error} onRetry={all.reload} />
      </>
    );

  if (all.data.length === 0) {
    return (
      <>
        <PageHeader title="Learning history" />
        <EmptyState
          icon={<HistoryIcon className="size-8" aria-hidden />}
          title="Nothing here yet"
          action={
            <Link to="/assessments/new" className="btn-primary">
              <Plus className="size-4" aria-hidden /> Start assessment
            </Link>
          }
        >
          Completed assessments, trends and follow-up checks will appear here.
        </EmptyState>
      </>
    );
  }

  const comparisons = comparePhases(all.data);

  return (
    <>
      <PageHeader title="Learning history" description="Every assessment, how your confidence and accuracy changed, and your follow-up checks." />

      <section className="card mb-6" aria-labelledby="compare-title">
        <SectionTitle
          id="compare-title"
          description="Diagnostic results on the same topic before practice, after practice, and after a delay (equivalent questions). Your individual results only — not evidence that the app is effective."
        >
          Pre-test, post-test and delayed comparison
        </SectionTitle>
        {comparisons.length === 0 ? (
          <p className="text-sm text-ink-soft">Complete a diagnostic to start a comparison.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-sm">
              <thead>
                <tr className="text-left text-ink-soft">
                  <th scope="col" className="border-b border-line px-3 py-2 font-medium">Topic</th>
                  <th scope="col" className="border-b border-line px-3 py-2 font-medium">Pre-test</th>
                  <th scope="col" className="border-b border-line px-3 py-2 font-medium">Post-test</th>
                  <th scope="col" className="border-b border-line px-3 py-2 font-medium">Delayed (retention)</th>
                  <th scope="col" className="border-b border-line px-3 py-2 font-medium">Change pre → post</th>
                </tr>
              </thead>
              <tbody>
                {comparisons.map((c) => (
                  <tr key={c.topic_id}>
                    <th scope="row" className="border-b border-line px-3 py-2.5 text-left font-medium">{c.topic_name}</th>
                    <PhaseCell entry={c.pre} />
                    <PhaseCell entry={c.post} />
                    <PhaseCell entry={c.delayed} emptyText="Not yet measured" />
                    <td className="border-b border-line px-3 py-2.5 tabular-nums">
                      {c.pre?.accuracy != null && c.post?.accuracy != null ? (
                        <>
                          {formatPp(c.post.accuracy - c.pre.accuracy)} accuracy
                          <span className="block text-xs text-ink-faint">
                            gap {formatPp(gapOf(c.pre))} → {formatPp(gapOf(c.post))}
                          </span>
                        </>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 text-xs text-ink-faint">
              n = scored answers. Small samples and differences in question difficulty can move these numbers; compare with care.
              {comparisons.some((c) => c.derived) && " Some phases were inferred from assessment order because the server did not label them."}
            </p>
          </div>
        )}
      </section>

      <section className="card mb-6" aria-labelledby="follow-title">
        <SectionTitle id="follow-title" description="Delayed checks use equivalent questions to measure retention.">
          Follow-up checks
        </SectionTitle>
        {actions.error ? <div className="mb-3"><ErrorState error={actions.error} compact onRetry={actions.clearError} /></div> : null}
        {follow.status === "loading" && <LoadingState />}
        {follow.status === "error" && <ErrorState error={follow.error} onRetry={follow.reload} compact />}
        {follow.status === "success" &&
          (follow.data.length ? (
            <ReassessmentList items={follow.data} onStart={actions.startReassessment} pendingId={actions.pendingId} />
          ) : (
            <p className="text-sm text-ink-soft">No follow-up checks scheduled.</p>
          ))}
      </section>

      <section className="card" aria-labelledby="list-title">
        <SectionTitle id="list-title">All assessments</SectionTitle>
        <div className="no-print mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="f-topic" className="field-label">Topic</label>
            <select id="f-topic" className="input" value={topicId} onChange={(e) => setTopicId(e.target.value)}>
              <option value="">All topics</option>
              {topics.status === "success" && topics.data.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="f-mode" className="field-label">Type</label>
            <select id="f-mode" className="input" value={mode} onChange={(e) => setMode(e.target.value as Mode | "")}>
              <option value="">All types</option>
              <option value="diagnostic">Diagnostic</option>
              <option value="practice">Practice</option>
            </select>
          </div>
          <div>
            <label htmlFor="f-status" className="field-label">Status</label>
            <select id="f-status" className="input" value={status} onChange={(e) => setStatus(e.target.value as AssessmentStatus | "")}>
              <option value="">Any status</option>
              <option value="completed">Completed</option>
              <option value="in_progress">In progress</option>
            </select>
          </div>
          <div>
            <label htmlFor="f-from" className="field-label">Started on or after</label>
            <input id="f-from" type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
        </div>

        {filtered.status === "loading" && <LoadingState />}
        {filtered.status === "error" && <ErrorState error={filtered.error} onRetry={filtered.reload} compact />}
        {filtered.status === "success" && (
          <>
            <div className="mb-6">
              <h3 className="mb-2 text-sm font-semibold">Confidence and accuracy over time</h3>
              <TrendChart points={trend} />
            </div>
            <HistoryTable entries={entries} />
          </>
        )}
      </section>
    </>
  );
}

function gapOf(e: HistoryEntry): number | null {
  return e.mean_confidence !== null && e.accuracy !== null ? e.mean_confidence - e.accuracy : null;
}

function PhaseCell({ entry, emptyText = "—" }: { entry?: HistoryEntry; emptyText?: string }) {
  return (
    <td className="border-b border-line px-3 py-2.5 tabular-nums">
      {entry ? (
        <>
          <Link to={`/assessments/${entry.id}/results`} className="font-medium text-accent-700 hover:underline">
            {formatPercent(entry.accuracy)}
          </Link>
          <span className="block text-xs text-ink-faint">
            conf. {formatPercent(entry.mean_confidence)} · n = {entry.scored_count}
          </span>
        </>
      ) : (
        <span className="text-ink-faint">{emptyText}</span>
      )}
    </td>
  );
}
