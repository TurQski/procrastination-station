# Adaptive planning implementation and safe development setup

December 5, 2026. Branch `feat/adaptive-ai-planning`, based on production `7b5747f`. Feature-branch review, commit/push and hosted CI verification are approved. Main merge, production deployment and production migration remain unapproved. See ADAPTIVE-RELEASE.md for the release sequence.

## What changed

The old fixed five-stage planner and original save RPC remain. New authenticated, same-origin `/api/plans/analyze` and `/api/plans/roadmap` endpoints add scope analysis, one optional clarification round and variable-depth AI roadmaps. Public deterministic previews remain a clearly labelled, limited starter framework. They are not presented as long-term AI roadmaps.

The initial homepage layout, compact input, artwork and branding stay unchanged. Optional details (4,000 characters), availability controls and questions appear after submission. Goal titles remain bounded to the existing 240-character database limit. Questions support choices, free text and Skip; detailed sufficient input should produce zero questions. The planning horizon is explicitly confirmed instead of treating the old seven-day default as a user's long-term deadline. Initial-session minutes are distinct from optional daily availability.

AI returns nested phases with explicit checkpoints. The server assigns stable task positions, converts exact dependency titles to positions, and marks each checkpoint as a milestone. It never guesses missing dependency references or silently discards them. The final bounded structure supports 3–24 actions across at most six phases (up to three actions plus a checkpoint per generated phase), one-time actions, habit recurrence guidance, dependencies, suggested dates, durations, assumptions, a recommended first action and encouragement. Count is chosen by complexity, not fixed at five. Future phases use checkpoints rather than hundreds of scheduled actions. Habit durations are one-occurrence estimates; habit guidance is not an implemented recurrence scheduler.

A deterministic calendar fits suggested dates to supplied daily/weekly availability and dependencies BEFORE preview, preserving every task and duration. Any adjustment is labelled in assumptions. A horizon with insufficient capacity is rejected; no task is silently dropped. Unknown availability does not invent a daily commitment. The saved receipt covers the fitted schedule; saving never reschedules it.

The complete validated roadmap, user context and task contents are covered by the user-bound one-hour HMAC receipt. Save dispatches signed version-2 roadmaps to `create_goal_roadmap`; deterministic and legacy signed plans still use `create_goal_plan`. Missing roadmap database support fails visibly instead of replacing tasks with generic templates. Goal editing updates only existing editable fields; it does not regenerate or alter roadmap metadata or task progress. Goal details share a native collapsible phase renderer with previews; My Momentum retains its design, with scope/phase labels on roadmap cards. Legacy NULL metadata renders as the existing flat checklist. Malformed metadata falls back to the flat checklist safely.

## Security and costs

Existing authentication, HTTP-only session cookies and RLS policies are unchanged. API keys and signing secret remain server-only. Both new operations share the existing best-effort per-instance limit of 5 attempts/user/hour and 20/instance/hour, with 1 concurrent request/user and 2/instance. This is not a distributed billing cap. Two calls normally make one adaptive plan (analysis then generation). Public signup stays disabled.

Each call times out at 25 seconds with no automatic retries. Analysis has a 1,400-token output bound; roadmap generation 6,000. Provider response bodies are capped at 64 KiB. Input schemas reject unknown fields, excessive context/questions, invalid dates, invalid phase coverage, excessive daily effort, too many scheduled days per week, out-of-order or cyclic dependencies, duplicates and unsupported research links. Unknown availability remains unknown and must be explained as an assumption. Adaptive request bodies are capped at 32 KiB; signed saves at 64 KiB, receipts at 56,000 characters. No new application environment variable, dependency or model selection is required.

## Final SQL: development verified, production pending

The authoritative SQL is `supabase/migrations/202612050001_adaptive_roadmaps.sql`. Do not edit or rerun the original migration against production.

The new SQL runs in a transaction and:

