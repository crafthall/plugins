---
name: release-notes
description: Write the release notes for a Brightside release from the merged pull requests since the last tag. Use when cutting a release.
---

# Release notes

1. List the pull requests merged since the last tag (`git log <last-tag>..HEAD --merges`).
2. Group them under **New**, **Fixed** and **Changed**, one line each, written for studio owners, not developers.
3. Save the notes as `CHANGELOG.md` entry `## <version> – <date>` and add them to the release pull request.
