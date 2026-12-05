import { adaptiveInputSchema } from "@/lib/roadmap";
import { currentPlanningDate } from "@/lib/validation";
import { generatePlan } from "@/lib/planner";
import { body, handle, json, ApiError } from "@/lib/server/http";
import { requireUser } from "@/lib/server/supabase";
import { generateRoadmap } from "@/lib/server/adaptive-planner";
export const maxDuration = 30;
export async function POST(request: Request) {
  return handle(async () => {
    const input = await body(request, adaptiveInputSchema, 32_768);
    const { user } = await requireUser();
    if (!currentPlanningDate(input.startDate) || !generatePlan(input, input.startDate).ok) throw new ApiError(400, "Check your dates and planning settings.");
    return json(await generateRoadmap(input, user.id));
  });
}
