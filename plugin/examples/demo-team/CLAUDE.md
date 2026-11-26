# Brightside – team rules

Brightside is a small booking app for yoga and fitness studios (React front end, Node API, PostgreSQL).
This file holds the rules every agent follows. The team, who owns what and how work moves between agents is in
`docs/team.md`.

## Rules for every agent
- Never push directly to `main`: every change goes through a pull request that `tech-lead` reviews and merges.
- Every pull request has passing unit tests, and every user-facing change has an end-to-end test before release.
- Do not skip or retry a failing test to get a green run; fix the cause or hand the task back to `tech-lead`.
- Database migrations are reversible and are reviewed by `tech-lead` before they run anywhere.
- Secrets live in the deployment environment only, never in the repository.
- Write code comments, commit messages and docs in English.

## How work starts
`tech-lead` turns a request into tasks in `docs/team.md` order: API first, then screens, then tests, then release.
