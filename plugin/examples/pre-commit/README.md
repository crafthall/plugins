# Crafthall before a commit

Two ways to check the Claude Code agents before a commit that changes them. Both run offline (nothing is sent),
run only when the commit touches agent files (`.claude/`, `CLAUDE.md`, `CLAUDE.local.md`, `AGENTS.md`, `.mcp.json`)
and print one line per hint: `path:line:col: severity rule: title` (git shows a hook's output on stderr).

- **pre-commit framework:** merge `.pre-commit-config.yaml` into yours, then `pre-commit install`.
- **Plain git hook:** copy `pre-commit` to `.git/hooks/pre-commit` and `chmod +x` it.

A hint at or above `--fail-on` (high by default) blocks the commit; `git commit --no-verify` skips the hook once, and
"Not a problem" in the dashboard (`docs/crafthall/agents/ignore.json`) silences a hint for everyone. If the check
cannot run (exit 2 or 3), the plain hook lets the commit through and says so.

- Using the Claude Code plugin instead of npx: set `CRAFTHALL="node <plugin folder>/scripts/crafthall.mjs"` for the
  plain hook, or change `entry` in the pre-commit config.
- Update the release tag to move to a newer Crafthall; `--fail-on` needs v0.9.0 or later.
