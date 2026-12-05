"use client";
import { useEffect, useRef, useState } from "react";
import { api, RequestError } from "@/lib/api-client";
import type { Plan } from "@/lib/planner";
import { scopeLabels, type AdaptiveInput, type AdaptiveResult, type Analysis } from "@/lib/roadmap";
import { AuthPanel } from "./auth-panel";

export const emptyContext: AdaptiveInput["context"] = { details: "", dailyMinutes: null, daysPerWeek: null, answers: [] };
export function AdaptivePlanning({ plan, context, onContext, deadlineConfirmed, onGenerated }: {
  plan: Plan; context: AdaptiveInput["context"]; onContext: (context: AdaptiveInput["context"]) => void;
  deadlineConfirmed: boolean; onGenerated: (result: AdaptiveResult) => void;
}) {
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [analysisSource, setAnalysisSource] = useState<"ai" | "deterministic">("deterministic");
  const [targetDate, setTargetDate] = useState(plan.targetDate);
  const [busy, setBusy] = useState(false);
  const [needsAuth, setNeedsAuth] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const active = useRef(true);
  const retry = useRef<{ kind: "analyze" | "roadmap"; skip: boolean }>({ kind: "analyze", skip: false });
  useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
  const input = { goal: plan.goal, minutes: plan.minutes, startDate: plan.startDate ?? plan.tasks[0].suggestedDate, targetDate, context };
  function updateContext(next: AdaptiveInput["context"]) {
    onContext(next);
    // Re-analyze changed context, but retain already entered answers.
    setAnalysis(null); setMessage("");
  }
  async function run(kind: "analyze" | "roadmap", skip = false) {
    retry.current = { kind, skip };
    setBusy(true); setError(""); setNeedsAuth(false);
    try {
      if (kind === "analyze") {
        const result = await api<{ analysis: Analysis; source: "ai" | "deterministic"; message: string }>("/api/plans/analyze", {
          method: "POST", body: JSON.stringify({ ...input, deadlineConfirmed }),
        });
        if (!active.current) return;
        setAnalysis(result.analysis); setAnalysisSource(result.source); setTargetDate(result.analysis.suggestedTargetDate); setMessage(result.message);
      } else {
        const nextContext = skip ? { ...context, answers: [] } : context;
        const result = await api<AdaptiveResult>("/api/plans/roadmap", { method: "POST", body: JSON.stringify({ ...input, context: nextContext }) });
        if (active.current) onGenerated(result);
      }
    } catch (error) {
      if (!active.current) return;
      if (error instanceof RequestError && error.status === 401) setNeedsAuth(true);
      else setError(error instanceof Error ? error.message : "Could not create your plan. Your current preview is still available.");
    } finally { if (active.current) setBusy(false); }
  }
  return <section className="ai-plan-actions adaptive-planning" aria-label="Adaptive AI planning" aria-busy={busy}>
    <details><summary>Add planning details (optional)</summary>
      <label htmlFor="planning-details">Experience, constraints and what done looks like</label>
      <textarea id="planning-details" maxLength={4000} rows={4} value={context.details} disabled={busy}
        onChange={event => updateContext({ ...context, details: event.target.value })} />
      <p className="small-hint">Up to 4,000 characters. Avoid private or sensitive information.</p>
      <div className="plan-options">
        <div><label htmlFor="daily-minutes">Minutes available per day (optional)</label>
          <input id="daily-minutes" type="number" min={15} max={240} value={context.dailyMinutes ?? ""} disabled={busy}
            onChange={event => updateContext({ ...context, dailyMinutes: event.target.value ? Number(event.target.value) : null })}/></div>
        <div><label htmlFor="days-per-week">Days per week (optional)</label>
          <input id="days-per-week" type="number" min={1} max={7} value={context.daysPerWeek ?? ""} disabled={busy}
            onChange={event => updateContext({ ...context, daysPerWeek: event.target.value ? Number(event.target.value) : null })}/></div>
      </div>
      <p className="small-hint">The first-version time above is a session budget, not your daily availability. Leave these blank if unsure; the plan will label assumptions.</p>
    </details>
    {needsAuth ? <AuthPanel onAuthenticated={() => void run(retry.current.kind, retry.current.skip)}/> : !analysis &&
      <button className="secondary-button" disabled={busy} onClick={() => void run("analyze")}>Personalize with AI</button>}
    {analysis && <div className="clarification-panel">
      <h3>{analysisSource === "ai" ? scopeLabels[analysis.scope] : "Choose your planning settings"}</h3><p>{analysis.explanation}</p><p className="small-hint">{message}</p>
      <label htmlFor="roadmap-deadline">Confirm your planning horizon</label>
      <input id="roadmap-deadline" type="date" value={targetDate} disabled={busy} onChange={event => setTargetDate(event.target.value)}/>
      <p className="small-hint">Suggested checkpoints will fit this horizon. A long-term goal may need future planning beyond it.</p>
      {analysis.questions.map((item, index) => {
        const value = context.answers.find(answer => answer.question === item.question)?.answer ?? "";
        const answer = (text: string) => onContext({ ...context, answers: analysis.questions.map(question => ({ question: question.question, answer: question.question === item.question ? text : context.answers.find(old => old.question === question.question)?.answer ?? "" })) });
        return <fieldset key={item.question} disabled={busy}><legend>{item.question}</legend>
          {!!item.options.length && <select aria-label={`Suggested answers for question ${index + 1}`} value={item.options.includes(value) ? value : ""} onChange={event => answer(event.target.value)}>
            <option value="">Choose an option or write below</option>{item.options.map(option => <option key={option}>{option}</option>)}
          </select>}
          <label htmlFor={`clarification-${index}`}>Your answer {index + 1} (optional)</label>
          <input id={`clarification-${index}`} maxLength={500} value={value} onChange={event => answer(event.target.value)}/>
        </fieldset>;
      })}
      <div className="edit-goal-buttons"><button className="primary-button" disabled={busy} onClick={() => void run("roadmap")}>Generate my roadmap</button>
        {!!analysis.questions.length && <button className="secondary-button" disabled={busy} onClick={() => void run("roadmap", true)}>Skip questions</button>}</div>
    </div>}
    {busy && <p role="status" className="small-hint">{analysis ? "Building your roadmap…" : "Checking what your goal needs…"}</p>}
    {error && <p role="alert" className="field-error">{error}</p>}
    <p className="small-hint">Optional, sign-in required. AI sends your goal, settings and answers to OpenAI. Suggestions are not external research.</p>
  </section>;
}
