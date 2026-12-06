# Crafthall in VS Code

Copy `tasks.json` to `.vscode/tasks.json` in your repository (or merge its task into yours), then run
**Terminal → Run Task… → Crafthall: check the agents**. Each hint becomes an entry in the **Problems** panel at its
file and line – errors for high, warnings for medium, information for low – with the rule id as its code
(`npx crafthall explain <rule>` says why it fired).

- The task runs `crafthall . --format compact`: one line per hint, `path:line:col: severity rule: title (agents: …)`,
  paths relative to the folder it runs in, so a terminal can open them with a click too.
- It is offline: nothing is sent, nothing is installed in your repository. `--no-history` keeps editor runs out of
  the check history (`crafthall history`).
- Using the Claude Code plugin instead of npx: replace the command with
  `node ~/.claude/plugins/…/crafthall/scripts/crafthall.mjs . --format compact --no-history` (the plugin folder on your
  machine).
- Update the release tag in `command` to move to a newer Crafthall.
