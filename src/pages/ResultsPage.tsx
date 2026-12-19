import { ArrowLeft, CalendarClock, Clock, Printer, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import { CalibrationChart, DimensionHeatmap } from "../components/charts";
import { InlineCode } from "../components/InlineCode";
import { RecommendationList } from "../components/RecommendationList";
import { Badge, CorrectnessBadge, EmptyState, ErrorState, EvidenceBadge, LoadingState, PageHeader, SectionTitle, StatTile } from "../components/ui";
import { useAsync } from "../hooks/useAsync";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { useStartActions } from "../hooks/useStartActions";
import {
  DIMENSION_HINT,
  DIMENSION_LABEL,
  describeGap,
  evidenceLevel,
  formatBrier,
  formatDate,
  formatPercent,
  formatPp,
  relativeDays,
} from "../lib/format";
import { useApi } from "../services/ApiContext";
import { isApiRequestError } from "../services/errors";
import { DIMENSIONS, type AssessmentResult, type DimensionMetric, type Evidence, type ID } from "../types/api";

export function ResultsPage() {
  const { assessmentId = "" } = useParams();
  const api = useApi();
  const result = useAsync(() => api.getResults(assessmentId), [api, assessmentId]);
  const topics = useAsync(() => api.listTopics(), [api]);
  const topicId = result.status === "success" ? result.data.topic_id : undefined;
  const map = useAsync(() => (topicId ? api.getKnowledgeMap(topicId) : Promise.resolve(null)), [api, topicId]);
  useDocumentTitle("Report");

  if (result.status === "loading") return <LoadingState label="Loading your report…" />;
  if (result.status === "error") {
    const err = result.error;
    if (isApiRequestError(err) && (err.code === "results_pending" || err.status === 202)) {
      return (
        <EmptyState icon={<Clock className="size-8" aria-hidden />} title="Your report is still being prepared" action={<button className="btn-secondary" onClick={result.reload}>Check again</button>}>
          Some answers are still being evaluated. Scores will appear once evaluation finishes — nothing is estimated in the meantime.
        </EmptyState>
      );
    }
    if (isApiRequestError(err) && err.code === "assessment_not_completed") {
      return (
        <EmptyState title="This assessment is not finished yet" action={<Link className="btn-primary" to={`/assessments/${assessmentId}`}>Resume assessment</Link>}>
          The report is available after all questions are answered and the assessment is finished.
        </EmptyState>
      );
    }
    return <ErrorState error={err} onRetry={result.reload} />;
  }

  const topicName = topics.status === "success" ? topics.data.find((t) => t.id === result.data.topic_id)?.name : undefined;
  const conceptLabel = (id: ID) => (map.status === "success" ? map.data?.nodes.find((n) => n.id === id)?.label : undefined);
  return <Report r={result.data} topicName={topicName} conceptLabel={conceptLabel} isMock={api.kind === "mock"} />;
}

function Report({ r, topicName, conceptLabel, isMock }: { r: AssessmentResult; topicName?: string; conceptLabel: (id: ID) => string | undefined; isMock: boolean }) {
  const actions = useStartActions();
  const [onlyIncorrect, setOnlyIncorrect] = useState(false);
  const evidenceById = useMemo(() => new Map(r.evidence.map((e) => [e.question_id, e])), [r.evidence]);
  const unscored = r.evidence.filter((e) => e.correct === null).length;
  const shownEvidence = onlyIncorrect ? r.evidence.filter((e) => e.correct === false) : r.evidence;
  const recByConcept = new Map(r.recommendations.map((x) => [x.concept_id, x]));

  return (
    <article>
      <Link to="/" className="btn-ghost no-print mb-4 -ml-3">
        <ArrowLeft className="size-4" aria-hidden /> Dashboard
      </Link>
      <PageHeader
        eyebrow={
          <span className="flex flex-wrap items-center gap-2">
            Diagnostic report {isMock && <Badge tone="accent">Mock results — sample calculation</Badge>}
          </span>
        }
        title={topicName ?? "Assessment report"}
        description={`Completed ${formatDate(r.completed_at, true)} · ${r.scored_count} scored answer${r.scored_count === 1 ? "" : "s"}${unscored ? ` · ${unscored} not scored` : ""}`}
        actions={
          <button type="button" className="btn-secondary" onClick={() => window.print()}>
            <Printer className="size-4" aria-hidden /> Print / save PDF
          </button>
        }
      />

      {/* 1 — Prediction vs demonstrated performance */}
      <section className="mb-8" aria-labelledby="calib-title">
        <SectionTitle id="calib-title" description="Confidence was recorded before any feedback, on the same answers that were scored.">
          1. What you predicted vs what you demonstrated
        </SectionTitle>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatTile tone="confidence" label="Mean confidence" value={formatPercent(r.mean_confidence)} hint="Your average predicted chance of being correct" />
          <StatTile tone="accuracy" label="Accuracy" value={formatPercent(r.accuracy)} hint={`${r.scored_count} scored answers`} />
          <StatTile tone="gap" label="Calibration gap" value={formatPp(r.calibration_gap_pp)} hint="Confidence − accuracy (percentage points)" />
          <StatTile
            label="Brier score"
            value={formatBrier(r.brier_score)}
            hint={<span title="Average squared difference between confidence/100 and correctness. 0 is perfect, 0.25 matches always saying 50%.">0–1, lower is better</span>}
          />
        </div>
        <p className="mt-4 max-w-3xl rounded-xl bg-info-bg p-4 text-sm">{describeGap(r.calibration_gap_pp, r.scored_count)}</p>
        {unscored > 0 && (
          <p className="mt-2 text-xs text-ink-faint">
            {unscored} answer{unscored === 1 ? " was" : "s were"} not scored (for example code that needs evaluation) and {unscored === 1 ? "is" : "are"} excluded from these figures.
          </p>
        )}
      </section>

      {/* 2 — Understanding profile */}
      <section className="card mb-8" aria-labelledby="profile-title">
        <SectionTitle id="profile-title" description="Different kinds of questions show different depths of understanding.">
          2. Understanding profile
        </SectionTitle>
        <div className="grid gap-6 lg:grid-cols-2">
          <ProfileList metrics={r.dimensions} />
          <CalibrationChart metrics={r.dimensions} />
        </div>
        <div className="mt-6 rounded-xl border border-line p-4">
          <p className="mb-2 text-sm text-ink-soft">Topic heatmap — accuracy by dimension</p>
          <DimensionHeatmap rows={[{ key: r.topic_id, label: topicName ?? "This topic", metrics: r.dimensions }]} dimensions={DIMENSIONS} />
        </div>
        <div className="mt-4">
          <TransferGap value={r.transfer_gap_pp} metrics={r.dimensions} />
        </div>
      </section>

      {/* 3 — Evidence */}
      <section className="card mb-8" aria-labelledby="mc-title">
        <SectionTitle
          id="mc-title"
          description="Patterns in specific answers that may point to a misunderstanding. These are possibilities to check, not conclusions."
        >
          3. Possible misconceptions
        </SectionTitle>
        {r.misconceptions.length === 0 ? (
          <p className="text-sm text-ink-soft">No recurring pattern was detected in your incorrect answers.</p>
        ) : (
          <ul className="flex flex-col gap-4">
            {r.misconceptions.map((m) => {
              const ev = m.evidence_question_ids.map((id) => evidenceById.get(id)).filter((e): e is Evidence => Boolean(e));
              const rec = recByConcept.get(m.concept_id);
              const n = m.evidence_question_ids.length;
              return (
                <li key={m.id} className="rounded-xl border border-line p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h3 className="font-semibold">{m.title}</h3>
                    <Badge tone={n >= 2 ? "warn" : "neutral"}>
                      {n >= 2 ? `Seen in ${n} answers` : "Seen in 1 answer — tentative"}
                    </Badge>
                  </div>
                  {conceptLabel(m.concept_id) && <p className="mt-0.5 text-xs text-ink-faint">Concept: {conceptLabel(m.concept_id)}</p>}
                  <p className="mt-2 text-sm">{m.explanation}</p>
                  {ev.length > 0 && (
                    <div className="mt-3">
                      <p className="text-xs font-medium text-ink-soft">Supporting evidence</p>
                      <ul className="mt-1 flex flex-col gap-1.5">
                        {ev.map((e) => (
                          <li key={e.question_id} className="rounded-lg bg-canvas p-2.5 text-sm">
                            <p className="line-clamp-2 text-ink-soft"><InlineCode text={e.prompt} /></p>
                            <p className="mt-1">
                              You answered <span className="font-medium">“{e.submitted_answer}”</span> with {e.confidence}% confidence.
                            </p>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {rec && (
                    <button type="button" className="btn-secondary no-print mt-3" onClick={() => actions.startPractice(rec)} disabled={actions.pendingId !== null}>
                      <Search className="size-4" aria-hidden /> {actions.pendingId === rec.id ? "Starting…" : "Practise this concept"}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="card mb-8" aria-labelledby="ev-title">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <SectionTitle id="ev-title" description="Every answer, the confidence you gave, and an explanation.">
            Answer by answer
          </SectionTitle>
          <label className="no-print flex items-center gap-2 text-sm">
            <input type="checkbox" checked={onlyIncorrect} onChange={(e) => setOnlyIncorrect(e.target.checked)} className="accent-accent-600" />
            Show only incorrect
          </label>
        </div>
        <ol className="flex flex-col gap-3">
          {shownEvidence.map((e) => {
            const rec = e.concept_id ? recByConcept.get(e.concept_id) : undefined;
            return (
              <li key={e.question_id} className="rounded-xl border border-line p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <CorrectnessBadge correct={e.correct} />
                  {e.dimension && <Badge>{DIMENSION_LABEL[e.dimension]}</Badge>}
                  <span className="text-xs text-ink-faint tabular-nums">Confidence {e.confidence}%</span>
                </div>
                <p className="mt-2 font-medium"><InlineCode text={e.prompt} /></p>
                <p className="mt-1 text-sm">
                  <span className="text-ink-soft">Your answer: </span>
                  <span className="font-mono text-[13px] break-words whitespace-pre-wrap">{e.submitted_answer}</span>
                </p>
                <p className="mt-2 text-sm text-ink-soft">{e.explanation}</p>
                {e.correct === false && rec && (
                  <button type="button" className="no-print mt-2 text-sm font-medium text-accent-700 hover:underline" onClick={() => actions.startPractice(rec)} disabled={actions.pendingId !== null}>
                    Targeted practice: {rec.title}
                  </button>
                )}
              </li>
            );
          })}
          {shownEvidence.length === 0 && <p className="text-sm text-ink-soft">No incorrect answers.</p>}
        </ol>
      </section>

      {/* 4 — Next useful action */}
      <section className="card" aria-labelledby="next-title">
        <SectionTitle id="next-title" description="The most useful next step based on this evidence.">
          4. What to do next
        </SectionTitle>
        {actions.error ? <div className="mb-3"><ErrorState error={actions.error} compact onRetry={actions.clearError} /></div> : null}
        {r.recommendations.length > 0 ? (
          <RecommendationList recommendations={r.recommendations} onStart={actions.startPractice} pendingId={actions.pendingId} conceptLabel={conceptLabel} />
        ) : (
          <p className="text-sm text-ink-soft">No targeted practice is recommended from this assessment.</p>
        )}
        <div className="mt-5 flex items-start gap-3 rounded-xl bg-canvas p-4 text-sm">
          <CalendarClock className="mt-0.5 size-5 shrink-0 text-accent-500" aria-hidden />
          {r.reassessment_due_at ? (
            <p>
              <span className="font-medium">Delayed check scheduled for {formatDate(r.reassessment_due_at)}</span> ({relativeDays(r.reassessment_due_at)}). Equivalent questions then will show
              how much you retained. It will appear on your dashboard when it is due.
            </p>
          ) : (
            <p>No follow-up check is scheduled from this assessment.</p>
          )}
        </div>
      </section>
    </article>
  );
}

function ProfileList({ metrics }: { metrics: DimensionMetric[] }) {
  return (
    <ul className="flex flex-col divide-y divide-line">
      {DIMENSIONS.map((d) => {
        const m = metrics.find((x) => x.dimension === d) ?? { dimension: d, accuracy: null, mean_confidence: null, sample_count: 0 };
        const level = evidenceLevel(m.sample_count);
        return (
          <li key={d} className="flex items-start justify-between gap-3 py-3 first:pt-0">
            <div>
              <p className="font-medium">{DIMENSION_LABEL[d]}</p>
              <p className="text-xs text-ink-faint">{DIMENSION_HINT[d]}</p>
              {level === "none" && (
                <p className="mt-1 text-xs text-ink-soft">
                  {d === "retention" ? "Measured by a delayed check with equivalent questions — never from an immediate test." : "Not yet assessed."}
                </p>
              )}
            </div>
            <div className="flex flex-col items-end gap-1 text-right">
              {level !== "none" && (
                <span className="text-sm tabular-nums">
                  <span className="font-semibold">{formatPercent(m.accuracy)}</span>
                  <span className="text-ink-faint"> accuracy · {formatPercent(m.mean_confidence)} confidence</span>
                </span>
              )}
              <EvidenceBadge count={m.sample_count} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function TransferGap({ value, metrics }: { value: number | null; metrics: DimensionMetric[] }) {
  const recall = metrics.find((m) => m.dimension === "recall");
  const transfer = metrics.find((m) => m.dimension === "transfer");
  const low = (recall?.sample_count ?? 0) < 3 || (transfer?.sample_count ?? 0) < 3;
  return (
    <div className="rounded-xl border border-line p-4">
      <p className="text-sm text-ink-soft">Transfer gap (recall − transfer accuracy)</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{formatPp(value)}</p>
      <p className="mt-1 text-sm text-ink-soft">
        {value === null
          ? "Needs scored answers for both recall and transfer questions."
          : value > 10
            ? "You did better on familiar recall questions than when the idea appeared in a new context. Disguised questions are a good place to practise."
            : "You recognised the idea in unfamiliar contexts about as well as on direct recall questions."}
      </p>
      {value !== null && low && <p className="mt-1 text-xs text-warn">Based on few questions; question difficulty may also play a part.</p>}
    </div>
  );
}
