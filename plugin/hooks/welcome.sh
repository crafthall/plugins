#!/bin/sh
# Crafthall HQ's first-session welcome (#642). Claude Code has no post-install screen or hook, so a SessionStart hook
# (matcher "startup", hooks/hooks.json) shows one line to the user as `systemMessage`, from the first new session
# after install.
#
# Shown once: the marker `welcome-shown` in Claude Code's per-plugin data folder ($CLAUDE_PLUGIN_DATA, kept across
# updates, removed on uninstall) is created first, and the line is printed only when this run created it. No data
# folder, an unwritable one or an existing marker: nothing is printed and the exit code is 0 (never shown twice,
# never an error at session start). Writes nothing but that folder and its markers; reads no input, no network.
# Only JSON on stdout with `systemMessage` – no plain text and no additionalContext, so nothing reaches Claude.
# The text comes from the client's install-text source (WELCOME): edit it there, then regenerate this file.
#
# Both installed (ADR-0011 point 6, #1386): HQ already includes Crafthall Optimize and Crafthall Canon. When Claude
# Code's installed-plugins record ($CLAUDE_CONFIG_DIR or ~/.claude, plugins/installed_plugins.json; read only, a
# missing or unreadable file or one that is not JSON just matches nothing) names a standalone `crafthall-optimize@…` or
# `crafthall-canon@…`, the line SUITE_DUPLICATE (dup='…' below, same source) with those names is shown once, under its
# own marker `suite-duplicate-shown`. It never uninstalls anything. Both lines in one session share one systemMessage.

msg='Crafthall HQ is installed. Run /crafthall-hq:open to open the dashboard of the agent team of this project – offline, nothing is sent.'
dup='Crafthall HQ already includes Crafthall Optimize and Crafthall Canon; you can uninstall'

dir=${CLAUDE_PLUGIN_DATA:-}
[ -n "$dir" ] || exit 0
[ -d "$dir" ] || mkdir "$dir" 2>/dev/null || exit 0
out=''
# noclobber: the redirect fails when the marker exists, so two sessions starting at once cannot both print.
if ( set -C; : > "$dir/welcome-shown" ) 2>/dev/null; then out=$msg; fi

record="${CLAUDE_CONFIG_DIR:-${HOME:-}/.claude}/plugins/installed_plugins.json"
names=''
if [ -f "$record" ] && [ -r "$record" ]; then
  for p in crafthall-optimize crafthall-canon; do
    if grep -q "\"$p@" "$record" 2>/dev/null; then names="${names:+$names and }$p"; fi
  done
fi
if [ -n "$names" ] && ( set -C; : > "$dir/suite-duplicate-shown" ) 2>/dev/null; then
  out="${out:+$out }$dup $names."
fi

[ -n "$out" ] || exit 0
printf '{"systemMessage":"%s"}\n' "$out"
exit 0
