import { describe, it, expect } from "vitest";
import { validateGeneratedTasks } from "./ai-plan";
const input = {
  goal: "Build my portfolio website",
  targetDate: "2026-12-10",
  minutes: 60,
};
const tasks = Array.from({ length: 5 }, (_, index) => ({
  title: `Create portfolio section ${index + 1}`,
  description: "Draft a concrete section of the portfolio site.",
  minutes: 12,
  suggestedDate: "2026-12-05",
}));
describe("structured AI plan validation", () => {
  it("accepts bounded goal-specific tasks respecting the effort and deadline", () => {
    expect(validateGeneratedTasks({ tasks }, input, "2026-12-05")).toEqual(
      tasks,
    );
  });
  it("rejects missing tasks, extra fields, and invalid duration totals", () => {
    for (const value of [
      { tasks: tasks.slice(1) },
      { tasks, citations: ["invented"] },
      { tasks: tasks.map((task) => ({ ...task, minutes: 11 })) },
    ])
      expect(() =>
        validateGeneratedTasks(value, input, "2026-12-05"),
      ).toThrow();
  });
  it("rejects dates outside the plan and out-of-order scheduling", () => {
    for (const date of ["2026-12-04", "2026-12-11", "2026-02-30"])
      expect(() =>
        validateGeneratedTasks(
          { tasks: tasks.map((task) => ({ ...task, suggestedDate: date })) },
          input,
          "2026-12-05",
        ),
      ).toThrow();
    expect(() =>
      validateGeneratedTasks(
        {
          tasks: tasks.map((task, i) => ({
            ...task,
            suggestedDate: i === 0 ? "2026-12-09" : "2026-12-05",
          })),
        },
        input,
        "2026-12-05",
      ),
    ).toThrow();
  });
  it("rejects duplicated titles and unsupported research links", () => {
    expect(() =>
      validateGeneratedTasks(
        {
          tasks: tasks.map((task) => ({
            ...task,
            title: "Repeated generic title",
          })),
        },
        input,
        "2026-12-05",
      ),
    ).toThrow();
    expect(() =>
      validateGeneratedTasks(
        {
          tasks: tasks.map((task) => ({
            ...task,
            description: "Use https://invented.example as a verified source",
          })),
        },
        input,
        "2026-12-05",
      ),
    ).toThrow();
  });
});
