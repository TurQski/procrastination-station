import { z } from "zod";
import { addDays } from "./planner";

export const scopeSchema = z.enum(["quick_task", "short_project", "multiweek", "long_term"]);
export const scopeLabels = { quick_task: "Quick task", short_project: "Short project", multiweek: "Multiweek goal", long_term: "Long-term goal" };
export const planningContextSchema = z.object({
  details: z.string().trim().max(4000),
  dailyMinutes: z.number().int().min(15).max(240).nullable(),
  daysPerWeek: z.number().int().min(1).max(7).nullable(),
  answers: z.array(z.object({ question: z.string().trim().min(1).max(200), answer: z.string().trim().max(500) }).strict()).max(3),
}).strict();
export const roadmapSchema = z.object({
  version: z.literal(2), scope: scopeSchema,
  summary: z.string().trim().min(12).max(400),
  phases: z.array(z.object({
    title: z.string().trim().min(3).max(100), description: z.string().trim().min(12).max(400),
    positions: z.array(z.number().int().min(0).max(23)).min(1).max(24),
  }).strict()).min(1).max(6),
  actions: z.array(z.object({
    position: z.number().int().min(0).max(23),
    kind: z.enum(["one_time", "milestone", "habit"]),
    dependsOn: z.array(z.number().int().min(0).max(23)).max(6),
    recurrence: z.string().trim().max(200),
  }).strict()).min(3).max(24),
  firstAction: z.number().int().min(0).max(23),
  guidance: z.string().trim().min(8).max(400),
  assumptions: z.array(z.string().trim().min(1).max(200)).max(6),
  context: planningContextSchema,
}).strict();
export type Roadmap = z.infer<typeof roadmapSchema>;
export const roadmapTaskSchema = z.object({
  title: z.string().trim().min(3).max(160), description: z.string().trim().min(12).max(600),
  minutes: z.number().int().min(1).max(600), suggestedDate: z.iso.date(),
}).strict();
export const roadmapOutputSchema = z.object({
  tasks: z.array(roadmapTaskSchema).min(3).max(24),
  roadmap: roadmapSchema.omit({ context: true }),
}).strict();
// The model returns nested phases; the server assigns task positions once.
// This avoids asking the model to duplicate and synchronize array indices.
export const roadmapModelOutputSchema = z.object({
  version: z.literal(2), scope: scopeSchema, summary: z.string().trim().min(12).max(400),
  phases: z.array(z.object({ title: z.string().trim().min(3).max(100), description: z.string().trim().min(12).max(400),
    tasks: z.array(roadmapTaskSchema.extend({ kind: z.enum(["one_time", "habit"]), dependsOn: z.array(z.string().trim().min(3).max(160)).max(6), recurrence: z.string().trim().max(200) })).min(1).max(3),
    checkpoint: roadmapTaskSchema.extend({ dependsOn: z.array(z.string().trim().min(3).max(160)).max(6) }),
  }).strict()).min(1).max(6),
  guidance: z.string().trim().min(8).max(400), assumptions: z.array(z.string().trim().min(1).max(200)).max(5),
}).strict();
export function roadmapProviderSchema(dailyMinutes: number | null) {
  const phase = roadmapModelOutputSchema.shape.phases.element;
  const minutes = z.number().int().min(1).max(dailyMinutes ?? 600);
  return roadmapModelOutputSchema.extend({ phases: z.array(phase.extend({
    tasks: z.array(phase.shape.tasks.element.extend({ minutes })).min(1).max(3),
    checkpoint: phase.shape.checkpoint.extend({ minutes }),
  })).min(1).max(6) });
}
export function normalizeRoadmapOutput(value: unknown, input: AdaptiveInput) {
  const parsed = roadmapModelOutputSchema.parse(value);
  const { phases: modelPhases, ...metadata } = parsed;
  const phases = modelPhases.map(phase => ({ ...phase, tasks: [...phase.tasks, { ...phase.checkpoint, kind: "milestone" as const, recurrence: "" }] }));
  const nested = phases.flatMap(phase => phase.tasks);
  const titlePositions = new Map(nested.map((task, index) => [task.title, index]));
  let position = 0;
  const draft = {
    tasks: nested.map(({ title, description, minutes, suggestedDate }) => ({ title, description, minutes, suggestedDate })),
    roadmap: { ...metadata, firstAction: 0, phases: phases.map(phase => ({ title: phase.title, description: phase.description, positions: phase.tasks.map(() => position++) })),
      actions: nested.map((task, index) => ({ position: index, kind: task.kind, dependsOn: task.dependsOn.map(title => {
        const reference = titlePositions.get(title);
        if (reference === undefined) throw new Error("Unknown dependency");
        return reference;
      }), recurrence: task.recurrence })) },
  };
  return validateRoadmap(fitSchedule(draft, input), input);
}
// Suggested dates are fitted before review, never during saving. Preserve every
// task and duration; fail if the confirmed horizon has insufficient capacity.
function fitSchedule(draft: z.infer<typeof roadmapOutputSchema>, input: AdaptiveInput) {
  const tasks = draft.tasks.map(task => ({ ...task }));
  const totals = new Map<string, number>(), weeks = new Map<number, Set<string>>();
  let adjusted = false;
  tasks.forEach((task, index) => {
    if (task.suggestedDate < input.startDate || task.suggestedDate > input.targetDate) throw new Error("Invalid dates");
    if (input.context.dailyMinutes !== null && task.minutes > input.context.dailyMinutes) throw new Error("Action exceeds daily availability");
    const dependencies = draft.roadmap.actions[index].dependsOn;
    if (dependencies.some(p => p >= index || p < 0)) throw new Error("Invalid dependency");
    let date = dependencies.reduce((latest, p) => tasks[p].suggestedDate > latest ? tasks[p].suggestedDate : latest, task.suggestedDate);
    while (date <= input.targetDate) {
      const week = Math.floor((Date.parse(date) - Date.parse(input.startDate)) / (7 * 86_400_000));
      const days = weeks.get(week) ?? new Set<string>();
      if ((input.context.dailyMinutes === null || (totals.get(date) ?? 0) + task.minutes <= input.context.dailyMinutes) &&
          (input.context.daysPerWeek === null || days.has(date) || days.size < input.context.daysPerWeek)) {
        totals.set(date, (totals.get(date) ?? 0) + task.minutes); days.add(date); weeks.set(week, days); break;
      }
      date = addDays(date, 1);
    }
    if (date > input.targetDate) throw new Error("Insufficient schedule capacity");
    if (date !== task.suggestedDate) adjusted = true;
    task.suggestedDate = date;
  });
  return { tasks, roadmap: { ...draft.roadmap, assumptions: adjusted ? [...draft.roadmap.assumptions, "Suggested dates were adjusted to fit dependencies and the availability you supplied."] : draft.roadmap.assumptions } };
}
export const adaptiveInputSchema = z.object({
  goal: z.string().trim().min(8).max(240), startDate: z.iso.date(), targetDate: z.iso.date(),
  minutes: z.number().int().min(15).max(600),
  context: planningContextSchema,
}).strict();
export const analysisInputSchema = adaptiveInputSchema.extend({ deadlineConfirmed: z.boolean() });
export const analysisSchema = z.object({
  scope: scopeSchema, explanation: z.string().trim().min(8).max(300),
  suggestedTargetDate: z.iso.date(),
  questions: z.array(z.object({
    question: z.string().trim().min(8).max(200),
    options: z.array(z.string().trim().min(1).max(100)).max(5),
  }).strict()).max(3),
}).strict();
export type AdaptiveInput = z.infer<typeof adaptiveInputSchema>;
export type Analysis = z.infer<typeof analysisSchema>;
export type AdaptiveResult = { plan: import("./planner").Plan; message: string };

