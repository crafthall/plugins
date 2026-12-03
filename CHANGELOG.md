# Changelog

Every release of the Crafthall plugin and command-line client, newest first.

## 0.8.0 – 2026-12-03

- Crafthall 0.8.0: Crafthall, Crafthall Optimize and Crafthall Canon 0.8.0, released together.
- Start without the plugin: `npx crafthall --open` in your workspace opens the agent map (Node.js 20+); `npx crafthall` prints the text report. The README and crafthall.dev lead with it, show the Metabase agent map as the first example, and explain the plugin and the MCP server (`claude mcp add crafthall -- npx -y crafthall mcp`) as separate options.
- Four new offline skill checks on your SKILL.md files (25 → 29 rules): description too long or too short, vague trigger (off by default), triggers that collide between skills, and an oversized SKILL.md with no referenced file.
- Agent groups from the terminal: `crafthall groups list | add | rename | color | move | up | down | delete`, with a diff first and `--yes` or a confirmation.
- A calmer Review: the severity pills are the filter, no Fix all for a single hint, one Expand / Collapse toggle and the checks that found something first.
- Every write in the dashboard (rename, ignore, Focus, Turn on Canon, Draft pages with Claude, upkeep pause / resume) ends in one clear outcome – success only after the file is written and re-read, otherwise an error with its cause and a diagnostic ID.
- Report failed fix stays on the Overview and the Review after the page reloads following Claude's report.
- Fixes: the Workflow view keeps the path when an agent file names the next step; a Product launch task whose status starts with "done" counts as done; `crafthall doctor` finds Claude Code's npm shim on Windows, also in folders with spaces; Optimize CLI names a command group's subcommands and reports unknown options in its own words.

## 0.7.0 – 2026-12-02

- Crafthall 0.7.0: Crafthall, Crafthall Optimize and Crafthall Canon 0.7.0, released together.
- Saved groups are now the only way agents are grouped. Crafthall no longer reads the `domain:` field of agent files (it is ignored, no warning); group agents in the Map and they are saved in `docs/crafthall/agents/groups.json`. Agents in no group are listed as Ungrouped. The rule "Group focus out of date" is gone, so 23 checks run by default.
- Your own agent icons: the agent profile's icon picker uploads, replaces and removes an image in `.claude/portraits/` (preview first, then confirm).
- Quieter pages: explanations moved into tooltips, no file paths in the overview, the score card no longer shows the raw sum, and the Map shows the agent count in brackets next to the group name.
- New README: what Crafthall checks and the one install command are on the first screen.
- The npm package carries its MCP Registry name (`mcpName`).

## 0.6.0 – 2026-12-01

- Crafthall 0.6.0: Crafthall, Crafthall Optimize and Crafthall Canon 0.6.0, released together.
- Breaking for 0.5.0 users: the command `crafthall-hq` is now `crafthall` (one name, no alias; ADR-0014). Arguments, flags, exit codes 0–5 and the `--json` output are the same, so replace the word in your scripts: `crafthall-hq --json` becomes `crafthall --json`. `--version` now starts with `crafthall`.
- Terminal: `npx github:crafthall/plugins` (no command name) works as before. If you installed globally, run `npm i -g github:crafthall/plugins` again: npm removes the old `crafthall-hq` link and adds `crafthall`. "crafthall-hq: command not found" means a script still uses the old name.
- Claude Code plugin: the plugin is now `crafthall@crafthall` (was `crafthall-hq@crafthall`). Run `claude plugin uninstall crafthall-hq@crafthall`, then `claude plugin install crafthall@crafthall`. Commands move from `/crafthall-hq:*` to `/crafthall:*` (for example `/crafthall:open`); the MCP tool is `mcp__plugin_crafthall_crafthall__check_agent_team`.
- GitHub Actions example: bump the pinned tag in your copy of `crafthall-pr.yml` (`npx --yes github:crafthall/plugins#v0.6.0`); nothing else changes.
- Settings carry over: `CRAFTHALL_HQ_*` environment variables are still read (the new names are `CRAFTHALL_*`), and `~/.config/crafthall-hq` is still used while `~/.config/crafthall` does not exist, so sign-ins and consent answers stay.
- Fixed: a tool listed under its old name (for example `KillBash`, now `KillShell`) is reported as renamed, with the new name, instead of "may be a newer tool"; a responsibility line that says "never" inside parentheses no longer counts as a boundary; the agent profile lists every tool from `tools:`; the Map says when a group is inferred rather than read from `domain:`; two rules that ban and require different code are no longer a conflict; a docs link without `.md` and agents named in `.claude/docs/` are no longer reported as broken or unused.

# Changelog

Every release of the Crafthall HQ plugin and command-line client, newest first.

## 0.5.0 – 2026-11-29

- Crafthall 0.5.0: Crafthall HQ, Crafthall Optimize and Crafthall Canon 0.5.0, released together.

## 0.4.0 – 2026-11-28

- Crafthall 0.4.0: Crafthall HQ, Crafthall Optimize and Crafthall Canon 0.4.0, released together.

## 0.2.0 – 2026-11-27

- Product tab: your repository's Crafthall Canon product hub inside the dashboard
- Crafthall Canon plugin (crafthall-canon) now in the crafthall marketplace

## crafthall-optimize 0.1.0 – 2026-11-27

- Crafthall Optimize added to the marketplace as its own plugin (`optimize/`, beta). Crafthall HQ is unchanged (0.1.0).

## 0.1.0 – 2026-11-26

- First public release.
