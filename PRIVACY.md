# Privacy – Crafthall HQ plugin for Claude Code

Crafthall HQ runs entirely on your computer. It reads the files that define your Claude Code agent team
(`.claude/agents/`, `.claude/skills/`, `CLAUDE.md` and a few team documents), the list of file paths in your
repository and the current commit id, and checks them on your machine.

- **We collect nothing.** Crafthall HQ sends no file, result, telemetry or analytics to us or to anyone else, and it needs
  no account. We, the maintainers, never receive your data.
- **What it writes:** one empty marker file in Claude Code's data folder for the plugin, so the welcome line shows
  once; and a result file only where you ask for one (`--save-check`). Nothing else, and nothing in your repository.
- **The local page** (`--open`) is served on `127.0.0.1` and talks only to your own machine.
- **Inside Claude Code:** the command's output, which quotes lines from your files, and the optional assistant hints
  go to the model your Claude Code session uses, under your own agreement with that provider. Crafthall HQ sends them to
  no one else.
- **Downloads and support:** installing fetches the plugin from GitHub or claude.ai, under their terms. If you open
  a GitHub issue, what you write is public and processed by GitHub; we use it only to answer you.
- **Contact:** https://github.com/crafthall/plugins/issues; security reports privately via the repository's Security tab.

Last updated: 2026-11-27.
