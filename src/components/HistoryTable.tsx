import { Link } from "react-router";
import type { HistoryEntry } from "../types/api";
import { formatDate, formatPercent, MODE_LABEL, PHASE_LABEL } from "../lib/format";
import { Badge } from "./ui";

/** Responsive list: a table on wide screens, stacked cards on narrow ones. */
export function HistoryTable({ entries, compact = false }: { entries: HistoryEntry[]; compact?: boolean }) {
  if (entries.length === 0) return <p className="text-sm text-ink-soft">No assessments match.</p>;
  const action = (e: HistoryEntry) =>
    e.status === "completed" ? (
      <Link to={`/assessments/${e.id}/results`} className="font-medium text-accent-700 hover:underline">
        View report<span className="sr-only"> for {e.topic_name}, {formatDate(e.created_at)}</span>
      </Link>
    ) : (
      <Link to={`/assessments/${e.id}`} className="font-medium text-accent-700 hover:underline">
        Resume<span className="sr-only"> {e.topic_name}</span>
      </Link>
    );
  const tags = (e: HistoryEntry) => (
    <span className="flex flex-wrap gap-1">
      <Badge tone={e.mode === "diagnostic" ? "accent" : "neutral"}>{MODE_LABEL[e.mode]}</Badge>
      {e.phase && <Badge tone="info">{PHASE_LABEL[e.phase]}</Badge>}
      {e.status === "in_progress" && <Badge tone="warn">In progress</Badge>}
    </span>
  );

  return (
    <>
      <ul className={`flex flex-col gap-2 ${compact ? "" : "md:hidden"}`}>
        {entries.map((e) => (
          <li key={e.id} className="rounded-xl border border-line p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-medium">{e.topic_name}</p>
                <p className="text-xs text-ink-faint">{formatDate(e.created_at)}</p>
              </div>
              {tags(e)}
            </div>
            <div className="mt-2 flex items-center justify-between text-sm">
              <span className="text-ink-soft tabular-nums">
                {e.status === "completed" ? (
                  <>
                    Accuracy {formatPercent(e.accuracy)} · Confidence {formatPercent(e.mean_confidence)} · n = {e.scored_count}
                  </>
                ) : (
                  "Not finished"
                )}
              </span>
              {action(e)}
            </div>
          </li>
        ))}
      </ul>
      {!compact && (
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="text-left text-ink-soft">
                <th scope="col" className="border-b border-line px-3 py-2 font-medium">Date</th>
                <th scope="col" className="border-b border-line px-3 py-2 font-medium">Topic</th>
                <th scope="col" className="border-b border-line px-3 py-2 font-medium">Type</th>
                <th scope="col" className="border-b border-line px-3 py-2 font-medium">Confidence</th>
                <th scope="col" className="border-b border-line px-3 py-2 font-medium">Accuracy</th>
                <th scope="col" className="border-b border-line px-3 py-2 font-medium">Scored</th>
                <th scope="col" className="border-b border-line px-3 py-2 font-medium"><span className="sr-only">Action</span></th>
              </tr>
            </thead>
            <tbody>
              {entries.map((e) => (
                <tr key={e.id}>
                  <td className="border-b border-line px-3 py-2.5 whitespace-nowrap">{formatDate(e.created_at)}</td>
                  <td className="border-b border-line px-3 py-2.5 font-medium">{e.topic_name}</td>
                  <td className="border-b border-line px-3 py-2.5">{tags(e)}</td>
                  <td className="border-b border-line px-3 py-2.5 tabular-nums">{formatPercent(e.mean_confidence)}</td>
                  <td className="border-b border-line px-3 py-2.5 tabular-nums">{formatPercent(e.accuracy)}</td>
                  <td className="border-b border-line px-3 py-2.5 tabular-nums">{e.status === "completed" ? e.scored_count : "—"}</td>
                  <td className="border-b border-line px-3 py-2.5 text-right whitespace-nowrap">{action(e)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
