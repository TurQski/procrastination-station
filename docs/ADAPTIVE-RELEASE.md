# Adaptive planning release procedure

Prepared December 5, 2026, on `feat/adaptive-ai-planning`. Feature-branch review, commit, push and hosted CI verification are approved. Production SQL, main merge and production deployment are NOT approved yet.

## Reviewed migration and immutable fingerprints

Apply only `supabase/migrations/202612050001_adaptive_roadmaps.sql`. The file is unchanged since development verification. Its SHA-256 after normalizing CRLF to LF is:

`b5bf63c713317011b1808f2898144a8068f7c0683404f29fea2a35a917fd903c`

Expected PostgreSQL function-body fingerprints (`md5(replace(prosrc, chr(13), ''))`):

- Original `create_goal_plan`: `c845d272d3081f1d32aff0f73aa355b7`.
- New `create_goal_roadmap`: `63e8860a9cbd893b6b3196f7176634f7`.

MD5 here is only a convenient comparison of catalog function text, not a credential or security signature. The file SHA-256 pins the complete reviewed migration. No schema changes were made during release preparation.

The migration adds nullable bounded `goals.roadmap` JSONB, insert permission for that column to authenticated users, and the separate transactional `create_goal_roadmap` RPC. It contains no DROP, TRUNCATE, DELETE or UPDATE of application data; no replacement of `create_goal_plan`; no changes to existing RLS policies or auth settings. Existing rows remain valid with NULL metadata. Both tables retain ownership-based RLS. The new function uses SECURITY INVOKER and an empty search_path, checks auth.uid(), restricts tasks to 3–24, and grants execution only to authenticated users (PUBLIC/anon revoked). It grants no roadmap UPDATE privilege. The original migration, original function and its permissions remain unchanged.

Compatibility was reviewed against the tracked production baseline, original behavior in development, and the user-provided read-only catalog exports from both verified projects. Base columns/constraints, original save-function properties, ownership policies and enabled/forced RLS flags match. Development create_goal_roadmap matches the reviewed function-body fingerprint and restricted invoker permissions. Production currently has neither the roadmap column nor the new function. No incompatible drift was found. Retain or repeat this preflight if the schema changes before execution.

## Read-only schema preflight (not the migration)

`docs/ADAPTIVE-PRODUCTION-PREFLIGHT.sql` contains a SELECT of catalog metadata only: columns, constraints, RLS flags/policies, function signatures, function-body hashes and execution grants. It does not query user goals/tasks or execute DDL.

1. In the development dashboard, confirm `procrastination-station-dev` and project reference **oqhiuofzuetsxekcmctv**. Open SQL Editor > New query, paste the complete preflight SELECT, and Run. Retain the `schema_review` JSON result privately or send it for review. The roadmap function body must match the new fingerprint above; the original function must match the original fingerprint. RLS should be enabled/forced on both tables; both save RPCs should be invoker functions, executable by authenticated and not anon.
2. In a separate production dashboard tab, confirm **qmejrqponmxezdzdvcuj** in the browser URL. Open SQL Editor > New query, paste the SAME read-only preflight SELECT, and Run. Retain the metadata result. Existing columns, base constraints, original save function and ownership policies should match the baseline. Before migration, `roadmap` and `create_goal_roadmap` should be absent. If they already exist, stop; do not rerun or replace them blindly.
3. Compare the two outputs and the baseline. Stop for unexplained differences. This is metadata inspection only and does not authorize production DDL.

## Production migration: ONLY after explicit approval

1. Wait for feature-branch GitHub Actions to pass and the user to approve the production migration. Retain the schema preflight result. If live catalog inspection is still pending, complete it before applying the migration.
2. Open https://supabase.com/dashboard/project/qmejrqponmxezdzdvcuj/sql . Confirm the project reference **qmejrqponmxezdzdvcuj** and expected production project name. Development is **oqhiuofzuetsxekcmctv**, which is a different destination. Never identify the destination from the database name `postgres`; it is not unique across Supabase projects.
3. Confirm an appropriate backup/recovery option or obtain a private export before production DDL. Keep exports outside Git. Do not assume a particular Supabase plan includes point-in-time recovery.
4. Choose New query. Open the reviewed migration from the release commit and copy ALL of it, including `begin;` and `commit;`. Do not run the old baseline migration: production already has those tables/functions. Do not edit the reviewed SQL or combine it with other changes.
5. Check the dashboard reference once more, then click Run ONCE. The expected result is success with no returned rows. Query saving is optional; Git stores the reviewed migration. The ALTER requires a schema lock and may briefly wait for active transactions. If an error or unexpected existing object appears, stop and report it. Do not drop tables, disable RLS, or repeatedly rerun SQL to work around an error. The transaction keeps its changes together.
6. Run the read-only preflight SELECT again. Verify the new column is nullable JSONB, the bound constraint exists, both original/new save functions exist, the original function body hash is unchanged, the new hash matches, RLS stays enabled/forced and execution grants remain restricted. Existing goals retain NULL roadmap and continue using the original app/save function. No backfill is needed.
7. Report success and verification results. Do not update main until the user approves that next release step.

## Deployment order after database verification and release approval

1. Fetch GitHub; ensure the approved feature commit is still CI-green and main can be merged safely without rewriting history.
2. After explicit merge/deploy approval, fast-forward main if possible and push normally. If history has diverged, stop for review rather than force-pushing.
3. Let Vercel automatically build the NEW main commit. Do not manually redeploy an old deployment. Monitor main CI and Vercel status, and confirm the deployment is attached to the approved commit.
4. Preserve existing server-only OPENAI_API_KEY, OPENAI_MODEL, PLAN_SIGNING_SECRET, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY and AUTH_ALLOW_SIGNUP=false settings. Production APP_ORIGIN stays `https://procrastination-station-rho.vercel.app`. No new application variable or dependency is required. Preview uses its own exact origin and should not be assumed functional against an unmigrated database.
5. Verify authentication, secure cookies, AI analysis/generation, exact roadmap save, refresh, editing, progress, sign-out and isolation on the actual production domain using only approved disposable records. Cleanup must target only those exact IDs. Development passes are not production passes.
6. If the new application fails, stop and report the error. Preserve the additive column/function and any new roadmap data; do not DROP them to roll back. The old application remains compatible with the additive schema. Any application rollback requires review/approval; never force-push history.

## Remaining limitations

AI may return a labelled deterministic fallback for refusal, timeout, invalid output or insufficient schedule capacity. Analysis/generation share best-effort per-instance rate limits, not a distributed spending cap. Habit guidance does not automatically schedule future occurrences. The application reads the new column, so the additive migration MUST precede deploying this code. Live catalog compatibility was verified during release preparation; production execution and post-deployment smoke tests are still separate release gates, not implied by hosted CI.

## Release preparation verification

Node 22.23.5 / npm 10.9.9: lint, types, 144 automated tests and production build passed. Public/isolated desktop-mobile browser checks: 10 passed. Guarded development database suite: 11 passed. Real development desktop/mobile AI save/edit/refresh/progress/isolation/deletion workflows: 2 passed. A fixture navigation race was corrected by awaiting the saved goal URL/heading before reload; application logic and the tested migration were unchanged.

The Git candidate scan found no actual production/development keys, signing secret, test email credentials or passwords. Both environment files, tmp evidence, browser reports and generated artifacts are Git-ignored and excluded. The original baseline migration, authentication implementation, ownership policies and favicon were not changed. The user supplied development.txt and production.txt catalog exports, and all compared compatibility checks passed. These generated exports remain local and are excluded from the commit; no production DDL was executed.