# The Brightside agent team

| Agent | Name | Owns |
|---|---|---|
| `tech-lead` | Mira | plans and splits work, reviews and merges every pull request, owns database migrations review |
| `backend-developer` | Sam | API endpoints, database schema and migrations, API unit tests |
| `frontend-developer` | Iris | React screens and components, component unit tests |
| `qa-engineer` | Theo | end-to-end tests of every user flow (Playwright), release testing and sign-off |
| `release-manager` | Noor | release branches, changelog, deploys after QA sign-off |

## Flow of one feature
1. Mira (`tech-lead`) writes the task and the acceptance criteria.
2. Sam (`backend-developer`) builds the API, Iris (`frontend-developer`) builds the screens; both open pull requests.
3. Theo (`qa-engineer`) writes and runs the end-to-end tests for the flow and signs off the release candidate.
4. Noor (`release-manager`) cuts the release, writes the notes with the `release-notes` skill and deploys.

## Who writes which test
- Unit tests: the developer who wrote the code (Sam for the API, Iris for components).
- End-to-end tests (browser, full user flow): Theo only. Developers do not write end-to-end tests; they ask Theo.
