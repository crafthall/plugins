#!/usr/bin/env node
// The final screen of `/crafthall-hq:open` with the assistant pass (#556, #534). Shipped in the plugin; needs only node.
// Claude runs it with Bash(node:*) and a quoted heredoc on stdin:
//   node "${CLAUDE_PLUGIN_ROOT}/tools/assistant-merge.mjs" <<'HQ_MERGE_END'
//   <the "Crafthall HQ output" of the command, verbatim, from the verdict line on>
//   ```json crafthall-hq-assistant-v1
//   [ … the prompt's entries … ]
//   ```
//   HQ_MERGE_END
// Input: everything before the first ```json crafthall-hq-assistant-v<N> fence is the client's output; the fenced block is the
// assistant's answer. Output (stdout): line 1 = the client's verdict line byte for byte plus
// ` · assistant: <n> issues (<k> serious)`; then the client's `Issues:` count line (#573) and one list – engine
// high/medium hints as printed, serious assistant hints (kinds conflict, contract, decision-rights), other assistant
// hints, engine low notes as printed; then the client's §7 sections Scope (with the `engine:` line), Checks run, Not
// checked and Next byte for byte (#572), the result-page line, the kept entries as a `json crafthall-hq-assistant-v<N>` block
// and the --no-assistant note. The verdict class and N are the client's: this script only appends. Exit 2 (message on stderr)
// when the input has no verdict line or no block. No rule code and no model call: it reads text and compares file:line.
// The same functions are the measurement's contract (the client's scripts/assistant-pass.mjs re-exports them).
import { readFileSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** The `kind` values prompt v1 allows. */
export const KINDS = ['conflict', 'method', 'contract', 'decision-rights', 'stale', 'overlap', 'handoff'];
/** Kinds shown before the other assistant hints and counted as serious in the verdict-line suffix (#556). */
export const SERIOUS_KINDS = ['conflict', 'contract', 'decision-rights'];

const FENCE = /^[ \t]*```json[ \t]+crafthall-hq-assistant-v(\d+)[ \t]*\n([\s\S]*?)\n[ \t]*```/m;

/**
 * Parses the machine-readable block of an answer: the first fenced block with the info string
 * `json crafthall-hq-assistant-v<N>`. Entries that miss a field or carry an unknown kind go to `errors`, not `hints`.
 * @param {string} text
 * @returns {{ version: number | null, hints: { file: string, line: number, quote: string, claim: string, kind: string, fix: string }[], errors: string[] }}
 */
export function parseAssistantBlock(text) {
  const m = FENCE.exec(text);
  if (!m) return { version: null, hints: [], errors: ['no ```json crafthall-hq-assistant-v<N> block'] };
  const version = Number(m[1]);
  let data;
  try {
    data = JSON.parse(m[2]);
  } catch (e) {
    return { version, hints: [], errors: [`block is not valid JSON: ${e instanceof Error ? e.message : e}`] };
  }
  if (!Array.isArray(data)) return { version, hints: [], errors: ['block is not a JSON array'] };
  const hints = [];
  const errors = [];
  data.forEach((h, i) => {
    const bad = [];
    for (const k of ['file', 'quote', 'claim', 'kind', 'fix']) if (typeof h?.[k] !== 'string' || !h[k].trim()) bad.push(k);
    if (!Number.isInteger(h?.line) || h.line < 1) bad.push('line');
    if (typeof h?.kind === 'string' && !KINDS.includes(h.kind)) bad.push(`kind "${h.kind}"`);
    if (bad.length) errors.push(`entry ${i + 1}: missing or invalid ${bad.join(', ')}`);
    else hints.push({ file: h.file.replace(/^\.\//, ''), line: h.line, quote: h.quote, claim: h.claim, kind: h.kind, fix: h.fix });
  });
  return { version, hints, errors };
}

const HINT = /^\s*(\d+)\. \[(\w+)\] (.+) – (\S+):(\d+)$/;
/** The members line of a grouped hint (`formatVerdict`, #599 F6): `    6 findings: a (file:line) · b (file:line) · …`. */
const GROUP = /^ {4}\d+ findings: /;
const GROUP_AT = /\(([^()\s]+):(\d+)\)/g;

/**
 * The engine's hints as printed by the CLI (`formatVerdict`): ` 1. [high] Title – file:line`, then the summary line.
 * Locked Pro hints have no file and are skipped. `at` lists every place the hint covers: its own file:line and, for a
 * grouped hint (one rule's repeated findings, #599 F6), the file:line of each member on its members line.
 * @param {string} output
 * @returns {{ n: number, severity: string, title: string, file: string, line: number, summary: string, at: { file: string, line: number }[] }[]}
 */
export function parseEngineHints(output) {
  const lines = output.split('\n');
  const out = [];
  lines.forEach((l, i) => {
    const m = HINT.exec(l);
    if (!m) return;
    const next = lines[i + 1] ?? '';
    const summary = /^ {4}(?!Fix: )(?!\d+ findings: )(.*)$/.exec(next)?.[1] ?? '';
    const at = [{ file: m[4], line: Number(m[5]) }];
    for (let j = i + 1; j < lines.length && /^ {4}\S/.test(lines[j]) && !HINT.test(lines[j]); j++) {
      if (!GROUP.test(lines[j])) continue;
      for (const g of lines[j].matchAll(GROUP_AT)) if (g[1] !== at[0].file || Number(g[2]) !== at[0].line) at.push({ file: g[1], line: Number(g[2]) });
    }
    out.push({ n: Number(m[1]), severity: m[2], title: m[3], file: m[4], line: Number(m[5]), summary, at });
  });
  return out;
}

const WORDS = (s) => new Set(s.toLowerCase().match(/[a-z0-9]{4,}/g) ?? []);

/**
 * The "same claim" test: the assistant's claim shares at least a third of its content words (4+ letters) with the
 * engine hint's title and summary.
 */
export function sameClaim(a, e) {
  const aw = WORDS(a.claim);
  const ew = WORDS(`${e.title} ${e.summary}`);
  if (!aw.size) return false;
  let shared = 0;
  for (const w of aw) if (ew.has(w)) shared++;
  return shared / aw.size >= 1 / 3;
}

/**
 * De-duplicates assistant hints against the engine's: a hint is dropped when an engine hint cites the same file, the
 * same line or one within `window` lines of it (any member of a grouped hint counts, #599 F6) (the engine prints one line, the assistant may quote a neighbour), and
 * the claim is the same (`same`).
 */
export function dedupe(assistant, engine, { window = 2, same = sameClaim } = {}) {
  const kept = [];
  const dropped = [];
  for (const a of assistant) {
    const near = (p) => p.file === a.file && Math.abs(p.line - a.line) <= window;
    const dup = engine.find((e) => (e.at ?? [e]).some(near) && same(a, e));
    if (dup) dropped.push({ hint: a, engine: dup });
    else kept.push(a);
  }
  return { kept, dropped };
}

/** The heading of the assistant hints in `/crafthall-hq:open`. */
export const sectionHeading = (version) => `Assistant hints (prompt v${version}, uses your Claude plan, not counted in the verdict)`;

/** The assistant hints as a section of their own (heading, then `file:line – claim`, quote, fix). */
export function formatSection(version, hints) {
  const lines = [sectionHeading(version)];
  if (!hints.length) lines.push('  No further hints from this review.');
  hints.forEach((h, i) => lines.push(`${String(i + 1).padStart(2)}. ${h.file}:${h.line} – ${h.claim}`, `    Quote: "${h.quote}"`, `    Fix: ${h.fix}`));
  return lines.join('\n');
}

/** The last line of the final screen. */
export const NO_ASSISTANT_NOTE = '/crafthall-hq:open --report --no-assistant skips this pass.';
/** A client verdict line (engine or offline mode): `OK – …` or `N thing(s) to improve…`. */
export const VERDICT = /^(OK – |\d+ things? to improve)/;
const RESULT = /^(Your result is stored for |Result page: not created)/;
/** The client's count line above the hint list (`listHeading` in @spark/crafthall-hq-client/verdict, #573). */
export const LIST_HEADING = /^Issues: \d+ things? to improve/;
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** The suffix appended to the verdict line: ` · assistant: <n> issues (<k> serious)`. */
export const verdictSuffix = (hints) => ` · assistant: ${plural(hints.length, 'issue')} (${hints.filter((h) => SERIOUS_KINDS.includes(h.kind)).length} serious)`;

/** An assistant hint in the merged list: `A1. [assistant · kind] file:line – claim`, quote, fix. */
const assistantLines = (h, i) => [`A${i + 1}. [assistant · ${h.kind}] ${h.file}:${h.line} – ${h.claim}`, `    Quote: "${h.quote}"`, `    Fix: ${h.fix}`];

/**
 * Splits the merge input into the client's output (before the first block fence) and the answer (from the fence on).
 * Leading blank lines and a trailing `crafthall-hq exit code: N` line of the command are ignored.
 */
export function splitInput(text) {
  const t = text.replace(/\r\n/g, '\n');
  const m = /^[ \t]*```json[ \t]+crafthall-hq-assistant-v\d+/m.exec(t);
  const cli = (m ? t.slice(0, m.index) : t).replace(/^\s*\n/, '');
  return { cli, answer: m ? t.slice(m.index) : '' };
}

/**
 * The engine hint blocks as printed, in order: each hint line with its indented summary and fix lines, and the
 * "… and N more" line. Severity high/medium (and locked Pro hints) go first; low and any other severity go last.
 */
function engineBlocks(cliLines) {
  const blocks = [];
  let i = 1;
  while (i < cliLines.length && cliLines[i] === '') i++;
  const heading = LIST_HEADING.test(cliLines[i] ?? '') ? cliLines[i++] : null;
  for (; i < cliLines.length; i++) {
    const l = cliLines[i];
    const m = /^\s*\d+\. \[(\w+)\]/.exec(l);
    if (m) blocks.push({ severity: m[1], lines: [l] });
    else if (/^ {4}\S/.test(l) && blocks.length) blocks[blocks.length - 1].lines.push(l);
    else break;
  }
  const more = blocks.length && /^ {4}… and \d+ more/.test(blocks[blocks.length - 1].lines.at(-1)) ? blocks[blocks.length - 1].lines.pop() : null;
  return { heading, blocks, more };
}

/**
 * The client's §7 sections as printed (#572): from the `Scope` line through the last indented line of `Next`, blank
 * lines between them included. Empty when the output has no `Scope` line (then the `engine:` line is shown alone).
 */
export function sectionLines(cliLines) {
  const from = cliLines.indexOf('Scope');
  if (from < 0) return [];
  let to = cliLines.indexOf('Next', from);
  if (to < 0) to = from;
  while (to + 1 < cliLines.length && /^ {2}\S/.test(cliLines[to + 1])) to++;
  return cliLines.slice(from, to + 1);
}

/**
 * The final screen from the client's output and the assistant's answer.
 * @param {string} cliText the client's output, verdict line first
 * @param {string} answer  text holding the `json crafthall-hq-assistant-v<N>` block
 * @returns {{ lines: string[], kept: object[], dropped: object[], errors: string[] }}
 */
export function mergeScreen(cliText, answer) {
  const cliLines = cliText.replace(/\r\n/g, '\n').split('\n');
  const verdict = cliLines[0];
  if (!VERDICT.test(verdict)) throw new Error(`the first line is not a Crafthall HQ verdict line: "${verdict}"`);
  const parsed = parseAssistantBlock(answer);
  if (parsed.version === null) throw new Error(parsed.errors[0]);
  const engine = parseEngineHints(cliText);
  const { kept, dropped } = dedupe(parsed.hints, engine);
  const serious = kept.filter((h) => SERIOUS_KINDS.includes(h.kind));
  const other = kept.filter((h) => !SERIOUS_KINDS.includes(h.kind));
  const { heading, blocks, more } = engineBlocks(cliLines);
  const first = blocks.filter((b) => b.severity === 'high' || b.severity === 'medium');
  const last = blocks.filter((b) => !first.includes(b));

  const list = [...first.flatMap((b) => b.lines), ...[...serious, ...other].flatMap(assistantLines), ...last.flatMap((b) => b.lines), ...(more ? [more] : [])];
  const lines = [verdict + verdictSuffix(kept)];
  if (list.length) lines.push('', ...(heading ? [heading] : []), ...list);
  if (kept.length) lines.push('', `${kept.length === 1 ? 'A1' : `A1–A${kept.length}`}: ${sectionHeading(parsed.version)}.`);
  const sections = sectionLines(cliLines);
  const engineLine = cliLines.find((l) => /^\s*engine: /.test(l));
  const result = cliLines.find((l) => RESULT.test(l));
  lines.push('');
  // The engine line is part of Scope; it is shown on its own only when the output has no sections.
  if (sections.length) lines.push(...sections, ...(result ? ['', result] : []));
  else {
    if (engineLine) lines.push(engineLine);
    if (result) lines.push(result);
  }
  const entries = kept.length ? ['[', ...kept.map((h, i) => `  ${JSON.stringify(h)}${i < kept.length - 1 ? ',' : ''}`), ']'] : ['[]'];
  lines.push('', '```json crafthall-hq-assistant-v' + parsed.version, ...entries, '```');
  if (!kept.length) lines.push('No further hints from this review.');
  if (parsed.errors.length) lines.push(`Skipped assistant entries: ${parsed.errors.join('; ')}.`);
  lines.push(NO_ASSISTANT_NOTE);
  return { lines, kept, dropped, errors: parsed.errors };
}

// realpath on both sides: the plugin may be installed under a symlinked folder (macOS /var -> /private/var).
const isMain = () => {
  try {
    return !!process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
};
if (isMain()) {
  const { cli, answer } = splitInput(readFileSync(0, 'utf8'));
  try {
    console.log(mergeScreen(cli, answer).lines.join('\n'));
  } catch (e) {
    console.error(`assistant-merge: ${e instanceof Error ? e.message : e}. Input: the Crafthall HQ output from the verdict line on, then the \`\`\`json crafthall-hq-assistant-v1 block, on stdin.`);
    process.exit(2);
  }
}
