import type { AdaptiveInput } from "../../src/lib/roadmap";
import { addDays } from "../../src/lib/planner";
export function roadmapFixture(count = 9, startDate = "2026-12-05") {
  const input: AdaptiveInput = { goal: "Learn Python and build a portfolio over six months", startDate,
    targetDate: addDays(startDate, 180), minutes: 60,
    context: { details: "Beginner; build two portfolio projects.", dailyMinutes: 60, daysPerWeek: 3, answers: [{ question: "What will you build?", answer: "A habit tracker and a data dashboard." }] } };
  const tasks = Array.from({ length: count }, (_, i) => ({ title: `Build Python portfolio component ${i + 1}`, description: "Implement and test a specific portfolio component with an example input and output.", minutes: 30, suggestedDate: addDays(startDate, i * 7) }));
  const phaseCount = Math.ceil(count / 4); let next = 0;
  const groups = Array.from({ length: phaseCount }, (_, index) => Array.from({ length: Math.floor(count / phaseCount) + (index < count % phaseCount ? 1 : 0) }, () => next++));
  const roadmap = { version: 2 as const, scope: count <= 5 ? "quick_task" as const : "long_term" as const,
    summary: "Build Python foundations, complete projects and review a useful portfolio.",
    phases: groups.map((positions, i) => ({ title: `Portfolio phase ${i + 1}`, description: "Work toward a concrete portfolio result and review it before advancing.", positions })),
    actions: tasks.map((_, i) => ({ position: i, kind: groups.some(group => group.at(-1) === i) ? "milestone" as const : i === 1 ? "habit" as const : "one_time" as const, dependsOn: i ? [i - 1] : [], recurrence: i === 1 ? "Practice three times weekly; review after two weeks." : "" })),
    firstAction: 0, guidance: "Focus on the next concrete result; adjust checkpoints as you learn.", assumptions: ["Dates are review checkpoints, not a guarantee of proficiency."] };
  return { input, tasks, roadmap };
}
export function modelFixture(value: ReturnType<typeof roadmapFixture>) {
  const { actions, phases, firstAction: _firstAction, ...metadata } = value.roadmap;
  void _firstAction;
  return { ...metadata, phases: phases.map(phase => ({ title: phase.title, description: phase.description,
    tasks: phase.positions.slice(0, -1).map(position => ({ ...value.tasks[position], kind: actions[position].kind, dependsOn: actions[position].dependsOn.map(p => value.tasks[p].title), recurrence: actions[position].recurrence })),
    checkpoint: { ...value.tasks[phase.positions.at(-1)!], dependsOn: actions[phase.positions.at(-1)!].dependsOn.map(p => value.tasks[p].title) },
  })) };
}
