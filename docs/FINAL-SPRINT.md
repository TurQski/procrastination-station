# Final sprint - December 5, 2026

Branch: feat/final-project-completion. Last production release: 176f299bed8f7436aa12caca84511087feacf4bd. Final release approved December 5: commit/push the tested feature branch, verify hosted CI, then safely merge/push main and monitor automatic Vercel deployment. Production verification is pending until explicitly recorded.

## Approved scope and submission

The user confirmed the official final instructions on December 5: submit the project URL, GitHub URL and short video URL at https://forms.gle/EubkaLQRg1u2M2Z97. The video must be under 2 minutes, preferably vertical, with a hook/problem, live demonstration, impact, acquisition and genuine feedback; share it in the course Circle community. The professor asks about reaching 200 users. No count or feedback is verified yet. No separate report or slides are explicitly required. See FINAL-SUBMISSION.md.

## Completed locally

- Corrected README duplication and outdated handoff status, and excluded the Git-ignored tmp directory from ESLint. Preserved the user's existing favicon replacement.
- Prepared supported portable Node 22.23.5; the system still defaults to Node 24, outside the project's declared range.
- Added an authenticated, same-origin POST /api/plans endpoint. Built-in fetch calls the OpenAI Responses API with strict JSON-schema output and no tools, research or citations. No new dependency or database migration.
- Inputs retain the existing goal/date/effort limits. Model output must have five distinct bounded tasks, total minutes exactly matching the budget, and ordered valid dates between start and deadline. URLs and research links are rejected. Invalid output or provider failure returns an explicitly labelled deterministic fallback.
- No provider call until after getUser verification. Provider storage is disabled, timeout is 25 seconds, output tokens capped at 1600 and response body capped at 64 KiB. No automatic provider retries.
- Best-effort per-instance limits: five attempts/user/hour, twenty attempts/instance/hour, one concurrent request/user and two/instance. These reset across instances/cold starts and are NOT a distributed spending cap. Keep access restricted and configure provider billing alerts/limits where available. Do not open public signup in this sprint.
- AI plans carry an HMAC receipt bound to the authenticated user, input and one-hour expiry. Saving verifies the receipt and persists those exact tasks through the existing transactional RPC instead of regenerating templates. Tokens contain plan content, not API keys. Tampered, expired or wrong-owner receipts fail closed; no silent replacement.
- Existing public deterministic previews stay available. AI controls appear only after generation, preserve the initial homepage design, request sign-in when needed, identify AI versus fallback, and ignore late results after input changes.
- Added an Edit goal form using the existing PATCH API. Title/description/deadline edits preserve tasks and completion. Both UI and API reject deadlines before existing task dates; editing does not reschedule tasks. Deletion confirmation, sign-out and ownership checks remain.
- No activity history, streaks, timers, public registration, password recovery, research, or visual redesign added.

## Configuration and verification - December 5

The user restored the existing Supabase project to Healthy with its original goals/tasks intact. The user configured OPENAI_API_KEY locally and in Vercel Production, OPENAI_MODEL=gpt-4.1-mini, the existing production APP_ORIGIN, and kept public signup disabled. Configuration presence was checked without displaying secrets. Live provider calls are now authorized.

The user confirmed PLAN_SIGNING_SECRET is configured in Vercel Production. Requirement: one stable random server-only value of at least 32 characters, shared across instances. It is already configured locally. Add it privately under Vercel Project Settings > Environment Variables > Production. Never use a NEXT_PUBLIC_ prefix. No database migration or Supabase authentication change is required.

- Supported Node 22.23.5: lint, type checking, all 109 unit/component/API tests and production build passed after the final dependency patches.
- Public desktop/mobile browser suite: 8 passed.
- Real Supabase integration: all 7 passed, including transactional creation, refresh/session persistence, edits, completion reversal, ownership isolation, unauthenticated denial, rollback and deletion/cascade. Tests target only uniquely named disposable records.
- Final live browser suite: 2 passed (desktop and mobile). Real gpt-4.1-mini generation, exact saved task/title/description/minute/date comparison, editing after refresh, dashboard completion, sign-out, two-user isolation and confirmed deletion all passed. Cleanup completed for this run's disposable goals.
- Earlier live browser runs exposed two test synchronization mistakes: positional task selection after completion reordered the list, and matching textarea contents before an edit request finished. Corrected the test to follow task identity and wait for a successful PATCH and editor closure. All dashboard mutations are scoped to the disposable goal; existing account goals are untouched.
- Credential scan of Git candidate files passed. API key and signing secret are absent from browser JavaScript artifacts. Environment files and browser outputs remain Git-ignored. No screenshots, traces, credentials or user records are committed.

## Security patch

The original Next.js 16.4.2 build was blocked by newly surfaced security advisories. Upgraded Next.js and matching eslint-config-next to compatible 16.4.5 and applied compatible transitive patches for cross-spawn, ws and typescript-eslint/minimatch. Both full npm audit and production-only audit report zero vulnerabilities. No force audit fix, unrelated framework upgrade or security bypass was used. Reference: https://github.com/advisories/GHSA-f3mh-rxg3-f5g2 .

The Vite test runner prints an informational future configuration-loader compatibility warning; it does not fail tests. Node 24 remains the system default; use the supported Node 22 runtime for commands and Vercel.

## Release configuration, after approval only

Existing SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, APP_ORIGIN and AUTH_ALLOW_SIGNUP=false remain. Add OPENAI_API_KEY, OPENAI_MODEL and PLAN_SIGNING_SECRET as server-only Vercel variables for the intended environment. Use one stable signing secret across deployment instances; do not generate a new one per request. Rotating it invalidates outstanding previews. Never use NEXT_PUBLIC_ prefixes or put test-user passwords in Vercel.

No migration is required. Existing production APP_ORIGIN stays https://procrastination-station-rho.vercel.app; Preview must use its own exact origin. Any settings changes need a new approved deployment to take effect. Keep the current production release running until local/live verification and release approval.

## Final verification and demo

Reproduce with npm run check, npm run test:e2e, npm run test:integration and npm run test:e2e:live. Explicitly set RUN_LIVE_AI=true only when paid provider calls are intended; it makes one paid request per desktop/mobile test. RUN_LIVE_AI is a test-process flag, not an application setting. Never trace real credentials. The live suite creates only disposable test records, verifies editing, progress after refresh, two-user isolation and deletion, and cleans up only its own goal IDs.

Review the signed AI task contents against the persisted goal, not merely the success message. Preserve existing production user data. Compile actual usage/feedback evidence before recording; otherwise state the shortfall honestly. The user approved this final release after confirming production configuration. Do not manually redeploy an older version; monitor the automatic deployment of the new main commit.
