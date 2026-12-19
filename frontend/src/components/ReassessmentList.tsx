import { CalendarClock, Loader2, Play } from "lucide-react";
import type { ID, Reassessment } from "../types/api";
import { formatDate, relativeDays } from "../lib/format";
import { Badge } from "./ui";

export function ReassessmentList({ items, onStart, pendingId }: { items: Reassessment[]; onStart: (id: ID) => void; pendingId: ID | null }) {
  return (
    <ul className="flex flex-col gap-3">
      {items.map((r) => (
        <li key={r.id} className="flex flex-col gap-3 rounded-xl border border-line p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-3">
            <CalendarClock className="mt-0.5 size-5 shrink-0 text-accent-500" aria-hidden />
            <div>
              <p className="font-medium">{r.topic_name} — delayed check</p>
              <p className="text-sm text-ink-soft">
                {r.status === "completed" ? "Completed" : `Due ${formatDate(r.due_at)} (${relativeDays(r.due_at)})`}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge tone={r.status === "due" ? "accent" : r.status === "completed" ? "good" : "neutral"}>
              {r.status === "due" ? "Due now" : r.status === "completed" ? "Completed" : "Upcoming"}
            </Badge>
            {r.status === "due" && (
              <button type="button" className="btn-primary no-print" disabled={pendingId !== null} onClick={() => onStart(r.id)} aria-label={`Start delayed check for ${r.topic_name}`}>
                {pendingId === r.id ? <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden /> : <Play className="size-4" aria-hidden />}
                Start
              </button>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
