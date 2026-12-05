import { describe, it, expect } from "vitest";
import { roadmapFixture, modelFixture } from "../../tests/fixtures/adaptive";
import { adaptiveInputSchema, analysisSchema, normalizeRoadmapOutput, readRoadmap, validateRoadmap } from "./roadmap";
describe("adaptive roadmap validation", () => {
  it("assigns stable positions from nested model phases without losing meaningful metadata", () => {
    const r = roadmapFixture(); const normalized = normalizeRoadmapOutput(modelFixture(r), r.input);
    expect(normalized).toEqual({ tasks: r.tasks, roadmap: { ...r.roadmap, context: r.input.context } });
  });
  it("rejects unknown dependency titles rather than silently deleting them", () => {
    const r = roadmapFixture(); const model = modelFixture(r); model.phases[0].tasks[1].dependsOn = ["An invented task title"];
    expect(() => normalizeRoadmapOutput(model, r.input)).toThrow(/Unknown dependency/);
  });
  it("fits a suggested schedule before review without changing tasks, durations or dependencies", () => {
    const r = roadmapFixture(); const model = modelFixture(r);
    model.phases[0].tasks[1].suggestedDate = r.input.startDate;
    r.input.context.dailyMinutes = 30;
    const result = normalizeRoadmapOutput(model, r.input);
    expect(result.tasks[0].suggestedDate).toBe(r.input.startDate);
    expect(result.tasks[1].suggestedDate).not.toBe(r.input.startDate);
    expect(result.tasks.map(task => task.title)).toEqual(r.tasks.map(task => task.title));
    expect(result.tasks.map(task => task.minutes)).toEqual(r.tasks.map(task => task.minutes));
    expect(result.roadmap.actions).toEqual(r.roadmap.actions);
    expect(result.roadmap.assumptions.at(-1)).toMatch(/dates were adjusted/);
    r.input.targetDate = r.input.startDate;
    model.phases.forEach(phase => { phase.tasks.forEach(task => { task.suggestedDate = r.input.startDate; }); phase.checkpoint.suggestedDate = r.input.startDate; });
    expect(() => normalizeRoadmapOutput(model, r.input)).toThrow(/Insufficient schedule capacity/);
  });
  it("allows independent habit dates to overlap but rejects a dependency scheduled later than its action", () => {
    const r = roadmapFixture(); r.tasks[2].suggestedDate = r.tasks[0].suggestedDate; r.roadmap.actions[2].dependsOn = [0];
    expect(() => validateRoadmap({ tasks: r.tasks, roadmap: r.roadmap }, r.input)).not.toThrow();
    r.roadmap.actions[2].dependsOn = [1];
    expect(() => validateRoadmap({ tasks: r.tasks, roadmap: r.roadmap }, r.input)).toThrow(/Dependency scheduled/);
  });
  it.each([3, 5, 9, 24])("accepts %i ordered actions without forcing the old session total", count => {
    const { input, ...value } = roadmapFixture(count);
    const result = validateRoadmap(value, input);
    expect(result.tasks).toHaveLength(count);
    expect(result.roadmap.context).toEqual(input.context);
    expect(readRoadmap(result.roadmap, count)).toEqual(result.roadmap);
  });
  it("rejects missing/duplicate phase membership, cyclic dependencies and unachievable first actions", () => {
    for (const mutate of [
      (r: ReturnType<typeof roadmapFixture>) => { r.roadmap.phases[0].positions[0] = 1; },
      (r: ReturnType<typeof roadmapFixture>) => { r.roadmap.actions[1].dependsOn = [2]; },
      (r: ReturnType<typeof roadmapFixture>) => { r.roadmap.firstAction = 1; },
    ]) { const r = roadmapFixture(); mutate(r); expect(() => validateRoadmap({ tasks: r.tasks, roadmap: r.roadmap }, r.input)).toThrow(); }
  });
  it("rejects habit metadata loss, invalid dates, duplicates, oversized plans and excessive daily work", () => {
    for (const mutate of [
      (r: ReturnType<typeof roadmapFixture>) => { r.roadmap.actions[1].recurrence = ""; },
      (r: ReturnType<typeof roadmapFixture>) => { r.tasks[0].suggestedDate = "2026-01-01"; },
      (r: ReturnType<typeof roadmapFixture>) => { r.tasks[1].title = r.tasks[0].title; },
      (r: ReturnType<typeof roadmapFixture>) => { r.tasks[0].minutes = 61; },
      (r: ReturnType<typeof roadmapFixture>) => { r.tasks[0].description = "x".repeat(601); },
      (r: ReturnType<typeof roadmapFixture>) => { r.tasks[0].description = "Read https://unverified.example for facts"; },
    ]) { const r = roadmapFixture(); mutate(r); expect(() => validateRoadmap({ tasks: r.tasks, roadmap: r.roadmap }, r.input)).toThrow(); }
    const r = roadmapFixture(); expect(() => validateRoadmap({ ...r, tasks: Array(25).fill(r.tasks[0]) }, r.input)).toThrow();
  });
  it("requires phases and checkpoints for large goals, but tolerates legacy or malformed stored metadata", () => {
    const r = roadmapFixture(); r.roadmap.phases = [{ ...r.roadmap.phases[0], positions: r.tasks.map((_, i) => i) }];
    expect(() => validateRoadmap({ tasks: r.tasks, roadmap: r.roadmap }, r.input)).toThrow();
    expect(readRoadmap(null, 5)).toBeNull(); expect(readRoadmap({ version: 99 }, 5)).toBeNull();
    expect(readRoadmap({ ...r.roadmap, context: r.input.context }, 5)).toBeNull();
  });
  it("bounds context, optional availability and the single clarification round", () => {
    const { input } = roadmapFixture();
    expect(adaptiveInputSchema.safeParse({ ...input, context: { ...input.context, details: "x".repeat(4001) } }).success).toBe(false);
    expect(adaptiveInputSchema.safeParse({ ...input, context: { ...input.context, dailyMinutes: null, daysPerWeek: null } }).success).toBe(true);
    expect(analysisSchema.safeParse({ scope: "quick_task", explanation: "Enough detail provided", suggestedTargetDate: input.targetDate, questions: Array(4).fill({ question: "What is your specific objective?", options: [] }) }).success).toBe(false);
  });
});
