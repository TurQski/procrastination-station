import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { AdaptivePlanning, emptyContext } from "./adaptive-planning";
import { generatePlan } from "@/lib/planner";
const initial = generatePlan({ goal: "Start going to the gym", targetDate: "2026-12-12", minutes: 60 }, "2026-12-05");
if (!initial.ok) throw new Error("Fixture invalid");
const plan = initial.plan;
const fetcher = vi.fn(), done = vi.fn();
function Panel() { const [context, onContext] = useState(emptyContext); return <AdaptivePlanning plan={plan} context={context} onContext={onContext} deadlineConfirmed={false} onGenerated={done}/>; }
const analysis = { source: "ai", analysis: { scope: "multiweek", explanation: "Build a consistent routine over several weeks.", suggestedTargetDate: "2027-03-05", questions: [{ question: "What equipment can you access?", options: ["Gym", "Home"] }] }, message: "One optional round." };
beforeEach(() => { fetcher.mockReset(); done.mockReset(); vi.stubGlobal("fetch", fetcher); });
afterEach(() => vi.unstubAllGlobals());
describe("single-round clarification UI", () => {
  it("does not present fallback scope as an AI classification or ask questions twice", async () => {
    const user = userEvent.setup(); fetcher.mockResolvedValue(new Response(JSON.stringify({ ...analysis, source: "deterministic", analysis: { ...analysis.analysis, questions: [] }, message: "Analysis unavailable." })));
    render(<Panel/>); await user.click(screen.getByRole("button", { name: "Personalize with AI" }));
    expect(await screen.findByRole("heading", { name: "Choose your planning settings" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Skip questions" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Generate my roadmap" })).toBeVisible();
  });
  it("supports choices/free text, preserves context, and goes directly to generation", async () => {
    const user = userEvent.setup();
    fetcher.mockResolvedValueOnce(new Response(JSON.stringify(analysis))).mockResolvedValueOnce(new Response(JSON.stringify({ plan, message: "fallback" })));
    render(<Panel/>);
    await user.click(screen.getByText("Add planning details (optional)"));
    await user.type(screen.getByLabelText("Experience, constraints and what done looks like"), "I am a beginner.");
    await user.click(screen.getByRole("button", { name: "Personalize with AI" }));
    await user.selectOptions(await screen.findByLabelText("Suggested answers for question 1"), "Gym");
    await user.clear(screen.getByLabelText("Your answer 1 (optional)"));
    await user.type(screen.getByLabelText("Your answer 1 (optional)"), "Campus gym with free weights");
    await user.click(screen.getByRole("button", { name: "Generate my roadmap" }));
    await waitFor(() => expect(done).toHaveBeenCalledOnce());
    expect(fetcher.mock.calls.map(call => call[0])).toEqual(["/api/plans/analyze", "/api/plans/roadmap"]);
    const body = JSON.parse(fetcher.mock.calls[1][1].body);
    expect(body.context.details).toBe("I am a beginner."); expect(body.context.answers[0].answer).toBe("Campus gym with free weights");
    expect(body.targetDate).toBe("2027-03-05"); expect(body.context.dailyMinutes).toBeNull();
  });
  it("Skip questions generates once with no answers; zero-question analysis has no skip loop", async () => {
    const user = userEvent.setup(); fetcher.mockResolvedValueOnce(new Response(JSON.stringify(analysis))).mockResolvedValueOnce(new Response(JSON.stringify({ plan, message: "fallback" })));
    render(<Panel/>); await user.click(screen.getByRole("button", { name: "Personalize with AI" }));
    await user.click(await screen.findByRole("button", { name: "Skip questions" }));
    await waitFor(() => expect(done).toHaveBeenCalledOnce());
    expect(JSON.parse(fetcher.mock.calls[1][1].body).context.answers).toEqual([]);
  });
  it("requires sign-in and ignores late results after unmount", async () => {
    const user = userEvent.setup(); fetcher.mockResolvedValueOnce(new Response(JSON.stringify({ error: "Sign in" }), { status: 401 }));
    const view = render(<Panel/>); await user.click(screen.getByRole("button", { name: "Personalize with AI" }));
    expect(await screen.findByRole("heading", { name: "Sign in to keep going." })).toBeInTheDocument(); view.unmount();
    let finish!: (response: Response) => void;
    fetcher.mockImplementation(() => new Promise<Response>(resolve => { finish = resolve; }));
    const next = render(<Panel/>); await user.click(screen.getByRole("button", { name: "Personalize with AI" })); next.unmount(); finish(new Response(JSON.stringify(analysis)));
    await waitFor(() => expect(done).not.toHaveBeenCalled());
  });
});
