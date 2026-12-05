import { describe, it, expect } from "vitest";
import { analyzeGoal, generateRoadmap } from "../../src/lib/server/adaptive-planner";
import { addDays } from "../../src/lib/planner";
import type { AdaptiveInput } from "../../src/lib/roadmap";
import { mkdirSync, writeFileSync } from "node:fs";
const enabled = process.env.RUN_LIVE_AI === "true" && !!process.env.OPENAI_API_KEY && !!process.env.PLAN_SIGNING_SECRET;
const today = new Date().toISOString().slice(0, 10);
const examples = [
  { goal: "Finish my database homework tonight.", days: 0, details: "", scope: "quick_task" },
  { goal: "Start going to the gym and build a consistent workout routine over the next three months.", days: 90, details: "", scope: "multiweek" },
  { goal: "Learn Python and build a portfolio over six months.", days: 180, details: "Beginner with basic HTML experience. Aim for two small Python projects and a simple portfolio page.", scope: "long_term" },
  { goal: "Finish a database homework assignment tonight: SQL joins and aggregation.", days: 0, details: "I am a CS student. Assignment: ten SELECT queries using INNER and LEFT JOIN plus GROUP BY and HAVING on the provided library schema. First six queries are complete. I need to implement the final four, test NULL and duplicate cases against instructor sample rows, and upload a .sql file before 11 pm tonight. I have 120 minutes today, no missing resources, and need no new concepts explained. Done means all ten queries tested and the file uploaded.", scope: "quick_task" },
];
describe.skipIf(!enabled)("LIVE provider only: no Supabase connection or record mutations", () => {

  const evidence: { example: string; tasks: number; phases: number; questions: number }[] = [];
  it.each(examples)("adapts $goal", async example => {
    const input: AdaptiveInput = { goal: example.goal, startDate: today, targetDate: addDays(today, example.days), minutes: 60, context: { details: example.details, dailyMinutes: example.days ? 45 : 120, daysPerWeek: example.days ? 3 : null, answers: [] } };
    const owner = "provider-check-" + example.scope + "-" + example.days + "-" + example.details.length;
    const analysis = await analyzeGoal({ ...input, deadlineConfirmed: true }, owner);
    expect(analysis.source).toBe("ai"); expect(analysis.analysis.scope).toBe(example.scope);
    if (example.details.length > 300) expect(analysis.analysis.questions).toHaveLength(0);
    if (!example.details) expect(analysis.analysis.questions.length).toBeGreaterThan(0);
    const result = await generateRoadmap(input, owner); // Deliberately exercises Skip with unknown answers.
    expect(result.plan.source).toBe("ai"); expect(result.plan.roadmap?.scope).toBe(example.scope);
    expect(result.plan.tasks.length).toBeGreaterThanOrEqual(3); expect(result.plan.tasks.length).toBeLessThanOrEqual(24);
    if (example.days) { expect(result.plan.roadmap!.phases.length).toBeGreaterThanOrEqual(2); expect(result.plan.tasks.length).toBeGreaterThan(5); }
    evidence.push({ example: example.scope + "-" + example.days, tasks: result.plan.tasks.length, phases: result.plan.roadmap!.phases.length, questions: analysis.analysis.questions.length });
    mkdirSync("tmp", { recursive: true }); writeFileSync("tmp/adaptive-provider-results.json", JSON.stringify(evidence, null, 2));
  });
});
