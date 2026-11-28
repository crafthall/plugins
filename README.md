# Crafthall HQ

**Check your Claude Code agent team in one command: a verdict first, then each hint with its file, line and fix. All checks run on your machine. Crafthall HQ sends nothing and you need no account.**

Website: **[crafthall.dev](https://crafthall.dev)** – every check below has its own page there, with a real example, the plugin's output on it and the fix.

![Crafthall HQ's health dashboard for a five-agent demo team: the verdict "2 things to improve", a health score of 78 out of 100, and the top findings with file, line and fix](plugin/assets/dashboard.png)

## What it checks

Crafthall HQ reads the files that define your agent team: `.claude/agents/*.md`, `.claude/skills/*/SKILL.md`, `CLAUDE.md`
and team docs. It then runs 15 checks on your machine. Seven look for definition errors in single files:

| Check | What it finds |
|---|---|
| [Missing field](https://crafthall.dev/checks/missing-field/) | An agent file has no `name` or `description` (Claude Code needs both), or has no persona or tool limit when the rest of the team sets one. A file with no frontmatter at all is reported too, because Claude Code does not load it as a subagent. |
| [Duplicate identity](https://crafthall.dev/checks/duplicate-identity/) | Two agents share an id or a personal name, so a request can reach either one. |
| [Broken reference](https://crafthall.dev/checks/broken-reference/) | An agent or skill points to a repo path that does not exist. |
| [Persona mismatch](https://crafthall.dev/checks/persona-mismatch/) | A file calls an agent by a personal name that is not its `persona:`. |
| [Tool mismatch](https://crafthall.dev/checks/tool-mismatch/) | An agent is told to write files but has no Write or Edit tool. |
| [Broken frontmatter](https://crafthall.dev/checks/invalid-frontmatter/) | The frontmatter block is not closed, or one of its lines is not valid YAML, so Claude Code reads no fields from it. |
| [Unknown tool](https://crafthall.dev/checks/unknown-tool/) | A `tools:` entry is not a Claude Code tool or an MCP tool. A near miss, such as `Edti`, is flagged as a typo. |

Eight read the whole team at once. They work from the wording of the files, so treat each hint as a lead to check:

| Check | What it finds |
|---|---|
| [Conflicting directive](https://crafthall.dev/checks/conflicting-directive/) | Two files give opposite instructions on the same policy. |
| [Cross-team boundary unclear](https://crafthall.dev/checks/cross-team-boundary/) | Files disagree on which agents one team may borrow from another, and for what. |
| [One-way handoff](https://crafthall.dev/checks/one-way-handoff/) | An agent hands work to another agent whose file never mentions it. |
| [No boundaries defined](https://crafthall.dev/checks/missing-boundaries/) | The agent file never says what the agent must not do. |
| [Code changes are never verified](https://crafthall.dev/checks/missing-verification/) | An agent that writes code names no test, check or review step and hands its work to no agent that does. |
| [Retry loop without a limit](https://crafthall.dev/checks/unbounded-retry/) | An agent is told to keep trying until checks pass, with no limit and no point where it hands back. |
| [Failing tests may be skipped or retried](https://crafthall.dev/checks/flaky-test-loophole/) | A file allows skipping, disabling, retrying or sleeping around failing tests. |
| [Nobody delegates to this agent](https://crafthall.dev/checks/orphan-agent/) | No other agent, skill or team document names the agent, so nothing sends it work. It was off at first and came back after a re-test on 10 public repos where 9 of its 15 hints held up (60%) – a small sample, most of it from one repo, so check each hint. |

Two more checks – overlapping responsibilities and unclear when to use the agent – are off in this release: in
testing on public repos too few of their hints held up. The output lists them under "Not
checked".

The dashboard also shows a gap check (can the team do a task you describe, and which capability is
missing) and a bench of reserve agents from public libraries rated against your team. Both run on your machine too.

The first line of the output is the verdict, for example:

```text
2 things to improve (1 minor note; checked on this machine, nothing sent)
```

Below the verdict come the top hints, most important first. Each hint names the file and line and says how to fix it.
Minor notes are listed but not counted in the number of things to improve. On a clean team the verdict starts with
`OK – no conflicts or broken handoffs found in <n> agents`.

The checks are deterministic text rules, not a language model, so the same files with the same Crafthall HQ version always
give the same result. They are hints, not proof: a rule sees only what its pattern describes, and a clean result does
not mean the team has no problems. You decide what to change; see [No guarantee](#no-guarantee).

## Install

You need [Claude Code](https://code.claude.com) and Node.js 20 or newer. Installing downloads Crafthall HQ from GitHub (the
plugin) or from npm (npx). After that, the check itself needs no network.

### Claude Code plugin

<!-- hq-install:begin (generated from scripts/install-text.mjs – edit there) -->
One command (Claude Code 2.1.292 or newer – check with `claude --version`):

```bash
claude plugin install crafthall-hq --marketplace crafthall/plugins
```

Then open Claude Code in the project that holds your agent team (`claude`) and run `/crafthall-hq:open`: 3 steps in all.
Already in a session (Claude Code 2.1.275 or newer): `/plugin install crafthall-hq --marketplace crafthall/plugins`, then `/reload-plugins`.
After install, the first new Claude Code session shows one line, once: "Crafthall HQ is installed. Run /crafthall-hq:open to open the dashboard of the agent team of this project – offline, nothing is sent." (a session that was already open does not; Claude Code has no install screen).

Older Claude Code – two commands instead of the first one (4 steps):

```bash
claude plugin marketplace add crafthall/plugins
claude plugin install crafthall-hq@crafthall
```
<!-- hq-install:end -->

`claude plugin list` should now show the plugin.

### Without Claude Code (npx)

```bash
npx @crafthall/hq
```

Run it in the repository you want to check, or pass a path. `--help` lists every option.

## First run

In Claude Code, open the project that holds your agent team and run:

```text
/crafthall-hq:open
```

Claude Code names plugin commands `/<plugin>:<command>`, so the command is `/crafthall-hq:open`, not `/crafthall-hq`. It opens
Crafthall HQ's dashboard of your team and answers in the chat with one line: the verdict and the page's address.

The page is served from your machine on `127.0.0.1` and opens in the app's browser pane, or in your default browser; it
stops when the Claude Code session ends. It shows the team map, a directory of your agents and their profiles, and the review with every hint. If your
repo has a `.claude/portraits/` folder with one image per agent id (`<agent id>.png`, `.jpg`, `.webp` or `.avif`), the
map shows those portraits. They are read from your repo and never uploaded.

![The Team Map of the demo team: each agent as a card with its hint count, the handoffs between them, and the Insights column listing every hint with its file and line](plugin/assets/team-map.png)

![One hint in the Review: a conflicting directive, with the two quoted lines as evidence (.claude/agents/release-manager.md:14 and CLAUDE.md:8) and the suggested fix](plugin/assets/finding.png)

The screenshots show the synthetic demo team that ships with the plugin (see "Try it on the demo team" below).

To see the text report in the chat instead, run `/crafthall-hq:open --report`: Crafthall HQ shows the verdict and the top hints,
then Claude offers to apply the first fix. The plugin tells Claude to show you the exact edit first and to change the
file only after you say yes; your Claude Code permission settings apply as well. Review each edit before you accept it.

From the terminal the same steps are `npx @crafthall/hq --open` (the dashboard) and `npx @crafthall/hq` (the report). Press Ctrl+C to stop
the page.

**More in Claude Code**

- **Fix from the dashboard.** In the dashboard's Review, **Fix all** sends every hint shown to Claude in the same Claude
  Code session; tick hints and use **Fix selected**, or use **Fix this** on one hint. The page shows "Claude is fixing…"
  and blocks a second request until Claude reports back, then runs the check again. Each edit follows your Claude Code
  permission settings; review each edit before you accept it. Without a Claude Code session behind the page (for
  example `npx @crafthall/hq --open` in a terminal), the buttons copy a prompt to paste into Claude Code instead. This
  uses Claude Code's messages between sessions (Claude Code 2.1.224 or later).
- **Assistant hints (on by default in the report).** After every check with `--report`, `/crafthall-hq:open` asks Claude to review the same files, and the documents
  they point to, once with a fixed, versioned prompt and with read-only tools. The extra hints are labelled "Assistant
  hints" and are never counted in Crafthall HQ's verdict. They are written by a language model, so they can be wrong. They
  run in your Claude Code session and count against your own Claude plan or API usage. To skip them, run
  `/crafthall-hq:open --report --no-assistant`.
- **MCP tool.** The plugin adds a local MCP tool, `check_agent_team`, so Claude and your agents can run the check without a
  shell prompt.

**Try it on the demo team.** The plugin ships a small synthetic team (five agents of a made-up company, with a few
planted problems) in its `examples/demo-team/` folder. To check it without touching your own project:

```text
/crafthall-hq:open <plugin folder>/examples/demo-team
```

Claude Code shows the plugin folder in `/plugin` (installed plugins); any repository with a `.claude/agents/` folder
works the same way.

**Example prompts** (in Claude Code, in a project with an agent team):

1. `/crafthall-hq:open` – the dashboard: health score, team map, agent directory and every hint on a local page.
2. `/crafthall-hq:open --report` – the verdict and the top hints with file and line in the chat, then Claude offers the first fix.
3. "Run the agent-team check and fix the first hint" – Claude uses the MCP tool `check_agent_team`, shows the edit and
   changes the file only after you say yes.
4. `/crafthall-hq:open --report --all --no-assistant` – every hint in the chat, Crafthall HQ's own checks only.

**Before and after.** To see what a fix changed, save a check, fix the files and compare:

```bash
npx @crafthall/hq --save-check before.json
# fix the files, then:
npx @crafthall/hq --save-check after.json
npx @crafthall/hq compare before.json after.json
```

**Exit codes**, for scripts and CI: `0` OK, `1` things to improve, `2` usage error, `3` nothing checked (no Claude Code
agents found, or another format only).

## What runs where

Crafthall HQ is a Claude Code plugin (with the same client for a terminal through `npx`). It does not work in Claude on the
web or in other apps: it reads your local repository and runs `node`.

| | Where it runs | What leaves your machine |
|---|---|---|
| All 15 checks, the gap check and the bench (CLI, plugin, MCP tool, local page) | on your machine | nothing |
| The dashboard (local page) | a server on `127.0.0.1`, on your machine | nothing; the page talks only to that local server |
| Before and after (`--save-check`, `compare`) | on your machine | nothing; the file goes where you save it |
| Optimize tab (local page): the cost comparisons of the free [Crafthall Optimize](https://crafthall.dev/optimize/) plugin, read from `.crafthall/optimize/` in your repository | on your machine | nothing; Crafthall HQ only reads the records, never changes them and never adds them to a check |
| Welcome line (plugin hook at the start of a new Claude Code session; prints only once) | a shell script on your machine | nothing; it writes one empty file, `welcome-shown`, in Claude Code's data folder for the plugin |
| Assistant hints (`/crafthall-hq:open` only) | your Claude Code session | what Claude Code sends to its model, under your Claude Code terms (see Privacy) |

You need no account, no sign-in and no key. Crafthall HQ reads files and runs no code from your repository. It calls your
installed `git` (`git ls-files` and `git rev-parse`) to list the repo's paths and read the current commit id, so it can
tell whether a referenced path exists.

**No network.** This release has no server, no engine, no sign-in and no telemetry: its code makes no network request.
The only web addresses in it are the local page on `127.0.0.1`, one link shown in the bench as the source and
licence of its example agents (`https://github.com/affaan-m/ECC`, MIT), the link to the Crafthall Optimize page
(`https://crafthall.dev/optimize/`) on the Optimize tab, and the JSON Schema dialect name inside the Optimize record
schema (`https://json-schema.org/draft/2020-12/schema`, an identifier); Crafthall HQ never opens any of them itself.

**What the plugin runs:** the command `/crafthall-hq:open` runs `node <plugin>/scripts/crafthall-hq.mjs` in your project
through Claude Code's Bash tool; the MCP server `crafthall-hq` is the same file (`crafthall-hq.mjs mcp`); the welcome hook is
`hooks/welcome.sh`; the assistant step runs `node <plugin>/tools/assistant-merge.mjs`, which only formats text.

## What Crafthall HQ does not do

- It does not run, schedule or orchestrate agents. It reads the definitions and judges them.
- It does not trace what your agents do at runtime, or what they cost.
- It does not use a language model for its verdict. The optional assistant hints in Claude Code are separate and never
  counted.
- Crafthall HQ changes your files only after you see the diff and confirm. It edits only the `persona:` frontmatter key and, only if you tick it, the "Your name is" line of the body.
  Agent ids are never renamed; commit first, Crafthall HQ does not back up your files. Fixes to the rest of an agent file
  stay yours: Claude makes them in your Claude Code session – after you say yes to the fix it offers in the chat, or
  after you click a fix button in the dashboard – and your Claude Code permission settings apply to every edit.
- It checks the Claude Code format only. A repo with only `AGENTS.md` or Cursor rules gets "format not supported yet"
  (exit 3).
- It does not check your code, the quality of your prompts in general, or the security of your repository.
- It does not store your files and sends them nowhere.
- It is not professional, legal or security advice, and it does not certify a team as correct or safe.

## Privacy

- **Crafthall HQ sends nothing.** The checks, the local page and before/after run on your machine.
  They need no account. Crafthall HQ collects no telemetry and no analytics.
- **What it reads:** `.claude/agents/*.md` (untracked ones too), `.claude/skills/*/SKILL.md`, `CLAUDE.md`,
  `AGENTS.md`, `docs/organization.md`, `docs/workflow.md`, `docs/orgs/*/README.md` and `docs/orgs/*/how-we-work.md`
  (files over 200 KB are skipped), plus the list of file paths in the repo (tracked files and ignored files on disk)
  and the current commit id. It reads no other file contents. For the dashboard it also reads `crafthall-hq.config.json` if
  present and the portrait images in `.claude/portraits/` (or the folder that config names).
- **What it writes:** nothing in your repository, unless you ask for it with `--save-check <file>`. The plugin's
  welcome line writes one empty marker file in Claude Code's data folder for the plugin, so it shows only once.
- **Inside Claude Code:** `/crafthall-hq:open` runs in your Claude Code session. As with any command there, its output
  (the verdict and hints, which quote lines from your files) and the assistant hints (Claude reads the same files and
  the documents they point to) go to the model your Claude Code uses, under your own agreement with that model
  provider. Crafthall HQ's code sends them to no one else. For a run that involves no model, use `npx @crafthall/hq` in
  a terminal. `--no-assistant` skips the assistant hints, but the verdict and hints still pass through your Claude
  Code session.
- **Downloads:** installing the plugin fetches it from GitHub, and `npx` fetches the package from npm. Those services
  apply their own terms.

## Licence

MIT. See [LICENSE](LICENSE).

The licence covers the client in this repository: the CLI, the plugin, the local page and every check it runs. The
local page bundles third-party
components (among them React, Radix UI, Lucide icons and the Geist font under the SIL Open Font License 1.1). They keep
their own licences, listed in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

## No guarantee

Crafthall HQ's hints and verdict are automated suggestions about your agent definitions, not an assessment of whether your
team works, is safe or is fit for any purpose. Check each hint and each fix yourself before you rely on it. Crafthall HQ is
provided "as is", without warranty of any kind, as the [LICENSE](LICENSE) says in full.

## Trademarks

Crafthall HQ is an independent project. It is not made, endorsed or sponsored by Anthropic, and it is not affiliated with
Anthropic. Claude, Claude Code and Anthropic are trademarks of Anthropic, used here only to say which tool Crafthall HQ works
with.

## Support

Open an issue in this repository: https://github.com/crafthall/plugins/issues. Support is through GitHub issues only, with no
calls or meetings. Issues are public.

**Security problems:** do not open a public issue. Report them privately through the repository's Security tab
("Report a vulnerability").

Please include:

1. the version (`npx @crafthall/hq --version`, or the `Version` line of `claude plugin list`);
2. what you ran (`/crafthall-hq:open`, `--report`, the MCP tool `check_agent_team`) and the exit code;
3. the output, with nothing private in it: no file contents you do not want to make public;
4. what you expected instead.
