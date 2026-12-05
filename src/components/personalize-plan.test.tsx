import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PersonalizePlan } from "./personalize-plan";
import { generatePlan } from "@/lib/planner";
const generated = generatePlan(
  { goal: "Build my portfolio website", targetDate: "2026-12-10", minutes: 60 },
  "2026-12-05",
);
if (!generated.ok) throw new Error("Test plan invalid");
const plan = generated.plan;
const fetcher = vi.fn();
beforeEach(() => {
  fetcher.mockReset();
  vi.stubGlobal("fetch", fetcher);
});
afterEach(() => vi.unstubAllGlobals());
describe("optional AI planning interface", () => {
  it("requires sign-in after a 401 and leaves the existing preview intact", async () => {
    const user = userEvent.setup();
    const done = vi.fn();
    fetcher.mockResolvedValue(
      new Response(JSON.stringify({ error: "Sign in" }), { status: 401 }),
    );
    render(<PersonalizePlan plan={plan} onGenerated={done} />);
    await user.click(
      screen.getByRole("button", { name: "Personalize with AI" }),
    );
    expect(
      await screen.findByRole("heading", { name: "Sign in to keep going." }),
    ).toBeInTheDocument();
    expect(done).not.toHaveBeenCalled();
  });
  it("passes a labelled fallback to the parent instead of claiming AI success", async () => {
    const user = userEvent.setup();
    const done = vi.fn();
    const value = {
      plan: { ...plan, source: "deterministic" },
      message: "AI unavailable. Rule-based fallback.",
    };
    fetcher.mockResolvedValue(new Response(JSON.stringify(value)));
    render(<PersonalizePlan plan={plan} onGenerated={done} />);
    await user.click(
      screen.getByRole("button", { name: "Personalize with AI" }),
    );
    await waitFor(() => expect(done).toHaveBeenCalledWith(value));
  });
  it("ignores late responses after the user changes the planning input", async () => {
    const user = userEvent.setup();
    const done = vi.fn();
    let finish!: (response: Response) => void;
    fetcher.mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          finish = resolve;
        }),
    );
    const view = render(<PersonalizePlan plan={plan} onGenerated={done} />);
    await user.click(
      screen.getByRole("button", { name: "Personalize with AI" }),
    );
    view.unmount();
    finish(
      new Response(
        JSON.stringify({
          plan: { ...plan, source: "ai" },
          message: "AI suggestions",
        }),
      ),
    );
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(done).not.toHaveBeenCalled();
  });
});
