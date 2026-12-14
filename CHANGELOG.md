# Changelog

Every release of the Crafthall plugin and command-line client, newest first.

## 0.11.0 – 2026-12-14

- Crafthall 0.11.0: Crafthall, Crafthall Optimize and Crafthall Canon 0.11.0, released together.
- See what a change to your setup touches: every check keeps a snapshot of your agents, skills, commands, flows and settings (no setup value and no secret, only hashes of redacted values), and the next check says which agents changed, which flows they affect, what new risks the change brings in and what to check again. It shows in `crafthall --open` as a "Since your last check" card on the Overview and as New, Changed or Affected badges in Workflow, and in `crafthall compare` and the pull-request report as a "Setup changes" section.
- Check again reads your files as they are now and compares them with your last stored check; if the files cannot be read again, it says why, with Try again.
- A first look without agents: when a workspace has none, the check names two next steps – a sample agents map on this machine (`npx crafthall --sample --open`) or `/crafthall:create`.
- Four sidebar tabs to start with: Overview, Map, Review and Workflow. The other tabs are one click away in Settings → Tabs; choices you saved stay as they are.
- Workflow follows a command that runs another command, and an "ask the user" that a step forbids is no longer counted as a human step.
- Secrets stay on your machine: before any file leaves it or reaches a snapshot, the value of every secret flag, key, header, URL password, PEM key and well-known token is replaced by `***`, in every common quote style and line ending; a large or broken settings file no longer slows the check down.
- The site shows the run command, `npx crafthall --open`, on its first screen again.

## 0.10.1 – 2026-12-13

- Crafthall 0.10.1: Crafthall, Crafthall Optimize and Crafthall Canon 0.10.1, released together.
- Tell us how your first run went: the public repository has a "First run on my agents" issue form, linked from the README – what the check showed, whether it made sense without help, and what you did with it; a clean result counts too. No prompt text, code or private files are needed, and the form says so.
- Same words everywhere: the rule notes `crafthall explain <rule>` shows say group where they said team, and duty where they said task, as the dashboard does.
- No other changes to the check, Crafthall Optimize or Crafthall Canon: this release keeps all three on one version number.

## 0.10.0 – 2026-12-06

- Crafthall 0.10.0: Crafthall, Crafthall Optimize and Crafthall Canon 0.10.0, released together.
- New: `/crafthall:create` – in a workspace without agents, say what you are building and get Claude Code setup files (agent files, skills, commands and the rules for every agent in `CLAUDE.md`); every file and the check of the result are shown before anything is written, nothing is written without your yes and no existing file is overwritten. `crafthall create --from <proposal.json>` does the file part from the terminal, and the dashboard's empty page shows the command.
- Safer in a folder you do not trust: the check never reads through a link that leads out of the repository, a link to nothing or a folder named like a file no longer ends the scan, and git runs without the folder's own fsmonitor program; the check history refuses a linked folder.
- Local dashboard: its session token goes only to the page this run opened, every response carries a content security policy, and a check is forwarded to a remote engine only after your yes; a remote engine address needs https.
- Optimize: the plan shows each fixture's success command before you approve the run; the dashboard's usage analysis reads long session files and says when a file was too large to count.

## 0.9.0 – 2026-12-06

- Crafthall 0.9.0: Crafthall, Crafthall Optimize and Crafthall Canon 0.9.0, released together.
- Crafthall in CI: `--fail-on <severity>`, `--format sarif|github|compact`, GitHub annotations, a gate workflow example, pre-commit hook examples and a VS Code task with problem matchers.
- New commands: `crafthall fix` applies certain offline fixes to mechanical findings with a diff first; `crafthall explain <rule>` shows the rule's docs, Claude Code's own baseline and its measured precision; `crafthall effective-config` shows what Claude Code really loads and what overrides what; `crafthall history` and `compare --since` read a local check history.
- Rule config in `docs/crafthall/agents/config.json`: turn rules off, change their severity, exclude paths. Every hint shows its rule's precision; a new `invalid-agent-name` check (off by default) marks agent files Claude Code silently drops.
- Actionable hints in the dashboard: Fix offline with a diff preview, Open in editor and a two-file view.
- Tokens per agent and per skill on the Team Map and the agent profiles; cost in numbers in Scope and `--only <glob>`; Optimize reads usage across selected git worktrees and counts a request seen in two worktrees once.
- Large teams: the agent map stays readable at 50+ agents – search, collapsible groups, a readable fit, and selecting a card no longer resets the view.
- Crafthall Canon: `canon view` serves the hub on your machine and reloads it when a page changes; `canon build` writes it as one static HTML file; `canon propose` drafts the doc update for a change; `canon evidence` shows the test result behind each use case for the revision under review; `canon init --agents` writes rules for Codex, Cursor, GitHub Copilot and OpenCode.
- Fixes: offline checks read every file (the 200-file limit is the engine's only); the broken-file-reference check understands declared outputs, optional reads and wrapped paths; the Overview no longer crashes in narrow windows; a blank finding title keeps its line in compact output.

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
