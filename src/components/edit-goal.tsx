"use client";
import { useState, type FormEvent } from "react";
import { api, RequestError } from "@/lib/api-client";
import type { Goal } from "@/lib/models";
import { updateGoalSchema } from "@/lib/validation";
export function EditGoal({
  goal,
  onSaved,
  onCancel,
  onExpired,
}: {
  goal: Goal;
  onSaved: () => Promise<void>;
  onCancel: () => void;
  onExpired: () => void;
}) {
  const [title, setTitle] = useState(goal.title);
  const [description, setDescription] = useState(goal.description);
  const [deadline, setDeadline] = useState(goal.deadline);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const parsed = updateGoalSchema.safeParse({ title, description, deadline });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || "Check the goal details.");
      return;
    }
    // The existing metadata endpoint does not reschedule tasks. Avoid impossible earlier deadlines.
    const lastTaskDate = goal.tasks.reduce(
      (last, task) => (task.due_date > last ? task.due_date : last),
      "",
    );
    if (lastTaskDate && deadline < lastTaskDate) {
      setError(
        "The deadline cannot be earlier than an existing task date. Task dates are not rescheduled by this edit.",
      );
      return;
    }
    setBusy(true);
    try {
      await api(`/api/goals/${goal.id}`, {
        method: "PATCH",
        body: JSON.stringify(parsed.data),
      });
      await onSaved();
    } catch (error) {
      if (error instanceof RequestError && error.status === 401) onExpired();
      else
        setError(
          error instanceof Error
            ? error.message
            : "Could not save your changes. Please retry.",
        );
    } finally {
      setBusy(false);
    }
  }
  return (
    <form
      className="edit-goal-form"
      onSubmit={submit}
      aria-busy={busy}
      noValidate
    >
      <h2>Edit goal</h2>
      <label htmlFor="edit-goal-title">Goal title</label>
      <input
        id="edit-goal-title"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        maxLength={240}
        disabled={busy}
        required
      />
      <label htmlFor="edit-goal-description">Description</label>
      <textarea
        id="edit-goal-description"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        maxLength={4000}
        rows={4}
        disabled={busy}
      />
      <label htmlFor="edit-goal-deadline">Goal deadline</label>
      <input
        id="edit-goal-deadline"
        type="date"
        value={deadline}
        onChange={(e) => setDeadline(e.target.value)}
        disabled={busy}
        required
      />
      <p className="small-hint">
        Editing details keeps your tasks and progress. Changing the goal
        deadline does not reschedule task dates.
      </p>
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      <div className="edit-goal-buttons">
        <button className="primary-button" disabled={busy} type="submit">
          {busy ? "Saving changes…" : "Save changes"}
        </button>
        <button
          className="secondary-button"
          disabled={busy}
          type="button"
          onClick={onCancel}
        >
          Cancel editing
        </button>
      </div>
    </form>
  );
}
