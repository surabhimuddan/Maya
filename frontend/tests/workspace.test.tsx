import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { AssessmentWorkspacePage } from "../src/pages/AssessmentWorkspacePage";
import { networkError } from "../src/services/errors";
import { makeMockApi, renderAt } from "./helpers";

async function setup(mode: "diagnostic" | "practice" = "diagnostic") {
  const api = makeMockApi();
  const s = await api.createAssessment({ topic_id: "dsa-stacks", mode, difficulty: "beginner", question_count: 4 });
  renderAt(api, `/assessments/${s.id}`, "/assessments/:assessmentId", <AssessmentWorkspacePage />);
  await screen.findByText(/Question 1 of 4/);
  return { api, s, user: userEvent.setup() };
}

describe("assessment workspace", () => {
  it("starts with no confidence and blocks submission until it is set", async () => {
    const { user } = await setup();
    expect(screen.getByText("Not set")).toBeInTheDocument();
    await user.click(screen.getAllByRole("radio")[0]);
    const submit = screen.getByRole("button", { name: "Submit answer" });
    expect(submit).toBeDisabled();
    await user.click(screen.getByRole("button", { name: /Fairly sure/ }));
    expect(screen.getByText("75%")).toBeInTheDocument();
    expect(submit).toBeEnabled();
  });

  it("records the chosen confidence with the answer", async () => {
    const { api, s, user } = await setup();
    const spy = vi.spyOn(api, "submitAnswer");
    await user.click(screen.getAllByRole("radio")[1]);
    await user.type(screen.getByLabelText("Exact confidence percentage"), "42");
    await user.click(screen.getByRole("button", { name: "Submit answer" }));
    await screen.findByText(/Question 2 of 4/);
    expect(spy).toHaveBeenCalledWith(s.id, { question_id: "q-st-01", answer: "b", confidence: 42 });
  });

  it("shows no correctness, answer key or explanation during a diagnostic", async () => {
    const { user } = await setup("diagnostic");
    await user.click(screen.getAllByRole("radio")[1]); // a wrong answer
    await user.click(screen.getByRole("button", { name: /Certain/ }));
    await user.click(screen.getByRole("button", { name: "Submit answer" }));
    await screen.findByText(/Question 2 of 4/);
    expect(screen.queryByText(/Incorrect|Correct\b|Expected answer|Feedback/)).not.toBeInTheDocument();
    expect(screen.queryByText(/LIFO\)/)).not.toBeInTheDocument();
  });

  it("shows feedback after an accepted practice answer", async () => {
    const { user } = await setup("practice");
    await user.click(screen.getAllByRole("radio")[1]);
    await user.click(screen.getByRole("button", { name: /Unsure/ }));
    await user.click(screen.getByRole("button", { name: "Submit answer" }));
    const fb = await screen.findByRole("heading", { name: "Feedback" });
    expect(within(fb.parentElement!.parentElement!).getByText("Incorrect")).toBeInTheDocument();
    expect(screen.getByText(/Expected answer/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Next question/ }));
    await screen.findByText(/Question 2 of 4/);
  });

  it("locks the answer after a lost response and retries with the identical request exactly once", async () => {
    const { api, s, user } = await setup();
    const real = api.submitAnswer.bind(api);
    let calls = 0;
    const spy = vi.spyOn(api, "submitAnswer").mockImplementation(async (id, body) => {
      calls += 1;
      if (calls === 1) {
        await real(id, body); // server records it…
        throw networkError("Response lost"); // …but the response never arrives
      }
      return real(id, body);
    });
    await user.click(screen.getAllByRole("radio")[0]);
    await user.click(screen.getByRole("button", { name: /Even odds/ }));
    const submit = screen.getByRole("button", { name: "Submit answer" });
    await user.dblClick(submit); // double click must not double-submit
    await screen.findByText("Your answer could not be confirmed");
    expect(spy).toHaveBeenCalledTimes(1);
    expect(screen.getAllByRole("radio")[1]).toBeDisabled();

    await user.click(screen.getByRole("button", { name: /Retry submission/ }));
    await screen.findByText(/Question 2 of 4/);
    expect(spy).toHaveBeenCalledTimes(2);
    expect(spy.mock.calls[1][1]).toEqual(spy.mock.calls[0][1]);
    const session = await api.getAssessment(s.id);
    expect(session.answered_count).toBe(1); // recorded once, not twice
  });

  it("finishes and navigates to results after all answers", async () => {
    const { user } = await setup();
    for (let i = 0; i < 4; i++) {
      await screen.findByText(new RegExp(`Question ${i + 1} of 4`));
      const radios = screen.queryAllByRole("radio");
      if (radios.length) await user.click(radios[0]);
      else {
        const box = screen.queryByRole("textbox", { name: /Your code/ }) ?? screen.getByRole("textbox", { name: "Your answer" });
        await user.type(box, "1");
      }
      await user.click(screen.getByRole("button", { name: /Even odds/ }));
      await user.click(screen.getByRole("button", { name: "Submit answer" }));
    }
    await user.click(await screen.findByRole("button", { name: "Finish and see report" }));
    await waitFor(() => expect(screen.getByTestId("navigated")).toBeInTheDocument());
  });
});
