# Adaptive planning: database decision required

December 5, 2026. Branch: `feat/adaptive-ai-planning`, created from verified production `7b5747fce86828f54b277ab04e0771552caa3732`.

The user approved this design for implementation. The final draft and development setup are documented in ADAPTIVE-PLANNING.md. This is not an applied migration. Production and existing records are unchanged. No push, merge or deployment is authorized.

## Why changing the prompt alone cannot work

- `src/lib/server/ai-planner.ts` requests exactly five tasks in both its prompt and JSON schema, with all task minutes summing to a single first-version budget.
- `src/lib/ai-plan.ts` validates exactly five tasks and that budget. `src/lib/server/plan-token.ts` signs/verifies this same narrow shape.
- `public.create_goal_plan` in the original migration rejects any task count other than five and any total outside 15–600 minutes.
- Goals have only an editable plain description; no independent location exists for phases, dependencies, recurrence guidance, clarification context or first-action metadata. Encoding these into the editable description would make ordinary edits fragile.
- Task rows already support up to 100 positions and 1–600 minutes each. They can support a bounded adaptive plan without changing the tasks table or completion model.

## Smallest proposed database extension

The authoritative final SQL is `supabase/migrations/202612050001_adaptive_roadmaps.sql`. No SQL has been executed. See ADAPTIVE-PLANNING.md for isolated development testing.

1. Add nullable `goals.roadmap` JSONB, bounded to 24 KiB, for versioned structured planning metadata. Existing goals retain NULL and render through the existing interface.
2. Add a separate `create_goal_roadmap` transactional, SECURITY INVOKER function accepting 3–24 tasks and roadmap metadata. Keep the old `create_goal_plan` function untouched so the deployed app and existing signed previews continue working.
3. Grant authenticated users insert access to the new column and execute access to the new function. Do not grant ownership changes or roadmap updates. Existing RLS still governs every insert, read and deletion.

No tables are dropped, no existing rows are updated, no policies are replaced, and no administrator key or SECURITY DEFINER function is introduced. The approved design now has a separate additive migration file; its execution remains unverified. It must be reviewed and tested in a development database before applying to production. Metadata will be validated in the application and bounded in the database; unrecognized/malformed metadata must never break legacy goal rendering.

## Planned application increment after approval

- Preserve the homepage's initial compact input, artwork and layout. Show optional Details (up to 4,000 characters), deadline and availability controls only after submission. Keep goal titles within the existing database's 240-character bound.
- Keep the public deterministic preview available. Authenticated AI analysis classifies quick task, short project, multiweek or long-term scope; it asks zero to three goal-specific questions with optional choices and free-text answers. One clarification round, Skip Questions, and an explicit generate action prevent conversational loops. Preserve inputs/answers and cancel stale responses after changes.
- Separate initial-session effort from optional daily minutes/days per week; do not reinterpret the old 60-minute first-version budget as daily availability. Clearly label assumptions when availability or a realistic deadline is unknown. Existing default seven-day preview is not a user-confirmed long-term deadline.
- A structured final model response selects an appropriate count within a safety cap of 24 tasks and at most six phases. Quick goals normally have 3–5 actions, short projects roughly 5–10, and larger goals combine detailed near-term actions with future milestones. These are guidance, not forced counts. Recurring habits are identified as habit guidance, not hundreds of repeated task rows or an implemented recurrence scheduler.
- Roadmap metadata stores scope, phases, milestone/habit/task kinds, dependencies using stable task positions, recurrence instructions, recommended first action, guidance, assumptions and planning context. Flat task rows continue to supply completion and dashboard metrics. Milestones/recurrence are visible labels; progress means completing the listed actions/checkpoints, not a measure of mastery or every future habit occurrence.
- Sign the complete validated versioned plan, including context and metadata. Save the exact reviewed tasks/dates and metadata through the new RPC. Continue verifying legacy receipts through the old save path. Bound provider output and signed request sizes explicitly; retain server-only keys, authenticated paid calls, timeouts and shared analysis/generation usage limits.
- Use a shared collapsible roadmap renderer in preview and saved goal details, with the first phase open. Keep My Momentum's existing cards/progress/checklists; add only a roadmap/detail affordance and scope/phase labels. Metadata editing changes title/description/deadline only, preserving the roadmap and task state. Date edits do not silently reschedule a roadmap.
- Clearly label the existing deterministic fallback as a limited starter framework, not an AI long-term roadmap. If the new save capability is missing, fail visibly rather than silently substituting generic tasks.

## Verification before release

Keep the existing suite, then add classification/clarification bounds, no redundant questions for detailed context, skip/one-round behavior, variable task counts, phase coverage, valid dependencies, recurrence labels, dates/effort, token tampering/owner/expiry and exact metadata persistence checks.

Compare the supplied homework, three-month gym, six-month Python/portfolio and detailed-context examples with real provider access where configured. Test desktop/mobile expansion and refresh, legacy goals, editing, task progress and ownership isolation using disposable development records only. Do not run new migration tests against production or alter production user data.

No new environment variable or dependency is proposed. Existing model/key/signing secret remain. Provider output-token limits may need increasing for bounded roadmap output, which increases per-request cost; timeouts and best-effort rate limits remain enforced. The current released product remains the reliable video option until this increment is tested and separately approved for release.

## Decision requested

Design approval was received. The user has no separate development project yet and requested implementation plus tests that do not need a live migration. Applying the reviewed migration to a development Supabase project, and later production rollout, are separate actions; no external migration is executed by preparing this proposal.
