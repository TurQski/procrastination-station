import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { RoadmapView } from "./roadmap-view";
import { roadmapFixture } from "../../tests/fixtures/adaptive";
describe("shared roadmap rendering", () => {
  it("keeps later phases collapsed and displays milestones, dependencies and habit guidance", async () => {
    const r = roadmapFixture();
    const { container } = render(<RoadmapView roadmap={{ ...r.roadmap, context: r.input.context }} tasks={r.tasks}/>);
    expect(container.querySelectorAll("details[open]")).toHaveLength(1);
    expect(screen.getByText("Recurring habit guidance")).toBeVisible();
    expect(screen.getByText(r.roadmap.actions[1].recurrence)).toBeVisible();
    expect(screen.getAllByText("Milestone checkpoint")[2]).not.toBeVisible();
    await userEvent.click(screen.getByText(/Phase 3:/)); expect(screen.getAllByText("Milestone checkpoint")[2]).toBeVisible();
    expect(screen.getAllByText(/After:/).length).toBe(8);
  });
  it("preserves existing completion and toggles only the supplied task identity", async () => {
    const r = roadmapFixture(3), toggle = vi.fn();
    render(<RoadmapView roadmap={{ ...r.roadmap, context: r.input.context }} tasks={r.tasks.map((task, i) => ({ ...task, id: `task-${i}`, completed: i === 0 }))} onToggle={toggle}/>);
    const task = screen.getByRole("checkbox", { name: r.tasks[0].title }); expect(task).toBeChecked();
    await userEvent.click(task); expect(toggle).toHaveBeenCalledWith("task-0", false);
  });
  it("does not crash on legacy or malformed metadata", () => {
    const { container } = render(<RoadmapView roadmap={null} tasks={[]}/>); expect(container).toBeEmptyDOMElement();
  });
});
