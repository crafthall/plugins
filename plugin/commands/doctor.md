---
description: Check Crafthall's prerequisites on this machine (Node.js 20+, Git, Claude Code version) and show how to fix any that is missing
allowed-tools: Bash(node:*), Bash(echo:*)
---

## Crafthall doctor output

!`node "${CLAUDE_PLUGIN_ROOT}/scripts/crafthall.mjs" doctor 2>&1; echo "crafthall exit code: $?"`

## Your task

The output above comes from Crafthall's prerequisite check (`crafthall doctor`, bundled in this plugin). It reads
nothing in the repository, sends nothing and changes nothing.

1. Exit code 0: show the first line and the check lines exactly as printed, then say in one line that Crafthall is
   ready and `/crafthall:open` opens the dashboard.
2. Exit code 1: show every line exactly as printed, the `fix:` lines included, then say in one line that the user
   should apply the fixes and run `/crafthall:doctor` again. Do not install anything yourself.
3. Exit code 127, or output saying `node` was not found: Node.js is missing or not on the PATH Claude Code sees. Tell
   the user to install Node.js 20 or newer (macOS: `brew install node` or nodejs.org; Windows:
   `winget install OpenJS.NodeJS.LTS` or nodejs.org; Linux: the distribution's package or nvm), then restart
   Claude Code so it sees the new PATH, and run `/crafthall:doctor` again. Do not install anything yourself.
4. Any other output: show it as printed and say the check could not run.
