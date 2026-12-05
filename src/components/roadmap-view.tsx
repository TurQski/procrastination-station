import { readRoadmap } from "@/lib/roadmap";
type DisplayTask = { title: string; description: string; minutes: number; suggestedDate: string; id?: string; completed?: boolean };
export function RoadmapView({ roadmap: value, tasks, pending, onToggle }: {
  roadmap: unknown; tasks: DisplayTask[]; pending?: boolean; onToggle?: (id: string, completed: boolean) => void;
}) {
  const roadmap = readRoadmap(value, tasks.length);
  if (!roadmap) return null;
  return <div className="roadmap-view">
    <p>{roadmap.summary}</p>
    <p className="roadmap-first"><strong>Recommended first action: </strong>{tasks[roadmap.firstAction].title}</p>
    <p className="small-hint">{roadmap.guidance}</p>
    {!!roadmap.assumptions.length && <details><summary>Assumptions and scope</summary><ul>{roadmap.assumptions.map(item => <li key={item}>{item}</li>)}</ul></details>}
    {roadmap.phases.map((phase, index) => <details key={phase.title + index} open={index === 0} className="roadmap-phase">
      <summary>Phase {index + 1}: {phase.title} <span>({phase.positions.length} actions)</span></summary>
      <p>{phase.description}</p>
      <ol className="generated-tasks">{phase.positions.map(position => {
        const task = tasks[position], action = roadmap.actions[position];
        return <li key={position} className={task.completed ? "is-complete" : ""}>
          {onToggle && task.id ? <input type="checkbox" aria-label={task.title} checked={!!task.completed} disabled={pending} onChange={event => onToggle(task.id!, event.target.checked)}/> : <span className="step-number">{String(position + 1).padStart(2, "0")}</span>}
          <div><h3>{task.title}</h3><p>{task.description}</p>
            <small>{task.minutes} min estimated · Suggested {task.suggestedDate}</small>
            <span className="plan-method">{action.kind === "habit" ? "Recurring habit guidance" : action.kind === "milestone" ? "Milestone checkpoint" : "One-time action"}</span>
            {action.recurrence && <p className="small-hint">{action.recurrence}</p>}
            {!!action.dependsOn.length && <p className="small-hint">After: {action.dependsOn.map(p => tasks[p].title).join("; ")}</p>}
          </div>
        </li>;
      })}</ol>
    </details>)}
    <p className="small-hint">Progress tracks these listed actions and checkpoints. Habit durations estimate one occurrence; recurring guidance does not create future tasks automatically.</p>
    {!!roadmap.context.details && <details><summary>Your planning context</summary><p>{roadmap.context.details}</p></details>}
    {!!roadmap.context.answers.length && <details><summary>Your clarification answers</summary>{roadmap.context.answers.map(answer => <p key={answer.question}><strong>{answer.question}</strong><br/>{answer.answer || "Skipped"}</p>)}</details>}
  </div>;
}
