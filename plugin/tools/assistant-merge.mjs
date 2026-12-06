#!/usr/bin/env node
// Built from apps/crafthall/src/assistant-merge.ts by apps/crafthall/scripts/build.ts (#1611) – do not edit.

// src/assistant-merge.ts
import { readFileSync, realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
var KINDS = ["conflict", "method", "contract", "decision-rights", "stale", "overlap", "handoff"];
var SERIOUS_KINDS = ["conflict", "contract", "decision-rights"];
var FENCE = /^[ \t]*```json[ \t]+crafthall-hq-assistant-v(\d+)[ \t]*\n([\s\S]*?)\n[ \t]*```/m;
function parseAssistantBlock(text) {
  const m = FENCE.exec(text);
  if (!m) return { version: null, hints: [], errors: ["no ```json crafthall-hq-assistant-v<N> block"] };
  const version = Number(m[1]);
  let data;
  try {
    data = JSON.parse(m[2]);
  } catch (e) {
    return { version, hints: [], errors: [`block is not valid JSON: ${e instanceof Error ? e.message : e}`] };
  }
  if (!Array.isArray(data)) return { version, hints: [], errors: ["block is not a JSON array"] };
  const hints = [];
  const errors = [];
  data.forEach((h, i) => {
    const bad = [];
    for (const k of ["file", "quote", "claim", "kind", "fix"]) if (typeof h?.[k] !== "string" || !h[k].trim()) bad.push(k);
    if (!Number.isInteger(h?.line) || h.line < 1) bad.push("line");
    if (typeof h?.kind === "string" && !KINDS.includes(h.kind)) bad.push(`kind "${h.kind}"`);
    if (bad.length) errors.push(`entry ${i + 1}: missing or invalid ${bad.join(", ")}`);
    else hints.push({ file: h.file.replace(/^\.\//, ""), line: h.line, quote: h.quote, claim: h.claim, kind: h.kind, fix: h.fix });
  });
  return { version, hints, errors };
}
var HINT = /^\s*(\d+)\. \[(\w+)\] (.+) – (\S+):(\d+)$/;
var GROUP = /^ {4}\d+ findings: /;
var GROUP_AT = /\(([^()\s]+):(\d+)\)/g;
function parseEngineHints(output) {
  const lines = output.split("\n");
  const out = [];
  lines.forEach((l, i) => {
    const m = HINT.exec(l);
    if (!m) return;
    const next = lines[i + 1] ?? "";
    const summary = /^ {4}(?!Fix: )(?!\d+ findings: )(.*)$/.exec(next)?.[1] ?? "";
    const at = [{ file: m[4], line: Number(m[5]) }];
    for (let j = i + 1; j < lines.length && /^ {4}\S/.test(lines[j]) && !HINT.test(lines[j]); j++) {
      if (!GROUP.test(lines[j])) continue;
      for (const g of lines[j].matchAll(GROUP_AT)) if (g[1] !== at[0].file || Number(g[2]) !== at[0].line) at.push({ file: g[1], line: Number(g[2]) });
    }
    out.push({ n: Number(m[1]), severity: m[2], title: m[3], file: m[4], line: Number(m[5]), summary, at });
  });
  return out;
}
var WORDS = (s) => new Set(s.toLowerCase().match(/[a-z0-9]{4,}/g) ?? []);
function sameClaim(a, e) {
  const aw = WORDS(a.claim);
  const ew = WORDS(`${e.title} ${e.summary}`);
  if (!aw.size) return false;
  let shared = 0;
  for (const w of aw) if (ew.has(w)) shared++;
  return shared / aw.size >= 1 / 3;
}
function dedupe(assistant, engine, { window = 2, same = sameClaim } = {}) {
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
var sectionHeading = (version) => `Assistant hints (prompt v${version}, uses your Claude plan, not counted in the verdict)`;
function formatSection(version, hints) {
  const lines = [sectionHeading(version)];
  if (!hints.length) lines.push("  No further hints from this review.");
  hints.forEach((h, i) => lines.push(`${String(i + 1).padStart(2)}. ${h.file}:${h.line} \u2013 ${h.claim}`, `    Quote: "${h.quote}"`, `    Fix: ${h.fix}`));
  return lines.join("\n");
}
var ASSISTANT_NOTE = "The assistant review ran because you asked for it; /crafthall:open --report runs without it, /crafthall:open --report --assistant runs it again.";
var VERDICT = /^(No conflicts or broken handoffs|\d+ things? to improve)/;
var RESULT = /^(Your result is stored for |Result page: not created)/;
var LIST_HEADING = /^Issues: \d+ things? to improve/;
var plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
var verdictSuffix = (hints) => ` \xB7 assistant: ${plural(hints.length, "issue")} (${hints.filter((h) => SERIOUS_KINDS.includes(h.kind)).length} serious)`;
var assistantLines = (h, i) => [`A${i + 1}. [assistant \xB7 ${h.kind}] ${h.file}:${h.line} \u2013 ${h.claim}`, `    Quote: "${h.quote}"`, `    Fix: ${h.fix}`];
function splitInput(text) {
  const t = text.replace(/\r\n/g, "\n");
  const m = /^[ \t]*```json[ \t]+crafthall-hq-assistant-v\d+/m.exec(t);
  const cli = (m ? t.slice(0, m.index) : t).replace(/^\s*\n/, "");
  return { cli, answer: m ? t.slice(m.index) : "" };
}
function engineBlocks(cliLines) {
  const blocks = [];
  let i = 1;
  while (i < cliLines.length && cliLines[i] === "") i++;
  const heading = LIST_HEADING.test(cliLines[i] ?? "") ? cliLines[i++] : null;
  for (; i < cliLines.length; i++) {
    const l = cliLines[i];
    const m = /^\s*\d+\. \[(\w+)\]/.exec(l);
    if (m) blocks.push({ severity: m[1], lines: [l] });
    else if (/^ {4}\S/.test(l) && blocks.length) blocks[blocks.length - 1].lines.push(l);
    else break;
  }
  const more = blocks.length && /^ {4}… and \d+ more/.test(blocks[blocks.length - 1].lines.at(-1) ?? "") ? blocks[blocks.length - 1].lines.pop() ?? null : null;
  return { heading, blocks, more };
}
function sectionLines(cliLines) {
  const from = cliLines.indexOf("Scope");
  if (from < 0) return [];
  let to = cliLines.indexOf("Next", from);
  if (to < 0) to = from;
  while (to + 1 < cliLines.length && /^ {2}\S/.test(cliLines[to + 1])) to++;
  return cliLines.slice(from, to + 1);
}
function mergeScreen(cliText, answer) {
  const cliLines = cliText.replace(/\r\n/g, "\n").split("\n");
  const verdict = cliLines[0] ?? "";
  if (!VERDICT.test(verdict)) throw new Error(`the first line is not a Crafthall verdict line: "${verdict}"`);
  const parsed = parseAssistantBlock(answer);
  if (parsed.version === null) throw new Error(parsed.errors[0]);
  const version = parsed.version;
  const engine = parseEngineHints(cliText);
  const { kept, dropped } = dedupe(parsed.hints, engine);
  const serious = kept.filter((h) => SERIOUS_KINDS.includes(h.kind));
  const other = kept.filter((h) => !SERIOUS_KINDS.includes(h.kind));
  const { heading, blocks, more } = engineBlocks(cliLines);
  const first = blocks.filter((b) => b.severity === "high" || b.severity === "medium");
  const last = blocks.filter((b) => !first.includes(b));
  const list = [...first.flatMap((b) => b.lines), ...[...serious, ...other].flatMap(assistantLines), ...last.flatMap((b) => b.lines), ...more ? [more] : []];
  const lines = [verdict + verdictSuffix(kept)];
  if (list.length) lines.push("", ...heading ? [heading] : [], ...list);
  if (kept.length) lines.push("", `${kept.length === 1 ? "A1" : `A1\u2013A${kept.length}`}: ${sectionHeading(version)}.`);
  const sections = sectionLines(cliLines);
  const engineLine = cliLines.find((l) => /^\s*engine: /.test(l));
  const result = cliLines.find((l) => RESULT.test(l));
  lines.push("");
  if (sections.length) lines.push(...sections, ...result ? ["", result] : []);
  else {
    if (engineLine) lines.push(engineLine);
    if (result) lines.push(result);
  }
  const entries = kept.length ? ["[", ...kept.map((h, i) => `  ${JSON.stringify(h)}${i < kept.length - 1 ? "," : ""}`), "]"] : ["[]"];
  lines.push("", "```json crafthall-hq-assistant-v" + parsed.version, ...entries, "```");
  if (!kept.length) lines.push("No further hints from this review.");
  if (parsed.errors.length) lines.push(`Skipped assistant entries: ${parsed.errors.join("; ")}.`);
  lines.push(ASSISTANT_NOTE);
  return { lines, kept, dropped, errors: parsed.errors };
}
var isMain = () => {
  try {
    return !!process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
};
if (isMain()) {
  const { cli, answer } = splitInput(readFileSync(0, "utf8"));
  try {
    console.log(mergeScreen(cli, answer).lines.join("\n"));
  } catch (e) {
    console.error(`assistant-merge: ${e instanceof Error ? e.message : e}. Input: the Crafthall output from the verdict line on, then the \`\`\`json crafthall-hq-assistant-v1 block, on stdin.`);
    process.exit(2);
  }
}
export {
  ASSISTANT_NOTE,
  KINDS,
  LIST_HEADING,
  SERIOUS_KINDS,
  VERDICT,
  dedupe,
  formatSection,
  mergeScreen,
  parseAssistantBlock,
  parseEngineHints,
  sameClaim,
  sectionHeading,
  sectionLines,
  splitInput,
  verdictSuffix
};
