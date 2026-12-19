import { useCallback, useState } from "react";
import { useNavigate } from "react-router";
import { useApi } from "../services/ApiContext";
import type { ID, Recommendation } from "../types/api";

export const PRACTICE_DEFAULTS = { difficulty: "intermediate" as const, question_count: 4 };

/** Start targeted practice from a recommendation, or a due reassessment. */
export function useStartActions() {
  const api = useApi();
  const navigate = useNavigate();
  const [pendingId, setPendingId] = useState<ID | null>(null);
  const [error, setError] = useState<unknown>(null);

  const startPractice = useCallback(
    async (rec: Recommendation) => {
      if (pendingId) return;
      setPendingId(rec.id);
      setError(null);
      try {
        const session = await api.createAssessment({
          topic_id: rec.topic_id,
          mode: "practice",
          recommendation_id: rec.id,
          ...PRACTICE_DEFAULTS,
        });
        navigate(`/assessments/${session.id}`);
      } catch (err) {
        setError(err);
      } finally {
        setPendingId(null);
      }
    },
    [api, navigate, pendingId],
  );

  const startReassessment = useCallback(
    async (id: ID) => {
      if (pendingId) return;
      setPendingId(id);
      setError(null);
      try {
        const session = await api.startReassessment(id);
        navigate(`/assessments/${session.id}`);
      } catch (err) {
        setError(err);
      } finally {
        setPendingId(null);
      }
    },
    [api, navigate, pendingId],
  );

  return { startPractice, startReassessment, pendingId, error, clearError: () => setError(null) };
}