export function validateRoadmap(value: unknown, input: AdaptiveInput) {
  const result = roadmapOutputSchema.parse(value);
  const { tasks, roadmap } = result;
  const expected = tasks.map((_, i) => i);
  const positions = roadmap.phases.flatMap(phase => phase.positions);
  if (positions.length !== tasks.length || positions.some((p, i) => p !== expected[i])) throw new Error("Phases must cover each ordered task exactly once");
  if (roadmap.actions.length !== tasks.length || roadmap.actions.some((action, i) => action.position !== i)) throw new Error("Invalid action metadata");
  if (roadmap.firstAction >= tasks.length || roadmap.actions[roadmap.firstAction].dependsOn.length) throw new Error("First action must be actionable now");
  if (new Set(tasks.map(task => task.title.toLowerCase())).size !== tasks.length) throw new Error("Duplicate tasks");
  if ((roadmap.scope === "multiweek" || roadmap.scope === "long_term") && (roadmap.phases.length < 2 || !roadmap.actions.some(action => action.kind === "milestone"))) throw new Error("Larger goals need phases and checkpoints");
  tasks.forEach((task, index) => {
    if (input.context.dailyMinutes !== null && task.minutes > input.context.dailyMinutes) throw new Error("Action exceeds daily availability");
    if (task.suggestedDate < input.startDate || task.suggestedDate > input.targetDate) throw new Error("Invalid dates");
    const action = roadmap.actions[index];
    if (new Set(action.dependsOn).size !== action.dependsOn.length || action.dependsOn.some(position => position >= index)) throw new Error("Dependencies must reference earlier actions");
    if (action.dependsOn.some(position => tasks[position].suggestedDate > task.suggestedDate)) throw new Error("Dependency scheduled after its action");
    if ((action.kind === "habit") !== !!action.recurrence) throw new Error("Only habits need recurrence guidance");
  });
  if (input.context.dailyMinutes !== null) {
    const dailyTotals = new Map<string, number>();
    for (const task of tasks) dailyTotals.set(task.suggestedDate, (dailyTotals.get(task.suggestedDate) ?? 0) + task.minutes);
    if ([...dailyTotals.values()].some(total => total > input.context.dailyMinutes!)) throw new Error("Suggested day exceeds availability");
  }
  if (input.context.daysPerWeek !== null) {
    const weeks = new Map<number, Set<string>>();
    for (const task of tasks) {
      const week = Math.floor((Date.parse(task.suggestedDate) - Date.parse(input.startDate)) / (7 * 86_400_000));
      const days = weeks.get(week) ?? new Set<string>(); days.add(task.suggestedDate); weeks.set(week, days);
    }
    if ([...weeks.values()].some(days => days.size > input.context.daysPerWeek!)) throw new Error("Schedule exceeds available days per week");
  }
  // Do not imply externally researched facts; no research links are supported.
  if (/https?:\/\/|www\./i.test(JSON.stringify(result))) throw new Error("Research links are not supported");
  const complete = { ...roadmap, context: input.context };
  if (new TextEncoder().encode(JSON.stringify(complete)).length > 24576) throw new Error("Metadata too large");
  return { tasks, roadmap: complete };
}

export function readRoadmap(value: unknown, taskCount: number): Roadmap | null {
  const parsed = roadmapSchema.safeParse(value);
  if (!parsed.success) return null;
  const positions = parsed.data.phases.flatMap(phase => phase.positions);
  if (positions.length !== taskCount || positions.some((p, i) => p !== i) || parsed.data.actions.length !== taskCount || parsed.data.actions.some((action, i) => action.position !== i || action.dependsOn.some(p => p >= i)) || parsed.data.firstAction >= taskCount) return null;
  return parsed.data;
}
