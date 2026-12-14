# Crafthall

**Is your Claude Code agent setup OK? Find out in one command.**
Crafthall checks your `.claude/agents`, skills and `CLAUDE.md` and shows what to fix first – each hint with its file,
line and fix. It runs on your machine and sends nothing.

## Open your agent map

Run this in your workspace folder – the folder that holds `.claude/` and `CLAUDE.md`:

```bash
npx crafthall --open
```

You need Node.js 20 or newer; there is nothing to install first and no account. Crafthall checks the workspace on your
machine, prints the verdict in the terminal and opens your agent map in the browser: a page served from your machine on
`127.0.0.1` with the health score, who hands work to whom and every hint with its file, line and fix. Ctrl+C stops the
page. For the text report in the terminal only, run `npx crafthall`.

![Crafthall's health dashboard for five demo agents: the verdict "2 things to improve", a health score of 78 out of 100, and the top findings with file, line and fix](plugin/assets/dashboard.png)

- **One command, nothing leaves your machine.** No account and no telemetry; the check makes no network request.
- **Same files, same verdict.** Deterministic text rules, not a language model: the same files with the same Crafthall
  version always give the same result.
- **See what your fix changed.** Save a check, fix, compare ([Before and after](#first-run)):
  `9 issues before → 5 now (fixed 4, new 0, still there 5, moved 0)`.

## Example: Metabase's agents

[![The Agents Map of metabase/metabase: 11 backend expert agents and the handoffs between them](plugin/assets/metabase-agents-map.png)](https://crafthall.dev/samples/metabase/)

A public-repository snapshot: [`metabase/metabase`](https://github.com/metabase/metabase/tree/37e608eb96f20f54addac3cf84e13f0598819f5a)
at commit `37e608e`. Crafthall finds **11 agents, 16 handoffs and 25 skills**, a health score of 97 and no conflicts.
One handoff to look at: `transforms-backend-expert` hands driver DDL changes to `drivers-and-sync-backend-expert`, whose
file never names it back, so the receiver has no contract for what arrives (`.claude/agents/transforms-backend-expert.md:83`).
[Read the Metabase report](https://crafthall.dev/samples/metabase/) – every hint checked at its line – or the
[other sample reports](https://crafthall.dev/samples/).

**See your own agent map:** run `npx crafthall --open` in your workspace folder.

## Use inside Claude Code

The Claude Code plugin gives you the same check and dashboard inside your Claude Code session.

<!-- hq-install:begin (generated from scripts/install-text.mjs – edit there) -->
One command (Claude Code 2.1.292 or newer – check with `claude --version`):

```bash
claude plugin install crafthall --marketplace crafthall/plugins
```

Then open Claude Code in the workspace that holds your agents (`claude`) and run `/crafthall:open`: 3 steps in all.
Already in a session (Claude Code 2.1.275 or newer): `/plugin install crafthall --marketplace crafthall/plugins`, then `/reload-plugins`.
After install, the first new Claude Code session shows one line, once: "Crafthall is installed. Run /crafthall:open to open the dashboard of the agents in this workspace – offline, nothing is sent." (a session that was already open does not; Claude Code has no install screen).

Older Claude Code – two commands instead of the first one (4 steps):

```bash
claude plugin marketplace add crafthall/plugins
claude plugin install crafthall@crafthall
```
<!-- hq-install:end -->

What the plugin adds to the terminal command:

- **Fixes in your session.** In the dashboard opened with `npx crafthall --open`, the fix buttons copy a prompt for you
  to paste into Claude Code. Opened with `/crafthall:open`, they send the fix to Claude in the same session, and you
  review each edit before it is applied.
- **Slash commands:** `/crafthall:open`, `/crafthall:open --report`, `/crafthall:create`, `/crafthall:doctor`, and the
  Optimize and Canon commands.
- **A start for a workspace without agents.** `/crafthall:create` creates Claude Code setup files from a description:
  you say what you are building, Claude drafts agent files, skills, commands and the rules for every agent in your
  session, and Crafthall shows every file and the check of the result before anything is written
  ([details](#start-a-workspace-without-agents)).
- **The MCP tool, registered for you:** Claude and your agents can call `check_agents`. Without the plugin, register it
  yourself ([MCP server without the plugin](#mcp-server-without-the-plugin)).

Website: **[crafthall.dev](https://crafthall.dev)** – every check below has its own page there, with a real example, the
plugin's output on it and the fix. Crafthall Optimize and Crafthall Canon are included in the plugin
([details](#optimize-and-canon-included)).

## What it checks

Crafthall reads the files that define your agents: `.claude/agents/**/*.md` (subfolders too), `.claude/skills/*/SKILL.md`, `CLAUDE.md`
and shared docs, plus the rest of the Claude Code setup: `.claude/settings.json` (with its hooks; `.claude/settings.local.json`
only when the repository tracks it), `.mcp.json` and `.claude/commands/`. Secret values in those files (`env`,
`headers`, tokens) are replaced before any check reads them, so a hint names the key, never the value. It then runs 26
checks on your machine. Eleven look for definition errors in single files (broken references and broken frontmatter in
command files too):

| Check | What it finds |
|---|---|
| [Missing field](https://crafthall.dev/checks/missing-field/) | An agent file has no `name` or `description` (Claude Code needs both), or has no persona or tool limit when the other agents set one. A file with no frontmatter at all is reported too, because Claude Code does not load it as a subagent. |
| [Duplicate identity](https://crafthall.dev/checks/duplicate-identity/) | Two agents share an id or a personal name, so a request can reach either one. |
| [Broken reference](https://crafthall.dev/checks/broken-reference/) | An agent or skill points to a repo path that does not exist. |
| [Persona mismatch](https://crafthall.dev/checks/persona-mismatch/) | A file calls an agent by a personal name that is not its `persona:`. |
| [Tool mismatch](https://crafthall.dev/checks/tool-mismatch/) | An agent is told to write files but has no Write or Edit tool. |
| [Broken frontmatter](https://crafthall.dev/checks/invalid-frontmatter/) | The frontmatter block is not closed, or one of its lines is not valid YAML, so Claude Code reads no fields from it. |
| [Unknown tool](https://crafthall.dev/checks/unknown-tool/) | A `tools:` entry is not a Claude Code tool or an MCP tool. A near miss, such as `Edti`, is flagged as a typo. |
| [Skill name that does not resolve](https://crafthall.dev/checks/unresolved-skill/) | An agent or shared file tells Claude to run a skill by a name no project skill, command or built-in answers to. Plugin and personal skills are never reported as broken. |
| [Skill description cut or too short](https://crafthall.dev/checks/skill-description-length/) | A skill's description plus `when_to_use` is over the 1,536 characters Claude Code keeps in the skill listing, so the end is cut, or it is too short to say what the skill does. |
| [Two skills with the same trigger](https://crafthall.dev/checks/skill-trigger-collision/) | Two skills have near-duplicate descriptions, so Claude cannot tell which one a request is for. |
| [Oversized SKILL.md](https://crafthall.dev/checks/skill-oversized/) | A SKILL.md body is over 500 lines and links no supporting file, so all of it loads every time the skill runs. |

Six check the rest of the setup against the Claude Code docs:

| Check | What it finds |
|---|---|
| [Settings or MCP file is not valid JSON](https://crafthall.dev/checks/invalid-config-json/) | `.claude/settings.json` or `.mcp.json` does not parse as strict JSON, so Claude Code skips the whole file. |
| [Settings key Claude Code does not apply](https://crafthall.dev/checks/unknown-settings-key/) | A typo of a setting (`permisions`), a setting read only from user or managed settings, or a misplaced key such as `mcpServers` in a settings file. |
| [Unknown hook event](https://crafthall.dev/checks/unknown-hook-event/) | A key under `hooks` is not a hook event (`PostToolUSe`), so its hooks never run. |
| [Hook runs a script that does not exist](https://crafthall.dev/checks/hook-missing-script/) | A command hook runs a repo script (`$CLAUDE_PROJECT_DIR/.claude/hooks/x.sh`) that is not in the repository. |
| [Unknown tool in a hook matcher or permission rule](https://crafthall.dev/checks/hook-unknown-tool/) | A matcher or a `permissions` rule names a misspelt tool (`Edit\|Wirte`, `Bsh(rm *)`), so it never applies. |
| [MCP server cannot start](https://crafthall.dev/checks/mcp-server-invalid/) | A server in `.mcp.json` has no `command` or `url`, an unknown `type`, a `url` without `type`, or runs a missing repo script. |

Nine read all agents at once. They work from the wording of the files, so treat each hint as a lead to check:

| Check | What it finds |
|---|---|
| [Conflicting directive](https://crafthall.dev/checks/conflicting-directive/) | Two files give opposite instructions on the same policy. |
| [Cross-group boundary unclear](https://crafthall.dev/checks/cross-group-boundary/) | Files disagree on which agents one group may borrow from another, and for what. |
| [One-way handoff](https://crafthall.dev/checks/one-way-handoff/) | An agent hands work to another agent whose file never mentions it. |
| [Handoff file path does not match](https://crafthall.dev/checks/handoff-path-mismatch/) | One agent saves a file at one path and the agent that reads it looks at another, or writes into a folder nothing reads. |
| [No boundaries defined](https://crafthall.dev/checks/missing-boundaries/) | The agent file never says what the agent must not do. |
| [Code changes are never verified](https://crafthall.dev/checks/missing-verification/) | An agent that writes code names no test, check or review step and hands its work to no agent that does. |
| [Retry loop without a limit](https://crafthall.dev/checks/unbounded-retry/) | An agent is told to keep trying until checks pass, with no limit and no point where it hands back. |
| [Failing tests may be skipped or retried](https://crafthall.dev/checks/flaky-test-loophole/) | A file allows skipping, disabling, retrying or sleeping around failing tests. |
| [Nobody delegates to this agent](https://crafthall.dev/checks/orphan-agent/) | No other agent, skill or shared document names the agent, so nothing sends it work. It was off at first and came back after a re-test on 10 public repos where 9 of its 15 hints held up (60%) – a small sample, most of it from one repo, so check each hint. |

Three more checks – overlapping responsibilities, unclear when to use the agent and unclear when to use the skill – are
off in this release: in testing on public repos too few of their hints held up (the skill check uses the same test as
the agent check and stays off until it is measured on its own). The output lists them under "Not
checked".

The dashboard also shows a gap check (can your agents do an assignment you describe, and which capability is
missing) and a bench of reserve agents from public libraries rated against your agents. Both run on your machine too.

The first line of the output is the verdict, for example:

```text
2 things to improve (1 minor note; checked on this machine, nothing sent)
```

Below the verdict come the top hints, most important first. Each hint names the file and line and says how to fix it.
Minor notes are listed but not counted in the number of things to improve. With clean agents the verdict starts with
`No conflicts or broken handoffs`.

The checks are deterministic text rules, not a language model, so the same files with the same Crafthall version always
give the same result. They are hints, not proof: a rule sees only what its pattern describes, and a clean result does
not mean your agents have no problems. You decide what to change; see [No guarantee](#no-guarantee).

## Optimize and Canon included

One install gives you Optimize's token-use and before/after
commands (`/crafthall:optimize-usage`, `-import-usage`, `-report`, `-fixture-add`, `-compare`) and Canon's product
docs check and skills (`/crafthall:canon-check`; skills `project-init`, `bootstrap`, `everything-as-code`,
`hub-check`). If you installed `crafthall-optimize` or `crafthall-canon` on their own before, you can uninstall them.

How Canon works, in one picture:

```text
  product stage            pages that stage needs          check                     agent
  (status: in the  ───▶    (the lifecycle matrix:   ───▶   /crafthall:canon-check ─▶ everything-as-code skill
   hub README)              overview, features, …)         missing · stale ·         updates the pages in the
                                                            inconsistent              same change as the code
```

To see what Claude Code actually loads in a folder – which agent or skill wins when the same name exists in your user
folder and the repository, which settings key comes from where, which CLAUDE.md files load together – run
`npx crafthall effective-config`.

Command names: `/crafthall:<product>-<command>` runs the same command of that product's CLI (`/crafthall:optimize-usage`
is `crafthall-optimize usage`); `/crafthall:open` is the check itself. The assistant review in `/crafthall:open --report`
is off unless you ask, and the report shows its estimated token cost first.

## Install

The terminal client needs only Node.js 20 or newer: `npx crafthall --open` fetches it from npm, with no account and
nothing to install first. The Claude Code plugin needs [Claude Code](https://code.claude.com) (the version is in
[Use inside Claude Code](#use-inside-claude-code)) and Node.js 20 or newer; installing it downloads Crafthall from GitHub.
After that, the check itself needs no network.
Something does not start? Run `/crafthall:doctor` in Claude Code (or `npx crafthall doctor`) and see
[Troubleshooting](#troubleshooting).

### Claude Code plugin

The one command is in [Use inside Claude Code](#use-inside-claude-code). `claude plugin list` should then show the plugin.

### Without Claude Code (npm)

```bash
npx crafthall --open
```

Run it in the repository you want to check, or pass a path (`npx crafthall <path> --open`). Without `--open` it prints
the text report only. `--help` lists every option. To pin a version, use `npx crafthall@<version>`; the same client is on
GitHub as `npx github:crafthall/plugins` (it needs `git`; add `#v<version>` to pin one).

### MCP server without the plugin

The plugin registers Crafthall's MCP server for you. Running `npx crafthall --open` does not: the dashboard alone adds no
MCP tool to Claude Code. To give Claude Code the tool without the plugin, register the standalone stdio server in your
workspace:

```bash
claude mcp add crafthall -- npx -y crafthall mcp
```

Then check that it is there: `claude mcp list` shows `crafthall` as connected, and in a new Claude Code session `/mcp`
lists the server with the tool `check_agents`. Use `--scope user` to register it for every workspace, and
`claude mcp remove crafthall` to remove it.

## First run

In Claude Code, open the workspace that holds your agents and run:

```text
/crafthall:open
```

Claude Code names plugin commands `/<plugin>:<command>`, so the command is `/crafthall:open`, not `/crafthall`. It opens
Crafthall's dashboard of your agents and answers in the chat with one line: the verdict and the page's address.

The page is served from your machine on `127.0.0.1` and opens in the app's browser pane, or in your default browser; it
stops when the Claude Code session ends. It shows the Agents Map, a directory of your agents and their profiles, and the review with every hint. If your
repo has a `.claude/portraits/` folder with one image per agent id (`<agent id>.png`, `.jpg`, `.webp` or `.avif`), the
map shows those portraits. They are read from your repo and never uploaded.

![The Agents Map of the demo agents: each agent as a card with its hint count, the handoffs between them, and the Insights column listing every hint with its file and line](plugin/assets/team-map.png)

![One hint in the Review: a conflicting directive, with the two quoted lines as evidence (.claude/agents/release-manager.md:14 and CLAUDE.md:8) and the suggested fix](plugin/assets/finding.png)

The screenshots show the synthetic demo agents that ship with the plugin (see "Try it on the demo agents" below).

To see the text report in the chat instead, run `/crafthall:open --report`: Crafthall shows the verdict and the top hints,
then Claude offers to apply the first fix. The plugin tells Claude to show you the exact edit first and to change the
file only after you say yes; your Claude Code permission settings apply as well. Review each edit before you accept it.

From the terminal the same steps are `npx crafthall --open` (the dashboard) and `npx crafthall` (the report). Press Ctrl+C to stop
the page.

**More in Claude Code**

- **Fix from the dashboard.** In the dashboard's Review, **Fix all** sends every hint shown to Claude in the same Claude
  Code session; tick hints and use **Fix selected**, or use **Fix this** on one hint. The page shows "Claude is fixing…"
  and blocks a second request until Claude reports back, then runs the check again. Each edit follows your Claude Code
  permission settings; review each edit before you accept it. Without a Claude Code session behind the page (for
  example `npx crafthall --open` in a terminal), the buttons copy a prompt to paste into Claude Code instead. This
  uses Claude Code's messages between sessions (Claude Code 2.1.224 or later).
- **Assistant hints (off unless you ask).** With `/crafthall:open --report --assistant`, or when you say yes to the offer
  under the report, Claude reviews the same files, and the documents they point to, once with a fixed, versioned prompt
  and with read-only tools. The extra hints are labelled "Assistant hints" and are never counted in Crafthall's
  verdict. They are written by a language model, so they can be wrong. They run in your Claude Code session and count
  against your own Claude plan or API usage. Without `--assistant` or that yes, no assistant review runs.
- **MCP tool.** The plugin adds a local MCP tool, `check_agents`, so Claude and your agents can run the check without a
  shell prompt.

**Try it on the demo agents.** The plugin ships five synthetic agents of a made-up company (with a few
planted problems) in its `examples/demo-team/` folder. To check them without touching your own workspace:

```text
/crafthall:open <plugin folder>/examples/demo-team
```

Claude Code shows the plugin folder in `/plugin` (installed plugins); any repository with a `.claude/agents/` folder
works the same way.

**Example prompts** (in Claude Code, in a workspace with agents):

1. `/crafthall:open` – the dashboard: health score, Agents Map, agent directory and every hint on a local page.
2. `/crafthall:open --report` – the verdict and the top hints with file and line in the chat, then Claude offers the first fix.
3. "Run the agents check and fix the first hint" – Claude uses the MCP tool `check_agents`, shows the edit and
   changes the file only after you say yes.
4. `/crafthall:open --report --all` – every hint in the chat, Crafthall's own checks only (add `--assistant` for the assistant hints).

**Before and after.** To see what a fix changed, save a check, fix the files and compare:

```bash
npx crafthall --save-check before.json
# fix the files, then:
npx crafthall --save-check after.json
npx crafthall compare before.json after.json
```

**Tell us how it went.** Ran it on your own agents? The
[First run on my agents](https://github.com/crafthall/plugins/issues/new?template=first-run.yml) form asks what the
check showed and what you did with it – a clean result with nothing to fix counts too. Issues are public: no code or
prompt text needed.

**Machine-readable output.** `npx crafthall --json` prints `verdict`, `exitCode`, `scope`, `notChecked`, `result`
(health score and findings) and `flows`: every flow of the workspace (a command in `.claude/commands/` or a skill with
a named trigger) with the path the Workflow tab draws – `task` (`id` such as `command:fix-bug`, `label`, `source`,
`trigger` file and line), `steps` (`id`, `actor` `{ kind: agent | skill | human | unknown, id }`, `text`, `output`,
`evidence` `{ file, line, quote }`), `edges` (`from`, `to`, `kind`: `explicit | acknowledged | unknown`, `label`,
`branch`, `back`) and `end` (`stepId`, `reason`: `finish | last-documented | evidence-boundary | loop`). A file saved
with `--save-check` keeps the same `flows`, so two saved checks show how a change moved your flows.

**Pull requests (GitHub Actions, opt-in).** To see what a pull request does to your agents before you merge it,
copy [`plugin/examples/github-actions/crafthall-pr.yml`](plugin/examples/github-actions/crafthall-pr.yml) to
`.github/workflows/` in your repository. When a pull request changes an agent, skill or shared file, the run checks the
merge base and the pull request head with the same pinned release and lists in the job summary the findings it adds
and the ones it resolves, with severity and `file:line`. Findings that were already there, or only moved to another
line, are not shown as new. The summary also says when there is nothing to compare: no agent configuration, the
first agent of the repository (no baseline), or two checks that cannot be compared.

- It never blocks a merge: the job succeeds whatever it finds. A tool error shows as a warning on the run and a "Not
  checked" summary.
- It is read-only: `permissions: contents: read`, no secrets, `pull_request` (not `pull_request_target`). Your files
  are read as data; nothing from the repository is installed or run, and nothing is sent anywhere.
- The log and the summary show titles, agent ids and locations only, never the text of your instructions.
- It needs Crafthall 0.5.0 or later (`crafthall pr-report`); the workflow pins the release tag, so change the
  tag in the file to move to a newer release.

**Pull request gate and code scanning (GitHub Actions, opt-in).** To block a pull request that adds a serious
finding, copy [`plugin/examples/github-actions/crafthall-gate.yml`](plugin/examples/github-actions/crafthall-gate.yml)
instead. It fails the check when the pull request adds a finding at or above `CRAFTHALL_FAIL_ON` (`high` by default;
`medium`, `low` or `never`), with an annotation on each blocking line; findings that were already there never block.
On pushes to `main` it uploads the whole check as SARIF to GitHub code scanning (delete that job if you do not use it).
It needs Crafthall 0.9.0 or later.

**CI output.** `--fail-on high|medium|low|never` makes the exit code depend on severity (`never` always exits 0 when
something was checked). `--format sarif` prints SARIF 2.1.0, `--format github` prints one workflow annotation per
finding, and `--format compact` prints `path:line:col: severity rule: title` lines that terminals and editors link to;
`plugin/examples/vscode/tasks.json` turns them into VS Code **Problems** (errors, warnings, information) at file and line.
They show rule, title, agent ids and locations only, never the text of your instructions.

**Before a commit (opt-in).** [`plugin/examples/pre-commit/`](plugin/examples/pre-commit/) has a plain git hook and a
config for the pre-commit framework: when a commit changes agent files (`.claude/`, `CLAUDE.md`, `AGENTS.md`,
`.mcp.json`) they check offline and block on a hint at or above `--fail-on` (`high` by default); `git commit
--no-verify` skips them once. Needs Crafthall 0.9.0 or later.

**README badge.** Show your agents' verdict in your README: `npx crafthall --badge` writes
`.github/crafthall.svg` (made on your machine, nothing sent) and prints the Markdown line to paste: the badge
image, linked to `https://crafthall.dev/`. Commit the file and run `--badge` again to refresh it. When the verdict is OK, the dashboard's **Get badge** shows the same line.

**Why did a hint fire?** `npx crafthall explain <rule>` says what the rule checks, why it matters, how to fix it,
which Claude Code docs page it relies on, whether it is on, and how precise it measured; `crafthall explain --list`
lists every rule. The text report's last line names the command for its first hint, and `--version` names the Claude
Code release the rules were last checked against.

**Over time.** Every check is kept locally in `.crafthall/history/` (ignored by git; `--no-history` skips it).
`npx crafthall history` lists date, commit, health and findings; `npx crafthall compare --since last` shows what is
fixed and what is new since the previous check.

**What a check costs.** Nothing in model tokens: the Scope block says `cost: 0 model tokens · 8 files read in 41 ms ·
nothing sent`, and `--json` has `scope.durationMs` and `scope.modelTokens`. `--only <glob>` checks a part of the
workspace, e.g. `npx crafthall --only '.claude/agents/docs/**'`.

**Configure the rules for your repository.** `docs/crafthall/agents/config.json` turns rules off or gives them
another severity and excludes files by glob, for every checkout, the plugin, the MCP tool and the dashboard alike:
`{ "rules": { "orphan-agent": "off", "missing-verification": "low" }, "exclude": [".claude/agents/legacy/**"] }`.
The report says what it changed; a config with a mistake is not used, and the report says why.

**Fix the mechanical ones offline.** `npx crafthall fix` fixes broken frontmatter (a lost colon on a known key), a
typo in a tool name (only when one tool is near), an old tool name and a missing `name:` – nothing else. It shows the
diff, asks first (`--yes` to skip, `--dry-run` to only look) and re-checks afterwards. A fix is offered only when the
re-check proves the hint goes away and no new one appears; such hints are marked `fixable` in `--json`. Commit first.

**Exit codes**, for scripts and CI: `0` OK, `1` things to improve (with `--fail-on`: a finding at or above that level),
`2` usage error, `3` nothing checked (no Claude Code agents found, or another format only).

## What runs where

Crafthall is a Claude Code plugin (with the same client for a terminal through `npx`). It does not work in Claude on the
web or in other apps: it reads your local repository and runs `node`.

| | Where it runs | What leaves your machine |
|---|---|---|
| All 26 checks, the gap check and the bench (CLI, plugin, MCP tool, local page) | on your machine | nothing |
| The dashboard (local page) | a server on `127.0.0.1`, on your machine | nothing; the page talks only to that local server |
| Before and after (`--save-check`, `compare`) | on your machine | nothing; the file goes where you save it |
| Check history (`history`, `compare --since last`): each check is kept in `.crafthall/history/` of the checked folder (the last 50) | on your machine | nothing; the folder has its own `.gitignore`, so git never adds it; `--no-history` skips it |
| README badge (`--badge`, Get badge on the dashboard): an SVG of the verdict and score for your README | on your machine | nothing; the file goes into your repository (`.github/crafthall.svg` or the file you name) |
| Optimize tab (local page): the cost comparisons of the free [Crafthall Optimize](https://crafthall.dev/optimize/) plugin, read from `.crafthall/optimize/` in your repository | on your machine | nothing; Crafthall only reads the records, never changes them and never adds them to a check |
| Report an issue (link at the bottom of the dashboard sidebar and in About) | your browser opens github.com in a new tab | nothing until you submit: the link prefills a bug report with the Crafthall version only (no workspace data) on `github.com/crafthall/plugins`, and you review and submit it there |
| Crafthall Optimize (`/crafthall:optimize-*`): its CLI, `scripts/crafthall-optimize.mjs` | on your machine | `usage`, `import-usage`, `report`, `fixture-add`: nothing. `compare` shows its plan and expected cost first and only after you confirm runs your Claude Code CLI (`claude -p`) on your account: what Claude Code sends to its model |
| Crafthall Canon: `/crafthall:canon-check` (`scripts/hub.mjs`) and its skills | the check on your machine; the skills in your Claude Code session | the check: nothing. The skills: what Claude Code sends to its model |
| Welcome line (plugin hook at the start of a new Claude Code session; prints only once) | a shell script on your machine | nothing; it writes one empty file, `welcome-shown`, in Claude Code's data folder for the plugin. It also reads Claude Code's list of installed plugins and, once, says when a standalone Crafthall Optimize or Canon plugin can be uninstalled (marker `suite-duplicate-shown`) |
| Assistant hints (`/crafthall:open` only) | your Claude Code session | what Claude Code sends to its model, under your Claude Code terms (see Privacy) |

You need no account, no sign-in and no key. Crafthall reads files and runs no code from your repository. It calls your
installed `git` (`git ls-files` and `git rev-parse`) to list the repo's paths and read the current commit id, so it can
tell whether a referenced path exists.

**No network.** This release has no server, no engine, no sign-in and no telemetry: its code makes no network request.
The only web addresses in it are the local page on `127.0.0.1`, one link shown in the bench as the source and
licence of its example agents (`https://github.com/affaan-m/ECC`, MIT), the link to the Crafthall Optimize page
(`https://crafthall.dev/optimize/`) on the Optimize tab, the website link (`https://crafthall.dev/`) in the Markdown line
the README badge prints for you to paste, the Report an issue link to the public new-issue form
(`https://github.com/crafthall/plugins/issues/new`), the SVG namespace name inside the badge (`http://www.w3.org/2000/svg`, an
identifier), the JSON Schema dialect name inside the Optimize record
schema (`https://json-schema.org/draft/2020-12/schema`, an identifier), the SARIF schema name in `--format sarif` output
(`https://json.schemastore.org/sarif-2.1.0.json`, an identifier), the Claude Code docs pages (`https://code.claude.com/docs/en/…`)
and rule pages (`https://crafthall.dev/checks/…`) that `crafthall explain` and the SARIF help text name, the sample
checks (`https://crafthall.dev/samples/`) that "no agents found" points to, and Crafthall Optimize's support and releases
links (`https://github.com/crafthall/optimize`) in its help text; Crafthall never opens any of them itself.
Optimize's `compare` starts your own `claude` CLI only after you confirm.

**What the plugin runs:** the command `/crafthall:open` runs `node <plugin>/scripts/crafthall.mjs` in your workspace
through Claude Code's Bash tool; the MCP server `crafthall` is the same file (`crafthall.mjs mcp`); the welcome hook is
`hooks/welcome.sh`; the assistant step runs `node <plugin>/tools/assistant-merge.mjs`, which only formats text; the
Optimize commands run `node <plugin>/scripts/crafthall-optimize.mjs` and `/crafthall:canon-check` runs
`node <plugin>/scripts/hub.mjs check`.

## Start a workspace without agents

In a workspace that has no Claude Code agents yet, type `/crafthall:create` in Claude Code and say what you are
building. Claude reads the workspace, asks at most three questions and drafts the setup in your session (that part
uses your Claude plan, as any message does). Crafthall then turns the draft into files, without a model and without
sending anything:

- agent files in `.claude/agents/`, each with a job, its tools and its boundaries;
- skills in `.claude/skills/` and commands in `.claude/commands/`, only where you will start something by name;
- one agent group with a focus in `docs/crafthall/agents/groups.json`;
- in `CLAUDE.md`, a marked section with the rules for every agent and the order the agents hand work on, as plain text.

You see every file with the reason for it, and the result of Crafthall's check on them, before anything is written.
Nothing is written without your yes, you can leave single files out, no existing file is overwritten (in an existing
`CLAUDE.md` only Crafthall's own marked sections are added), nothing is committed, and the last line is the command that
undoes it. Your description is not stored. The files are a starting point and they are yours: edit them freely.

From a terminal, `npx crafthall create --from proposal.json` does the file part from a proposal you wrote yourself;
`npx crafthall create --format` prints the shape. In a workspace that already has agents, the command changes nothing. Needs Crafthall 0.10.0 or later.

## What Crafthall does not do

- It does not run, schedule or orchestrate agents. It reads the definitions and judges them.
- It does not trace what your agents do at runtime, or what they cost.
- It does not use a language model for its verdict. The optional assistant hints in Claude Code are separate and never
  counted.
- Crafthall changes your files only after you see the diff and confirm, and only these: the `persona:` frontmatter
  key of an agent (and, only if you tick it, the "Your name is" line of the body); `docs/crafthall/agents/groups.json` (Agent
  Groups); `docs/crafthall/agents/ignore.json` (a hint marked "Not a problem"); its own marked Focus section of `CLAUDE.md`;
  the `upkeep:` key of a Canon hub README; and, in a workspace without agents, the new setup files that
  `/crafthall:create` showed you ([Start a workspace without agents](#start-a-workspace-without-agents)).
  Agent ids are never renamed; commit first, Crafthall does not back up your files. Fixes to the rest of an agent file
  stay yours: Claude makes them in your Claude Code session – after you say yes to the fix it offers in the chat, or
  after you click a fix button in the dashboard – and your Claude Code permission settings apply to every edit.
- It checks the Claude Code format only. A repo with only `AGENTS.md` or Cursor rules gets "format not supported yet"
  (exit 3).
- It does not check your code, the quality of your prompts in general, or the security of your repository.
- It does not store your files and sends them nowhere.
- It is not professional, legal or security advice, and it does not certify agents as correct or safe.

## Privacy

- **Crafthall sends nothing.** The checks, the local page and before/after run on your machine.
  They need no account. Crafthall collects no telemetry and no analytics.
- **What it reads:** `.claude/agents/**/*.md` (subfolders and untracked ones too), `.claude/skills/*/SKILL.md`, `CLAUDE.md`,
  `AGENTS.md`, `docs/organization.md`, `docs/workflow.md`, `docs/orgs/*/README.md` and `docs/orgs/*/how-we-work.md`
  (files over 200 KB are skipped), plus the list of file paths in the repo (tracked files and ignored files on disk)
  and the current commit id. It reads no other file contents. For the dashboard it also reads `crafthall.config.json` if
  present and the portrait images in `.claude/portraits/` (or the folder that config names).
- **What it writes:** nothing in your repository, unless you ask for it with `--save-check <file>` or `--badge [file.svg]`. The plugin's
  welcome line writes one empty marker file in Claude Code's data folder for the plugin, so it shows only once.
- **Inside Claude Code:** `/crafthall:open` runs in your Claude Code session. As with any command there, its output
  (the verdict and hints, which quote lines from your files) and, if you ask for them, the assistant hints (Claude reads the same
  files and the documents they point to) go to the model your Claude Code uses, under your own agreement with that model
  provider. Crafthall's code sends them to no one else. For a run that involves no model, use `npx crafthall` in
  a terminal. The assistant hints run only with `--assistant` or your yes; the verdict and hints still pass through your
  Claude Code session.
- **Downloads:** installing the plugin fetches it from GitHub, and `npx crafthall` fetches the package from the npm registry (`npx github:crafthall/plugins` fetches this repository from GitHub). Those services
  apply their own terms.

## Licence

MIT. See [LICENSE](LICENSE).

The licence covers the client in this repository: the CLI, the plugin, the local page and every check it runs. The
local page bundles third-party
components (among them React, Radix UI, Lucide icons and the Geist font under the SIL Open Font License 1.1). They keep
their own licences, listed in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

## No guarantee

Crafthall's hints and verdict are automated suggestions about your agent definitions, not an assessment of whether your
agents work, is safe or is fit for any purpose. Check each hint and each fix yourself before you rely on it. Crafthall is
provided "as is", without warranty of any kind, as the [LICENSE](LICENSE) says in full.

## Trademarks

Crafthall is an independent product. It is not made, endorsed or sponsored by Anthropic, and it is not affiliated with
Anthropic. Claude, Claude Code and Anthropic are trademarks of Anthropic, used here only to say which tool Crafthall works
with.

## Troubleshooting

Start with the prerequisite check. It reads nothing in your repository, sends nothing and prints a fix for every
missing piece:

```bash
npx crafthall doctor
```

Inside Claude Code: `/crafthall:doctor`. It checks Node.js 20 or newer, Git on PATH and, in the plugin, the
Claude Code version. Exit code 0 means ready, 1 means something is missing.

**Node.js missing or too old.** The plugin's commands, its MCP server and the dashboard run `node`. At session start
the plugin says so in one line when Node.js is missing or older than 20, or Git is missing. Install Node.js 20 or newer
(macOS: `brew install node`; Windows: `winget install OpenJS.NodeJS.LTS`; Linux: your distribution's package or
`nvm install 22`; or the installer from nodejs.org). Node.js 16 and older cannot even load Crafthall and print a
`SyntaxError` or `ERR_UNKNOWN_BUILTIN_MODULE` instead.

**Installed, but Claude Code does not find `node` or `git` (PATH).** Claude Code uses the PATH it was started with. After
installing Node.js or Git, quit and restart Claude Code (the desktop app too) and open a new terminal. With nvm, fnm or
asdf, make sure your shell profile puts that Node.js on PATH for non-interactive shells as well, then restart.

**Claude Code version.** `claude --version` shows it. The one-command install needs 2.1.292 or newer; older versions use
the two commands above; `claude update` updates. Installing from inside a session needs 2.1.275 or newer and
`/reload-plugins` afterwards (see Install). A session that was already open does not see a new plugin until you reload or start a new one.

**Windows.** Use Claude Code with Git for Windows installed (Claude Code runs commands in Git Bash, which the plugin's
start-up check also needs), or run everything inside WSL – then install Node.js and Git inside WSL, not on Windows.
Paths with spaces are fine. Restart Claude Code after installing Node.js or Git so it sees the new PATH.

**Install errors.** The one-command install reports an unknown marketplace: run the two-command install above, which
adds `crafthall/plugins` first. `npx crafthall` fails to download: it needs access to the npm registry (and, for
`npx github:crafthall/plugins`, `git` on PATH and github.com); behind a proxy, set `HTTPS_PROXY` for npm and git. `claude plugin list` shows whether the plugin is
installed and enabled.

**The dashboard does not open.** `/crafthall:open` starts a small local server on `127.0.0.1` and prints
`Dashboard: http://127.0.0.1:…`; open that address yourself if no browser started. It runs only while that Claude Code
session runs, so open the command again in a new session. A port that is taken is skipped automatically. From a
terminal: `npx crafthall --open` (Ctrl+C stops it; `--no-browser` prints the address only).

**Offline.** After install, every check runs on your machine and nothing is sent; Crafthall needs no network and
no account. Only installing and updating download from GitHub.

Still stuck? Open an issue with the output of the doctor command and `claude --version` (see Support).

## Support

Open an issue in this repository: https://github.com/crafthall/plugins/issues. Support is through GitHub issues only, with no
calls or meetings. Issues are public.

**Security problems:** do not open a public issue. Report them privately through the repository's Security tab
("Report a vulnerability").

Please include:

1. the version (`npx crafthall --version`, or the `Version` line of `claude plugin list`);
2. what you ran (`/crafthall:open`, `--report`, the MCP tool `check_agents`) and the exit code;
3. the output, with nothing private in it: no file contents you do not want to make public;
4. what you expected instead.
