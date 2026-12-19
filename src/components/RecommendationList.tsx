import { Lightbulb, Loader2, Play } from "lucide-react";
import type { ID, Recommendation } from "../types/api";

export function RecommendationList({
  recommendations,
  onStart,
  pendingId,
  conceptLabel,
}: {
  recommendations: Recommendation[];
  onStart: (rec: Recommendation) => void;
  pendingId: ID | null;
  conceptLabel?: (conceptId: ID) => string | undefined;
}) {
  return (
    <ul className="flex flex-col gap-3">
      {recommendations.map((rec) => (
        <li key={rec.id} className="flex flex-col gap-3 rounded-xl border border-line p-4">
          <div className="flex min-w-0 gap-3">
            <Lightbulb className="mt-0.5 size-5 shrink-0 text-accent-500" aria-hidden />
            <div className="min-w-0">
              <p className="font-medium">{rec.title}</p>
              <p className="text-sm text-ink-soft">{rec.description}</p>
              {conceptLabel?.(rec.concept_id) && <p className="mt-1 text-xs text-ink-faint">Concept: {conceptLabel(rec.concept_id)}</p>}
            </div>
          </div>
          <button
            type="button"
            className="btn-secondary no-print self-start sm:ml-8"
            onClick={() => onStart(rec)}
            disabled={pendingId !== null}
            aria-label={`Start practice: ${rec.title}`}
          >
            {pendingId === rec.id ? <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden /> : <Play className="size-4" aria-hidden />}
            {pendingId === rec.id ? "Starting…" : "Start practice"}
          </button>
        </li>
      ))}
    </ul>
  );
}
