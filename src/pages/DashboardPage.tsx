import { ArrowRight, BookOpen, ClipboardList, Database, Plus } from "lucide-react";
import { Link } from "react-router";
import { CalibrationChart, DimensionHeatmap } from "../components/charts";
import { HistoryTable } from "../components/HistoryTable";
import { RecommendationList } from "../components/RecommendationList";
import { ReassessmentList } from "../components/ReassessmentList";
import { EmptyState, ErrorState, EvidenceBadge, LoadingState, PageHeader, SectionTitle, StatTile } from "../components/ui";
import { useAsync } from "../hooks/useAsync";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { useStartActions } from "../hooks/useStartActions";
import { describeGap, formatPercent, formatPp } from "../lib/format";
import { useApi } from "../services/ApiContext";
import { MockIllusionApi } from "../services/mockApi";
import { DIMENSIONS } from "../types/api";

export function DashboardPage() {
  useDocumentTitle("Dashboard");
  const api = useApi();
  const state = useAsync(() => api.getDashboard(), [api]);
  const actions = useStartActions();

  const startButton = (
    <Link to="/assessments/new" className="btn-primary">
      <Plus className="size-4" aria-hidden /> Start assessment
    </Link>
  );

  if (state.status === "loading") return <LoadingState label="Loading your dashboard…" />;
  if (state.status === "error")
    return (
      <>
        <PageHeader title="Dashboard" />
        <ErrorState error={state.error} onRetry={state.reload} />
      </>
    );

  const d = state.data;
  const isEmpty = d.recent_assessments.length === 0;

  if (isEmpty) {
    return (
      <>
        <PageHeader title="Welcome to Illusion" description="Find out how well your confidence matches what you can actually do — then practise where it matters." />
        <EmptyState
          icon={<ClipboardList className="size-8" aria-hidden />}
          title="No assessments yet"
          action={
            <div className="flex flex-wrap justify-center gap-2">
              {startButton}
              {api instanceof MockIllusionApi && (
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    api.loadSampleHistory();
                    state.reload();
                  }}
                >
                  <Database className="size-4" aria-hidden /> Load sample history
                </button>
              )}
            </div>
          }
        >
          Start with a short diagnostic. For each answer you will say how confident you are before seeing any result, so your report can compare
          prediction with performance.
          {api instanceof MockIllusionApi && <span className="mt-2 block">In demo mode you can also load a clearly labelled sample history.</span>}
        </EmptyState>
      </>
    );
  }

  const due = d.upcoming_reassessments.filter((r) => r.status === "due");
  const inProgress = d.recent_assessments.find((a) => a.status === "in_progress");

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Your confidence and accuracy, measured on the same scored answers across completed assessments."
        actions={startButton}
      />

      {inProgress && (
        <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-accent-200 bg-accent-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm">
            <span className="font-medium">You have an unfinished {inProgress.mode} assessment</span> on {inProgress.topic_name}.
          </p>
          <Link to={`/assessments/${inProgress.id}`} className="btn-secondary">
            Resume <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      )}

      <section aria-labelledby="summary-title" className="mb-8">
        <h2 id="summary-title" className="sr-only">
          Summary
        </h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatTile label="Mean confidence" tone="confidence" value={formatPercent(d.mean_confidence)} hint="Predicted chance of being correct" />
          <StatTile label="Accuracy" tone="accuracy" value={formatPercent(d.accuracy)} hint="Scored answers that were correct" />
          <StatTile label="Calibration gap" tone="gap" value={formatPp(d.calibration_gap_pp)} hint="Confidence minus accuracy" />
          <StatTile label="Scored answers" value={d.scored_count} hint={<EvidenceBadge count={d.scored_count} />} />
        </div>
        <p className="mt-3 text-sm text-ink-soft">{describeGap(d.calibration_gap_pp, d.scored_count)}</p>
      </section>

      <div className="grid gap-6 xl:grid-cols-5">
        <section className="card xl:col-span-3" aria-labelledby="dims-title">
          <SectionTitle id="dims-title" description="Confidence compared with accuracy for each kind of question.">
            Understanding by dimension
          </SectionTitle>
          <CalibrationChart metrics={d.dimensions} />
        </section>

        <section className="card xl:col-span-2" aria-labelledby="recs-title">
          <SectionTitle id="recs-title" description="Based on your most recent completed assessment.">
            Recommended practice
          </SectionTitle>
          {actions.error ? <div className="mb-3"><ErrorState error={actions.error} compact onRetry={actions.clearError} /></div> : null}
          {d.recommendations.length ? (
            <RecommendationList recommendations={d.recommendations} onStart={actions.startPractice} pendingId={actions.pendingId} />
          ) : (
            <EmptyState icon={<BookOpen className="size-6" aria-hidden />} title="No recommendations yet">
              Complete an assessment to get targeted practice.
            </EmptyState>
          )}
        </section>
      </div>

      {d.topic_breakdown && d.topic_breakdown.length > 0 && (
        <section className="card mt-6" aria-labelledby="heat-title">
          <SectionTitle id="heat-title" description="Accuracy by topic and dimension. Cells show the number of scored answers.">
            Topic breakdown
          </SectionTitle>
          <DimensionHeatmap
            rows={d.topic_breakdown.map((t) => ({ key: t.topic_id, label: t.topic_name, metrics: t.dimensions }))}
            dimensions={DIMENSIONS}
          />
        </section>
      )}

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <section className="card" aria-labelledby="re-title">
          <SectionTitle id="re-title" description="Equivalent questions after a gap measure what you retained.">
            Follow-up checks {due.length > 0 && <span className="ml-1 text-sm font-normal text-accent-700">({due.length} due)</span>}
          </SectionTitle>
          {d.upcoming_reassessments.length ? (
            <ReassessmentList items={d.upcoming_reassessments} onStart={actions.startReassessment} pendingId={actions.pendingId} />
          ) : (
            <p className="text-sm text-ink-soft">Completing a diagnostic schedules a delayed check.</p>
          )}
        </section>
        <section className="card" aria-labelledby="recent-title">
          <div className="flex items-start justify-between gap-2">
            <SectionTitle id="recent-title">Recent assessments</SectionTitle>
            <Link to="/history" className="text-sm font-medium text-accent-700 hover:underline">
              View all
            </Link>
          </div>
          <HistoryTable entries={d.recent_assessments} compact />
        </section>
      </div>
    </>
  );
}
