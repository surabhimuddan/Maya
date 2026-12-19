import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DashboardPage } from "../src/pages/DashboardPage";
import { HistoryPage } from "../src/pages/HistoryPage";
import { ResultsPage } from "../src/pages/ResultsPage";
import { comparePhases } from "../src/lib/phases";
import type { HistoryEntry } from "../src/types/api";
import { makeMockApi, renderAt } from "./helpers";

describe("pages", () => {
  it("dashboard shows an empty state for a new student", async () => {
    renderAt(makeMockApi(), "/", "/", <DashboardPage />);
    expect(await screen.findByText("No assessments yet")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Start assessment/ })).toHaveAttribute("href", "/assessments/new");
  });

  it("history shows an empty state with no assessments", async () => {
    renderAt(makeMockApi(), "/history", "/history", <HistoryPage />);
    expect(await screen.findByText("Nothing here yet")).toBeInTheDocument();
  });

  it("results page shows backend values, sample counts and unmeasured retention", async () => {
    const api = makeMockApi();
    api.loadSampleHistory();
    const [entry] = await api.listAssessments({ topic_id: "dsa-binary-search", mode: "diagnostic" });
    const result = await api.getResults(entry.id);
    renderAt(api, `/assessments/${entry.id}/results`, "/assessments/:assessmentId/results", <ResultsPage />);
    await screen.findByText(/What you predicted/);
    expect(screen.getByText(`${Math.round(result.accuracy!)}%`, { selector: "div" })).toBeInTheDocument();
    expect(screen.getByText(/Measured by a delayed check/)).toBeInTheDocument();
    expect(screen.getByText(/Mock results/)).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /Start practice/ }).length).toBeGreaterThan(0);
  });

  it("results page explains when the assessment is not finished", async () => {
    const api = makeMockApi();
    const s = await api.createAssessment({ topic_id: "dsa-stacks", mode: "diagnostic", difficulty: "beginner", question_count: 4 });
    renderAt(api, `/assessments/${s.id}/results`, "/assessments/:assessmentId/results", <ResultsPage />);
    expect(await screen.findByText("This assessment is not finished yet")).toBeInTheDocument();
  });
});

describe("phase comparison", () => {
  const base: HistoryEntry = {
    id: "x", topic_id: "t", topic_name: "T", mode: "diagnostic", status: "completed",
    created_at: "2026-01-01T00:00:00Z", completed_at: "2026-01-01T00:10:00Z", accuracy: 50, mean_confidence: 70, scored_count: 5,
  };
  it("never infers a delayed (retention) result", () => {
    const [c] = comparePhases([
      { ...base, id: "a" },
      { ...base, id: "b", completed_at: "2026-01-05T00:00:00Z" },
      { ...base, id: "c", completed_at: "2026-01-20T00:00:00Z" },
    ]);
    expect(c.pre?.id).toBe("a");
    expect(c.post?.id).toBe("c");
    expect(c.delayed).toBeUndefined();
    expect(c.derived).toBe(true);
  });
  it("uses server-provided phases when present", () => {
    const [c] = comparePhases([
      { ...base, id: "a", phase: "pre_test" },
      { ...base, id: "d", phase: "delayed", completed_at: "2026-02-01T00:00:00Z" },
    ]);
    expect([c.pre?.id, c.post, c.delayed?.id, c.derived]).toEqual(["a", undefined, "d", false]);
  });
});
