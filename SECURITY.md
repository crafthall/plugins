# Security policy – Crafthall HQ plugin for Claude Code

## Reporting a vulnerability

Please report security problems **privately** through this repository's **Security** tab ("Report a vulnerability",
GitHub private vulnerability reporting). Do not open a public issue for a vulnerability.

Include the plugin version (`/plugin` in Claude Code, or `node <plugin>/scripts/crafthall-hq.mjs --version`), what you ran
and what happened. We confirm receipt in the report thread, investigate, and publish a fixed version and an advisory
when a fix is ready. There is no bug bounty.

## Scope

Crafthall HQ runs on your computer only: it reads your agent-team files, checks them locally and sends nothing (see
`PRIVACY.md`). The plugin has no server, account or telemetry. Reports about Claude Code itself go to Anthropic.

## Supported versions

Only the latest published version receives fixes.
