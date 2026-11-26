#!/bin/sh
# Athena's first-session welcome (#642). Claude Code has no post-install screen or hook, so a SessionStart hook
# (matcher "startup", hooks/hooks.json) shows one line to the user as `systemMessage`, from the first new session
# after install (docs/orgs/aurora/research/athena-claude-code-install-first-run.md §2.2).
#
# Shown once: the marker `welcome-shown` in Claude Code's per-plugin data folder ($CLAUDE_PLUGIN_DATA, kept across
# updates, removed on uninstall) is created first, and the line is printed only when this run created it. No data
# folder, an unwritable one or an existing marker: nothing is printed and the exit code is 0 (never shown twice,
# never an error at session start). Writes nothing but that folder and the marker; reads no input, no network.
# Only JSON on stdout with `systemMessage` – no plain text and no additionalContext, so nothing reaches Claude.
# The text comes from apps/athena/scripts/install-text.mjs (WELCOME): edit it there, then run that script with --write.

msg='Crafthall HQ is installed. Run /crafthall-hq:open to open the dashboard of the agent team of this project – offline, nothing is sent.'

dir=${CLAUDE_PLUGIN_DATA:-}
[ -n "$dir" ] || exit 0
[ -d "$dir" ] || mkdir "$dir" 2>/dev/null || exit 0
# noclobber: the redirect fails when the marker exists, so two sessions starting at once cannot both print.
( set -C; : > "$dir/welcome-shown" ) 2>/dev/null || exit 0
printf '{"systemMessage":"%s"}\n' "$msg"
exit 0
