# Release process

1. Theo (`qa-engineer`) signs off the release candidate after the end-to-end suite passes.
2. Noor (`release-manager`) creates `release/<version>` from `main`, writes the notes and opens the release pull request.
3. Mira (`tech-lead`) approves; Noor deploys to staging, checks the smoke test, then deploys to production.
4. A hotfix follows the same path with a `hotfix/<name>` branch; it is never pushed straight to `main`.
