import { body, handle, json, ApiError } from "@/lib/server/http";
import { requireUser } from "@/lib/server/supabase";
import { planningInputSchema, currentPlanningDate } from "@/lib/validation";
import { generatePlan } from "@/lib/planner";
import { personalize } from "@/lib/server/ai-planner";
export const maxDuration = 30;
export async function POST(request: Request) {
  return handle(async () => {
    const input = await body(request, planningInputSchema);
    const { user } = await requireUser();
    if (!currentPlanningDate(input.startDate))
      throw new ApiError(
        400,
        "This preview is out of date. Generate a fresh plan.",
      );
    const result = generatePlan(input, input.startDate);
    if (!result.ok)
      throw new ApiError(
        400,
        Object.values(result.errors)[0] || "Invalid plan.",
      );
    return json(await personalize(input, user.id));
  });
}
