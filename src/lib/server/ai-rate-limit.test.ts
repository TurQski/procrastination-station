import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const input = {
  goal: "Prepare my portfolio",
  minutes: 60,
  startDate: "2026-12-05",
  targetDate: "2026-12-06",
};

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers();
  vi.stubEnv("OPENAI_API_KEY", "test-placeholder");
  vi.stubEnv("PLAN_SIGNING_SECRET", "test-only-signing-secret-with-at-least-32-characters");
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("allows 60 attempts per instance, blocks the 61st, and resets after an hour", async () => {
  const fetcher = vi.fn().mockRejectedValue(new Error("test provider failure"));
  vi.stubGlobal("fetch", fetcher);
  const { personalize } = await import("./ai-planner");
  for (let i = 0; i < 60; i++) await personalize(input, `user-${i}`);
  expect(fetcher).toHaveBeenCalledTimes(60);
  expect((await personalize(input, "another-user")).message).toMatch(/rate limited/);
  expect(fetcher).toHaveBeenCalledTimes(60);
  vi.advanceTimersByTime(3_600_001);
  await personalize(input, "user-0");
  expect(fetcher).toHaveBeenCalledTimes(61);
});

it("preserves one active request per user and two overall, releasing slots on failure", async () => {
  const pending: Array<(response: Response) => void> = [];
  const fetcher = vi.fn(() => new Promise<Response>((resolve) => pending.push(resolve)));
  vi.stubGlobal("fetch", fetcher);
  const { personalize } = await import("./ai-planner");
  const first = personalize(input, "user-a");
  expect((await personalize(input, "user-a")).message).toMatch(/rate limited/);
  const second = personalize(input, "user-b");
  expect((await personalize(input, "user-c")).message).toMatch(/rate limited/);
  expect(fetcher).toHaveBeenCalledTimes(2);
  pending.forEach((resolve) => resolve(new Response("", { status: 503 })));
  await Promise.all([first, second]);
  fetcher.mockImplementation(() => Promise.resolve(new Response("", { status: 503 })));
  await personalize(input, "user-a");
  expect(fetcher).toHaveBeenCalledTimes(3);
});
