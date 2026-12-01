# Changelog

Every release of the Crafthall plugin and command-line client, newest first.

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
