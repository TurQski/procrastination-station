import { test, expect } from "@playwright/test";
import { roadmapFixture } from "../fixtures/adaptive";
test("adaptive clarification, exact reviewed save, roadmap refresh and metadata editing", async ({ page }) => {
  const r = roadmapFixture(9, new Date().toISOString().slice(0, 10));
  const roadmap = { ...r.roadmap, context: r.input.context };
  const plan = { ...r.input, tasks: r.tasks, roadmap, source: "ai", planToken: "isolated-browser-test-receipt" };
  const goal = { id: "a1c401f9-1dcc-452f-b2c0-f1c42f3c5534", user_id: "browser-fixture", title: r.input.goal, description: "AI roadmap", deadline: r.input.targetDate, roadmap, tasks: r.tasks.map((task, i) => ({ id: `task-${i}`, title: task.title, description: task.description, due_date: task.suggestedDate, estimated_minutes: task.minutes, completed: false, position: i })) };
  let analysisCount = 0;
  await page.route("**/api/plans/analyze", async route => { analysisCount++; await route.fulfill({ json: { source: "ai", analysis: { scope: "long_term", explanation: "A six-month portfolio roadmap needs phases and checkpoints.", suggestedTargetDate: r.input.targetDate, questions: [{ question: "Which type of portfolio project interests you?", options: ["Web apps", "Data analysis"] }] }, message: "One optional round." } }); });
  await page.route("**/api/plans/roadmap", async route => {
    const input = route.request().postDataJSON(); expect(input.context.answers[0].answer).toBe("Data analysis");
    expect(input.context.details).toBe("Beginner; build two portfolio projects.");
    roadmap.context = input.context;
    await route.fulfill({ json: { plan, message: "AI-generated roadmap; no external research was performed." } });
  });
  await page.route("**/api/goals", async route => {
    if (route.request().method() === "POST") { expect(route.request().postDataJSON().planToken).toBe(plan.planToken); await route.fulfill({ status: 201, json: { id: goal.id } }); }
    else await route.fulfill({ json: { goals: [goal] } });
  });
  await page.route("**/api/goals/*", async route => { if (route.request().method() === "PATCH") Object.assign(goal, route.request().postDataJSON()); await route.fulfill({ json: { goal } }); });
  await page.route("**/api/tasks/*", async route => { const task = goal.tasks.find(task => route.request().url().endsWith(task.id))!; task.completed = route.request().postDataJSON().completed; await route.fulfill({ json: { task } }); });
  await page.goto("/");
  await expect(page.getByText("Add planning details (optional)")).toHaveCount(0);
  await page.locator("#goal").fill(r.input.goal); await page.getByRole("button", { name: "Find my first step" }).click();
  await page.getByText("Add planning details (optional)").click();
  await page.getByLabel("Experience, constraints and what done looks like").fill(r.input.context.details);
  await page.getByRole("button", { name: "Personalize with AI" }).click();
  await page.getByLabel("Suggested answers for question 1").selectOption("Data analysis");
  await page.getByRole("button", { name: "Generate my roadmap" }).click();
  await expect(page.getByRole("heading", { name: "Your personal roadmap." })).toBeVisible();
  await page.getByText(/Phase 3:/).click(); await expect(page.getByText("Milestone checkpoint").last()).toBeVisible();
  await page.getByRole("button", { name: "Save to my goals" }).click(); await page.getByRole("link", { name: /Open saved goal/ }).click();
  await expect(page).toHaveURL(`/dashboard/${goal.id}`);
  await expect(page.getByRole("heading", { level: 1, name: goal.title })).toBeVisible();
  await page.reload(); await expect(page.getByText(roadmap.summary)).toBeVisible();
  await page.getByRole("checkbox", { name: r.tasks[0].title }).click();
  await expect(page.getByText("11%", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Edit goal", exact: true }).click();
  await page.getByLabel("Description", { exact: true }).fill("Edited without changing roadmap.");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByLabel("Description", { exact: true })).toHaveCount(0);
  await page.reload(); await expect(page.getByText("Edited without changing roadmap.", { exact: true })).toBeVisible();
  await expect(page.getByRole("checkbox", { name: r.tasks[0].title })).toBeChecked();
  await page.getByText(/Phase 3:/).click(); await expect(page.getByText("Milestone checkpoint").last()).toBeVisible();
  await page.goto("/dashboard"); await expect(page.getByRole("link", { name: goal.title, exact: true })).toBeVisible();
  await expect(page.getByText("Long-term goal · 3 phases")).toBeVisible();
  expect(analysisCount).toBe(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
