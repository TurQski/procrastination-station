"use client";
import { useEffect, useRef, useState } from "react";
import { api, RequestError } from "@/lib/api-client";
import type { Plan } from "@/lib/planner";
import type { PlanningResponse } from "@/lib/ai-plan";
import { AuthPanel } from "./auth-panel";
export function PersonalizePlan({
  plan,
  onGenerated,
}: {
  plan: Plan;
  onGenerated: (response: PlanningResponse) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [needsAuth, setNeedsAuth] = useState(false);
  const [error, setError] = useState("");
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  async function generate() {
    setBusy(true);
    setError("");
    setNeedsAuth(false);
    try {
      const result = await api<PlanningResponse>("/api/plans", {
        method: "POST",
        body: JSON.stringify({
          goal: plan.goal,
          minutes: plan.minutes,
          targetDate: plan.targetDate,
          startDate: plan.startDate ?? plan.tasks[0].suggestedDate,
        }),
      });
      if (active.current) onGenerated(result);
    } catch (error) {
      if (!active.current) return;
      if (error instanceof RequestError && error.status === 401)
        setNeedsAuth(true);
      else
        setError(
          error instanceof Error
            ? error.message
            : "Could not personalize your plan. Your current plan is still available.",
        );
    } finally {
      if (active.current) setBusy(false);
    }
  }
  return (
    <div className="ai-plan-actions">
      {needsAuth ? (
        <AuthPanel onAuthenticated={() => void generate()} />
      ) : (
        <button
          type="button"
          className="secondary-button"
          disabled={busy}
          onClick={() => void generate()}
        >
          {busy ? "Personalizing your plan…" : "Personalize with AI"}
        </button>
      )}
      {busy && (
        <p className="small-hint" role="status">
          Creating goal-specific steps. Your current plan remains available.
        </p>
      )}
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      <p className="small-hint">
        Optional, sign-in required. Choosing AI sends your goal and planning
        settings to OpenAI. Review its suggestions; no external research is
        performed.
      </p>
    </div>
  );
}
