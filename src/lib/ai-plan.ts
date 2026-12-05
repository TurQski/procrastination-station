import { z } from "zod";
import type { GoalInput, Plan } from "./planner";

export const generatedTasksSchema = z
  .object({
    tasks: z
      .array(
        z
          .object({
            title: z.string().trim().min(3).max(160),
            description: z.string().trim().min(12).max(600),
            minutes: z.number().int().min(1).max(600),
            suggestedDate: z.iso.date(),
          })
          .strict(),
      )
      .length(5),
  })
  .strict();

export function validateGeneratedTasks(
  value: unknown,
  input: GoalInput,
  startDate: string,
) {
  const { tasks } = generatedTasksSchema.parse(value);
  if (tasks.reduce((sum, task) => sum + task.minutes, 0) !== input.minutes)
    throw new Error("Invalid total effort");
  if (new Set(tasks.map((task) => task.title.toLowerCase())).size !== 5)
    throw new Error("Duplicate task titles");
  for (let i = 0; i < tasks.length; i++) {
    if (
      tasks[i].suggestedDate < startDate ||
      tasks[i].suggestedDate > input.targetDate ||
      (i > 0 && tasks[i].suggestedDate < tasks[i - 1].suggestedDate)
    )
      throw new Error("Invalid task schedule");
    if (/https?:\/\/|www\./i.test(tasks[i].title + " " + tasks[i].description))
      throw new Error("Research links are not supported");
  }
  return tasks;
}

export type PlanningResponse = { plan: Plan; message: string };
