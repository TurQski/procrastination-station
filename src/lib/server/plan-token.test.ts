import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { signPlan, verifyPlan } from "./plan-token";
import type { Plan } from "@/lib/planner";
const today = new Date().toISOString().slice(0, 10);
const input = {
  goal: "Build my portfolio website",
  minutes: 60,
  startDate: today,
  targetDate: today,
};
const plan: Plan = {
  ...input,
  source: "ai",
  tasks: Array.from({ length: 5 }, (_, i) => ({
    title: `Portfolio action ${i + 1}`,
    description: "Write and review a real portfolio section.",
    minutes: 12,
    suggestedDate: today,
  })),
};
beforeEach(() =>
  vi.stubEnv(
    "PLAN_SIGNING_SECRET",
    "test-only-signing-secret-not-real-credentials",
  ),
);
afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});
describe("server-issued plan receipts", () => {
  it("returns the exact generated tasks for the authenticated owner", () => {
    expect(verifyPlan(signPlan(plan, "a", today), "a", input)).toEqual(plan);
  });
  it("rejects a different user, changed input, and modified payload or signature", () => {
    const token = signPlan(plan, "a", today);
    for (const [receipt, owner, request] of [
      [token, "b", input],
      [token, "a", { ...input, minutes: 30 }],
      [token, "a", { ...input, goal: "A different goal entirely" }],
      [token.slice(0, -5) + "AAAAA", "a", input],
      ["forged.payload.signature", "a", input],
    ] as const)
      expect(() => verifyPlan(receipt, owner, request)).toThrow(
        /invalid or expired/,
      );
  });
  it("rejects expired plans instead of silently saving generic tasks", () => {
    const token = signPlan(plan, "a", today);
    vi.useFakeTimers();
    vi.setSystemTime(Date.now() + 3_600_001);
    expect(() => verifyPlan(token, "a", input)).toThrow(/invalid or expired/);
  });
  it("fails closed when signing configuration is missing", () => {
    vi.stubEnv("PLAN_SIGNING_SECRET", "");
    expect(() => signPlan(plan, "a", today)).toThrow(/not configured/);
  });
});
