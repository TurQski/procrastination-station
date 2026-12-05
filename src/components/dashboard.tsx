"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, RequestError } from "@/lib/api-client";
import { progress, type Goal } from "@/lib/models";
import { useGoals, type Remote } from "./use-goals";
import { MomentumDashboard } from './design/momentum-dashboard';
import { SignOut } from './sign-out';
import { AuthPanel } from "./auth-panel";
import { EditGoal } from "./edit-goal";
import { RoadmapView } from "./roadmap-view";
import { readRoadmap } from "@/lib/roadmap";

function Gate<T>({ state, reload }: { state: Remote<T>; reload: () => Promise<void> }) {
  if (state.status === "loading") return <div className="state-card" role="status">Loading your goals…</div>;
  if (state.status === "auth") return <AuthPanel onAuthenticated={() => void reload()} />;
  if (state.status === "error") return <div className="state-card"><h2>{state.code === 404 ? "That goal isn’t available." : "We couldn’t load this just yet."}</h2><p role="alert">{state.message}</p><button className="secondary-button" onClick={() => void reload()}>Try again</button> <Link href="/dashboard">Back to my goals</Link></div>;
  return null;
}
function Meter({ goal }: { goal: Goal }) {
  const percent = progress(goal.tasks);
  return <div className="goal-progress"><div><span>{goal.tasks.filter((task) => task.completed).length} of {goal.tasks.length} steps</span><strong>{percent}%</strong></div><progress max={100} value={percent} aria-label={`Progress for ${goal.title}`} /></div>;
}
export function Dashboard() { return <MomentumDashboard/>; }
export function GoalDetail({ id }: { id: string }) {
  const router = useRouter();
  const { state, reload, expire } = useGoals<{ goal: Goal }>(`/api/goals/${id}`);
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editing, setEditing] = useState(false);
  const roadmap = state.status === "ready" ? readRoadmap(state.data.goal.roadmap, state.data.goal.tasks.length) : null;
  async function toggle(taskId: string, completed: boolean) {
    setPending(taskId); setError("");
    try { await api(`/api/tasks/${taskId}`, { method: "PATCH", body: JSON.stringify({ completed }) }); await reload(); }
    catch (error) { if (error instanceof RequestError && error.status === 401) expire(); else setError(error instanceof Error ? error.message : "Couldn’t update the task."); }
    finally { setPending(null); }
  }
  async function remove() {
    setPending("delete"); setError("");
    try { await api(`/api/goals/${id}`, { method: "DELETE" }); router.push("/dashboard"); router.refresh(); }
    catch (error) { if (error instanceof RequestError && error.status === 401) expire(); else setError(error instanceof Error ? error.message : "Couldn’t delete the goal."); setPending(null); }
  }
  return <><Link className="back-link" href="/dashboard">← All my goals</Link><Gate state={state} reload={reload} />
    {state.status === "ready" && <div className="account-actions"><SignOut /></div>}
    {state.status === "ready" && <section className="detail-card" aria-labelledby="goal-heading"><p className="ticket-label">AIM FOR {state.data.goal.deadline}</p><h1 id="goal-heading">{state.data.goal.title}</h1>{state.data.goal.description && <p>{state.data.goal.description}</p>}<Meter goal={state.data.goal} />
      {error && <p role="alert" className="field-error">{error}</p>}
      {editing ? <EditGoal goal={state.data.goal} onSaved={async()=>{await reload();setEditing(false);}} onCancel={()=>setEditing(false)} onExpired={expire}/> : <div className="goal-detail-actions"><button className="secondary-button" disabled={!!pending} onClick={()=>setEditing(true)}>Edit goal</button></div>}
      <p className="small-hint" aria-live="polite">{pending && pending !== "delete" ? "Saving your progress…" : "Each checkbox saves automatically."}</p>
      {roadmap ? <RoadmapView roadmap={roadmap} tasks={state.data.goal.tasks.map(task => ({ ...task, minutes: task.estimated_minutes, suggestedDate: task.due_date }))} pending={!!pending} onToggle={(taskId, completed) => void toggle(taskId, completed)}/> : <ul className="saved-tasks">{state.data.goal.tasks.map((task) => <li key={task.id} className={task.completed ? "is-complete" : ""}><input type="checkbox" id={`task-${task.id}`} checked={task.completed} disabled={!!pending} onChange={(e) => void toggle(task.id, e.target.checked)} /><div><label htmlFor={`task-${task.id}`}>{task.title}</label><p>{task.description}</p><span className="task-meta">{task.estimated_minutes} min / Suggested {task.due_date}</span></div></li>)}</ul>}
      <div className="delete-area">{confirmDelete ? <><p>Delete this goal and all its tasks? This cannot be undone.</p><button className="danger-button" disabled={!!pending} onClick={() => void remove()}>{pending === "delete" ? "Deleting…" : "Yes, delete this goal"}</button> <button className="text-button" disabled={!!pending} onClick={() => setConfirmDelete(false)}>Keep goal</button></> : <button className="text-button" disabled={!!pending} onClick={() => setConfirmDelete(true)}>Delete goal</button>}</div>
    </section>}
  </>;
}
