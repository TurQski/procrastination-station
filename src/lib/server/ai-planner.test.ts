import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { personalize } from "./ai-planner";
import { verifyPlan } from "./plan-token";
const today = new Date().toISOString().slice(0, 10);
const input = {
  goal: "Build my portfolio website",
  minutes: 60,
  startDate: today,
  targetDate: today,
};
const tasks = Array.from({ length: 5 }, (_, i) => ({
  title: `Create portfolio section ${i + 1}`,
  description: "Create and review a concrete portfolio section.",
  minutes: 12,
  suggestedDate: today,
}));
const provider = (data: unknown = { tasks }) =>
  new Response(
    JSON.stringify({
      status: "completed",
      output: [
        {
          type: "message",
          content: [{ type: "output_text", text: JSON.stringify(data) }],
        },
      ],
    }),
  );
const fetcher = vi.fn();
beforeEach(() => {
  vi.stubEnv("OPENAI_API_KEY", "test-placeholder-not-a-real-key");
  vi.stubEnv(
    "PLAN_SIGNING_SECRET",
    "test-only-signing-secret-not-real-credentials",
  );
  vi.stubGlobal("fetch", fetcher);
  fetcher.mockReset();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
describe("bounded server-side AI generation", () => {
  it("uses structured output, a timeout, no storage, and a server-issued exact-plan receipt", async () => {
    fetcher.mockResolvedValue(provider());
    const result = await personalize(input, "success-user");
    expect(result.plan.source).toBe("ai");
    expect(result.plan.tasks).toEqual(tasks);
    expect(
      verifyPlan(result.plan.planToken!, "success-user", input).tasks,
    ).toEqual(tasks);
    const [url, options] = fetcher.mock.calls[0];
    expect(url).toBe("https://api.openai.com/v1/responses");
    const request = JSON.parse(options.body);
    expect(request).toMatchObject({
      store: false,
      max_output_tokens: 1600,
      text: { format: { type: "json_schema", strict: true } },
    });
    expect(options.signal).toBeInstanceOf(AbortSignal);
    expect(request).not.toHaveProperty("tools");
  });
  it("uses an explicit deterministic fallback without calling the provider when unconfigured", async () => {
    vi.stubEnv("OPENAI_API_KEY", "");
    const result = await personalize(input, "missing-key");
    expect(result.plan.source).toBe("deterministic");
    expect(result.message).toMatch(/not configured/);
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("falls back for provider errors, timeouts and invalid structured output without leaking details", async () => {
    const values = [
      new Response("private provider error", { status: 429 }),
      provider({ tasks: [] }),
    ];
    for (const [i, response] of values.entries()) {
      fetcher.mockResolvedValueOnce(response);
      const result = await personalize(input, "bad-output-" + i);
      expect(result.plan.source).toBe("deterministic");
      expect(result.message).not.toContain("private provider");
    }
    fetcher.mockRejectedValueOnce(
      new DOMException("private timeout detail", "TimeoutError"),
    );
    expect((await personalize(input, "timeout-user")).plan.source).toBe(
      "deterministic",
    );
  });
  it("bounds provider response size", async () => {
    fetcher.mockResolvedValue(new Response("x".repeat(66_000)));
    expect((await personalize(input, "oversized-user")).plan.source).toBe(
      "deterministic",
    );
  });
  it("caps attempts for the same user on one instance without retries", async () => {
    fetcher.mockImplementation(async () => provider());
    for (let i = 0; i < 50; i++) await personalize(input, "limited-user");
    const result = await personalize(input, "limited-user");
    expect(fetcher).toHaveBeenCalledTimes(50);
    expect(result.message).toMatch(/rate limited/);
  });
});