1. Adds nullable `public.goals.roadmap` JSONB with an object/version-2/24-KiB bound. Existing records retain NULL; no existing row values are updated.
2. Adds insert-only access for authenticated users to the new column. Existing table SELECT privileges and ownership RLS still govern reads. No roadmap UPDATE grant is added, so ordinary metadata edits cannot destroy plan structure.
3. Creates the separate SECURITY INVOKER `create_goal_roadmap(text,text,date,jsonb,jsonb)` RPC. It validates authentication, 3–24 tasks, bounded metadata, valid dates and 1–600 minutes per listed action; total listed estimates cannot exceed 14,400 minutes (24 × 600). It atomically inserts the goal and tasks under the caller's existing RLS policies. App validation applies the more detailed structure and availability checks.
4. Restricts RPC execution to authenticated users. It does not change the old function, task table, authentication settings, ownership policies or existing records.

The migration is not idempotent: apply it once after the base migration to a new development project. If an error occurs, stop and retain the error; do not drop existing tables or bypass constraints to make it succeed. The user applied both migrations to the separate development project oqhiuofzuetsxekcmctv. All 11 guarded database tests and both real desktop/mobile browser workflows passed there. Production migration has not been applied. Production execution requires a separate explicit approval after reporting those results.

## Beginner walkthrough: create an isolated Supabase development project

1. Open https://supabase.com/dashboard. From your organization, choose **New project**. Give it an unmistakable name such as **procrastination-station-dev**. Choose an available plan/region, create a strong database password and save it privately. Wait for the project to become Healthy. This is a new empty project; do not duplicate production records or change the production project.
2. Open the development project and check its name in the dashboard header. Its project reference in the URL must differ from production. Use its **Connect** dialog or **Settings > API Keys** to obtain the development Project URL and `sb_publishable_...` key. Do not use a secret or service-role key. See [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys).
3. In the local application folder create **`.env.development.local`** (Git-ignored). Leave `.env.local` and Vercel settings unchanged. Add only development values:

   ```dotenv
   SUPABASE_URL=https://YOUR_DEVELOPMENT_PROJECT_REF.supabase.co
   SUPABASE_PUBLISHABLE_KEY=YOUR_DEVELOPMENT_PUBLISHABLE_KEY
   SUPABASE_TEST_USER_A_EMAIL=YOUR_DEVELOPMENT_ACCOUNT_A_EMAIL
   SUPABASE_TEST_USER_A_PASSWORD=YOUR_DEVELOPMENT_ACCOUNT_A_PASSWORD
   SUPABASE_TEST_USER_B_EMAIL=YOUR_DEVELOPMENT_ACCOUNT_B_EMAIL
   SUPABASE_TEST_USER_B_PASSWORD=YOUR_DEVELOPMENT_ACCOUNT_B_PASSWORD
   ```

   These are placeholders. Never paste actual passwords/keys in chat or commit the file. Use distinct development account passwords.
