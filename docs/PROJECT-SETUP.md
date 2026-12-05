Historical initial-setup snapshot. Production was released at commit 176f299 in October. Current December 5 status and blockers are documented in [FINAL-SPRINT.md](FINAL-SPRINT.md).

# Procrastination Station — Project Setup

Repository: https://github.com/TurQski/procrastination-station

The project is for CS4800 Software Engineering. AI-assisted / vibe coding has professor approval, as reported by the student. Development awaits further instructions.

## Preserved requirements

- [Project requirements](CS4800%20Final%20Project%20-%20Requirements.md)
- [Assignment source notes](CS4800%20Assignment%202%20-%20Source%20Notes.md)

These are unchanged snapshots of the existing Obsidian vault documents. Their wikilinks refer to notes and the original PDF in the school vault; those external vault resources are not bundled in this repository. The existing README and initial GitHub commit are preserved.

## Decisions pending

The project name is Procrastination Station. Product behavior, frontend, backend, database, hosting, and CI configuration remain undecided. There is no application code or CI pipeline yet.

The initial .gitignore covers environment files, credentials, local tooling, common JavaScript/TypeScript and Python artifacts, runtime databases, and logs. Refine it when the stack is selected; dependency lockfiles should be tracked. Ignore rules do not replace reviewing changes for embedded secrets.

## Delivery baseline

Build a frontend and backend with database persistence, keep code on GitHub with a clean structure, implement CI, deploy publicly, and submit the app URL in Canvas. The prompt lists October 19, 2026 for the MVP milestone; verify the assignment due date in Canvas.
