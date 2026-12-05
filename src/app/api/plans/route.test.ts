import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/server/supabase", () => ({ requireUser: vi.fn() }));
vi.mock("@/lib/server/ai-planner", () => ({ personalize: vi.fn() }));
import { requireUser } from "@/lib/server/supabase";
import { personalize } from "@/lib/server/ai-planner";
import { ApiError } from "@/lib/server/http";
import { POST } from "./route";
const today = new Date().toISOString().slice(0, 10);
const input = {
  goal: "Build my portfolio website",
  minutes: 60,
  startDate: today,
  targetDate: today,
};
const request = (data: unknown = input, origin = "http://localhost:3000") =>
  new Request("http://localhost:3000/api/plans", {
    method: "POST",
    headers: { origin, "content-type": "application/json" },
    body: JSON.stringify(data),
  });
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("APP_ORIGIN", "http://localhost:3000");
});
afterEach(() => vi.unstubAllEnvs());
describe("paid AI authentication boundary", () => {
  it("never calls the AI service without a verified user", async () => {
    vi.mocked(requireUser).mockRejectedValue(new ApiError(401, "Sign in."));
    expect((await POST(request())).status).toBe(401);
    expect(personalize).not.toHaveBeenCalled();
  });
  it("rejects foreign-origin and forged inputs before paid work", async () => {
    expect((await POST(request(input, "https://other.example"))).status).toBe(
      403,
    );
    expect((await POST(request({ ...input, user_id: "forged" }))).status).toBe(
      400,
    );
    expect(personalize).not.toHaveBeenCalled();
  });
  it("passes the verified user identity and returns a no-store plan", async () => {
    vi.mocked(requireUser).mockResolvedValue({
      user: { id: "verified" },
    } as Awaited<ReturnType<typeof requireUser>>);
    vi.mocked(personalize).mockResolvedValue({
      plan: { ...input, tasks: [] },
      message: "test",
    });
    const response = await POST(request());
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(personalize).toHaveBeenCalledWith(input, "verified");
  });
});
