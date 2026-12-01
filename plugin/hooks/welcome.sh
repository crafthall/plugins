#!/bin/sh
# Crafthall's first-session welcome (#642). Claude Code has no post-install screen or hook, so a SessionStart hook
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
# Both installed (ADR-0011 point 6, #1386): Crafthall already includes Crafthall Optimize and Crafthall Canon. When Claude
# Code's installed-plugins record ($CLAUDE_CONFIG_DIR or ~/.claude, plugins/installed_plugins.json; read only, a
# missing or unreadable file or one that is not JSON just matches nothing) names a standalone `crafthall-optimize@…` or
# `crafthall-canon@…`, the line SUITE_DUPLICATE (dup='…' below, same source) with those names is shown once, under its
# own marker `suite-duplicate-shown`. It never uninstalls anything. Both lines in one session share one systemMessage.
#
# Prerequisites (#1497): the plugin's commands and its MCP server run `node`, so a missing Node.js, one older than 20
# (the bundle does not even load on Node 16) or a missing git would otherwise fail without a word. This check runs in
# sh, before any Node code, at every session start until it is fixed (no marker), and puts one line with a fix for this
# platform (uname: Darwin, Linux, MINGW/MSYS/CYGWIN = Windows) first in the systemMessage. `node -p` only reads the
# version; nothing else is started. The full check with every fix is /crafthall:doctor (`crafthall doctor`).

msg='Crafthall is installed. Run /crafthall:open to open the dashboard of the agents in this workspace – offline, nothing is sent.'
dup='Crafthall already includes Crafthall Optimize and Crafthall Canon; you can uninstall'

case $(uname -s 2>/dev/null) in
  Darwin) node_fix='brew install node or the installer from nodejs.org'; git_fix='xcode-select --install or brew install git' ;;
  MINGW*|MSYS*|CYGWIN*) node_fix='winget install OpenJS.NodeJS.LTS or the installer from nodejs.org'; git_fix='winget install Git.Git' ;;
  *) node_fix='your package manager or nvm (nvm install 22)'; git_fix='your package manager, e.g. sudo apt install git' ;;
esac
pre=''
if ! command -v node >/dev/null 2>&1; then
  pre="Crafthall needs Node.js 20 or newer, but node is not on PATH: install it ($node_fix), then restart Claude Code."
else
  v=$(node -p 'process.versions.node' 2>/dev/null)
  major=${v%%.*}
  case $major in
    ''|*[!0-9]*) ;;
    *) if [ "$major" -lt 20 ]; then pre="Crafthall needs Node.js 20 or newer, found $v: update it ($node_fix), then restart Claude Code."; fi ;;
  esac
fi
if ! command -v git >/dev/null 2>&1; then
  pre="${pre:+$pre }Crafthall needs Git, but git is not on PATH: install it ($git_fix), then restart Claude Code."
fi
[ -z "$pre" ] || pre="$pre Then run /crafthall:doctor to check again."

dir=${CLAUDE_PLUGIN_DATA:-}
out=$pre
if [ -z "$dir" ] || { [ ! -d "$dir" ] && ! mkdir "$dir" 2>/dev/null; }; then
  [ -n "$out" ] || exit 0
  printf '{"systemMessage":"%s"}\n' "$out"
  exit 0
fi
# noclobber: the redirect fails when the marker exists, so two sessions starting at once cannot both print.
if ( set -C; : > "$dir/welcome-shown" ) 2>/dev/null; then out="${out:+$out }$msg"; fi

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
