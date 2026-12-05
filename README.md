# procrastination-station

Turn an overwhelming goal into a manageable first step. Built for the CS4800 final project.

## Development

Requires Node.js 22.12+ (22.x) and npm.

```sh
npm ci
npm run dev
```

Open http://127.0.0.1:3000. See [development and configuration](docs/DEVELOPMENT.md) for checks, architecture, and database and restricted-account setup.

Released MVP: responsive planning preview, server-side email/password authentication, Supabase persistence endpoints, and the My Momentum dashboard. October live verification is historical; today's status and unreleased AI/editing work are in [the final sprint record](docs/FINAL-SPRINT.md). See [setup instructions](docs/SUPABASE-SETUP.md). Public previews remain unsaved until a save succeeds; no mock persistence is used.

Original requirements and assignment notes are preserved in [docs](docs/).

The MVP signs in existing confirmed accounts with passwords; public signup is closed. SMTP and email templates are not needed. No password-reset UI is provided yet. See docs/SUPABASE-SETUP.md for setup and opt-in live browser testing.

Interface integration: see [v0 integration notes](docs/V0-INTEGRATION.md) for the preserved homepage, real-data My Momentum dashboard, weekly-history empty state, and verification details.

Production: https://procrastination-station-rho.vercel.app (last released commit 7b5747f). Final submission/video checklist: [FINAL-SUBMISSION.md](docs/FINAL-SUBMISSION.md). New AI configuration is optional until verified; without it, the labelled deterministic planner remains available.

Adaptive planning is under development on feat/adaptive-ai-planning. See [implementation and isolated database setup](docs/ADAPTIVE-PLANNING.md). The migration and real persistence are verified in the separate development project; production migration and release approval remain pending.
