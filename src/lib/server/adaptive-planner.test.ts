import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("./ai-planner", () => ({ reserve: vi.fn(), structuredRequest: vi.fn() }));
import { reserve, structuredRequest } from "./ai-planner";
import { analyzeGoal, generateRoadmap } from "./adaptive-planner";
import { verifyPlan } from "./plan-token";
import { roadmapFixture, modelFixture } from "../../../tests/fixtures/adaptive";
beforeEach(() => { vi.resetAllMocks(); vi.stubEnv("OPENAI_API_KEY", "test-placeholder"); vi.stubEnv("PLAN_SIGNING_SECRET", "test-only-signing-secret-not-real-credentials"); vi.mocked(reserve).mockReturnValue(vi.fn()); });
afterEach(() => vi.unstubAllEnvs());
describe("adaptive provider pipeline", () => {
  it.each([3, 9, 24])("signs the exact %i-task roadmap including context and milestones", async count => {
    const { input, ...output } = roadmapFixture(count);
    vi.mocked(structuredRequest).mockResolvedValue(modelFixture({ input, ...output }));
    const { plan } = await generateRoadmap(input, "owner");
    expect(plan.source).toBe("ai"); expect(plan.tasks).toEqual(output.tasks);
    expect(verifyPlan(plan.planToken!, "owner", input).roadmap).toEqual({ ...output.roadmap, context: input.context });
    expect(() => verifyPlan(plan.planToken!, "someone-else", input)).toThrow();
    expect(structuredRequest).toHaveBeenCalledWith(expect.stringContaining("3–24"), input, expect.any(Object), 6000);
  });
  it("asks zero questions for sufficient context and never adds a second clarification round", async () => {
    const { input } = roadmapFixture();
    vi.mocked(structuredRequest).mockResolvedValue({ scope: "long_term", explanation: "Context already specifies experience, projects and availability.", suggestedTargetDate: input.targetDate, questions: [] });
    const result = await analyzeGoal({ ...input, deadlineConfirmed: true }, "a");
    expect(result.analysis.questions).toEqual([]); expect(result.source).toBe("ai");
    expect(structuredRequest).toHaveBeenCalledTimes(1);
    expect(vi.mocked(structuredRequest).mock.calls[0][0]).toContain("already in goal/details/availability/answers");
  });
  it("preserves an explicit deadline and rejects analysis that invents a different horizon", async () => {
    const { input } = roadmapFixture();
    vi.mocked(structuredRequest).mockResolvedValue({ scope: "long_term", explanation: "Need a longer horizon", suggestedTargetDate: input.startDate, questions: [] });
    expect((await analyzeGoal({ ...input, deadlineConfirmed: true }, "a")).source).toBe("deterministic");
  });
  it("shares cost reservations and releases them on invalid provider output", async () => {
    const release = vi.fn(); vi.mocked(reserve).mockReturnValueOnce(release);
    vi.mocked(structuredRequest).mockResolvedValue({ tasks: [] });
    const { input } = roadmapFixture(); const result = await generateRoadmap(input, "a");
    expect(result.plan.source).toBe("deterministic"); expect(result.plan.roadmap).toBeUndefined();
    expect(result.message).toMatch(/limited rule-based/); expect(release).toHaveBeenCalledOnce();
    vi.mocked(reserve).mockReturnValue(null); expect((await generateRoadmap(input, "a")).message).toMatch(/rate limited/);
    expect(structuredRequest).toHaveBeenCalledTimes(1);
  });
});
