import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

// Opt-in only. Never record credentials, traces, cookies, or sessions.
// Optional visual captures are restricted to empty forms and post-authentication pages.
test("live password sign-in, refresh persistence, progress, sign-out, isolation, and deletion", async ({
  page,
  context,
}, testInfo) => {
  const title = `Build my personal website · ${randomUUID().slice(0, 6)}`;
  let goalPath = "";
  async function capture(name: string) {
    if (!process.env.VISUAL_REVIEW_DIR) return;
    mkdirSync(process.env.VISUAL_REVIEW_DIR, { recursive: true });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page
      .locator("img.ribbon-image")
      .evaluateAll((images) =>
        Promise.all(
          images.map((image) =>
            (image as HTMLImageElement).decode().catch(() => {}),
          ),
        ),
      );
    await page.mouse.move(0, 0);
    await page.screenshot({
      path: join(
        process.env.VISUAL_REVIEW_DIR,
        testInfo.project.name + "-" + name + ".png",
      ),
      fullPage: true,
      animations: "disabled",
    });
  }
  async function signIn(user: "A" | "B") {
    await expect(
      page.getByRole("heading", { name: "Sign in to keep going." }),
    ).toBeVisible();
    await page
      .getByLabel("Email address", { exact: true })
      .fill(process.env[`SUPABASE_TEST_USER_${user}_EMAIL`]!);
    await page
      .getByLabel("Password", { exact: true })
      .fill(process.env[`SUPABASE_TEST_USER_${user}_PASSWORD`]!);
    const response = page.waitForResponse(
      (r) =>
        r.url().endsWith("/api/auth/signin") && r.request().method() === "POST",
    );
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    expect((await response).status()).toBe(200);
  }
  async function signOut() {
    await page.getByRole("button", { name: "Sign out", exact: true }).click();
    await expect(page).toHaveURL("/");
    expect((await page.request.get("/api/goals")).status()).toBe(401);
    const session = await (await page.request.get("/api/auth/session")).json();
    expect(session.user).toBeNull();
  }
  try {
    await page.goto("/dashboard");
    await expect(
      page.getByRole("heading", { name: "Sign in to keep going." }),
    ).toBeVisible();
    await capture("signin");
    await signIn("A");
    await expect(
      page.getByRole("button", { name: "Sign out", exact: true }),
    ).toBeVisible();
    const sessionCookies = (await context.cookies()).filter(
      (cookie) =>
        cookie.name.startsWith("sb-") && cookie.name.includes("auth-token"),
    );
    expect(sessionCookies.length > 0).toBe(true);
    expect(
      sessionCookies.every(
        (cookie) => cookie.httpOnly && cookie.sameSite === "Lax",
      ),
    ).toBe(true);
    expect(
      await page.evaluate(() => document.cookie.includes("auth-token")),
    ).toBe(false);
    if (page.url().startsWith("https://")) {
      expect(sessionCookies.every(cookie => cookie.secure)).toBe(true);
    }
    await page.goto("/");
    await capture("homepage");
    await page.locator("#goal").fill(title);
    await page.getByRole("button", { name: "Find my first step" }).click();
    let generatedPlan: { tasks: { title: string; description: string; minutes: number; suggestedDate: string }[]; targetDate: string } | undefined;
    if (process.env.RUN_LIVE_AI === "true") {
      const generatedResponse = page.waitForResponse(
        (response) => response.url().endsWith("/api/plans") && response.request().method() === "POST",
      );
      await page.getByRole("button", { name: "Personalize with AI" }).click();
      const response = await generatedResponse;
      expect(response.status()).toBe(200);
      const result = await response.json();
      expect(result.plan.source).toBe("ai");
      generatedPlan = result.plan;
      await expect(
        page.getByText("AI-generated plan", { exact: true }),
      ).toBeVisible({ timeout: 30_000 });
      await expect(
        page.getByText(/no external research was performed/),
      ).toBeVisible();
    }
    await page.getByRole("button", { name: "Save to my goals" }).click();
    const savedLink = page.getByRole("link", { name: /Open saved goal/ });
    await expect(savedLink).toBeVisible();
    goalPath = (await savedLink.getAttribute("href"))!;
    await savedLink.click();
    await expect(
      page.getByRole("heading", { level: 1, name: title }),
    ).toBeVisible();
    await page.reload();
    await expect(
      page.getByRole("heading", { level: 1, name: title }),
    ).toBeVisible();
    if (generatedPlan) {
      const response = await page.request.get(`/api/goals/${goalPath.split("/").pop()}`);
      expect(response.status()).toBe(200);
      const { goal } = await response.json();
      expect(goal.deadline).toBe(generatedPlan.targetDate);
      expect(goal.tasks.map((task: { title: string; description: string; estimated_minutes: number; due_date: string }) => ({
        title: task.title, description: task.description, minutes: task.estimated_minutes, suggestedDate: task.due_date,
      }))).toEqual(generatedPlan.tasks);
    }
    await page.getByRole("button", { name: "Edit goal", exact: true }).click();
    await page
      .getByLabel("Description", { exact: true })
      .fill("Disposable final-sprint edit verification.");
    const editResponse = page.waitForResponse(
      (response) => response.url().endsWith(`/api/goals/${goalPath.split("/").pop()}`) && response.request().method() === "PATCH",
    );
    await page
      .getByRole("button", { name: "Save changes", exact: true })
      .click();
    expect((await editResponse).status()).toBe(200);
    await expect(page.getByLabel("Description", { exact: true })).toHaveCount(0);
    await expect(
      page.getByText("Disposable final-sprint edit verification.", {
        exact: true,
      }),
    ).toBeVisible();
    await page.reload();
    await expect(
      page.getByText("Disposable final-sprint edit verification.", {
        exact: true,
      }),
    ).toBeVisible();
    await expect(page.getByRole("checkbox")).toHaveCount(5);
    await page.getByRole("checkbox").first().click();
    await expect(page.getByText("20%", { exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("checkbox").first()).toBeChecked();
    await expect(page.getByText("20%", { exact: true })).toBeVisible();
    await capture("goal-detail");
    await page.getByRole("checkbox").first().click();
    await expect(page.getByText("0%", { exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("checkbox").first()).not.toBeChecked();
    await page.getByRole("checkbox").first().click();
    await expect(page.getByText("20%", { exact: true })).toBeVisible();
    await page.goto("/dashboard");
    await expect(
      page.getByRole("link", { name: title, exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Weekly activity" }),
    ).toBeVisible();
    await expect(
      page.getByText("Your rhythm will take shape here."),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    await capture("dashboard");
    // Scope every dashboard mutation to this run's disposable goal.
    await page.getByRole("button", { name: "Tasks", exact: true }).first().click();
    const disposableTasks = page.locator("label").filter({ hasText: title }).getByRole("checkbox");
    await expect(disposableTasks).toHaveCount(5);
    const taskTitle = await disposableTasks.nth(1).locator("xpath=..").locator("strong").innerText();
    const dashboardTask = page.locator("label").filter({ hasText: title })
      .filter({ has: page.getByText(taskTitle, { exact: true }) }).getByRole("checkbox");
    await dashboardTask.click();
    await expect(dashboardTask).toBeChecked();
    await page.reload();
    await page.getByRole("button", { name: "Tasks", exact: true }).first().click();
    await expect(dashboardTask).toBeChecked();
    await dashboardTask.click();
    await expect(dashboardTask).not.toBeChecked();
    await page.goto(goalPath);
    await expect(page.getByText("20%", { exact: true })).toBeVisible();
    await signOut();
    await page.goto(goalPath);
    await signIn("B");
    await expect(
      page.getByRole("heading", { name: /That goal/ }),
    ).toBeVisible();
    await expect(page.getByRole("checkbox")).toHaveCount(0);
    const hidden = await page.request.get(
      `/api/goals/${goalPath.split("/").pop()}`,
    );
    expect(hidden.status()).toBe(404);
    await page.goto("/dashboard");
    await expect(
      page.getByRole("button", { name: "Sign out", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: title, exact: true }),
    ).toHaveCount(0);
    await signOut();
    await page.goto("/dashboard");
    await signIn("A");
    await expect(
      page.getByRole("link", { name: title, exact: true }),
    ).toBeVisible();
    await page.goto(goalPath);
    await page
      .getByRole("button", { name: "Delete goal", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Yes, delete this goal", exact: true })
      .click();
    await expect(page).toHaveURL("/dashboard");
    await page.reload();
    await expect(
      page.getByRole("button", { name: "Sign out", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: title, exact: true }),
    ).toHaveCount(0);
    expect(
      (
        await page.request.get(`/api/goals/${goalPath.split("/").pop()}`)
      ).status(),
    ).toBe(404);
    await signOut();
  } finally {
    if (goalPath) {
      // Clean up only this uniquely named disposable goal if a UI assertion failed.
      const cleanup = createClient(
        process.env.SUPABASE_URL!,
        process.env.SUPABASE_PUBLISHABLE_KEY!,
        { auth: { persistSession: false, autoRefreshToken: false } },
      );
      const login = await cleanup.auth.signInWithPassword({
        email: process.env.SUPABASE_TEST_USER_A_EMAIL!,
        password: process.env.SUPABASE_TEST_USER_A_PASSWORD!,
      });
      if (login.error)
        throw new Error(
          "Live browser cleanup could not authenticate the test account.",
        );
      const removed = await cleanup
        .from("goals")
        .delete()
        .eq("id", goalPath.split("/").pop()!);
      await cleanup.auth.signOut({ scope: "local" });
      if (removed.error)
        throw new Error(
          "Disposable browser goal cleanup failed; review the development database.",
        );
    }
  }
});
