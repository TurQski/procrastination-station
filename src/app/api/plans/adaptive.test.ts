import { beforeEach, afterEach, describe, it, expect, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/server/supabase", () => ({ requireUser: vi.fn() }));
vi.mock("@/lib/server/adaptive-planner", () => ({ analyzeGoal: vi.fn(), generateRoadmap: vi.fn() }));
import { requireUser } from "@/lib/server/supabase";
import { analyzeGoal, generateRoadmap } from "@/lib/server/adaptive-planner";
import { POST as analyze } from "./analyze/route";
import { POST as generate } from "./roadmap/route";
import { ApiError } from "@/lib/server/http";
import { roadmapFixture } from "../../../../tests/fixtures/adaptive";
const { input } = roadmapFixture(9, new Date().toISOString().slice(0, 10));
function request(data: unknown, origin = "http://localhost:3000") { return new Request("http://localhost:3000/api/plans/roadmap", { method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify(data) }); }
beforeEach(() => { vi.resetAllMocks(); vi.stubEnv("APP_ORIGIN", "http://localhost:3000"); });
afterEach(() => vi.unstubAllEnvs());
describe("adaptive endpoint security", () => {
  it.each([analyze, generate])("requires verified authentication before paid calls", async handler => {
    vi.mocked(requireUser).mockRejectedValue(new ApiError(401, "Sign in."));
    const data = handler === analyze ? { ...input, deadlineConfirmed: true } : input;
    expect((await handler(request(data))).status).toBe(401);
    expect(analyzeGoal).not.toHaveBeenCalled(); expect(generateRoadmap).not.toHaveBeenCalled();
  });
  it("rejects foreign-origin, forged ownership and oversized context", async () => {
    expect((await generate(request(input, "https://other.example"))).status).toBe(403);
    expect((await generate(request({ ...input, user_id: "forged" }))).status).toBe(400);
    expect((await generate(request({ ...input, context: { ...input.context, details: "x".repeat(40_000) } }))).status).toBe(413);
    expect(generateRoadmap).not.toHaveBeenCalled();
  });
  it("uses the verified identity and no-store response", async () => {
    vi.mocked(requireUser).mockResolvedValue({ user: { id: "verified" } } as Awaited<ReturnType<typeof requireUser>>);
    vi.mocked(generateRoadmap).mockResolvedValue({ plan: { ...input, tasks: [] }, message: "test" });
    const response = await generate(request(input));
    expect(response.status).toBe(200); expect(response.headers.get("cache-control")).toContain("no-store");
    expect(generateRoadmap).toHaveBeenCalledWith(input, "verified");
  });
});
