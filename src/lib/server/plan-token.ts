import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { ApiError } from "./http";
import type { Plan } from "@/lib/planner";
import { generatedTasksSchema, validateGeneratedTasks } from "@/lib/ai-plan";
import { planningInputSchema } from "@/lib/validation";
import { roadmapSchema, roadmapTaskSchema, validateRoadmap } from "@/lib/roadmap";

function secret() {
  const value = process.env.PLAN_SIGNING_SECRET;
  if (!value || value.length < 32)
    throw new ApiError(
      503,
      "AI plan verification is not configured. Generate a rule-based plan instead.",
    );
  return value;
}
export function signPlan(plan: Plan, userId: string, startDate: string) {
  const payload = Buffer.from(
    JSON.stringify({
      plan,
      userId,
      startDate,
      expires: Date.now() + 60 * 60_000,
    }),
  ).toString("base64url");
  return (
    payload +
    "." +
    createHmac("sha256", secret()).update(payload).digest("base64url")
  );
}
const envelopeSchema = z
  .object({
    plan: z.union([z
      .object({
        goal: z.string().min(8).max(240),
        targetDate: z.iso.date(),
        minutes: z.number().int().min(15).max(600),
        tasks: generatedTasksSchema.shape.tasks,
        source: z.literal("ai"),
        startDate: z.iso.date(),
      })
      .strict(), z.object({
        goal: z.string().min(8).max(240), targetDate: z.iso.date(),
        minutes: z.number().int().min(15).max(600),
        tasks: z.array(roadmapTaskSchema).min(3).max(24),
        source: z.literal("ai"), startDate: z.iso.date(), roadmap: roadmapSchema,
      }).strict()]),
    userId: z.string(),
    startDate: z.iso.date(),
    expires: z.number().int(),
  })
  .strict();
export function verifyPlan(
  token: string,
  userId: string,
  input: z.infer<typeof planningInputSchema>,
): Plan {
  const key = secret();
  try {
    const parts = token.split(".");
    if (
      parts.length !== 2 ||
      !parts.every((part) => /^[A-Za-z0-9_-]+$/.test(part))
    )
      throw new Error();
    const expected = createHmac("sha256", key).update(parts[0]).digest();
    const signature = Buffer.from(parts[1], "base64url");
    if (
      signature.length !== expected.length ||
      !timingSafeEqual(signature, expected)
    )
      throw new Error();
    const record = envelopeSchema.parse(
      JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8")),
    );
    const title = input.goal.trim().replace(/\s+/g, " ");
    if (
      record.userId !== userId ||
      record.expires <= Date.now() ||
      record.startDate !== input.startDate ||
      record.plan.startDate !== input.startDate ||
      record.plan.goal !== title ||
      record.plan.targetDate !== input.targetDate ||
      record.plan.minutes !== input.minutes
    )
      throw new Error();
    if ("roadmap" in record.plan) {
      const { context, ...metadata } = record.plan.roadmap;
      validateRoadmap({ tasks: record.plan.tasks, roadmap: metadata }, { ...input, context });
    } else {
      validateGeneratedTasks({ tasks: record.plan.tasks }, input, input.startDate);
    }
    return record.plan;
  } catch {
    throw new ApiError(
      400,
      "This AI plan is invalid or expired. Generate a fresh plan before saving.",
    );
  }
}
