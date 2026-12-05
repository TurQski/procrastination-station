import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EditGoal } from "./edit-goal";
import type { Goal } from "@/lib/models";
const goal: Goal = {
  id: "goal-a",
  user_id: "a",
  title: "Build a useful portfolio",
  description: "A first version",
  deadline: "2026-12-10",
  created_at: "",
  updated_at: "",
  tasks: [
    {
      id: "task-a",
      goal_id: "goal-a",
      title: "Write case study",
      description: "Make it concrete",
      estimated_minutes: 20,
      due_date: "2026-12-08",
      position: 0,
      completed: true,
      created_at: "",
    },
  ],
};
const fetcher = vi.fn();
beforeEach(() => {
  fetcher.mockReset();
  vi.stubGlobal("fetch", fetcher);
});
afterEach(() => vi.unstubAllGlobals());
describe("goal editing", () => {
  it("saves only editable fields through the existing API", async () => {
    const user = userEvent.setup();
    const onSaved = vi.fn().mockResolvedValue(undefined);
    fetcher.mockResolvedValue(new Response(JSON.stringify({ goal })));
    render(
      <EditGoal
        goal={goal}
        onSaved={onSaved}
        onCancel={vi.fn()}
        onExpired={vi.fn()}
      />,
    );
    await user.clear(screen.getByLabelText("Goal title"));
    await user.type(
      screen.getByLabelText("Goal title"),
      "Build a focused portfolio",
    );
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(onSaved).toHaveBeenCalledOnce());
    expect(fetcher).toHaveBeenCalledWith(
      "/api/goals/goal-a",
      expect.objectContaining({
        method: "PATCH",
        body: JSON.stringify({
          title: "Build a focused portfolio",
          description: goal.description,
          deadline: goal.deadline,
        }),
      }),
    );
  });
  it("blocks invalid titles and deadlines earlier than tasks while preserving the form", async () => {
    const user = userEvent.setup();
    render(
      <EditGoal
        goal={goal}
        onSaved={vi.fn()}
        onCancel={vi.fn()}
        onExpired={vi.fn()}
      />,
    );
    await user.clear(screen.getByLabelText("Goal title"));
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(fetcher).not.toHaveBeenCalled();
    await user.type(screen.getByLabelText("Goal title"), goal.title);
    await user.clear(screen.getByLabelText("Goal deadline"));
    await user.type(screen.getByLabelText("Goal deadline"), "2026-12-07");
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "earlier than an existing task",
    );
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("handles session expiry and preserves failed edits for retry", async () => {
    const user = userEvent.setup();
    const expired = vi.fn();
    fetcher.mockResolvedValue(
      new Response(JSON.stringify({ error: "Session ended" }), { status: 401 }),
    );
    render(
      <EditGoal
        goal={goal}
        onSaved={vi.fn()}
        onCancel={vi.fn()}
        onExpired={expired}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(expired).toHaveBeenCalledOnce());
    expect(screen.getByLabelText("Goal title")).toHaveValue(goal.title);
  });
});
