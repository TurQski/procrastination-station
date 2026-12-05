import { body, handle, json, ApiError } from "@/lib/server/http";
import { requireUser } from "@/lib/server/supabase";
import { createGoalSchema, currentPlanningDate } from "@/lib/validation";
import { generatePlan } from "@/lib/planner";
import { databaseError, goalSelection } from "@/lib/server/goals";
import { verifyPlan } from "@/lib/server/plan-token";
export async function GET() {
  return handle(async () => {
    const { client, user } = await requireUser();
    const { data, error } = await client.from("goals").select(goalSelection).eq("user_id", user.id).order("created_at", { ascending: false });
    databaseError(error);
    return json({ goals: data ?? [] });
  });
}
export async function POST(request: Request) {
  return handle(async () => {
    const input = await body(request, createGoalSchema, 65_536);
    const { client, user } = await requireUser();
    if (!currentPlanningDate(input.startDate)) throw new ApiError(400, "This preview is out of date. Generate a new plan before saving.");
    const result = generatePlan(input, input.startDate);
    if (!result.ok) throw new ApiError(400, Object.values(result.errors)[0] || "Invalid plan.");
    const plan = input.planToken ? verifyPlan(input.planToken, user.id, input) : result.plan;
    const { data, error } = await client.rpc(plan.roadmap ? "create_goal_roadmap" : "create_goal_plan", {
      p_title: plan.goal, p_description: input.planToken ? ["Planning method: AI-generated suggestions (not external research).", input.description].filter(Boolean).join("\n\n").slice(0, 4000) : input.description, p_deadline: plan.targetDate,
      p_tasks: plan.tasks.map((task) => ({ title: task.title, description: task.description, estimated_minutes: task.minutes, due_date: task.suggestedDate })),
      ...(plan.roadmap ? { p_roadmap: plan.roadmap } : {}),
    });
    if (plan.roadmap && (error?.code === "PGRST202" || error?.code === "42883")) throw new ApiError(503, "Roadmap saving is not available yet. Your reviewed plan has not been replaced or saved. Please keep this page open and contact the project owner.");
    databaseError(error);
    if (!data) throw new ApiError(503, "The goal could not be saved.");
    return json({ id: data }, 201);
  });
}
