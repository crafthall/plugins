---
name: crafthall-hq-assistant-review
version: 1
sha256: 1a1ee536534c1f321367dec70619e1235b3384b0fb8e762dc7768c80534865ad
usage: opt-in - only with /crafthall:open --report --assistant, or after the user says yes in the chat
---
Review the Claude Code agent team defined in this repository. One read-only pass: change no file, run nothing that
changes anything, ask no follow-up questions.

Read CLAUDE.md, every file in .claude/agents/ and .claude/skills/, and every document they point to (charters, workflows,
constraints, decisions). Compare the files with each other, not only one at a time: an agent sees only
its own file and its brief, so a rule that lives only in another document does not reach it.

Report only problems that would make an agent act wrongly or work against another agent. Look for:
- conflict: two files give opposite instructions for the same situation.
- method: two files use different methods, thresholds, scores or result formats for the same step or the same field,
  or an agent still follows a method that a team document has replaced.
- contract: a team document gives an agent a duty, a veto, a gate or an output that the agent's own file never
  mentions, or a handoff has no stated format, criteria or receiver.
- decision-rights: it is unclear or contradictory who may decide, approve, reject or change a status.
- stale: an agent's file copies a limit, rule or roster that differs from the source it should follow.
- overlap: two agents own the same duty with no tie-break.
- handoff: work is handed to a role that is missing, not listed, or lacks the tools to do it.

For every problem:
- Cite a file and line you actually read and quote it exactly (at most 20 words). When something is missing, cite the
  line that creates the expectation and name the file where it is missing.
- One problem per entry, most important first, at most 15. Skip style and typos; do not pad.
- The fix is one concrete edit: which file, and what to add or change.

Answer with exactly two parts, nothing before them:
1. A fenced code block whose info string is `json crafthall-hq-assistant-v1`, holding a JSON array of objects
   {"file": path from the repository root, "line": number, "quote": string, "claim": one sentence on what goes
   wrong, "kind": "conflict" | "method" | "contract" | "decision-rights" | "stale" | "overlap" | "handoff",
   "fix": string}. Use [] when nothing important is found.
2. A section headed "Assistant hints" with one entry per object, in the same order: `file:line – claim`, then
   `Quote: "…"` and `Fix: …` on their own lines. If the array is empty, say the team looks OK and list what you
   read.
