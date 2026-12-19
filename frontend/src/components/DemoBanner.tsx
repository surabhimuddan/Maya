import { FlaskConical } from "lucide-react";

export function DemoBanner() {
  return (
    <div role="note" className="no-print flex items-center justify-center gap-2 bg-accent-800 px-4 py-1.5 text-center text-xs font-medium text-white">
      <FlaskConical className="size-3.5 shrink-0" aria-hidden />
      <span>
        Demo mode — all questions, scores and history are sample data stored only in this browser. Nothing is sent to a server.
      </span>
    </div>
  );
}