4. In the **development** project's **SQL Editor**, choose **New query**. Paste the complete existing `supabase/migrations/202610180001_goals_tasks.sql`, check the project name again, and click **Run** once. Success with no returned rows is expected for DDL. This initializes only the new empty development project. Never rerun this base file against the existing production project.
5. In another new query in the same development project, paste the complete **final adaptive migration** `202612050001_adaptive_roadmaps.sql`. Check the header/project reference and run once. Verify Table Editor has `goals` and `tasks`, `goals` has the nullable `roadmap` column, and RLS is enabled. Both the original and new function should appear under Database Functions. Saving SQL Editor query text is optional; the local migration file is the authoritative record.
6. Open **Authentication > Sign In / Providers** (or the authentication configuration screen). Leave email/password enabled and turn **Allow new users to sign up** off for this development project. Keep production untouched. These controls are described in [Supabase general auth configuration](https://supabase.com/docs/guides/auth/general-configuration).
7. Go to **Authentication > Users**, choose **Add user / Create new user**, and create two distinct test users with email/password. Use the per-user **Auto Confirm User** option if shown so these private test accounts can sign in without email delivery. Do not disable email confirmation globally or enable public signup. Match the development test credentials in the local file. No custom SMTP is needed for password sign-in. See [Supabase users](https://supabase.com/docs/guides/auth/users).
8. From the project folder, using supported Node 22, run:

   ```powershell
   npm run test:integration:dev
   ```

   This runner explicitly reads the separate file and refuses a missing file, missing development credentials or the same project URL as production `.env.local`. It runs the original persistence/RLS suite plus adaptive 3/9/24-task metadata, edit preservation, rollback, ownership and deletion checks. It creates only uniquely named disposable development records and cleans up those records.
9. Only after those database tests pass, run the local production build and isolated live browser suite:

   ```powershell
   npm run build
   $env:PLAYWRIGHT_CHANNEL = 'msedge'
   $env:RUN_LIVE_AI = 'true'
   npm run test:e2e:dev
   ```

   This starts the local server with development database credentials and local APP_ORIGIN in the child process. It does not alter Vercel or your production `.env.local`. It makes paid AI requests using the existing local API key. The suite checks the exact reviewed plan, refresh, edits, task progress, My Momentum, sign-out, isolation and deletion of its own disposable goals. Do not use the old `test:integration` or production `LIVE_BASE_URL` command for this migration work.
10. Report all SQL/test errors and results before discussing production migration. Do not change production until separately approved. The current production release remains available for the final video while this development work is tested.

## Tests that do not need a development database

`npm run check` runs lint/types/unit and API contract tests/build. `npm run test:e2e` runs public and isolated adaptive browser fixtures; its simulated persistence is not evidence of real database persistence. Optional `$env:RUN_LIVE_AI='true'; npm run test:ai` checks the four requested examples against the provider without any Supabase connection. Each normal provider test makes one analysis and one generation call. The test-only server boundary shim is scoped to this configuration and never bundled into production.

Current results and remaining limitations are recorded in the handoff after final verification. Do not describe the new migration or real roadmap persistence as verified until the development database suite passes. No activity history, timers, account signup, advanced research or production change is included.

## Verification checkpoint - December 5: development database verified

- Destination verified before tests: development oqhiuofzuetsxekcmctv, distinct from excluded production qmejrqponmxezdzdvcuj. All six development variables were present without printing values. Production .env.local fingerprint is unchanged. Development public signup is disabled.
- Guarded development database suite: 11 passed (7 original persistence/RLS checks plus 4 adaptive checks). Verified 3/9/24-action transactions, complete roadmap JSON/tasks/dates, edits preserving roadmap and completed tasks, rollback, ownership isolation, anonymous denial, deletion and backward compatibility of create_goal_plan.
- Real browser suite: 2 passed. Desktop: six-month Python portfolio, 20 actions / 5 phases. Mobile: same-day database homework, 8 actions / 2 phases. Counts are observed AI outputs, not fixed counts or user analytics. Both workflows verified exact reviewed tasks/descriptions/durations/dates/metadata, refresh, editing, completion/reversal, My Momentum, sign-out, cross-user denial and deletion confirmation.
- Initial browser attempts exposed test-locator errors with a changing collapsed-panel list and duplicate Small wins task previews. Fixed only the test selectors, using stable phase locators and the full task panel. No application, authentication or RLS changes were needed for these fixes.
- A disposable goal left by the timed-out attempt was identified by owner, unique run suffix and exact creation timestamp, then deleted by its exact ID. Final checks show zero goals and zero tasks for BOTH development test accounts. Other user data was not deleted.
- Prior local application checks: supported Node 22.23.5, lint/types, 144 automated tests, production build, 10 isolated desktop/mobile browser checks and all four provider-only examples passed. The development test changes were also linted/type checked.
- Credential scan of Git candidates passed, and local production configuration is unchanged. Tests made no production Supabase requests. No production SQL, push, merge or deployment occurred.
- Remaining release gates: review/approve the production additive migration, execute it once in the verified production destination, approve publication/merge/deployment, pass hosted CI, then verify the released adaptive workflow on the production domain. Development verification does not establish that production already has roadmap support.

Final SQL remains supabase/migrations/202612050001_adaptive_roadmaps.sql, which adds nullable bounded roadmap metadata and a separate SECURITY INVOKER save RPC without replacing the original function or changing ownership policies. No new application environment variable or dependency is required. Non-sensitive detailed run evidence is in ignored tmp/adaptive-development-validation.json. The current verified production release remains 7b5747f until a separately approved release.