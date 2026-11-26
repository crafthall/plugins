#!/usr/bin/env node

// src/cli.mjs
import { createHash as createHash2 } from "node:crypto";
import { mkdirSync, readFileSync as readFileSync5, writeFileSync as writeFileSync2 } from "node:fs";
import { basename as basename2, dirname as dirname2, relative as relative3, resolve as resolve6 } from "node:path";
import { createInterface as createInterface2 } from "node:readline/promises";
import { fileURLToPath } from "node:url";

// ../../libs/athena-client/src/brand.mjs
var PLUGIN = "crafthall-hq";
var COMMAND = "open";
var FIRST_RUN = `/${PLUGIN}:${COMMAND}`;
var CLI_BIN = "crafthall-hq";

// ../../libs/athena-client/src/compare.mjs
var evidenceList = (f) => Array.isArray(f.evidence) ? f.evidence : [];
var evidenceLines = (f) => evidenceList(f).map((e) => `${e.file}:${e.line}`);
function looseKey(f) {
  const agents = [...f.agents || []].sort();
  const files = [...new Set(evidenceList(f).map((e) => e.file))].sort();
  return JSON.stringify([f.rule, agents, files]);
}
var firstLocation = (f) => evidenceLines(f)[0] || "";
var proHintOnFree = (check2, f) => check2.tier === "free" && f.tier === "pro" && !isOfflineCheck(check2);
var isOfflineCheck = (check2) => check2.offline === true || typeof check2.engineVersion === "string" && check2.engineVersion.startsWith("offline-");
var visible = (check2) => (check2 && check2.quality && check2.quality.findings || []).filter((f) => f && !f.locked && f.id && !proHintOnFree(check2, f));
var unmatchedProHints = (check2) => (check2 && check2.quality && check2.quality.findings || []).filter((f) => f && (f.locked || proHintOnFree(check2, f))).length;
var isSlug = (repo) => typeof repo === "string" && /^[\w.-]+\/[\w.-]+$/.test(repo);
function comparability(before, after) {
  const reasons = [];
  const warnings = [];
  let refused = null;
  if (before.repo !== after.repo) {
    if (isSlug(before.repo) || isSlug(after.repo)) refused = `different repositories (${before.repo ?? "missing"} vs ${after.repo ?? "missing"})`;
    else warnings.push(`repo labels differ (${before.repo ?? "missing"} vs ${after.repo ?? "missing"}); local folder names, treated as the same repo`);
  }
  if (!before.engineVersion || !after.engineVersion) reasons.push(`engine version missing (${before.engineVersion ?? "missing"} vs ${after.engineVersion ?? "missing"})`);
  else if (before.engineVersion !== after.engineVersion) reasons.push(`engine version changed (${before.engineVersion} vs ${after.engineVersion})`);
  if (!before.rulesHash || !after.rulesHash) reasons.push(`rules hash missing (${before.rulesHash ?? "missing"} vs ${after.rulesHash ?? "missing"})`);
  else if (before.rulesHash !== after.rulesHash) reasons.push(`rules changed (${before.rulesHash} vs ${after.rulesHash})`);
  const build = (c) => c.rulesBuild && c.rulesBuild !== "unbundled" ? c.rulesBuild : null;
  if (!build(before) || !build(after)) reasons.push(`rule code fingerprint missing (${before.rulesBuild ?? "missing"} vs ${after.rulesBuild ?? "missing"})`);
  else if (build(before) !== build(after)) reasons.push(`rule logic changed (${before.rulesBuild} vs ${after.rulesBuild})`);
  if (before.tier !== after.tier) reasons.push(`tier changed (${before.tier ?? "missing"} vs ${after.tier ?? "missing"})`);
  for (const [side, c] of [["before", before], ["after", after]]) {
    if (c.quality && c.quality.truncated) warnings.push(`${side} check was truncated by the engine (${c.quality.truncated} findings cut)`);
    const pro = unmatchedProHints(c);
    if (pro) warnings.push(`${side} check has ${pro} Pro hints (free tier) that are counted but not matched`);
  }
  return { comparable: !refused && reasons.length === 0, refused, reasons, warnings };
}
function bySeverity(findings) {
  const out2 = { high: 0, medium: 0, low: 0 };
  for (const f of findings) if (f.severity in out2) out2[
    /** @type {'high'|'medium'|'low'} */
    f.severity
  ]++;
  return out2;
}
var SEVERITY_ORDER = { high: 0, medium: 1, low: 2 };
var order = (a, b) => (SEVERITY_ORDER[a.severity] ?? 3) - (SEVERITY_ORDER[b.severity] ?? 3) || String(a.rule).localeCompare(String(b.rule)) || String(a.id).localeCompare(String(b.id));
function compareChecks(before, after) {
  const a = visible(before);
  const b = visible(after);
  const afterById = /* @__PURE__ */ new Map();
  const byEvidence = (x, y) => order(x, y) || evidenceLines(x).join("\n").localeCompare(evidenceLines(y).join("\n"));
  for (const g of [...b].sort(byEvidence)) {
    if (!afterById.has(g.id)) afterById.set(g.id, []);
    afterById.get(g.id).push(g);
  }
  const files = (f) => JSON.stringify([...new Set(evidenceList(f).map((e) => e.file))].sort());
  const unchanged = [];
  const moved = [];
  const matched2 = /* @__PURE__ */ new Set();
  const sortedBefore = [...a].sort(byEvidence);
  const byId = (same, exact) => {
    for (const f of sortedBefore) {
      if (matched2.has(f)) continue;
      const list2 = afterById.get(f.id);
      const i = list2 ? list2.findIndex((g2) => same(f, g2)) : -1;
      if (i < 0) continue;
      const g = list2.splice(i, 1)[0];
      matched2.add(f);
      if (exact) unchanged.push(g);
      else moved.push({ before: f, after: g, reason: "lines" });
    }
  };
  byId((f, g) => evidenceLines(f).join("\n") === evidenceLines(g).join("\n"), true);
  byId((f, g) => files(f) === files(g), false);
  byId(() => true, false);
  const restBefore = a.filter((f) => !matched2.has(f));
  const restAfter = [...afterById.values()].flat();
  const pool = /* @__PURE__ */ new Map();
  for (const g of [...restAfter].sort(order)) {
    const k = looseKey(g);
    if (!pool.has(k)) pool.set(k, []);
    pool.get(k).push(g);
  }
  const fixed = [];
  for (const f of [...restBefore].sort(order)) {
    const list2 = pool.get(looseKey(f));
    if (list2 && list2.length) moved.push({ before: f, after: list2.shift(), reason: "id" });
    else fixed.push(f);
  }
  const added = [...pool.values()].flat();
  unchanged.sort(order);
  fixed.sort(order);
  added.sort(order);
  moved.sort((x, y) => order(x.after, y.after));
  const health = (c) => c && c.quality && c.quality.summary && typeof c.quality.summary.healthScore === "number" ? c.quality.summary.healthScore : null;
  return {
    repo: after.repo ?? before.repo ?? "",
    commits: { before: before.commit ?? null, after: after.commit ?? null },
    comparability: comparability(before, after),
    fixed,
    new: added,
    unchanged,
    moved,
    counts: {
      before: a.length,
      after: b.length,
      fixed: fixed.length,
      new: added.length,
      stillThere: unchanged.length + moved.length,
      moved: moved.length,
      unchanged: unchanged.length
    },
    severity: { before: bySeverity(a), after: bySeverity(b) },
    health: { before: health(before), after: health(after) }
  };
}
var line = (f) => `  ${String(f.severity).padEnd(6)} ${f.rule} \xB7 ${(f.agents || []).join(", ") || "-"} \xB7 ${firstLocation(f) || "-"}
         ${f.summary || f.title || ""}`;
var sev = (s) => `${s.high} high, ${s.medium} medium, ${s.low} low`;
function formatText(r, opts = {}) {
  const c = r.comparability;
  const out2 = [];
  out2.push(`Crafthall HQ before/after \xB7 ${r.repo}  ${r.commits.before ?? "?"} \u2192 ${r.commits.after ?? "?"}`);
  if (c.refused) {
    out2.push(`REFUSED: ${c.refused}. Compare two checks of the same repository.`);
    return out2.join("\n") + "\n";
  }
  if (!c.comparable) {
    out2.push(`NOT COMPARABLE: ${c.reasons.join("; ")}.`);
    if (!opts.allowRuleChange) {
      out2.push("Re-run both checks with the same engine, or pass --allow-rule-change to see the delta anyway.");
      return out2.join("\n") + "\n";
    }
    out2.push("Delta shown anyway (--allow-rule-change): part of it may come from the rule change, not from the repo.");
  }
  const n = r.counts;
  out2.push(`${n.before} issues before \u2192 ${n.after} now (fixed ${n.fixed}, new ${n.new}, still there ${n.stillThere}, moved ${n.moved})`);
  out2.push(`  severity: ${sev(r.severity.before)} \u2192 ${sev(r.severity.after)}`);
  out2.push(`  health: ${r.health.before ?? "?"} \u2192 ${r.health.after ?? "?"}/100`);
  for (const w of c.warnings) out2.push(`  note: ${w}`);
  const section = (title, items, fmt) => {
    out2.push("", `${title} (${items.length})`);
    if (!items.length) out2.push("  none");
    for (const it of items) out2.push(fmt(it));
  };
  section("Fixed", r.fixed, line);
  section("New", r.new, line);
  section("Still there", r.unchanged, line);
  section("Moved", r.moved, (m) => `${line(m.after)}
         ${m.reason === "id" ? `id ${m.before.id} \u2192 ${m.after.id}` : "lines"}: ${firstLocation(m.before) || "-"} \u2192 ${firstLocation(m.after) || "-"}`);
  return out2.join("\n") + "\n";
}

// ../../libs/athena-client/src/portraits.mjs
import { existsSync, lstatSync, readdirSync, readFileSync, realpathSync, statSync } from "node:fs";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
var DEFAULT_PORTRAITS_DIR = ".claude/portraits";
var MAX_PORTRAIT_BYTES = 2 * 1024 * 1024;
var PORTRAIT_TYPES = { webp: "image/webp", avif: "image/avif", png: "image/png", jpg: "image/jpeg" };
var NAME = /^([^/\\?#:%.][^/\\?#:%]*)\.(webp|avif|png|jpg)$/;
var LABEL = /^[a-z0-9-]+$/;
function isInside(parent, child) {
  const rel = relative(parent, child);
  return rel === "" || rel !== ".." && !rel.startsWith(`..${sep}`) && !isAbsolute(rel);
}
function portraitsDirOf(repo, config = {}) {
  const given = config && typeof config.portraitsDir === "string" && config.portraitsDir.trim() ? config.portraitsDir.trim() : DEFAULT_PORTRAITS_DIR;
  if (isAbsolute(given)) return null;
  try {
    const root = realpathSync(resolve(repo));
    const dir = resolve(root, given);
    if (!isInside(root, dir) || !existsSync(dir)) return null;
    const real = realpathSync(dir);
    if (!isInside(root, real) || !statSync(real).isDirectory()) return null;
    return real;
  } catch {
    return null;
  }
}
function readRepoConfig(repo) {
  try {
    const data = JSON.parse(readFileSync(join(repo, "athena.config.json"), "utf8"));
    return data && typeof data === "object" && !Array.isArray(data) ? data : {};
  } catch {
    return {};
  }
}
function findPortraits(dir, agentIds) {
  if (!dir) return [];
  const ids = new Set(agentIds);
  const out2 = [];
  const seen = /* @__PURE__ */ new Set();
  let names;
  try {
    names = readdirSync(dir).sort();
  } catch {
    return [];
  }
  for (const name of names) {
    const m = NAME.exec(name);
    if (!m || !ids.has(m[1]) || seen.has(m[1])) continue;
    const file = portraitFile(dir, name);
    if (!file) continue;
    seen.add(m[1]);
    out2.push({ id: m[1], name, file, type: PORTRAIT_TYPES[m[2]] });
  }
  return out2;
}
function portraitFile(dir, name) {
  if (!NAME.test(name)) return null;
  try {
    const path = join(dir, name);
    const real = lstatSync(path).isSymbolicLink() ? realpathSync(path) : path;
    if (!isInside(dir, real)) return null;
    const st = statSync(real);
    if (!st.isFile() || st.size > MAX_PORTRAIT_BYTES) return null;
    return real;
  } catch {
    return null;
  }
}
function portraitEntries(label, found, dir) {
  const portraits = {};
  const files = /* @__PURE__ */ new Map();
  if (!LABEL.test(label)) return { portraits, files };
  for (const p of found) {
    const path = `reports/portraits/${label}/${p.name}`;
    portraits[p.id] = path;
    files.set(path, { dir, name: p.name, type: p.type ?? PORTRAIT_TYPES[p.name.slice(p.name.lastIndexOf(".") + 1)] });
  }
  return { portraits, files };
}

// src/offline-only/engine.mjs
var OFFLINE_ONLY = true;
var OFFLINE_ENGINE = "offline";
var engineUrl = () => OFFLINE_ENGINE;
var isLocalEngine = () => false;

// src/offline-only/engine-mode.mjs
var ENGINE_CHECK_FLAGS = [];
var ENGINE_CHECK_VALUES = [];
var NO_ENGINE = "every check runs on this machine, with no account";
function serverCommand(cmd, rest) {
  if (cmd !== "mcp") return { cmd: "check", error: `there is no ${cmd} in this build: ${NO_ENGINE}` };
  if (rest.length) return { cmd, error: `unknown option ${rest[0]}` };
  return { cmd, engine: "offline", engineExplicit: false, key: "" };
}
var engineOptions = (o) => ({ ...o, engine: "offline", engineExplicit: false, key: "", ui: "" });
var engineCheck = async () => ({ code: 2, message: `crafthall-hq: this build has no engine: ${NO_ENGINE}.`, sent: false });
var engineToolCheck = async () => ({ content: [{ type: "text", text: `crafthall-hq: this build has no engine: ${NO_ENGINE}.` }], isError: true, structuredContent: { status: "error", exitCode: 2 } });
var forwardFromView = async () => ({ status: 404, body: JSON.stringify({ error: "no engine in this build" }) });

// src/offline-only/help.mjs
var USAGE = "";
var MCP_TOOL_DESCRIPTION = "Checks this project's Claude Code agent team (.claude/agents/*.md, .claude/skills/, CLAUDE.md, team docs) on this machine: every check of this release (definition errors, conflicting directives, broken handoffs, boundaries, verification) runs locally, nothing is sent, no account. Returns the verdict line first, then the top hints with file:line and a fix.";
var MCP_CONSENT_ARG = {};
var mcpInstructions = () => "Crafthall HQ checks this project's Claude Code agent team on this machine: every check runs locally, nothing is sent, no account. Use check_agent_team (slash command /crafthall-hq:open); show its first line (the verdict) as printed, then the top hints with file:line.";

// src/args.mjs
var FULL_HELP_CHANNELS = ["dev", "staging"];
var PUBLIC_USAGE = `Usage:
  crafthall-hq [path] [--json] [--all] [--quiet] [--save-check <file>]
  crafthall-hq [path] --open [--no-browser]   (the full view of the result, served from this machine)
  crafthall-hq compare <before.json> <after.json> [--json] [--allow-rule-change]
  crafthall-hq set <agent-id> persona=<name>   change an agent's display name after a diff and a
                                   confirm (agent ids are never renamed; details: crafthall-hq set --help)
  crafthall-hq mcp                       stdio MCP server with the tool check_agent_team (used by the Claude Code plugin)
  crafthall-hq --help | --version

  path               the repo to check (default: the current folder)
  --json             print the result as JSON
  --all              list every hint, not only the top 5
  --quiet            print only the verdict line
  --save-check <f>   save the check for a later "crafthall-hq compare"
  --open             after the verdict, serve the full view of this repo's result from this machine on a free
                     localhost port (stop with Ctrl+C); you can change display names there after a diff
                     and a confirm
  --no-browser       with --open: print the address, do not start a browser

Every check of this release (definition errors, conflicting directives, broken handoffs, boundaries, verification)
runs on this machine: nothing is sent, no account, no network, nothing locked. Two checks are off in this release
(low precision in testing); the output lists them under "Not checked".

Athena changes your files only after you see the diff and confirm. It edits only the persona:
frontmatter key and, only if you tick it, the "Your name is" line of the body. Commit first; Athena does not back up your files.

Exit codes: 0 OK, 1 things to improve, 2 usage error, 3 nothing checked.`;
var usageFor = (channel) => !OFFLINE_ONLY && FULL_HELP_CHANNELS.includes(channel) ? USAGE : PUBLIC_USAGE;
var CHECK_FLAGS = /* @__PURE__ */ new Set(["--json", "--all", "--quiet", "--open", ...ENGINE_CHECK_FLAGS]);
var CHECK_VALUE = /* @__PURE__ */ new Set(["--save-check", ...ENGINE_CHECK_VALUES]);
var PLUGIN_COMMAND_FLAG = "--plugin-command";
var COMMAND_ONLY = /* @__PURE__ */ new Set([PLUGIN_COMMAND_FLAG, "--report", "--open", "--no-open", "--no-browser", "--no-assistant"]);
var COMPARE_FLAGS = /* @__PURE__ */ new Set(["--json", "--allow-rule-change"]);
var commandArgv = (argv) => argv.includes(PLUGIN_COMMAND_FLAG) ? [...argv.filter((a) => !COMMAND_ONLY.has(a)), "--no-open"] : argv;
function parseArgs(argv, env = {}) {
  argv = commandArgv(argv);
  if (argv.includes("--help") || argv.includes("-h")) return { cmd: "help" };
  if (argv.includes("--version") || argv.includes("-v")) return { cmd: "version" };
  if (argv[0] === "compare") {
    const rest = argv.slice(1);
    const unknown = rest.filter((a) => a.startsWith("-") && !COMPARE_FLAGS.has(a));
    const files = rest.filter((a) => !a.startsWith("-"));
    if (unknown.length) return { cmd: "compare", error: `unknown option ${unknown.join(", ")}` };
    if (files.length !== 2) return { cmd: "compare", error: "compare needs two saved checks: crafthall-hq compare <before.json> <after.json>" };
    return { cmd: "compare", files, json: rest.includes("--json"), allowRuleChange: rest.includes("--allow-rule-change") };
  }
  if (argv[0] === "mcp" || argv[0] === "login" || argv[0] === "logout") return serverCommand(
    /** @type {'mcp' | 'login' | 'logout'} */
    argv[0],
    argv.slice(1),
    env
  );
  const o = { cmd: (
    /** @type {const} */
    "check"
  ), path: ".", json: false, all: false, quiet: false, open: false, noBrowser: false, noOpen: false, store: false, saveCheck: null, yes: false, engine: "", engineExplicit: false, key: "" };
  const positional = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (CHECK_FLAGS.has(a)) o[a.slice(2)] = true;
    else if (a === "--no-browser") o.noBrowser = true;
    else if (a === "--no-open") o.noOpen = true;
    else if (CHECK_VALUE.has(a)) {
      const v = argv[i + 1];
      if (!v || v.startsWith("--")) return { cmd: "check", error: `${a} needs a value` };
      if (a === "--save-check") o.saveCheck = v;
      else o.engine = v;
      i++;
    } else if (a.startsWith("-")) return { cmd: "check", error: `unknown option ${a}` };
    else positional.push(a);
  }
  if (o.noBrowser && !o.open) return { cmd: "check", error: "--no-browser only goes with --open" };
  if (positional.length > 1) return { cmd: "check", error: `one path only, got ${positional.join(" ")}` };
  if (positional.length) o.path = positional[0];
  return engineOptions(o, env);
}

// src/offline-only/auth.mjs
var readSession = () => null;
var signInAvailable = () => false;
var engineAuth = () => null;

// src/check.mjs
import { existsSync as existsSync4, statSync as statSync4 } from "node:fs";
import { basename, resolve as resolve3 } from "node:path";

// ../../libs/agent-team/src/index.ts
var LEAD_PHRASE_RE = /\bteam lead\b|\(the lead\)|\borchestrator\b/i;
function leadEvidenceOf(id, description, file) {
  const m = LEAD_PHRASE_RE.exec(description);
  if (m) return { via: "description", phrase: m[0], file: file.path, line: frontmatterLine(file.text, "description") ?? 1 };
  const s = /(^|-)lead$/.exec(id);
  if (s) return { via: "id", phrase: s[0], file: file.path, line: frontmatterLine(file.text, "name") ?? 1 };
  return void 0;
}
var lines = (text2) => text2.split(/\r?\n/);
function unquote(v) {
  if (v.length >= 2 && v[0] === "'" && v.endsWith("'")) return v.slice(1, -1).replace(/''/g, "'");
  if (v.length >= 2 && v[0] === '"' && v.endsWith('"')) return v.slice(1, -1).replace(/\\"/g, '"');
  return v;
}
function parseFrontmatter(text2) {
  const ls = lines(text2.replace(/^\uFEFF/, ""));
  if (ls[0]?.trim() !== "---") return { data: {}, bodyStart: 0 };
  const data = {};
  let blockKey = "";
  let listKey = "";
  for (let i = 1; i < ls.length; i++) {
    if (ls[i].trim() === "---") return { data, bodyStart: i + 1 };
    if (blockKey && (/^\s+\S/.test(ls[i]) || !ls[i].trim())) {
      if (ls[i].trim()) data[blockKey] = (data[blockKey] ? data[blockKey] + " " : "") + ls[i].trim();
      continue;
    }
    const item = /^\s*-\s+(.*)$/.exec(ls[i]);
    if (listKey && item) {
      const v2 = unquote(item[1].trim());
      data[listKey] = data[listKey] ? `${data[listKey]}, ${v2}` : v2;
      continue;
    }
    blockKey = "";
    listKey = "";
    const m = /^([A-Za-z][\w-]*):\s*(.*)$/.exec(ls[i]);
    if (!m) continue;
    const v = m[2].trim();
    if (/^[>|][+-]?$/.test(v)) {
      blockKey = m[1];
      data[m[1]] = "";
    } else {
      if (!v) listKey = m[1];
      data[m[1]] = unquote(v);
    }
  }
  return { data: {}, bodyStart: 0 };
}
var firstSentence = (s) => {
  const m = /^(.+?[.!?])(\s|$)/.exec(s);
  return (m ? m[1] : s).replace(/\.$/, "").trim();
};
var clean = (s) => s.replace(/\*\*|__|`/g, "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/^\s*[-*+]\s+|^\s*\d+\.\s+/, "").trim();
var BOUNDARY_RE = /\b(never|do not|don't|must not|not allowed|out of scope|no outreach|only the owner|does not|you do not)\b/i;
function responsibilitiesOf(bodyLines) {
  const headingRe = /^#{2,3}\s+(what you (deliver|do)|responsibilit|your (job|role|tasks)|tasks|deliverables|scope)/i;
  let start = bodyLines.findIndex((l) => headingRe.test(l));
  if (start < 0) start = bodyLines.findIndex((l) => /^\s*([-*]|\d+\.)\s+/.test(l)) - 1;
  if (start < -1) return [];
  const out2 = [];
  for (let i = start + 1; i < bodyLines.length && out2.length < 6; i++) {
    const l = bodyLines[i];
    if (/^#{1,3}\s/.test(l) && out2.length) break;
    if (/^([-*]|\d+\.)\s+/.test(l)) {
      const c = clean(l);
      out2.push(c.length > 140 ? c.slice(0, 137).trimEnd() + "\u2026" : c);
    }
  }
  return out2;
}
function parseTools(raw) {
  if (!raw) return [];
  const inner = raw.trim().replace(/^\[|\]$/g, "");
  const out2 = [];
  let depth = 0;
  let cur = "";
  const sep5 = (ch, commas2) => commas2 ? ch === "," : /\s/.test(ch);
  const commas = /,/.test(inner.replace(/\([^)]*\)/g, ""));
  for (const ch of inner) {
    if (ch === "(") depth++;
    else if (ch === ")") depth = Math.max(0, depth - 1);
    if (depth === 0 && sep5(ch, commas)) {
      out2.push(cur);
      cur = "";
    } else cur += ch;
  }
  out2.push(cur);
  return out2.map((t) => t.trim().replace(/^["']|["']$/g, "").trim()).filter(Boolean);
}
function parseAgent(file) {
  const { data, bodyStart } = parseFrontmatter(file.text);
  const ls = lines(file.text.replace(/^\uFEFF/, ""));
  const body = ls.slice(bodyStart);
  const id = data.name || file.path.replace(/^.*\//, "").replace(/\.md$/, "");
  const personaFromBody = /Your name is \*\*([^*]+)\*\*/.exec(file.text)?.[1] || "";
  const description = data.description || "";
  const lead = leadEvidenceOf(id, description, file);
  const boundaries = [];
  body.forEach((l, i) => {
    if (BOUNDARY_RE.test(l) && boundaries.length < 6) boundaries.push({ file: file.path, line: bodyStart + i + 1, quote: clipAround(clean(l), BOUNDARY_RE, 160) });
  });
  return {
    id,
    persona: data.persona || personaFromBody,
    description,
    role: firstSentence(description),
    tools: parseTools(data.tools),
    model: data.model || "",
    domain: data.domain || "",
    team: "",
    file: file.path,
    isLead: !!lead,
    ...lead ? { leadEvidence: lead } : {},
    responsibilities: responsibilitiesOf(body),
    boundaries,
    handoffs: [],
    mentionedBy: [],
    frontmatter: data
  };
}
function clip(s, n = 220) {
  const t = s.replace(/\s+/g, " ").trim();
  return t.length > n ? t.slice(0, n - 1).trimEnd() + "\u2026" : t;
}
function clipAround(s, re, n = 220) {
  const t = s.replace(/\s+/g, " ").trim();
  if (t.length <= n) return t;
  const m = re.exec(t);
  if (!m) return clip(t, n);
  const start = Math.max(0, Math.min(m.index - Math.floor(n / 3), t.length - n));
  const out2 = t.slice(start, start + n).trim();
  return (start > 0 ? "\u2026" : "") + out2 + (start + n < t.length ? "\u2026" : "");
}
var escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
var HANDOFF_VERB_RE = /\b(hand(s|ed)? (off|over|to)|handoff|pass(es)? (to|on)|send(s)? to|delegat|review(s|ed)? by|ask(s)?|borrow|after|before|goes to|reports? to|signs? off|veto|checks?)\b|→/i;
function isExplicitHandoff(line2, agentRe) {
  return line2.split(/(?<=[.!?;])\s+|\|/).some((clause) => agentRe.test(clause) && HANDOFF_VERB_RE.test(clause));
}
function mentionMatchers(agents) {
  return agents.map((a) => {
    const parts = [`\`${escapeRe(a.id)}\``, `(?<![\\w-])${escapeRe(a.id)}(?![\\w-])`];
    if (a.persona) parts.push(`\\b${escapeRe(a.persona)}\\b`);
    return { id: a.id, re: new RegExp(parts.join("|")), needles: a.persona ? [a.id, a.persona] : [a.id] };
  });
}
function mentionCandidates(matchers) {
  const byIdToken = /* @__PURE__ */ new Map();
  const byPersonaToken = /* @__PURE__ */ new Map();
  const literal = [];
  const add = (map, key, i) => {
    const at = map.get(key);
    if (at) at.push(i);
    else map.set(key, [i]);
  };
  matchers.forEach((m, i) => {
    const [id, persona] = m.needles;
    if (!/^[\w-]+$/.test(id) || persona !== void 0 && !/^\w+$/.test(persona)) return void literal.push(i);
    add(byIdToken, id, i);
    if (persona !== void 0) add(byPersonaToken, persona, i);
  });
  return (text2) => {
    const hit = /* @__PURE__ */ new Set();
    if (byIdToken.size) for (const t of text2.match(/[\w-]+/g) ?? []) for (const i of byIdToken.get(t) ?? []) hit.add(i);
    if (byPersonaToken.size) for (const t of text2.match(/\w+/g) ?? []) for (const i of byPersonaToken.get(t) ?? []) hit.add(i);
    for (const i of literal) if (matchers[i].needles.some((n) => text2.includes(n))) hit.add(i);
    return [...hit].sort((a, b) => a - b).map((i) => matchers[i]);
  };
}
function isFolderDoc(file) {
  const base = file.path.replace(/^.*\//, "").replace(/\.md$/i, "");
  return /^[A-Z][A-Z0-9_-]*$/.test(base) && lines(file.text.replace(/^\uFEFF/, ""))[0]?.trim() !== "---";
}
function isAgentFile(file) {
  return /(^|\/)\.claude\/agents\/[^/]+\.md$/.test(file.path) && !isFolderDoc(file);
}
function buildTeam(snapshot) {
  const agentFiles = snapshot.files.filter(isAgentFile).sort((a, b) => a.path.localeCompare(b.path));
  const agents = agentFiles.map(parseAgent);
  const byId = new Map(agents.map((a) => [a.id, a]));
  const labels = snapshot.teamLabels || {};
  const teamMap = /* @__PURE__ */ new Map();
  for (const a of agents) {
    const key = a.domain || "";
    a.team = key || "default";
    if (!teamMap.has(key)) teamMap.set(key, { id: a.team, label: labels[key] || (key ? key[0].toUpperCase() + key.slice(1) : "Core team"), agentIds: [], leadId: null });
    teamMap.get(key).agentIds.push(a.id);
  }
  const teams = [...teamMap.entries()].sort(([a], [b]) => a === "" ? -1 : b === "" ? 1 : a.localeCompare(b)).map(([, t]) => t);
  for (const t of teams) {
    const lead = t.agentIds.map((id) => byId.get(id)).find((a) => a.isLead);
    t.leadId = lead ? lead.id : null;
    t.agentIds.sort((x, y) => x === t.leadId ? -1 : y === t.leadId ? 1 : x.localeCompare(y));
  }
  const matchers = mentionMatchers(agents);
  const candidates = mentionCandidates(matchers);
  for (const f of agentFiles) {
    const from = agents.find((a) => a.file === f.path);
    const { bodyStart } = parseFrontmatter(f.text);
    const seen = new Set(from.handoffs.map((h) => `${h.to}
${h.line}`));
    lines(f.text).forEach((l, i) => {
      if (i < bodyStart) return;
      for (const m of candidates(l)) {
        if (m.id === from.id || !m.re.test(l)) continue;
        if (seen.has(`${m.id}
${i + 1}`)) continue;
        seen.add(`${m.id}
${i + 1}`);
        from.handoffs.push({ to: m.id, file: f.path, line: i + 1, quote: clip(clean(l)), explicit: isExplicitHandoff(l, m.re) });
      }
    });
  }
  for (const a of agents) for (const h of a.handoffs) {
    const t = byId.get(h.to);
    if (!t.mentionedBy.includes(a.id)) t.mentionedBy.push(a.id);
  }
  return { agents, teams, agentFiles, byId, matchers };
}
function teamSummary(m) {
  return { agents: m.agents.length, teams: m.teams.length, handoffs: m.agents.reduce((n, a) => n + new Set(a.handoffs.map((h) => h.to)).size, 0) };
}
var DEFAULT_INCLUDE = [
  ".claude/agents/*.md",
  ".claude/skills/*/SKILL.md",
  "CLAUDE.md",
  "AGENTS.md",
  "TEAM.md",
  "docs/team.md",
  "docs/organization.md",
  "docs/workflow.md",
  "docs/orgs/*/README.md",
  "docs/orgs/*/how-we-work.md"
];
var GLOB_RE = /* @__PURE__ */ new Map();
var globRe = (g) => {
  let re = GLOB_RE.get(g);
  if (!re) GLOB_RE.set(g, re = new RegExp("^" + g.split("*").map(escapeRe).join("[^/]+") + "$"));
  return re;
};
function matchInclude(path, include = DEFAULT_INCLUDE) {
  return include.some((g) => globRe(g).test(path));
}
function frontmatterLine(text2, key) {
  const ls = lines(text2.replace(/^\uFEFF/, ""));
  if (ls[0]?.trim() !== "---") return void 0;
  const re = new RegExp(`^${escapeRe(key)}:`);
  for (let i = 1; i < ls.length && ls[i].trim() !== "---"; i++) if (re.test(ls[i])) return i + 1;
  return void 0;
}

// ../../libs/athena-client/src/collect.mjs
import { execFileSync } from "node:child_process";
import { existsSync as existsSync2, readdirSync as readdirSync2, readFileSync as readFileSync2, statSync as statSync2 } from "node:fs";
import { join as join2, relative as relative2, sep as sep2 } from "node:path";

// ../../libs/athena-client/src/paths.mjs
var PATH_LENGTH = 512;
function sendablePath(p) {
  return typeof p === "string" && p.length > 0 && p.length <= PATH_LENGTH && !p.includes("\\") && ![...p].some((c) => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127) && !p.startsWith("/") && !/^[A-Za-z]:/.test(p) && !p.split("/").some((seg) => seg === ".." || seg === ".");
}
var node = (path) => ({ children: /* @__PURE__ */ new Map(), byFirst: /* @__PURE__ */ new Map(), empty: false, rep: null, repOk: false, path });
function tree(paths) {
  const root = node("");
  for (const p of paths) {
    const ok = sendablePath(p);
    let n = root;
    const segs = p.split("/");
    segs.forEach((seg, i) => {
      let c = n.children.get(seg);
      if (!c) {
        c = node(segs.slice(0, i + 1).join("/"));
        n.children.set(seg, c);
        if (seg === "") n.empty = true;
        else {
          const lens = n.byFirst.get(seg[0]) || [];
          if (!lens.includes(seg.length)) n.byFirst.set(seg[0], [...lens, seg.length].sort((a, b) => a - b));
        }
      }
      if (c.rep === null || !c.repOk && ok) {
        c.rep = p;
        c.repOk = ok;
      }
      n = c;
    });
  }
  return root;
}
function walk(start, text2, pos, hit) {
  let n = start;
  let at = pos;
  for (; ; ) {
    let next = null;
    const tryChild = (c, len) => {
      hit.add(c);
      if (text2[at + len] === "/" && c.children.size) next = { c, at: at + len + 1 };
    };
    if (n.empty) tryChild(n.children.get(""), 0);
    for (const len of n.byFirst.get(text2[at]) || []) {
      if (at + len > text2.length) break;
      const c = n.children.get(text2.slice(at, at + len));
      if (c) tryChild(c, len);
    }
    if (!next) return;
    n = next.c;
    at = next.at;
  }
}
function mentionedPaths(files, allPaths) {
  const root = tree(allPaths);
  const hit = /* @__PURE__ */ new Set();
  for (const f of files) {
    const text2 = f.text || "";
    const folder = f.path.includes("/") ? f.path.slice(0, f.path.lastIndexOf("/")) : "";
    let dir = root;
    for (const seg of folder ? folder.split("/") : []) dir = dir?.children.get(seg);
    const starts = dir && dir !== root ? [root, dir] : [root];
    for (let i = 0; i < text2.length; i++) for (const s of starts) walk(s, text2, i, hit);
  }
  const keep = new Set([...hit].map((n) => n.rep));
  return [...new Set(allPaths)].filter((p) => keep.has(p));
}

// ../../libs/athena-client/src/collect.mjs
var MAX_FILE_BYTES = 200 * 1024;
var MAX_FILES = 200;
function gitIn(cwd, ...a) {
  try {
    return execFileSync("git", a, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 64 * 1024 * 1024 }).trim();
  } catch {
    return null;
  }
}
function listPaths(root) {
  const tracked = gitIn(root, "-c", "core.quotepath=off", "ls-files");
  if (tracked !== null) return tracked.split("\n").filter(Boolean);
  const out2 = [];
  const walk2 = (dir) => {
    for (const name of readdirSync2(dir)) {
      if (name === "node_modules" || name === ".git") continue;
      const p = join2(dir, name);
      if (statSync2(p).isDirectory()) walk2(p);
      else out2.push(relative2(root, p).split(sep2).join("/"));
    }
  };
  walk2(root);
  return out2;
}
function otherFormatsIn(paths) {
  return [
    paths.includes("AGENTS.md") && "AGENTS.md",
    paths.some((p) => p.startsWith(".cursor/rules/")) && ".cursor/rules/",
    paths.includes(".cursorrules") && ".cursorrules"
  ].filter(Boolean);
}
function collectRepo(repo, { include = DEFAULT_INCLUDE, teamLabels = {}, warn = (m) => console.warn(m) } = {}) {
  const ignored = (gitIn(repo, "-c", "core.quotepath=off", "ls-files", "--others", "--ignored", "--exclude-standard", "--directory") || "").split("\n").filter(Boolean).map((p) => p.replace(/\/$/, "")).slice(0, 5e3);
  const allPaths = [...listPaths(repo), ...ignored];
  const agentDir = join2(repo, ".claude", "agents");
  const untrackedAgents = existsSync2(agentDir) ? readdirSync2(agentDir).filter((n) => n.endsWith(".md")).map((n) => `.claude/agents/${n}`) : [];
  const paths = [.../* @__PURE__ */ new Set([...allPaths, ...untrackedAgents])];
  const skipped = [];
  const files = paths.filter((p) => matchInclude(p, include) && existsSync2(join2(repo, p))).filter((p) => {
    const big = statSync2(join2(repo, p)).size > MAX_FILE_BYTES;
    if (big) {
      skipped.push(p);
      warn(`athena: skipped ${p} (over ${MAX_FILE_BYTES / 1024} KB, the engine limit)`);
    }
    return !big;
  }).map((p) => ({ path: p, text: readFileSync2(join2(repo, p), "utf8") }));
  if (files.length > MAX_FILES) warn(`athena: ${files.length} files collected; the engine accepts at most ${MAX_FILES}, so checks will fail`);
  return { snapshot: { files, allPaths: mentionedPaths(files, paths), teamLabels }, paths, skipped, otherFormats: otherFormatsIn(paths) };
}

// ../../libs/athena-client/src/identity-write.mjs
import { createHash, randomBytes } from "node:crypto";
import { existsSync as existsSync3, lstatSync as lstatSync2, readFileSync as readFileSync3, realpathSync as realpathSync2, renameSync, statSync as statSync3, writeFileSync } from "node:fs";
import { dirname, isAbsolute as isAbsolute2, join as join3, normalize, resolve as resolve2, sep as sep3 } from "node:path";

// ../../libs/agent-team/src/identity-patch.ts
var WRITABLE_FRONTMATTER_KEYS = ["persona"];
var WRITE_CLAIM = 'Crafthall HQ changes your files only after you see the diff and confirm. It edits only the `persona:` frontmatter key and, only if you tick it, the "Your name is" line of the body.';
var IdentityPatchError = class extends Error {
  // A plain field, not a parameter property: Node runs this file with type stripping only.
  code;
  constructor(code, message) {
    super(message);
    this.code = code;
    this.name = "IdentityPatchError";
  }
};
var DOMAIN_RE = /^[a-z0-9][a-z0-9-]{0,39}$/;
var LABEL_RE = /^[^\p{Cc}\\"`]{1,60}$/u;
function checkIdentityValue(key, value) {
  if (!WRITABLE_FRONTMATTER_KEYS.includes(key)) {
    throw new IdentityPatchError("not-writable-key", `Crafthall HQ can change only ${WRITABLE_FRONTMATTER_KEYS.join(" and ")} in an agent file, not "${key}"`);
  }
  checkValue(key, value);
}
function checkValue(key, value) {
  if (value === null || value === "") return;
  if (value !== value.trim()) throw new IdentityPatchError("bad-value", `${key} must not start or end with a space`);
  if (key === "domain" && !DOMAIN_RE.test(value)) throw new IdentityPatchError("bad-value", 'domain must be lower-case letters, digits and "-" (at most 40)');
  if (key === "persona" && !LABEL_RE.test(value)) throw new IdentityPatchError("bad-value", "persona must be one line of at most 60 characters, without quotes, backslashes or backticks");
}
function splitLines(s) {
  const parts = s.split(/(\r\n|\n)/);
  const out2 = [];
  for (let i = 0; i < parts.length; i += 2) out2.push({ text: parts[i], eol: parts[i + 1] ?? "" });
  if (out2.length > 1 && out2[out2.length - 1].text === "" && out2[out2.length - 1].eol === "") out2.pop();
  return out2;
}
var joinLines = (ls) => ls.map((l) => l.text + l.eol).join("");
var RESERVED = /^(true|false|yes|no|on|off|null|~|y|n)$/i;
function yamlScalar(v, style) {
  const needsQuote = /^[-?:,[\]{}#&*!|>'"%@`\s]/.test(v) || /:\s|\s#|:$/.test(v) || RESERVED.test(v) || /^[-+]?(\d|\.\d)/.test(v);
  if (style === '"') return `"${v}"`;
  if (style === "'" || needsQuote) return `'${v.replace(/'/g, "''")}'`;
  return v;
}
function trailing(raw) {
  const v = raw.replace(/^\s+/, "");
  if (v[0] === "'" || v[0] === '"') {
    const q = v[0];
    for (let i = 1; i < v.length; i++) {
      if (q === "'" && v[i] === "'" && v[i + 1] === "'") {
        i++;
        continue;
      }
      if (q === '"' && v[i] === "\\") {
        i++;
        continue;
      }
      if (v[i] === q) return { style: q, rest: v.slice(i + 1) };
    }
    return { style: q, rest: "" };
  }
  const c = /\s#/.exec(v);
  return { style: "plain", rest: c ? v.slice(c.index) : "" };
}
function patchFrontmatter(text2, changes) {
  const entries = Object.entries(changes).filter(([, v]) => v !== void 0);
  for (const [k, v] of entries) checkIdentityValue(k, v);
  if (!entries.length) return text2;
  const bom = text2.startsWith("\uFEFF") ? "\uFEFF" : "";
  const body = text2.slice(bom.length);
  const ls = splitLines(body);
  const eol = body.includes("\r\n") ? "\r\n" : "\n";
  if (ls[0]?.text.trim() !== "---") {
    const sets = entries.filter(([, v]) => v);
    if (!sets.length) return text2;
    const block = ["---", ...sets.map(([k, v]) => `${k}: ${yamlScalar(v, "plain")}`), "---"].map((t) => t + eol).join("");
    return bom + block + body;
  }
  const close = ls.findIndex((l, i) => i > 0 && l.text.trim() === "---");
  if (close < 0) throw new IdentityPatchError("bad-file", 'the frontmatter has no closing "---" line');
  let end = close;
  for (const [key, value] of entries) {
    const at = ls.findIndex((l, i) => i > 0 && i < end && new RegExp(`^${key}:(\\s|$)`).test(l.text));
    if (at < 0) {
      if (!value) continue;
      ls.splice(end, 0, { text: `${key}: ${yamlScalar(value, "plain")}`, eol: ls[end - 1]?.eol || eol });
      end++;
      continue;
    }
    let last = at;
    while (last + 1 < end && /^\s+\S/.test(ls[last + 1].text)) last++;
    if (!value) {
      ls.splice(at, last - at + 1);
      end -= last - at + 1;
      continue;
    }
    const raw = ls[at].text.slice(key.length + 1);
    const block = last > at || /^\s*[>|]/.test(raw);
    const { style } = block ? { style: "plain" } : trailing(raw);
    const gap = /^\s*/.exec(raw)?.[0] || " ";
    ls.splice(at, last - at + 1, { text: `${key}:${gap}${yamlScalar(value, style)}`, eol: ls[last].eol });
    end -= last - at;
  }
  const out2 = bom + joinLines(ls);
  return out2 === text2 ? text2 : out2;
}
var NAME_LINE_RE = /^(\s*(?:[-*]\s+)?Your name is \*\*)([^*\r\n]{1,60})(\*\*)/;
function findNameLine(text2) {
  const ls = splitLines(text2.replace(/^\uFEFF/, ""));
  let from = 0;
  if (ls[0]?.text.trim() === "---") {
    const close = ls.findIndex((l, i) => i > 0 && l.text.trim() === "---");
    from = close < 0 ? ls.length : close + 1;
  }
  for (let i = from; i < ls.length; i++) {
    const m = NAME_LINE_RE.exec(ls[i].text);
    if (m) return { line: i + 1, name: m[2] };
  }
  return null;
}
function patchNameLine(text2, name) {
  if (!name) throw new IdentityPatchError("bad-value", "the name line needs a name");
  checkValue("persona", name);
  if (/\*/.test(name)) throw new IdentityPatchError("bad-value", 'the name line cannot hold "*"');
  const at = findNameLine(text2);
  if (!at) throw new IdentityPatchError("bad-file", 'the file has no "Your name is **\u2026**" line');
  const bom = text2.startsWith("\uFEFF") ? "\uFEFF" : "";
  const ls = splitLines(text2.slice(bom.length));
  const l = ls[at.line - 1];
  ls[at.line - 1] = { text: l.text.replace(NAME_LINE_RE, (_m, a, _b, c) => `${a}${name}${c}`), eol: l.eol };
  const out2 = bom + joinLines(ls);
  return out2 === text2 ? text2 : out2;
}
function unifiedDiff(path, before, after) {
  if (before === after) return "";
  const a = before.split(/\r?\n/);
  const b = after.split(/\r?\n/);
  let pre = 0;
  while (pre < a.length && pre < b.length && a[pre] === b[pre]) pre++;
  let suf = 0;
  while (suf < a.length - pre && suf < b.length - pre && a[a.length - 1 - suf] === b[b.length - 1 - suf]) suf++;
  const ctx = 2;
  const from = Math.max(0, pre - ctx);
  const aEnd = Math.min(a.length, a.length - suf + ctx);
  const bEnd = Math.min(b.length, b.length - suf + ctx);
  const head = `--- ${before ? `a/${path}` : "/dev/null"}
+++ b/${path}
@@ -${from + 1},${aEnd - from} +${from + 1},${bEnd - from} @@`;
  const out2 = [head];
  for (let i2 = from; i2 < pre; i2++) out2.push(` ${a[i2]}`);
  const ma = a.slice(pre, a.length - suf);
  const mb = b.slice(pre, b.length - suf);
  const L = ma.map(() => new Array(mb.length + 1).fill(0));
  L.push(new Array(mb.length + 1).fill(0));
  for (let i2 = ma.length - 1; i2 >= 0; i2--) for (let j2 = mb.length - 1; j2 >= 0; j2--) L[i2][j2] = ma[i2] === mb[j2] ? L[i2 + 1][j2 + 1] + 1 : Math.max(L[i2 + 1][j2], L[i2][j2 + 1]);
  let i = 0;
  let j = 0;
  while (i < ma.length || j < mb.length) {
    if (i < ma.length && j < mb.length && ma[i] === mb[j]) {
      out2.push(` ${ma[i++]}`);
      j++;
    } else if (i < ma.length && (j >= mb.length || L[i + 1][j] >= L[i][j + 1])) out2.push(`-${ma[i++]}`);
    else out2.push(`+${mb[j++]}`);
  }
  for (let i2 = a.length - suf; i2 < aEnd; i2++) out2.push(` ${a[i2]}`);
  return out2.join("\n") + "\n";
}

// ../../libs/athena-client/src/identity-write.mjs
var CONFIG_FILE = "athena.config.json";
var COMMIT_FIRST = "Commit first; Crafthall HQ does not back up your files.";
var WriteRefused = class extends Error {
  /** @param {'bad-request' | 'not-writable-key' | 'unknown-agent' | 'outside-repo' | 'dirty' | 'stale' | 'nothing'} code @param {string} message */
  constructor(code, message) {
    super(message);
    this.code = code;
    this.status = { "bad-request": 400, "not-writable-key": 422, "unknown-agent": 404, "outside-repo": 403, dirty: 409, stale: 409, nothing: 422 }[code];
  }
};
var sha256 = (text2) => createHash("sha256").update(text2, "utf8").digest("hex");
var sessionToken = () => randomBytes(32).toString("hex");
function repoTeamLabels(repo) {
  try {
    const t = JSON.parse(readFileSync3(join3(repo, CONFIG_FILE), "utf8"))?.teamLabels;
    if (!t || typeof t !== "object" || Array.isArray(t)) return {};
    return Object.fromEntries(Object.entries(t).filter(([, v]) => typeof v === "string"));
  } catch {
    return {};
  }
}
function safeTarget(repo, rel) {
  if (typeof rel !== "string" || !rel || isAbsolute2(rel) || rel.includes("\0")) throw new WriteRefused("outside-repo", `not a path inside the repo: ${rel}`);
  const root = realpathSync2(resolve2(repo));
  const target = resolve2(root, normalize(rel));
  if (!isInside(root, target) || target === root) throw new WriteRefused("outside-repo", `${rel} is outside the repo`);
  let parent;
  try {
    parent = realpathSync2(dirname(target));
  } catch {
    throw new WriteRefused("outside-repo", `the folder of ${rel} does not exist`);
  }
  if (!isInside(root, parent)) throw new WriteRefused("outside-repo", `${rel} leads outside the repo through a symlink`);
  if (existsSync3(target) || lstatExists(target)) {
    const st = lstatSync2(target);
    if (st.isSymbolicLink()) throw new WriteRefused("outside-repo", `${rel} is a symlink; Crafthall HQ writes only regular files`);
    if (!st.isFile()) throw new WriteRefused("outside-repo", `${rel} is not a regular file`);
  }
  return join3(parent, target.slice(target.lastIndexOf(sep3) + 1));
}
function lstatExists(p) {
  try {
    lstatSync2(p);
    return true;
  } catch {
    return false;
  }
}
function gitState(repo, rel) {
  if (gitIn(repo, "rev-parse", "--is-inside-work-tree") !== "true") return null;
  const s = gitIn(repo, "status", "--porcelain", "--", rel);
  if (s === null) return null;
  if (!s) return "";
  return s.startsWith("??") ? "is not committed yet" : "has uncommitted changes";
}
var AGENT_KEYS = /* @__PURE__ */ new Set(["id", "persona", "nameLine"]);
function readRequest(req) {
  if (!req || typeof req !== "object" || Array.isArray(req)) throw new WriteRefused("bad-request", "expected { agents }");
  for (const k of Object.keys(req)) if (k !== "agents" && k !== "hashes") throw new WriteRefused("not-writable-key", `Crafthall HQ can change only persona, not "${k}"`);
  const agents = req.agents ?? [];
  if (!Array.isArray(agents) || agents.length > 200) throw new WriteRefused("bad-request", "agents must be a list (at most 200)");
  for (const a of agents) {
    if (!a || typeof a !== "object" || typeof a.id !== "string") throw new WriteRefused("bad-request", "every agent needs an id");
    for (const k of Object.keys(a)) if (!AGENT_KEYS.has(k)) throw new WriteRefused("not-writable-key", `Crafthall HQ can change only the persona of an agent, not "${k}" (ids are never renamed)`);
    if (a.persona !== void 0 && a.persona !== null && typeof a.persona !== "string") throw new WriteRefused("bad-request", "persona must be a string or null");
    if (a.nameLine !== void 0 && typeof a.nameLine !== "boolean") throw new WriteRefused("bad-request", "nameLine must be true or false");
    if (a.nameLine && (typeof a.persona !== "string" || !a.persona)) throw new WriteRefused("bad-request", "nameLine needs a new persona: the line gets the same name");
  }
  return { agents };
}
function planIdentity(repo, req) {
  const { agents } = readRequest(req);
  const root = realpathSync2(resolve2(repo));
  const byFile = /* @__PURE__ */ new Map();
  if (agents.length) {
    const team = buildTeam(collectRepo(root, { warn: () => void 0, teamLabels: repoTeamLabels(root) }).snapshot);
    for (const a of agents) {
      const agent = team.agents.find((x) => x.id === a.id);
      if (!agent) throw new WriteRefused("unknown-agent", `no agent "${a.id}" in this repo`);
      const prev = byFile.get(agent.file) ?? {};
      byFile.set(agent.file, { ...prev, ...a.persona !== void 0 ? { persona: a.persona } : {}, ...a.nameLine ? { nameLine: true } : {} });
    }
  }
  const changes = [];
  const warnings = [];
  const add = (rel, kind, patch) => {
    const file = safeTarget(root, rel);
    const before = existsSync3(file) ? readFileSync3(file, "utf8") : "";
    let after;
    try {
      after = patch(before);
    } catch (e) {
      if (e instanceof IdentityPatchError) throw new WriteRefused(e.code === "not-writable-key" ? "not-writable-key" : "bad-request", `${rel}: ${e.message}`);
      throw e;
    }
    if (after === before) return;
    const state = gitState(root, rel);
    if (state === null) warnings.push(`${rel}: this folder is not a git repository, so nothing can restore the file. ${COMMIT_FIRST}`);
    else if (state && (existsSync3(file) || state !== "is not committed yet")) throw new WriteRefused("dirty", `${rel} ${state}. ${COMMIT_FIRST}`);
    changes.push({ path: rel, kind, hash: sha256(before), diff: unifiedDiff(rel, before, after), before, after });
  };
  for (const [rel, { nameLine, ...patch }] of byFile) add(rel, "agent", (text2) => {
    const next = patchFrontmatter(text2, patch);
    return nameLine ? patchNameLine(next, patch.persona) : next;
  });
  if (!changes.length) throw new WriteRefused("nothing", "nothing to change: the files already say this");
  return { changes, warnings: [...new Set(warnings)], claim: WRITE_CLAIM };
}
function applyIdentity(repo, req) {
  const hashes = req && req.hashes;
  if (!hashes || typeof hashes !== "object" || Array.isArray(hashes)) throw new WriteRefused("bad-request", "apply needs the hashes from the preview");
  const plan = planIdentity(repo, req);
  const paths = plan.changes.map((c) => c.path).sort();
  if (paths.join("\n") !== Object.keys(hashes).sort().join("\n")) throw new WriteRefused("stale", "the files changed since the preview \u2013 preview again");
  for (const c of plan.changes) if (hashes[c.path] !== c.hash) throw new WriteRefused("stale", `${c.path} changed since the preview \u2013 preview again`);
  const root = realpathSync2(resolve2(repo));
  for (const c of plan.changes) {
    const file = safeTarget(root, c.path);
    const mode = existsSync3(file) ? statSync3(file).mode : 420;
    const tmp = `${file}.athena-${randomBytes(4).toString("hex")}.tmp`;
    writeFileSync(tmp, c.after, { mode, flag: "wx" });
    renameSync(tmp, file);
  }
  return { written: paths };
}

// ../../libs/athena-client/src/capabilities.mjs
var ALL = Object.freeze({ ruleTiers: Object.freeze(
  /** @type {Tier[]} */
  ["free", "pro"]
), gapCheck: true, bench: true });
var TIER_CAPABILITIES = Object.freeze({ free: ALL, pro: ALL });
function capabilitiesOf(tier = "free") {
  return tier === "pro" ? TIER_CAPABILITIES.pro : TIER_CAPABILITIES.free;
}
var DISABLED_RULES = Object.freeze(["overlapping-roles", "vague-trigger"]);
var DISABLED_REASON = "off in this release (low precision in testing)";

// ../../libs/athena-client/src/verdict.mjs
var TOP_HINTS = 5;
var CATEGORY_RANK = { "Conflicting directives": 1, "Cross-team conflict": 2, "Broken handoff": 2, Boundaries: 2, Verification: 2.5, "Overlapping roles": 3 };
var TEAM_CATEGORIES = /* @__PURE__ */ new Set(["Cross-team conflict", "Overlapping roles", "Broken handoff"]);
var plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
function counts(quality) {
  const s = quality.summary.bySeverity;
  return { n: s.high + s.medium, low: s.low };
}
var OFFLINE_PARTIAL = "checked on this machine, nothing sent";
function verdictLine(quality, agents, { offline = false } = {}) {
  const { n, low } = counts(quality);
  const tail = offline ? ` (${low ? `${plural(low, "minor note")}; ` : ""}${OFFLINE_PARTIAL})` : low ? ` (${plural(low, "minor note")})` : "";
  return n === 0 ? `OK \u2013 no conflicts or broken handoffs found in ${plural(agents, "agent")}${tail}` : `${n} ${n === 1 ? "thing" : "things"} to improve${tail}`;
}
function listHeading(quality, shown, hints = shown) {
  const { n, low } = counts(quality);
  const total = quality.summary.findings;
  const locked = (isLow) => quality.findings.filter((f) => f.locked && f.severity === "low" === isLow).length;
  const lk = (k) => k ? ` (${k} locked)` : "";
  const improve = `${n} ${n === 1 ? "thing" : "things"} to improve${lk(locked(false))}`;
  const notes = low ? ` + ${plural(low, "minor note")}${lk(locked(true))} = ${total}` : "";
  const grouped = hints < shown ? ` in ${plural(hints, "hint")}` : "";
  return `Issues: ${improve}${notes} \xB7 shown below: ${shown >= total ? `all ${total}` : `top ${shown} of ${total}`}${grouped}`;
}
function groupHints(findings) {
  const groups = [];
  const byKey = /* @__PURE__ */ new Map();
  for (const f of findings) {
    if (f.locked) {
      groups.push({ lead: f, members: [f] });
      continue;
    }
    const key = `${f.rule}\0${f.severity}`;
    const g = byKey.get(key);
    if (g) g.members.push(f);
    else {
      const ng = { lead: f, members: [f] };
      byKey.set(key, ng);
      groups.push(ng);
    }
  }
  const rank = { high: 0, medium: 1, low: 2 };
  const sorted = groups.filter((g) => !g.lead.locked).sort((a, b) => (rank[a.lead.severity] ?? 3) - (rank[b.lead.severity] ?? 3));
  let next = 0;
  return groups.map((g) => g.lead.locked ? g : sorted[next++]);
}
var GROUP_LIST = 12;
function filesByType(paths) {
  const t = { agents: 0, skills: 0, claudeMd: 0, teamDocs: 0 };
  for (const p of paths) {
    if (/^\.claude\/agents\/[^/]+\.md$/.test(p)) t.agents++;
    else if (/^\.claude\/skills\/[^/]+\/SKILL\.md$/.test(p)) t.skills++;
    else if (p === "CLAUDE.md") t.claudeMd++;
    else t.teamDocs++;
  }
  return t;
}
function filesBreakdown(t) {
  return `${plural(t.agents, "agent file")}, ${plural(t.skills, "skill")}, ${t.claudeMd ? "CLAUDE.md" : "no CLAUDE.md"}, ${plural(t.teamDocs, "team doc")}`;
}
function hintLines(g, i, all = false) {
  const f = g.lead;
  const n = `${String(i + 1).padStart(2)}.`;
  if (f.locked) return [`${n} [${f.severity}] Pro hint (locked) \u2013 ${f.category}. A Pro key shows it.`];
  const at = f.evidence?.[0] ? ` \u2013 ${f.evidence[0].file}:${f.evidence[0].line}` : "";
  const k = g.members.length;
  const out2 = [`${n} [${f.severity}] ${f.title}${k > 1 ? ` (${k} findings)` : ""}${at}`];
  if (f.summary) out2.push(`    ${f.summary}`);
  if (k > 1) {
    const listed = all ? g.members : g.members.slice(0, GROUP_LIST);
    const who = (m) => m.agents?.length ? m.agents.join(" + ") : m.evidence?.[0]?.file ?? m.id;
    const where = (m) => m.evidence?.[0] ? ` (${m.evidence[0].file}:${m.evidence[0].line})` : "";
    const rest = k - listed.length;
    out2.push(`    ${k} findings: ${listed.map((m) => `${who(m)}${where(m)}`).join(" \xB7 ")}${rest ? ` \xB7 + ${rest} more (--all lists them)` : ""}`);
  }
  if (f.fix) out2.push(`    Fix: ${f.fix}`);
  return out2;
}
function ruleResults(rules, quality, { tier, agents }) {
  const visible2 = quality.findings.filter((f) => !f.locked);
  const lockedCategories = new Set(quality.findings.filter((f) => f.locked).map((f) => f.category));
  const rank = (r) => CATEGORY_RANK[r.category] ?? 4;
  return [...rules].sort((a, b) => rank(a) - rank(b)).map((r) => {
    const n = visible2.filter((f) => f.rule === r.id).length;
    const kind = n ? "found" : tier === "free" && r.tier === "pro" && lockedCategories.has(r.category) ? "locked" : agents < 2 && TEAM_CATEGORIES.has(r.category) ? "not-applicable" : "passed";
    return { rule: r, kind, n };
  });
}
function checkLines(rules, quality, { tier, agents }) {
  const results = ruleResults(rules, quality, { tier, agents });
  const width = Math.max(...results.map((x) => x.rule.title.length));
  return results.map(({ rule: r, kind, n }) => {
    const result = kind === "found" ? plural(n, "finding") : kind === "locked" ? `locked in the free tier (${r.category} hints found)` : kind === "not-applicable" ? "not applicable \u2013 needs \u2265 2 agents" : "passed";
    return `  ${r.title.padEnd(width)}  ${result}`;
  });
}
function formatVerdict({ result, scope, notChecked = [], rerun, all = false, compareCmd = "npm run athena:compare --", offline = false }) {
  const { quality, tier, rules = [] } = result;
  const q = quality.summary;
  const lines2 = [verdictLine(quality, scope.agents, { offline })];
  const groups = groupHints(quality.findings);
  const shown = all ? groups : groups.slice(0, TOP_HINTS);
  if (shown.length) {
    const covered = shown.reduce((sum, g) => sum + g.members.length, 0);
    lines2.push("", listHeading(quality, covered, shown.length));
    shown.forEach((g, i) => lines2.push(...hintLines(g, i, all)));
    const more = q.findings - covered;
    if (more > 0) lines2.push(`    \u2026 and ${more} more${all ? " (the engine returns at most 300)" : " \u2013 rerun with --all to list every hint"}.`);
  }
  const t = filesByType(scope.filesRead);
  lines2.push(
    "",
    "Scope",
    `  repo:   ${scope.repo}${scope.commit ? ` @ ${scope.commit}` : ""} \xB7 ${scope.date}`,
    `  team:   ${plural(scope.agents, "agent")} in ${plural(scope.teams, "team")}, ${plural(scope.skills, "skill")}`,
    `  files:  ${filesBreakdown(t)}`,
    offline ? `  engine: Crafthall HQ ${scope.athenaVersion}, rules ${result.rulesBuild} \u2013 ${scope.engine}: ${plural(q.findings, "issue")} \u2013 ${q.bySeverity.high} high, ${q.bySeverity.medium} medium, ${q.bySeverity.low} low; health ${q.healthScore}/100` : `  engine: Crafthall HQ ${scope.athenaVersion}, engine ${result.version} \u2013 ${scope.engine} (${tier}): ${plural(q.findings, "issue")} \u2013 ${q.bySeverity.high} high, ${q.bySeverity.medium} medium, ${q.bySeverity.low} low; health ${q.healthScore}/100${quality.locked ? `; ${quality.locked} Pro hints locked` : ""}`
  );
  lines2.push("", `Checks run (${plural(rules.length, "rule")})`, ...checkLines(rules, quality, { tier, agents: scope.agents }));
  lines2.push("", "Not checked");
  for (const n of notChecked) lines2.push(`  - ${n}`);
  const off = disabledLine(result);
  if (off) lines2.push(`  - ${off}`);
  if (tier === "free" && quality.locked) lines2.push(`  - ${quality.locked} Pro hints are counted but not shown (free tier).`);
  if (quality.truncated) lines2.push(`  - ${quality.truncated} findings over the engine's list limit are counted but not returned.`);
  lines2.push("  - Rules are heuristics: a pass is not a proof.");
  lines2.push("", "Next", `  rerun after a change:  ${rerun}`, `  before/after:          ${rerun} --save-check before.json   (then after.json; ${compareCmd} before.json after.json)`);
  return lines2;
}
function disabledLine(result) {
  const off = result?.disabledRules ?? [];
  if (!off.length) return null;
  return `${off.map((r) => r.title).join(", ")}: ${DISABLED_REASON}.`;
}

// ../../libs/athena-engine-rules/src/bench.ts
var ECC = (file) => ({ label: "affaan-m/ECC", url: `https://github.com/affaan-m/ECC/blob/4adeee6/agents/${file}.md`, licence: "MIT" });
var RO = ["Read", "Grep", "Glob"];
var RW = ["Read", "Write", "Edit", "Bash", "Grep", "Glob"];
var BENCH = [
  {
    id: "backend-engineer",
    name: "Backend & cloud engineer",
    role: "Designs and builds small serverless backends on AWS (Lambda, API Gateway, DynamoDB) with CloudFormation, budgets and alarms; owns deploy scripts and the service runbook.",
    capabilities: ["backend", "cloud", "architecture"],
    tools: RW,
    model: "inherit",
    source: { label: "Athena draft", url: "", licence: "own" },
    fit: "recommended",
    note: "ECC has no backend or cloud agent; this draft fills that gap for a team whose gap check flags backend, cloud and architecture."
  },
  { id: "security-reviewer", name: "Security reviewer", role: "Finds and fixes vulnerabilities in code that handles input, auth, API endpoints or secrets.", capabilities: ["security"], tools: [...RO, "Bash"], model: "sonnet", source: ECC("security-reviewer"), fit: "recommended", note: "Before a backend service goes public: API keys, rate limits, input limits, no secrets in logs." },
  { id: "architect", name: "Software architect", role: "System design, scalability and technical trade-offs for new features and large refactors.", capabilities: ["architecture"], tools: RO, model: "opus", source: ECC("architect"), fit: "candidate", note: "Read-only design reviews; a lead agent can cover small designs." },
  { id: "code-architect", name: "Code architect", role: "Implementation blueprints from existing codebase patterns: files, interfaces, data flow.", capabilities: ["architecture", "backend"], tools: [...RO, "Bash"], model: "sonnet", source: ECC("code-architect"), fit: "candidate", note: "Useful when a feature spans several libs (e.g. an engine split)." },
  { id: "typescript-reviewer", name: "TypeScript reviewer", role: "Type safety, async correctness, Node/web security and idioms in TS/JS changes.", capabilities: ["testing", "security"], tools: [...RO, "Bash"], model: "sonnet", source: ECC("typescript-reviewer"), fit: "recommended", note: "For a TypeScript codebase where nobody reviews code quality beyond a domain QA agent." },
  { id: "react-reviewer", name: "React reviewer", role: "Hook correctness, render performance, accessibility and React-specific security.", capabilities: ["frontend", "testing"], tools: [...RO, "Bash"], model: "sonnet", source: ECC("react-reviewer"), fit: "candidate", note: "Fits React 19 front ends and dashboards." },
  { id: "code-reviewer", name: "Code reviewer", role: "General review for quality, security and maintainability after every change.", capabilities: ["testing", "security"], tools: [...RO, "Bash"], model: "sonnet", source: ECC("code-reviewer"), fit: "candidate", note: "Overlaps the typescript-reviewer; pick one." },
  { id: "silent-failure-hunter", name: "Silent-failure hunter", role: "Swallowed errors, bad fallbacks and missing error propagation.", capabilities: ["testing"], tools: [...RO, "Bash"], model: "sonnet", source: ECC("silent-failure-hunter"), fit: "candidate", note: "Fits scripts that import data and small backend APIs." },
  { id: "tdd-guide", name: "TDD guide", role: "Write-tests-first discipline for features, fixes and refactors.", capabilities: ["testing"], tools: ["Read", "Write", "Edit", "Bash", "Grep"], model: "sonnet", source: ECC("tdd-guide"), fit: "candidate", note: "A calculation QA agent covers formula tests; this would cover the rest." },
  { id: "e2e-runner", name: "E2E runner", role: "Generates and runs end-to-end browser tests (Playwright).", capabilities: ["testing", "frontend"], tools: RW, model: "sonnet", source: ECC("e2e-runner"), fit: "candidate", note: "For a team whose smoke checks after deploys are manual." },
  { id: "performance-optimizer", name: "Performance optimizer", role: "Bottlenecks, bundle size and runtime performance.", capabilities: ["frontend"], tools: RW, model: "sonnet", source: ECC("performance-optimizer"), fit: "candidate", note: "The frontend developer owns the JS budgets; a second pair of eyes for Lighthouse fails." },
  { id: "build-error-resolver", name: "Build error resolver", role: "Fixes build and type errors with minimal diffs.", capabilities: ["frontend", "testing"], tools: RW, model: "sonnet", source: ECC("build-error-resolver"), fit: "candidate", note: "Cheap fixer for red CI." },
  { id: "refactor-cleaner", name: "Refactor cleaner", role: "Removes dead code and duplicates (knip, depcheck, ts-prune).", capabilities: ["testing"], tools: RW, model: "sonnet", source: ECC("refactor-cleaner"), fit: "candidate", note: "Monorepo hygiene." },
  { id: "database-reviewer", name: "Database reviewer", role: "PostgreSQL schema design, queries, migrations and security.", capabilities: ["backend"], tools: [...RO, "Bash"], model: "sonnet", source: ECC("database-reviewer"), fit: "not-relevant", note: "For a team that runs no database yet." },
  { id: "doc-updater", name: "Doc updater", role: "Keeps codemaps, READMEs and guides current.", capabilities: ["content"], tools: RW, model: "haiku", source: ECC("doc-updater"), fit: "candidate", note: "Agents remember files, not chats \u2013 docs drift is a real cost." },
  { id: "planner", name: "Planner", role: "Plans complex features and refactors step by step.", capabilities: ["strategy", "architecture"], tools: RO, model: "opus", source: ECC("planner"), fit: "not-relevant", note: "A lead agent that plans and delegates would overlap." },
  { id: "agent-evaluator", name: "Agent evaluator", role: "Grades agent output on accuracy, completeness, clarity, actionability and concision.", capabilities: ["agent-ops"], tools: [...RO, "Bash"], model: "sonnet", source: ECC("agent-evaluator"), fit: "recommended", note: "Fits Athena itself and a team's run log: scores every delegated run." },
  { id: "harness-optimizer", name: "Harness optimizer", role: "Improves agent-harness reliability and cost with eval-driven grading.", capabilities: ["agent-ops"], tools: ["Read", "Grep", "Glob", "Bash", "Edit"], model: "sonnet", source: ECC("harness-optimizer"), fit: "candidate", note: "For skills and agent files once Athena measures them." },
  { id: "a11y-architect", name: "Accessibility architect", role: "WCAG 2.2 for web and native UI and design systems.", capabilities: ["design", "frontend"], tools: ["Read", "Write", "Edit", "Grep", "Glob"], model: "sonnet", source: ECC("a11y-architect"), fit: "candidate", note: "A UI designer often owns accessibility in the design scorecard." },
  { id: "seo-specialist", name: "SEO specialist", role: "Technical SEO audits, on-page, structured data and Core Web Vitals.", capabilities: ["seo"], tools: [...RO, "WebSearch", "WebFetch"], model: "sonnet", source: ECC("seo-specialist"), fit: "not-relevant", note: "Same job as an SEO strategist agent." },
  { id: "marketing-agent", name: "Marketing agent", role: "Campaigns, positioning, landing pages, email sequences and social copy.", capabilities: ["marketing", "content"], tools: [...RO, "WebSearch", "WebFetch"], model: "sonnet", source: ECC("marketing-agent"), fit: "not-relevant", note: "Email sequences and campaigns conflict with a no-cold-outreach rule; landing-page copy belongs to a content writer." },
  { id: "opensource-sanitizer", name: "Open-source sanitizer", role: "Scans a fork for secrets, PII and internal references before release.", capabilities: ["security", "legal"], tools: [...RO, "Bash"], model: "sonnet", source: ECC("opensource-sanitizer"), fit: "candidate", note: "Before any public release of a package (licence notices)." },
  { id: "pr-test-analyzer", name: "PR test analyzer", role: "Reviews pull-request test coverage for behaviour, not lines.", capabilities: ["testing"], tools: [...RO, "Bash"], model: "sonnet", source: ECC("pr-test-analyzer"), fit: "candidate", note: "Fits a pull-request check before merge." },
  { id: "chief-of-staff", name: "Chief of staff", role: "Triages email and chat into tiers and drafts replies.", capabilities: ["support"], tools: RW, model: "sonnet", source: ECC("chief-of-staff"), fit: "candidate", note: "Could draft replies to inbound customer email; never sends." }
];

// ../../libs/athena-engine-rules/src/gaps.ts
var CAPABILITIES = [
  { id: "strategy", label: "Strategy and prioritisation", signals: ["strategy", "prioriti*", "roadmap", "backlog", "go / no-go", "go/no-go", "build or not"], tools: [] },
  { id: "market-research", label: "Market and keyword research", signals: ["market research", "keyword", "serp", "competitor", "competition", "niche", "demand"], tools: ["WebSearch", "WebFetch"] },
  { id: "validation", label: "Idea validation and experiments", signals: ["validation", "validate", "hypothes*", "experiment", "kill criteria", "pre-mortem"], tools: [] },
  { id: "content", label: "Writing and content", signals: ["copy", "copywriter", "content", "article", "faq", "guide", "blog", "methodology page"], tools: ["Write", "Edit"] },
  { id: "seo", label: "SEO", signals: ["seo", "schema.org", "meta tag", "sitemap", "core web vitals", "internal linking", "structured data"], tools: [] },
  { id: "frontend", label: "Frontend and UI build", signals: ["frontend", "front-end", "astro", "react", "ui component", "css", "tailwind", "web page", "landing page", "web app"], tools: ["Write", "Edit"], exclude: ["react to", "reacts to"] },
  { id: "design", label: "UI/UX design", signals: ["ui/ux", "design system", "design review", "brand", "visual design", "scorecard", "mockup"], tools: [] },
  { id: "backend", label: "Backend and APIs", signals: ["backend", "back-end", "api", "endpoint", "server", "serverless", "lambda", "database", "queue", "webhook", "rest api", "graphql", "microservice"], tools: ["Write", "Edit", "Bash"] },
  { id: "cloud", label: "Cloud infrastructure and DevOps", signals: ["aws", "cloud", "cloudformation", "terraform", "cdk", "infrastructure", "devops", "ci/cd", "monitoring", "alarm", "iam", "api gateway", "s3", "cloudfront", "route 53"], tools: ["Bash"] },
  { id: "architecture", label: "System architecture", signals: ["software architecture", "system architecture", "system design", "scalab*", "service design", "architect*"], tools: [], exclude: ["information architecture", "site architecture", "url architecture", "content architecture"] },
  { id: "security", label: "Security review", signals: ["security", "vulnerab*", "authentication", "authorization", "auth", "secret", "owasp", "penetration", "access control", "oauth", "sso", "api key", "licence key", "license key", "rate limit", "encryption"], tools: [] },
  { id: "testing", label: "Testing and QA", signals: ["test", "testing", "qa", "verification", "verify", "edge case", "regression", "e2e"], tools: ["Bash"], exclude: ["market test", "cheap test", "cheapest test", "desk test", "demand test", "validation test", "alignment test", "smoke test of the idea"] },
  { id: "monetization", label: "Monetization and pricing", signals: ["adsense", "affiliate", "monetiz*", "pricing", "rpm", "subscription", "revenue model"], tools: [] },
  { id: "payments", label: "Payments and billing integration", signals: ["paddle", "stripe", "checkout", "billing integration", "merchant of record", "invoice", "payment"], tools: ["Write", "Edit", "Bash"] },
  { id: "legal", label: "Legal and compliance", signals: ["legal", "gdpr", "privacy", "terms of service", "impressum", "imprint", "licence", "license", "compliance", "dpa", "disclaimer"], tools: [] },
  { id: "analytics", label: "Analytics and growth", signals: ["analytics", "search console", "ga4", "plausible", "traffic", "metric", "weekly report"], tools: [] },
  { id: "marketing", label: "Marketing and launch", signals: ["marketing", "campaign", "launch post", "positioning", "audience", "social media", "newsletter"], tools: [] },
  { id: "support", label: "Customer support", signals: ["customer support", "customer email", "support email", "help desk", "helpdesk", "reply to customer", "support ticket"], tools: [] },
  { id: "data", label: "Data and ML", signals: ["machine learning", "ml model", "model training", "embedding", "rag", "dataset", "data pipeline"], tools: ["Bash"] },
  { id: "agent-ops", label: "Agent evaluation and harness", signals: ["agent eval", "evaluate agent", "agent output", "agent harness", "prompt quality", "agent team", "subagent"], tools: [] }
];
var esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
var plural2 = (s) => /[^aeiou]y$/.test(s) ? `${esc(s.slice(0, -1))}(y|ies)` : /(s|x|z|ch|sh)$/.test(s) ? `${esc(s)}(es)?` : `${esc(s)}s?`;
var signalCache = /* @__PURE__ */ new Map();
var signalRe = (s) => {
  let re = signalCache.get(s);
  if (!re) {
    re = s.endsWith("*") ? new RegExp(`(^|[^a-z0-9])${esc(s.slice(0, -1))}`, "i") : new RegExp(`(^|[^a-z0-9])${plural2(s)}($|[^a-z0-9])`, "i");
    signalCache.set(s, re);
  }
  return re;
};
var excludeCache = /* @__PURE__ */ new Map();
var excludeRe = (x) => {
  let re = excludeCache.get(x);
  if (!re) {
    re = new RegExp(`(^|[^a-z0-9])${plural2(x)}(?=$|[^a-z0-9])`, "gi");
    excludeCache.set(x, re);
  }
  return re;
};
function strip(text2, cap) {
  let t = text2;
  for (const x of cap.exclude || []) t = t.replace(excludeRe(x), "$1 ");
  return t;
}
function matched(text2, cap) {
  const t = strip(text2, cap);
  return cap.signals.filter((s) => signalRe(s).test(t));
}
function count(text2, cap) {
  return matched(text2, cap).length;
}
var toolName = (t) => t.replace(/\(.*$/, "").trim();
function hasTools(a, cap) {
  if (!cap.tools.length) return true;
  const fm = a.frontmatter || {};
  if (!a.tools.length) {
    if ((fm.tools || "").trim()) return false;
    const denied = (fm.disallowedTools || "").split(/[,\s]+/).map(toolName);
    if (fm.readonly === "true") denied.push("Write", "Edit", "MultiEdit", "NotebookEdit");
    return cap.tools.some((t) => !denied.includes(t));
  }
  const granted = a.tools.map(toolName);
  return cap.tools.some((t) => granted.includes(t) || granted.includes("*"));
}
function agentScore(a, cap, body = "") {
  if (!hasTools(a, cap)) return 0;
  return count(a.description, cap) * 3 + count(a.responsibilities.join(" "), cap) * 2 + Math.min(count(body, cap), 2);
}
var OWNS = 4;
var list = (xs) => xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`;
var THIN = 2;
function coverage(snapshot) {
  const { agents, agentFiles } = buildTeam(snapshot);
  const bodies = new Map(agentFiles.map((f) => [f.path, f.text]));
  const shared = snapshot.files.filter((f) => !agentFiles.includes(f)).map((f) => f.text).join("\n");
  const caps = CAPABILITIES.map((cap) => {
    const coveredBy = agents.map((a) => ({ agent: a.id, score: agentScore(a, cap, bodies.get(a.file) || "") })).filter((x) => x.score >= THIN).sort((x, y) => y.score - x.score);
    const status = coveredBy.some((x) => x.score >= OWNS) ? "covered" : coveredBy.length ? "thin" : "missing";
    const relevant = coveredBy.length > 0 || count(shared, cap) >= 2;
    return { id: cap.id, label: cap.label, status, coveredBy, relevant };
  });
  return { agents, caps };
}
function benchFor(capId, teamIds) {
  return BENCH.filter((b) => b.capabilities.includes(capId) && b.fit !== "not-relevant" && !teamIds.has(b.id)).sort((a, b) => a.fit === b.fit ? 0 : a.fit === "recommended" ? -1 : 1);
}
function checkGaps(snapshot, tasks = [], cov = coverage(snapshot)) {
  const { agents, caps } = cov;
  const byCap = new Map(caps.map((c) => [c.id, c]));
  const persona = new Map(agents.map((a) => [a.id, a.persona || a.id]));
  const teamIds = new Set(agents.map((a) => a.id));
  const out2 = tasks.map((t) => t.trim()).filter(Boolean).slice(0, 10).map((task) => {
    const needs = CAPABILITIES.map((cap) => ({ cap, signals: matched(task, cap) })).filter((x) => x.signals.length).map(({ cap }) => {
      const c = byCap.get(cap.id);
      return { id: cap.id, label: cap.label, status: c.status, coveredBy: c.coveredBy.slice(0, 3).map((x) => x.agent) };
    });
    const missing = needs.filter((n) => n.status !== "covered").map((n) => n.id);
    const covered = needs.filter((n) => n.status === "covered");
    const who = [...new Set(covered.map((n) => persona.get(n.coveredBy[0])))];
    let verdict;
    if (!needs.length) verdict = "The task names no capability Athena knows; describe what has to be built, checked or decided.";
    else if (!missing.length) verdict = `The team can do this: ${who.join(", ")}.`;
    else
      verdict = `I am missing an agent for ${list(missing.map((m) => byCap.get(m).label))}.` + (who.length ? ` ${who.join(", ")} can cover the rest.` : "");
    return {
      task,
      needs,
      missing,
      verdict,
      suggestions: missing.map((m) => ({
        capability: m,
        bench: benchFor(m, teamIds).slice(0, 3).map((b) => b.id),
        draft: `Add an agent that owns ${byCap.get(m).label.toLowerCase()}: description with "Use when \u2026", the tools ${CAPABILITIES.find((c) => c.id === m).tools.join(", ") || "it needs"}, boundaries, and a handoff to the Lead.`
      }))
    };
  });
  return { capabilities: caps, tasks: out2 };
}
function benchFit(snapshot, cov = coverage(snapshot)) {
  const { agents, caps } = cov;
  const byCap = new Map(caps.map((c) => [c.id, c]));
  const teamIds = new Set(agents.map((a) => a.id));
  return BENCH.map((b) => {
    if (teamIds.has(b.id)) return { ...b, fills: [], overlaps: [b.id], verdict: b.fit === "not-relevant" ? "not-relevant" : "overlaps" };
    const fills = b.capabilities.filter((c) => byCap.get(c) && byCap.get(c).status !== "covered" && byCap.get(c).relevant);
    const overlaps = [...new Set(b.capabilities.flatMap((c) => byCap.get(c)?.status === "covered" ? byCap.get(c).coveredBy.filter((x) => x.score >= OWNS).map((x) => x.agent) : []))];
    const verdict = b.fit === "not-relevant" ? "not-relevant" : fills.length ? "fills-gap" : overlaps.length ? "overlaps" : "could-help";
    return { ...b, fills, overlaps, verdict };
  }).sort((x, y) => order2(x.verdict) - order2(y.verdict) || (x.fit === "recommended" ? -1 : 0) - (y.fit === "recommended" ? -1 : 0));
}
var order2 = (v) => ({ "fills-gap": 0, "could-help": 1, overlaps: 2, "not-relevant": 3 })[v];

// ../../libs/athena-engine-rules/src/free.ts
var FREE_RULES = [
  { id: "missing-field", title: "Missing definition field", category: "Definition error", tier: "free", description: "An agent file lacks name or description (required by Claude Code), or lacks a persona or tool limit that the rest of the team sets." },
  { id: "duplicate-identity", title: "Duplicate agent id or name", category: "Definition error", tier: "free", description: "Two agents share an id or a personal name, so delegation is ambiguous." },
  { id: "vague-trigger", title: "Unclear when to use the agent", category: "Definition error", tier: "free", description: 'The description does not say when to delegate to the agent ("Use when/for/after ...").' },
  { id: "broken-reference", title: "Broken file reference", category: "Definition error", tier: "free", description: "An agent or skill points to a repo path that does not exist." },
  { id: "persona-mismatch", title: "Wrong name for an agent", category: "Definition error", tier: "free", description: "A file calls an agent by a personal name different from its `persona:`." },
  { id: "tool-mismatch", title: "Tools do not match the job", category: "Definition error", tier: "free", description: "The agent is told to write files but has no Write or Edit tool." },
  { id: "invalid-frontmatter", title: "Broken frontmatter", category: "Definition error", tier: "free", description: "The frontmatter block of an agent file is not closed, or has a line that is not valid YAML, so Claude Code reads no fields from it." },
  { id: "unknown-tool", title: "Unknown tool in the tool list", category: "Definition error", tier: "free", description: "A `tools:` entry is not a Claude Code tool name and not an MCP tool; a near-miss of a known name is a typo." }
];
var TOOL_LIST_VERSION = "Claude Code 2.1";
var KNOWN_TOOLS = [
  "Agent",
  "AskUserQuestion",
  "Bash",
  "BashOutput",
  "CronCreate",
  "CronDelete",
  "CronList",
  "Edit",
  "EnterPlanMode",
  "EnterWorktree",
  "ExitPlanMode",
  "ExitWorktree",
  "Glob",
  "Grep",
  "KillShell",
  "LS",
  "ListMcpResourcesTool",
  "Monitor",
  "MultiEdit",
  "NotebookEdit",
  "NotebookRead",
  "PushNotification",
  "Read",
  "ReadMcpResourceTool",
  "RemoteTrigger",
  "SendMessage",
  "Skill",
  "SlashCommand",
  "Task",
  "TaskCreate",
  "TaskGet",
  "TaskList",
  "TaskOutput",
  "TaskStop",
  "TaskUpdate",
  "TodoWrite",
  "ToolSearch",
  "WebFetch",
  "WebSearch",
  "Write"
];
var ERROR = { kind: "error", confidence: "certain" };
function classifyFree(f) {
  switch (f.rule) {
    case "missing-field":
      return f.severity === "high" ? { ...ERROR, impact: "Claude Code cannot route work to an agent that has no name or description, so the agent is never used.", method: "Frontmatter fields checked against the Claude Code file format (name and description are required)." } : { kind: "improvement", impact: "The agent still works; the team is less consistent and harder to read.", method: "The file was compared with the fields the rest of the team sets (persona, tool limit)." };
    case "duplicate-identity":
      return f.id.startsWith("duplicate-identity:id-") ? { ...ERROR, impact: "A request for this agent can reach either file, so the work goes to the wrong agent or to both.", method: "All `name:` values compared; two files declare the same one." } : { kind: "risk", confidence: "high", impact: "People asking for one name by its personal name reach the wrong agent.", method: "All `persona:` values compared; two agents share one (a fact, but the harm depends on a naming convention)." };
    case "vague-trigger":
      return { kind: "improvement", impact: "The orchestrator picks agents by the description; without a trigger sentence it may not choose this one at the right time.", method: 'The description was searched for a "use when / for / after" trigger phrase.' };
    case "broken-reference":
      return { ...ERROR, impact: "An agent that cannot find the file it is told to read improvises instead of following the instructions.", method: "Each repo path in the file was checked against the repo file list." };
    case "persona-mismatch":
      return { ...ERROR, impact: "A reader asks for a person who does not exist, or the wrong agent.", method: "A personal name used next to an agent id was compared with that agent's `persona:`." };
    case "tool-mismatch":
      if (f.severity === "low")
        return { kind: "risk", confidence: "low", impact: "If the agent is meant to save the text it writes, it has no tool to do so; if it returns the text, nothing is wrong.", method: "The tool list has no Write or Edit (a fact); the line only asks for text such as a reply next to a repo path, so a file write is a guess from wording (#620)." };
      return { kind: "risk", confidence: "high", impact: "The agent is told to write a file it has no tool to write, so it stalls or reports a result it could not save.", method: "The tool list has no Write or Edit (a fact); that the file tells the agent to write is read from its wording." };
    case "invalid-frontmatter":
      return { ...ERROR, impact: "Claude Code reads no fields from this file, so the agent loses its name, description and tool limit.", method: "The frontmatter block was checked for a closing line and for lines that are not valid YAML." };
    case "unknown-tool":
      return f.id.includes(":typo-") ? { ...ERROR, impact: "Claude Code does not grant a tool it does not know, so the agent runs without the tool it was meant to have.", method: `Each \`tools:\` entry was compared with the Claude Code tool list (${TOOL_LIST_VERSION}); this name is one or two characters from a known tool.` } : { kind: "risk", confidence: "low", impact: "If the name is wrong, the agent runs without that tool; if it is a newer tool, nothing is wrong.", method: `Each \`tools:\` entry was compared with the Claude Code tool list (${TOOL_LIST_VERSION}); this name is in neither the list nor the MCP form.` };
    default:
      return void 0;
  }
}
var CONFIDENCE_ORDER = { certain: 0, high: 1, medium: 2, low: 3 };
function withKind(f, classify2) {
  const m = classify2(f) ?? { kind: "risk", confidence: "low", impact: "See the summary.", method: `Rule ${f.rule}.` };
  const out2 = { ...f, kind: m.kind, impact: m.impact, method: m.method, verify: { rule: f.rule, files: [...new Set(f.evidence.map((e) => e.file))] } };
  if (m.confidence) out2.confidence = m.confidence;
  return out2;
}
function contextOf(input) {
  const snapshot = { ...input, files: [...input.files].sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0) };
  const { agents, teams, agentFiles, byId, matchers } = buildTeam(snapshot);
  return { snapshot, agents, teams, byId, matchers, agentFiles };
}
function findingOf(rules, rule, key, severity, agents, summary, evidence, fix) {
  const r = rules.find((x) => x.id === rule);
  return { id: `${rule}:${key}`, rule, title: r.title, category: r.category, tier: r.tier, severity, agents, summary, evidence, fix };
}
var finding = (rule, key, severity, agents, summary, evidence, fix) => findingOf(FREE_RULES, rule, key, severity, agents, summary, evidence, fix);
function lineOf(text2, re) {
  const i = lines(text2).findIndex((l) => re.test(l));
  return i < 0 ? 1 : i + 1;
}
function freeFindings(c) {
  return [
    ...ruleMissingField(c),
    ...ruleDuplicateIdentity(c),
    ...ruleVagueTrigger(c),
    ...ruleBrokenReference(c),
    ...rulePersonaMismatch(c),
    ...ruleToolMismatch(c),
    ...ruleInvalidFrontmatter(c),
    ...ruleUnknownTool(c)
  ];
}
function summarize(c, teams, rawFindings, rules, rank = () => 4, classify2 = classifyFree, lead = () => false) {
  const findings = rawFindings.map((f) => withKind(f, classify2));
  const sevOrder = { high: 0, medium: 1, low: 2 };
  const group = (f) => f.kind === "error" || lead(f) ? 0 : f.kind === "risk" ? 1 : 2;
  const certainty = (f) => f.confidence ? CONFIDENCE_ORDER[f.confidence] : 4;
  findings.sort(
    (a, b) => group(a) - group(b) || sevOrder[a.severity] - sevOrder[b.severity] || certainty(a) - certainty(b) || rank(a.rule) - rank(b.rule) || a.rule.localeCompare(b.rule) || a.id.localeCompare(b.id)
  );
  const bySeverity2 = { high: 0, medium: 0, low: 0 };
  const byTier = { free: 0, pro: 0 };
  const byKind = { error: 0, risk: 0, improvement: 0 };
  for (const f of findings) {
    bySeverity2[f.severity]++;
    byTier[f.tier]++;
    byKind[f.kind]++;
  }
  const penalty = bySeverity2.high * 8 + bySeverity2.medium * 3 + bySeverity2.low;
  const raw = Math.max(0, Math.round(100 - penalty * 100 / (Math.max(c.agents.length, 1) * 10)));
  const healthScore = findings.length ? Math.min(99, raw) : 100;
  const counted = byKind.error + byKind.risk;
  return {
    agents: c.agents,
    teams,
    findings,
    rules,
    summary: {
      agents: c.agents.length,
      teams: teams.length,
      handoffs: c.agents.reduce((n, a) => n + new Set(a.handoffs.map((h) => h.to)).size, 0),
      findings: findings.length,
      bySeverity: bySeverity2,
      byTier,
      byKind,
      verdict: { ok: counted === 0, counted },
      healthScore
    }
  };
}
function ruleMissingField(c) {
  const out2 = [];
  const restricted = (a) => !!a.frontmatter.tools || !!a.frontmatter.disallowedTools || a.frontmatter.readonly === "true";
  const teamUsesPersona = c.agents.some((a) => a.persona);
  const teamRestrictsTools = c.agents.some(restricted);
  for (const a of c.agents) {
    const missing = [];
    if (!a.frontmatter.name) missing.push("name");
    if (!a.description) missing.push("description");
    if (!a.persona && teamUsesPersona) missing.push("persona");
    if (!restricted(a) && teamRestrictsTools) missing.push("tools");
    if (!missing.length) continue;
    const sev2 = missing.includes("name") || missing.includes("description") ? "high" : missing.includes("tools") ? "medium" : "low";
    if (!Object.keys(a.frontmatter).length) {
      const text2 = c.agentFiles.find((f) => f.path === a.file)?.text || "";
      out2.push(
        finding(
          "missing-field",
          a.id,
          "high",
          [a.id],
          `${a.id} has no frontmatter, so Claude Code does not load it as a subagent: nothing can delegate to it.`,
          [{ file: a.file, line: 1, quote: clip(lines(text2.replace(/^\uFEFF/, ""))[0] || "", 160) }],
          `Start the file with frontmatter: \`---\`, \`name: ${a.id}\`, \`description: Use when \u2026\`, \`---\`. If the file is a document, not an agent, move it out of \`.claude/agents/\` or give it an all-caps name (e.g. README.md).`
        )
      );
      continue;
    }
    out2.push(
      finding(
        "missing-field",
        a.id,
        sev2,
        [a.id],
        `${a.id} has no ${missing.join(", ")}.` + (missing.includes("tools") ? " Without `tools:` (or `disallowedTools:`) the agent inherits every tool, including writes." : "") + (missing.includes("persona") ? " Without a personal name the team is harder to talk about as people." : ""),
        [{ file: a.file, line: 1, quote: "---" }],
        `Add ${missing.map((m) => `\`${m}:\``).join(", ")} to the frontmatter.`
      )
    );
  }
  return out2;
}
function ruleDuplicateIdentity(c) {
  const out2 = [];
  const group = (key, label) => {
    const m = /* @__PURE__ */ new Map();
    for (const a of c.agents) {
      const k = key(a).toLowerCase();
      if (!k) continue;
      m.set(k, [...m.get(k) || [], a]);
    }
    for (const [k, list2] of m) {
      if (list2.length < 2) continue;
      out2.push(
        finding(
          "duplicate-identity",
          `${label}-${k}`,
          "high",
          list2.map((a) => a.id),
          `${list2.length} agents share the ${label} "${key(list2[0])}", so "ask ${key(list2[0])}" can reach either.`,
          list2.map((a) => ({ file: a.file, line: lineOf(c.agentFiles.find((f) => f.path === a.file).text, label === "id" ? /^name:/ : /^persona:|Your name is/), quote: `${label}: ${key(a)}` })),
          `Give each agent a unique ${label}.`
        )
      );
    }
  };
  group((a) => a.id, "id");
  group((a) => a.persona, "name");
  return out2;
}
var TRIGGER_RE = /\buse\b(?: it| this agent)?(?: as [^.]{1,60}?)? (?:when|for|after|before|to|whenever|proactively|at)\b|\bproactively\b/i;
var DISPATCH_VERB = String.raw`(?:invoked|dispatched|spawned|called|triggered|launched|delegated|started|run)(?: (?:automatically|only|directly|manually|explicitly))? (?:by|via|from)\b`;
var SLASH_COMMAND = String.raw`(?:^|[\s(` + "`'\"" + String.raw`])\/[a-z][\w:-]*(?![\w:/-]|\.\w)`;
var NAMED_AGENT = String.raw`\b(?!(?:the|a|an|any|this|that|each|every|one|another|other|some|no)\b)[\w-]+ (?:sub-?)?agent\b`;
var DISPATCH_RE = new RegExp(String.raw`\b${DISPATCH_VERB}[^.;\n]{0,60}?(?:${SLASH_COMMAND}|${NAMED_AGENT})`, "gi");
var SELF_DISPATCH_RE = new RegExp(
  String.raw`(?:^|[.!?;:]\s+|\b(?:this agent|it)\s+(?:is\s+|gets\s+)?)${DISPATCH_VERB}[^.;\n]{0,60}?(?:${SLASH_COMMAND}|\b(?:commands?|workflows?|hooks?|skills?|agents?|orchestrators?|lead|steps?|pipelines?)\b)`,
  "gi"
);
var COMMAND_DISPATCH_RE = new RegExp(String.raw`\b${DISPATCH_VERB}[^.;\n]{0,60}?${SLASH_COMMAND}`, "gi");
var NEGATED_BEFORE = /(?:\b(?:never|not|no longer|cannot)\b|n't\b)[^.;:!?\n]{0,30}$/i;
function claims(re, text2) {
  for (const m of text2.matchAll(re)) if (!NEGATED_BEFORE.test(text2.slice(Math.max(0, m.index - 40), m.index + (m[0].match(/^[.!?;:]\s+/)?.[0].length ?? 0)))) return true;
  return false;
}
function dispatchedByCommand(text2) {
  return claims(COMMAND_DISPATCH_RE, text2);
}
var TRIGGER_VERB_RE = /\b(?:(?:must|should) be used|invoke (?:this agent|it|me)|delegate (?:to (?:this agent|it|me)|here))(?: only)? (?:when|for|after|before|whenever|to|on|proactively)\b/i;
function hasTrigger(description) {
  return TRIGGER_RE.test(description) || claims(DISPATCH_RE, description) || claims(SELF_DISPATCH_RE, description) || TRIGGER_VERB_RE.test(description);
}
function ruleVagueTrigger(c) {
  return c.agents.filter((a) => a.description && !hasTrigger(a.description)).map(
    (a) => finding(
      "vague-trigger",
      a.id,
      "low",
      [a.id],
      `The description of ${a.persona || a.id} says what the agent is, not when to delegate to it. The orchestrator picks agents by this text.`,
      [{ file: a.file, line: lineOf(c.agentFiles.find((f) => f.path === a.file).text, /^description:/), quote: clip(a.description) }],
      'Add a trigger sentence, e.g. "Use when \u2026 / Use after \u2026 ".'
    )
  );
}
var PATH_RE = /`(\/?(?:docs|\.claude|apps|libs|scripts|\.github)\/[^`\s]+)`/g;
function pathExists(p, all, dirs) {
  return all.has(p) || dirs.has(p);
}
var NOT_YET_RE = /\buntil\b|\bnot yet\b|\b(does not|doesn't|do not|don't) exist|\bonce\b[^.]{0,60}\b(exists?|created|enabled|added)\b|\bparked\b|\b(generated|generates|produces|written by|created by|then read)\b/i;
var CLAUDE_CODE_SETTINGS = /* @__PURE__ */ new Set([".claude/settings.json", ".claude/settings.local.json"]);
var CLAUSE_WINDOW = 240;
var ABBREVIATION_RE = /\b(?:e\.g|i\.e|etc|vs|cf|approx)\.$/i;
function clauseAround(l, start, end) {
  const ends = (i) => l[i] === ";" || /[.!?]/.test(l[i]) && (i + 1 >= l.length || /\s/.test(l[i + 1])) && !ABBREVIATION_RE.test(l.slice(Math.max(0, i - 8), i + 1));
  let b = start;
  while (b > 0 && start - b < CLAUSE_WINDOW && !ends(b - 1)) b--;
  let e = end;
  while (e < l.length && e - end < CLAUSE_WINDOW && !ends(e)) e++;
  return { before: l.slice(b, start), after: l.slice(end, e) };
}
var STRONG_EXAMPLE_RE = /(?:\be\.g\.|\bfor (?:example|instance)|\bexamples?:|\blooks? like|\bnamed like|\bnames? such as)[\s(:]*$/i;
var EXAMPLE_MARKER_RE = /\be\.g\.|\bfor (?:example|instance)\b|\bexamples?:|\bsuch as\b/gi;
var INSTRUCTION_RE = new RegExp(
  String.raw`(?:^[\s\-*>#\d.)]*|[,(;:]\s*|\b(?:you|must|should|then|to|please|always|first|so|and)\s+|(?:e\.g\.|\bfor example|\bfor instance|\bsuch as)\s+)(?:read|follow|use|run|open|see|check|consult|edit|update|write to)\b`,
  "i"
);
function exampleBefore(before) {
  if (STRONG_EXAMPLE_RE.test(before)) return true;
  let last;
  for (const m of before.matchAll(EXAMPLE_MARKER_RE)) last = m;
  if (!last) return false;
  if (/^such as$/i.test(last[0])) return !INSTRUCTION_RE.test(before);
  return !INSTRUCTION_RE.test(before.slice(last.index + last[0].length));
}
var LOADER_SUBJECT = String.raw`\b(?:sessions?|claude(?: code)?|cli|harness|hooks?|plugins?|ide|editor|runtime|sdk|ci|git|npm|node|shell)\b`;
var LOADER_VERB = String.raw`\b(?:loads|reads|picks up|discovers|looks for|scans|sources|imports|auto-?loads|honou?rs|respects|merges|(?:would|will|may|can|could) (?:load|read|pick up|discover|source))\b`;
var LOADER_RE = new RegExp(`${LOADER_SUBJECT}[^\`]{0,60}?${LOADER_VERB}`, "gi");
var LOADER_GAP = 30;
var LOADER_BREAK_RE = /[,;:]|\b(?:so|then|and|but)\b/i;
var LOADED_AFTER_RE = new RegExp(
  String.raw`^\W{0,3}\s*(?:is|are|gets?)\s+(?:\w+ly\s+)?(?:auto-?)?(?:loaded|picked up|sourced|discovered|imported|read by (?:the |a |each )?${LOADER_SUBJECT.slice(2, -2)})\b`,
  "i"
);
function loadedBefore(before) {
  let last;
  for (const m of before.matchAll(LOADER_RE)) last = m;
  if (!last) return false;
  const gap = before.slice(last.index + last[0].length);
  return gap.length <= LOADER_GAP && !LOADER_BREAK_RE.test(gap) && !INSTRUCTION_RE.test(gap);
}
function isInstructionReference(l, start, end) {
  const { before, after } = clauseAround(l, start, end);
  return !exampleBefore(before) && !loadedBefore(before) && !LOADED_AFTER_RE.test(after);
}
function ruleBrokenReference(c) {
  const all = new Set(c.snapshot.allPaths);
  const dirs = /* @__PURE__ */ new Set();
  for (const p of c.snapshot.allPaths) {
    const parts = p.split("/");
    for (let i = 1; i < parts.length; i++) dirs.add(parts.slice(0, i).join("/"));
  }
  const out2 = [];
  const reported = /* @__PURE__ */ new Set();
  const scanned = c.snapshot.files.filter((f) => /\.claude\/(agents|skills)\//.test(f.path));
  for (const f of scanned) {
    const owner = c.agents.find((a) => a.file === f.path);
    const dir = /\.claude\/skills\//.test(f.path) ? f.path.replace(/\/[^/]+$/, "") : "";
    lines(f.text).forEach((l, i) => {
      if (NOT_YET_RE.test(l)) return;
      for (const m of l.matchAll(PATH_RE)) {
        const raw = m[1];
        if (/[<>*{}$]|\.\.\.|…|YYYY|<id>/.test(raw)) continue;
        const p = raw.replace(/^\//, "").replace(/[#:].*$/, "").replace(/\/$/, "").replace(/[.,;)]+$/, "");
        if (!p || pathExists(p, all, dirs) || c.snapshot.exists?.(p)) continue;
        if (dir && !raw.startsWith("/") && (pathExists(`${dir}/${p}`, all, dirs) || c.snapshot.exists?.(`${dir}/${p}`))) continue;
        if (/\/\.[^/]+/.test(p) || CLAUDE_CODE_SETTINGS.has(p) || reported.has(`${f.path}|${p}`)) continue;
        if (!isInstructionReference(l, m.index, m.index + m[0].length)) continue;
        reported.add(`${f.path}|${p}`);
        out2.push(
          finding(
            "broken-reference",
            `${f.path}:${i + 1}:${p}`,
            "medium",
            owner ? [owner.id] : [],
            `${owner ? owner.persona || owner.id : f.path} is pointed to \`${p}\`, which does not exist in the repo.`,
            [{ file: f.path, line: i + 1, quote: clip(clean(l)) }],
            "Fix the path or remove the reference; an agent that cannot find its instructions improvises."
          )
        );
      }
    });
  }
  return out2;
}
function rulePersonaMismatch(c) {
  const out2 = [];
  const seen = /* @__PURE__ */ new Set();
  const personas = new Set(c.agents.map((a) => a.persona).filter(Boolean));
  const patterns = [
    // **Name** (`id`)  or  Name (`id`) – a plain word only counts when it is another agent's name (see below)
    { re: /(\*\*)?\b([A-Z][a-z]{2,})(?:\*\*)?\s*\(`([a-z0-9-]+)`/g, name: 2, id: 3, bold: 1 },
    // `id` **Name**
    { re: /`([a-z0-9-]+)`\s+\*\*([A-Z][a-z]{2,})\*\*/g, name: 2, id: 1 },
    // | `id` | Name |
    { re: /\|\s*`([a-z0-9-]+)`\s*\|\s*([A-Z][a-z]{2,})\s*\|/g, name: 2, id: 1 }
  ];
  for (const f of c.snapshot.files) {
    lines(f.text).forEach((l, i) => {
      for (const p of patterns) {
        for (const m of l.matchAll(p.re)) {
          const a = c.byId.get(m[p.id]);
          const name = m[p.name];
          if (!a || !a.persona || name === a.persona) continue;
          if (a.id.includes(name.toLowerCase())) continue;
          const isBold = p.bold === void 0 ? true : !!m[p.bold];
          if (!isBold && !personas.has(name)) continue;
          const key = `${f.path}:${i + 1}:${a.id}`;
          if (seen.has(key)) continue;
          seen.add(key);
          out2.push(
            finding(
              "persona-mismatch",
              key,
              "high",
              [a.id],
              `${f.path} calls \`${a.id}\` "${name}", but the agent's name is ${a.persona}. A reader asks for someone who does not exist.`,
              [
                { file: f.path, line: i + 1, quote: clip(clean(l)) },
                { file: a.file, line: lineOf(c.agentFiles.find((x) => x.path === a.file).text, /^persona:/), quote: `persona: ${a.persona}` }
              ],
              `Replace "${name}" with "${a.persona}".`
            )
          );
        }
      }
    });
  }
  return out2;
}
var WRITE_TO_PATH = /(?<![\w`/-])(write|save|create|update|edit)s?(?![\w-])([^.]{0,60})`(docs|apps|libs|\.claude)\//i;
var REPORT_IN_DOCS = /\breport in `docs\//i;
var TEXT_OBJECT = /^\s+(?:(?:the|a|an|each|every|your|its|this|that|one)\s+)?(?:\w+\s+)?(?:repl(?:y|ies)|messages?|answers?|responses?|emails?|comments?|text)\b/i;
var RETURNS_TEXT = /\b(hand-?off|return(?:s|ed)?\s+(?:the|it|them|your|a|an))\b/i;
function ruleToolMismatch(c) {
  const out2 = [];
  for (const a of c.agents) {
    if (!a.tools.length || a.tools.includes("*")) continue;
    if (a.tools.some((t) => /^(Write|Edit|MultiEdit|NotebookEdit)$/.test(t))) continue;
    const f = c.agentFiles.find((x) => x.path === a.file);
    const ls = lines(f.text);
    const i = ls.findIndex((l) => WRITE_TO_PATH.test(l) || REPORT_IN_DOCS.test(l));
    if (i < 0) continue;
    const m = WRITE_TO_PATH.exec(ls[i]);
    const obj = m?.[2] ?? "";
    const pathIsTarget = obj.trim() === "" || /\b(to|into)\s*$/i.test(obj);
    const pathIsPlace = /\b(in|at|under|inside)\s*$/i.test(obj);
    const textOnly = !REPORT_IN_DOCS.test(ls[i]) && !!m && !pathIsTarget && (TEXT_OBJECT.test(obj) || RETURNS_TEXT.test(ls[i]) && !pathIsPlace);
    out2.push(
      finding(
        "tool-mismatch",
        a.id,
        textOnly ? "low" : "medium",
        [a.id],
        textOnly ? `${a.persona || a.id} is told to write text next to a repo path, but its tools (${a.tools.join(", ")}) have no Write or Edit. If the text is returned in the handoff, nothing is wrong.` : `${a.persona || a.id} is told to write files, but its tools (${a.tools.join(", ")}) have no Write or Edit.`,
        [
          { file: a.file, line: i + 1, quote: clip(clean(ls[i])) },
          { file: a.file, line: lineOf(f.text, /^tools:/), quote: `tools: ${a.tools.join(", ")}` }
        ],
        'Add Write (and Edit if it updates files), or change the instruction to "return the text in your handoff".'
      )
    );
  }
  return out2;
}
function ruleInvalidFrontmatter(c) {
  const out2 = [];
  for (const f of c.agentFiles) {
    const a = c.agents.find((x) => x.file === f.path);
    const ls = lines(f.text.replace(/^\uFEFF/, ""));
    if (ls[0]?.trim() !== "---") continue;
    const { bodyStart } = parseFrontmatter(f.text);
    if (bodyStart === 0) {
      out2.push(
        finding(
          "invalid-frontmatter",
          `${f.path}:unclosed`,
          "high",
          a ? [a.id] : [],
          `${f.path} opens a frontmatter block with \`---\` but never closes it, so Claude Code reads none of its fields.`,
          [{ file: f.path, line: 1, quote: "---" }],
          "Add a line with only `---` after the last frontmatter field."
        )
      );
      continue;
    }
    for (let i = 1; i < bodyStart - 1; i++) {
      const l = ls[i];
      if (!l.trim() || /^\s/.test(l) || /^#/.test(l) || /^-\s/.test(l) || l.includes(":")) continue;
      out2.push(
        finding(
          "invalid-frontmatter",
          `${f.path}:${i + 1}`,
          "high",
          a ? [a.id] : [],
          `${f.path} line ${i + 1} is in the frontmatter but is not a \`key: value\` line, so the YAML is invalid.`,
          [{ file: f.path, line: i + 1, quote: clip(l) }],
          "Make it a `key: value` line, indent it under the previous key, or remove it."
        )
      );
    }
  }
  return out2;
}
function distance(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}
function typoOf(name) {
  const lower = name.toLowerCase();
  const max = name.length <= 4 ? 1 : 2;
  return KNOWN_TOOLS.find((k) => distance(lower, k.toLowerCase(), max) <= max);
}
function ruleUnknownTool(c) {
  const out2 = [];
  for (const a of c.agents) {
    const f = c.agentFiles.find((x) => x.path === a.file);
    const seen = /* @__PURE__ */ new Set();
    for (const raw of a.tools) {
      const name = raw.replace(/\(.*$/, "").trim();
      if (!name || name === "*" || name.startsWith("mcp__") || KNOWN_TOOLS.includes(name) || seen.has(name)) continue;
      seen.add(name);
      const near = typoOf(name);
      const line2 = lineOf(f.text, /^tools:/);
      out2.push(
        finding(
          "unknown-tool",
          `${a.id}:${near ? "typo" : "unlisted"}-${name}`,
          near ? "high" : "low",
          [a.id],
          near ? `${a.persona || a.id} lists the tool \`${name}\`, which Claude Code does not have. It looks like \`${near}\`.` : `${a.persona || a.id} lists the tool \`${name}\`, which is not in the ${TOOL_LIST_VERSION} tool list and is not an MCP tool. It may be a newer tool.`,
          [{ file: a.file, line: line2, quote: clip(`tools: ${a.tools.join(", ")}`) }],
          near ? `Replace \`${name}\` with \`${near}\`.` : `Check the spelling of \`${name}\` against the Claude Code tool list, or ignore this if it is a tool added after ${TOOL_LIST_VERSION}.`
        )
      );
    }
  }
  return out2;
}

// ../../libs/athena-engine-rules/src/quality.ts
var RULES = [
  ...FREE_RULES,
  { id: "conflicting-directive", title: "Conflicting directive", category: "Conflicting directives", tier: "pro", description: "Two files give opposite instructions on the same policy." },
  { id: "cross-team-boundary", title: "Cross-team boundary unclear", category: "Cross-team conflict", tier: "pro", description: "Files disagree on which agents one team may borrow from another, and for what." },
  { id: "overlapping-roles", title: "Overlapping responsibilities", category: "Overlapping roles", tier: "pro", description: "Two agents describe largely the same job." },
  { id: "one-way-handoff", title: "One-way handoff", category: "Broken handoff", tier: "pro", description: "An agent hands work to another agent whose file never mentions it, so the receiver has no contract for that input." },
  { id: "orphan-agent", title: "Nobody delegates to this agent", category: "Broken handoff", tier: "pro", description: "No other agent, skill or team document names the agent." },
  { id: "missing-boundaries", title: "No boundaries defined", category: "Boundaries", tier: "pro", description: "The agent file never says what the agent must not do." },
  // Verification practices (#375; Claude Code team, claude.dev 2026-11-16; docs/testing.md): each fires only on a line
  // or an agent that shows the problem, never on a missing phrase in an otherwise good team.
  { id: "missing-verification", title: "Code changes are never verified", category: "Verification", tier: "pro", description: "An agent that writes code names no test, check or review step and hands its work to no agent that tests or reviews it." },
  { id: "unbounded-retry", title: "Retry loop without a limit", category: "Verification", tier: "pro", description: "An agent is told to keep trying until checks pass, with no limit on rounds and no point where it hands back or escalates." },
  { id: "flaky-test-loophole", title: "Failing tests may be skipped or retried", category: "Verification", tier: "pro", description: "A file allows skipping, disabling, retrying or sleeping around failing tests instead of fixing the cause." }
];
function checkQuality(input, options = {}) {
  const ctx = contextOf(input);
  const conflicts = ruleConflictingDirective(ctx);
  const conflictPairs = new Set(conflicts.filter((f) => f.agents.length === 2).map((f) => [...f.agents].sort().join("+")));
  const findings = [
    // The definition rules (free.ts) first, then the team-level rules below (tier 'pro' – a label for a future Pro, ADR-0006).
    ...freeFindings(ctx),
    ...conflicts,
    ...ruleCrossTeamBoundary(ctx),
    // Two agents that contradict each other share the subject words by definition; the contradiction is the specific,
    // actionable finding, so the same pair is not reported again as an overlap (#349).
    ...ruleOverlappingRoles(ctx).filter((f) => !conflictPairs.has([...f.agents].sort().join("+"))),
    ...ruleOneWayHandoff(ctx),
    ...ruleOrphanAgent(ctx),
    ...ruleMissingBoundaries(ctx),
    ...ruleMissingVerification(ctx),
    ...ruleUnboundedRetry(ctx),
    ...ruleFlakyTestLoophole(ctx)
  ];
  const allowed = options.tiers ? new Set(options.tiers) : void 0;
  const off = new Set(options.exclude ?? []);
  const runs = (tier, id) => (!allowed || allowed.has(tier)) && !off.has(id);
  const rules = allowed || off.size ? RULES.filter((r) => runs(r.tier, r.id)) : RULES;
  const kept = allowed || off.size ? findings.filter((f) => runs(f.tier, f.rule)) : findings;
  return summarize(ctx, ctx.teams, kept, rules, rankOf, classify, (f) => f.rule === "conflicting-directive");
}
function classifyPro(f) {
  switch (f.rule) {
    case "conflicting-directive":
      return { kind: "risk", confidence: "high", impact: "An agent that follows its own file breaks the team rule, or two agents act on opposite instructions.", method: "Lines of every file were classified as allowing or forbidding a known policy; both sides appear (read from wording)." };
    case "cross-team-boundary":
      return { kind: "risk", confidence: "medium", impact: "Nobody can tell which agents one team may borrow from another, so a build may stall or go to the wrong team.", method: "Wording about borrowing agents across teams was compared between files (read from wording)." };
    case "one-way-handoff":
      return { kind: "risk", confidence: "medium", impact: "The receiving agent has no contract for what arrives or what to return, so the handoff drops or distorts the work.", method: "A handoff verb naming another agent was found, and the receiver's file never names the sender (read from wording)." };
    case "orphan-agent":
      return { kind: "risk", confidence: "low", impact: "Work reaches the agent only by the orchestrator's guess from its description; it may sit unused.", method: "No other agent, skill or team document names it (a fact); that this is a problem is a judgement." };
    case "overlapping-roles":
      return f.severity === "medium" ? { kind: "risk", confidence: "medium", impact: "Both agents may do the same task, or each may assume the other did it.", method: "One duty line of each agent names the same task (4+ shared task words, generic run/report wording left out), or the two files are near-copies; no stated split by language, workflow step or delegation (a heuristic)." } : { kind: "improvement", impact: "Some shared wording; the agents may still have clear separate jobs.", method: "The two files share most of their terms (near-copies) but no single duty line names the same task (a weak heuristic)." };
    case "missing-boundaries":
      return { kind: "improvement", impact: "The agent has no written limit, so it may take on work that belongs to someone else.", method: 'The file was searched for limit wording ("never", "do not", "out of scope").' };
    case "missing-verification":
      return { kind: "risk", confidence: "low", impact: "Broken changes reach the user unchecked, because nothing in the file or the handoff tests or reviews them.", method: "An agent that can write code was searched for any test, check or review step, or a handoff to an agent that does that (read from wording)." };
    case "unbounded-retry":
      return { kind: "risk", confidence: "medium", impact: "An agent stuck on a wrong approach loops, or weakens the check to get green.", method: 'A "keep going until the checks pass" line was found with no round limit or hand-back anywhere in the file or CLAUDE.md (read from wording).' };
    case "flaky-test-loophole":
      return { kind: "risk", confidence: "medium", impact: "The suite can be green while the feature is broken, because failing tests may be skipped or retried.", method: "A line allowing skip, disable, retry or sleep around failing tests was found, without a negation (read from wording)." };
    default:
      return void 0;
  }
}
var classify = (f) => classifyFree(f) ?? classifyPro(f);
var RULE_RANK = {
  "conflicting-directive": 1,
  "cross-team-boundary": 2,
  "one-way-handoff": 2,
  "missing-boundaries": 2,
  "orphan-agent": 2,
  // Verification sits between boundaries and overlaps: it decides whether broken work reaches the user (#375).
  "missing-verification": 2.5,
  "unbounded-retry": 2.5,
  "flaky-test-loophole": 2.5,
  "overlapping-roles": 3
};
var rankOf = (rule) => RULE_RANK[rule] ?? 4;
var finding2 = (rule, key, severity, agents, summary, evidence, fix) => findingOf(RULES, rule, key, severity, agents, summary, evidence, fix);
var POLICIES = [
  {
    id: "outreach",
    label: "Outreach",
    topic: /\boutreach\b|\bcold e-?mail/i,
    forbid: /\b(no|never|not|without|ban(ned)?|forbid(den)?)\b[^.]{0,40}\b(outreach|cold e-?mail)|outreach of any kind|\bno outreach\b/i,
    allow: /\boutreach (to|campaign)|\b(do|run|send) (cold )?(outreach|e-?mails?)|\boutreach is allowed|\boutreach ok\b/i,
    allowLabel: "recommends outreach",
    forbidLabel: "forbids outreach"
  },
  {
    id: "owner-language",
    label: "Language used with the owner",
    topic: /\b(owner|lead)\b[^.]{0,60}\b(polish|english)\b|\b(polish|english)\b[^.]{0,40}\bowner\b/i,
    forbid: /\b(owner|lead)\b[^.]{0,60}\bin english\b/i,
    allow: /\b(owner|lead)\b[^.]{0,60}\bin polish\b/i,
    // History ("earlier reports were in Polish") is not a directive.
    ignore: /\b(earlier|previously|used to|were)\b[^.]{0,30}\bin polish\b/i,
    allowLabel: "says Polish",
    forbidLabel: "says English"
  }
];
function ruleConflictingDirective(c) {
  const out2 = [];
  for (const p of POLICIES) {
    const allow = [];
    const forbid = [];
    for (const f of c.snapshot.files) {
      lines(f.text).forEach((raw, i) => {
        const l = normalizeNegations(raw);
        if (!p.topic.test(l)) return;
        if (p.ignore && p.ignore.test(l)) return;
        const ev = { file: f.path, line: i + 1, quote: clipAround(clean(raw), p.topic) };
        if (p.forbid.test(l)) forbid.push(ev);
        else if (p.allow.test(l)) allow.push(ev);
      });
    }
    if (!allow.length || !forbid.length) continue;
    const involved = [...new Set([...allow, ...forbid].map((e) => c.agents.find((a) => a.file === e.file)?.id).filter((x) => !!x))];
    const allowFiles = [...new Set(allow.map((e) => e.file))];
    out2.push(
      finding2(
        "conflicting-directive",
        p.id,
        "high",
        involved,
        `${p.label}: ${allowFiles.join(", ")} ${p.allowLabel}, while ${[...new Set(forbid.map((e) => e.file))].slice(0, 3).join(", ")} ${p.forbidLabel}. An agent following its own file breaks the team rule.`,
        [...allow, ...forbid.slice(0, 3)],
        "Decide which rule holds, fix the outlier file, and keep the rule in one place that agent files link to."
      )
    );
  }
  return [...out2, ...genericContradictions(c, out2)];
}
var NEGATION = /\b(never|do not|don't|does not|must not|mustn't|should not|shouldn't|shall not|may not|will not|cannot|can't|no longer|avoid|nobody|no one|no-one)\b/i;
function normalizeNegations(s) {
  return s.replace(/(\w)[’‘ʼ´](t\b)/gi, "$1'$2").replace(/\bwon't\b/gi, "will not").replace(/\bshan't\b/gi, "shall not").replace(/\bcan't\b/gi, "cannot").replace(/\b(\w+)n't\b/gi, "$1 not");
}
var FORBIDS = /\b(not|forbidden|prohibited|banned|disallowed|off-limits)\b/i;
var CONDITIONAL = /\b(yourself|themselves|without|unless|until|except|before|after|only|instead|approval|approved|if|when|while|outside|unrelated|else)\b/i;
var UNIVERSAL = /\b(always|every|each|all|must)\b/i;
var DIRECTIVE_STOP = new Set(
  "always never not dont does must mustnt should shouldnt shall may cannot cant longer avoid every each all any the and for with into from that this your their them its are was were will can also only just then than our you they some more most very please a an to of on in at by or be it is as do".split(" ")
);
function actionTerms(s) {
  return [
    ...new Set(
      s.toLowerCase().replace(/[`*_]/g, " ").split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !DIRECTIVE_STOP.has(w)).map((w) => w.replace(/(ies)$/, "y").replace(/(sh|ch|ss|x|z)es$/, "$1").replace(/([^s])s$/, "$1"))
    )
  ];
}
var GROUP_NOUNS = [
  [/^(developers?|devs?|programmers?|coders?)$/, /\b(develop\w*|dev|programmer|coder)\b|\bsoftware engineer/],
  [/^engineers?$/, /\b(engineer\w*|develop\w*|dev)\b/],
  [/^reviewers?$/, /\breview\w*/],
  [/^(testers?|qa)$/, /\b(qa|test\w*|quality)\b/],
  [/^(writers?|authors?)$/, /\b(writ\w*|author|editor|copywriter)\b/],
  [/^designers?$/, /\bdesign\w*/]
];
var ROLE_NOUN = /^(scientist|analyst|architect|manager|lead|specialist|researcher|operator|admin|translator|editor|planner|strategist|owner|maintainer|auditor|consultant|coordinator|marketer)s?$/;
var KNOWN_QUALIFIER = /^(frontend|backend|fullstack|qa|mobile|web|api|ios|android|data|security|devops|platform|infra|infrastructure|ml|database|db|ui|ux|content|docs|release|code|product|software|cloud|server|client|game|senior|junior|test|seo|growth|legal|support|sales)$/;
var GENERIC_NOUN = /^(agents?|subagents?|team|teams|members?|people|staff|bots?|assistants?|roles?)$/;
var GROUP_DETERMINER = /^(the|a|an|all|every|each|any|our|your|other)$/;
var TRAILING_MODAL = /\s+(must|should|shall|may|will|can|could|would|do|does|are|is)$/i;
function roleText(a, f) {
  const ROLE_END = /\s+(?:that|who|which|with|for|to|of|in|on|at|from|and|working|supporting)\b.*$/i;
  const youAre = (f ? /\byou are\s+(?:[^,.\n]{1,40},\s*)?(?:the|a|an)\s+([^.\n,;(]{2,60})/i.exec(f.text)?.[1] ?? "" : "").replace(ROLE_END, "");
  const opener = /^(?:(?:a|an|the)\s+)?((?:[\w-]+\s+){0,3}?(?:developer|engineer|reviewer|tester|qa|writer|designer|manager|lead|architect|analyst|specialist|researcher)s?)\b/i.exec(a.description)?.[1] ?? "";
  const openerOk = !!opener && !/^(?:use|invoke|call|when|for|run|after|before|works?|helps?|supports?|assists?)\b/i.test(opener) && !ROLE_END.test(" " + opener.split(/\s+/).slice(0, -1).join(" ") + " x");
  return [a.id, a.frontmatter?.name ?? "", youAre, openerOk ? opener : ""].join(" ").toLowerCase().replace(/front[\s_-]?end/g, "frontend").replace(/back[\s_-]?end/g, "backend").replace(/[-_`*]/g, " ");
}
function subjectReader(c) {
  const names = /* @__PURE__ */ new Map();
  for (const a of c.agents) {
    names.set(a.id.toLowerCase(), a.id);
    if (a.persona) names.set(a.persona.toLowerCase(), a.id);
  }
  const files = new Map(c.snapshot.files.map((f) => [f.path, f]));
  const roles = c.agents.map((a) => ({ id: a.id, text: roleText(a, files.get(a.file)) }));
  const nameOf = (w) => names.get(w.replace(/[`*_]/g, "").toLowerCase());
  const groupOf = (words, order3) => {
    const ws = words.map((w) => w.toLowerCase().replace(/front-?end/, "frontend").replace(/back-?end/, "backend"));
    while (ws.length && GROUP_DETERMINER.test(ws[0])) ws.shift();
    if (!ws.length || ws.length > 3) return void 0;
    const noun = ws[ws.length - 1];
    const quals = ws.slice(0, -1);
    if (quals.some((q) => !/^[a-z][a-z0-9]*$/.test(q))) return void 0;
    if (order3 && quals.some((q) => !KNOWN_QUALIFIER.test(q))) return void 0;
    const known = GROUP_NOUNS.find(([re]) => re.test(noun))?.[1] ?? (ROLE_NOUN.test(noun) ? new RegExp(`\\b${noun.replace(/s$/, "")}`) : void 0);
    if (!known && !GENERIC_NOUN.test(noun)) return void 0;
    if (!known && !quals.length) return void 0;
    const qualRe = quals.map((q) => new RegExp(`\\b${q.replace(/s$/, "")}`));
    return roles.filter((r) => (!known || known.test(r.text)) && qualRe.every((re) => re.test(r.text))).map((r) => r.id);
  };
  const actors = (s) => s.group ?? (s.subject ? [s.subject] : void 0);
  const read = (lead, whole = false) => {
    const paren = /^(.*?)\s*\(([^()]*)\)\s*$/.exec(lead.replace(TRAILING_MODAL, "").trim());
    if (paren) {
      const base = read(paren[1], whole);
      const inner = paren[2].trim();
      const inc = /^(?:including|incl\.?|plus|as well as|and also|and)\s+(.+)$/i.exec(inner);
      const b = actors(base);
      const x = inc ? actors(read(inc[1], true)) : void 0;
      if (!b || !x) return base;
      return { group: [.../* @__PURE__ */ new Set([...b, ...x])] };
    }
    const t = lead.replace(/[`*_]/g, "").trim().replace(TRAILING_MODAL, "").trim();
    const first = /^\s*(?:the\s+)?([`*_]*[\w-]+[`*_]*)/i.exec(lead)?.[1];
    const list2 = t.split(/\s*(?:,|\band\b|&|\/)\s*/i).filter(Boolean);
    if (list2.length > 1 && (whole || list2.every((w) => !!nameOf(w)))) {
      const parts = list2.map((w) => nameOf(w) ? [nameOf(w)] : groupOf(w.split(/\s+/), false));
      if (parts.every((x) => !!x)) return { group: [...new Set(parts.flat())] };
    }
    if (whole) {
      const id2 = list2.length === 1 ? nameOf(t.replace(/^the\s+/i, "")) : void 0;
      if (id2) return { subject: id2 };
      const g = groupOf(t.split(/\s+/).filter(Boolean), false);
      if (g) return { group: g };
      return first ? { subject: nameOf(first) } : {};
    }
    const id = first ? nameOf(first) : void 0;
    if (id) return { subject: id };
    const ws = t.split(/\s+/);
    for (let n = Math.min(4, ws.length - 1); n >= 1; n--) {
      const g = groupOf(ws.slice(0, n), true);
      if (g) return { group: g };
    }
    return {};
  };
  return read;
}
var CONTRADICTION_LIMITS = { comparisons: 2e6, hits: 5e3 };
var NEGATIVE_HEADING = /\b(not|never|don'?ts?|avoid|anti-?patterns?|forbidden|prohibited|out of scope|must not|limitations?|boundaries)\b/i;
function logicalLines(f) {
  const out2 = [];
  let cur = null;
  let fence = false;
  let negativeSection = false;
  lines(f.text).forEach((raw, i) => {
    if (/^\s*```/.test(raw)) {
      fence = !fence;
      cur = null;
      return;
    }
    if (fence) return;
    const heading = /^\s*#{1,6}\s+(.*)$/.exec(raw);
    if (heading) {
      negativeSection = NEGATIVE_HEADING.test(heading[1]);
      cur = null;
      return;
    }
    if (!raw.trim() || /^\s*(---|\|)/.test(raw) || /^[a-z]+:/i.test(raw.trim())) {
      cur = null;
      return;
    }
    const isItem = /^\s*(?:[-*+]|\d+[.)])\s+/.test(raw);
    if (cur && !isItem) {
      cur.starts.push({ offset: cur.text.length + 1, line: i + 1 });
      cur.text += " " + raw.trim();
      return;
    }
    cur = { text: raw, starts: [{ offset: 0, line: i + 1 }], negativeSection };
    out2.push(cur);
  });
  return out2;
}
function splitClauses(body) {
  const bits = body.split(/([.;,:!?]["'”’)\]]*\s|\s[–—-]\s|\(|\))/);
  const out2 = [];
  for (let i = 0; i < bits.length; i += 2) {
    const lead = bits[i] ?? "";
    const inner = bits[i + 2];
    const after = bits[i + 4];
    const words = lead.trim().split(/\s+/).filter(Boolean).length;
    if (bits[i + 1] === "(" && bits[i + 3] === ")" && after !== void 0 && words >= 1 && words <= 3 && inner !== void 0 && inner.length <= 60 && !NEGATION.test(normalizeNegations(inner)) && NEGATION.exec(normalizeNegations(after.trim()))?.index === 0) {
      out2.push(lead + "(" + inner + ")" + after);
      i += 4;
      continue;
    }
    out2.push(lead);
  }
  return out2;
}
function clausesOf(f, subjectOf) {
  const neg = [];
  const pos = [];
  for (const ll of logicalLines(f)) {
    const body = ll.text.replace(/\*\*|__|(?<![\w`])[*_]|[*_](?![\w`])/g, "").replace(/^\s*(?:[-*+]|\d+[.)])\s+/, "");
    const shift = ll.text.length - body.length;
    const lineAt = (offset) => {
      let line2 = ll.starts[0].line;
      for (const st of ll.starts) if (st.offset <= offset + shift) line2 = st.line;
      return line2;
    };
    let from = 0;
    splitClauses(body).forEach((part, idx) => {
      const at = body.indexOf(part, from);
      if (at >= 0) from = at + part.length;
      const text2 = part.trim().replace(/^["'“‘]+|["'”’]+$/g, "");
      if (text2.length < 8 || /\?$/.test(text2)) return;
      const line2 = lineAt(Math.max(at, 0));
      const norm = normalizeNegations(text2);
      const m = NEGATION.exec(norm);
      if (m) {
        if (CONDITIONAL.test(norm)) return;
        if (/^\s*(the|a|an)\b/i.test(norm.slice(m.index + m[0].length))) return;
        if (norm.slice(0, m.index).replace(/\([^()]*\)/g, " ").trim().split(/\s+/).filter(Boolean).length > 3) return;
        const terms2 = actionTerms(norm.slice(m.index + m[0].length));
        if (terms2.length >= 3 && terms2.length <= 6) neg.push({ file: f.path, line: line2, text: text2, terms: terms2, universal: true, ...subjectOf(norm.slice(0, m.index), true) });
        return;
      }
      if (ll.negativeSection || /\b(no|nothing|none|nobody|neither|nor)\b/i.test(norm) || FORBIDS.test(norm)) return;
      const universal = UNIVERSAL.test(text2);
      if (idx === 0 || /\b(always|must)\b/i.test(text2)) pos.push({ file: f.path, line: line2, text: text2, terms: actionTerms(text2), universal, ...subjectOf(text2) });
    });
  }
  return { neg, pos };
}
function genericContradictions(c, known) {
  const isAgent = /* @__PURE__ */ new Set([...c.agents.map((a) => a.file), ...c.snapshot.files.filter((f) => /(^|\/)\.claude\/skills\/[^/]+\/SKILL\.md$/.test(f.path)).map((f) => f.path)]);
  const reported = new Set(known.flatMap((f) => f.evidence.map((e) => `${e.file}:${e.line}`)));
  const subjectOf = subjectReader(c);
  const parsed = c.snapshot.files.filter((f) => /\.md$/i.test(f.path)).map((f) => clausesOf(f, subjectOf));
  const fileAgent = new Map(c.agents.map((a) => [a.file, a.id]));
  const actorsOf = (cl) => cl.group ?? (cl.subject ? [cl.subject] : fileAgent.has(cl.file) ? [fileAgent.get(cl.file)] : void 0);
  const differentActors = (n, p) => {
    if (!n.subject && !p.subject && !n.group && !p.group) return false;
    const an = actorsOf(n);
    const ap = actorsOf(p);
    if (an?.length === 0 || ap?.length === 0) return true;
    return !!an && !!ap && !an.some((x) => ap.includes(x));
  };
  const negs = parsed.flatMap((p) => p.neg);
  const poss = parsed.flatMap((p) => p.pos);
  const hits = [];
  const termSets = poss.map((p) => new Set(p.terms));
  const byTerm = /* @__PURE__ */ new Map();
  termSets.forEach((terms2, i) => {
    for (const t of terms2) (byTerm.get(t) ?? byTerm.set(t, []).get(t)).push(i);
  });
  let budget = CONTRADICTION_LIMITS.comparisons;
  scan: for (const n of negs) {
    let candidates = [];
    for (const [k, t] of n.terms.entries()) {
      const list2 = byTerm.get(t) ?? [];
      if (k === 0 || list2.length < candidates.length) candidates = list2;
    }
    for (const i of candidates) {
      if (--budget < 0 || hits.length >= CONTRADICTION_LIMITS.hits) break scan;
      const p = poss[i];
      if (p.file === n.file || !n.terms.every((t) => termSets[i].has(t))) continue;
      if (reported.has(`${n.file}:${n.line}`) || reported.has(`${p.file}:${p.line}`)) continue;
      if (differentActors(n, p)) continue;
      hits.push({ n, p });
    }
  }
  const pairKey = (a, b) => [a, b].sort().join("|");
  const byPair = /* @__PURE__ */ new Map();
  for (const h of hits) {
    const key = pairKey(h.n.file, h.p.file);
    (byPair.get(key) ?? byPair.set(key, []).get(key)).push(h);
  }
  const out2 = [];
  for (const [key, list2] of byPair) {
    const [a, b] = key.split("|");
    const bothAgents = isAgent.has(a) && isAgent.has(b);
    const bothWays = list2.some((h) => h.n.file === a) && list2.some((h) => h.n.file === b);
    if (bothAgents && !bothWays && !list2.some((h) => h.p.universal)) continue;
    const involved = [...new Set([a, b].map((f) => c.agents.find((x) => x.file === f)?.id).filter((x) => !!x))];
    const name = (f) => {
      const ag = c.agents.find((x) => x.file === f);
      return ag ? ag.persona || ag.id : f;
    };
    const first = list2[0];
    const evidence = [];
    const seen = /* @__PURE__ */ new Set();
    for (const h of list2) {
      for (const cl of [h.p, h.n]) {
        const k = `${cl.file}:${cl.line}`;
        if (seen.has(k)) continue;
        seen.add(k);
        evidence.push({ file: cl.file, line: cl.line, quote: clip(clean(cl.text)) });
      }
    }
    out2.push(
      finding2(
        "conflicting-directive",
        `generic:${key}:${first.n.terms.join("-")}`,
        "high",
        involved,
        `${name(first.p.file)} is told to "${clip(clean(first.p.text), 80)}", while ${name(first.n.file)} says "${clip(clean(first.n.text), 80)}"${list2.length > 1 ? ` (${list2.length} opposite instructions between these files)` : ""}. An agent following its own file breaks the other's rule.`,
        evidence.slice(0, 6),
        "Decide which rule holds, fix the outlier file, and keep the rule in one place that agent files link to."
      )
    );
  }
  return out2;
}
function ruleCrossTeamBoundary(c) {
  const stmts = [];
  for (const f of c.snapshot.files) {
    lines(f.text).forEach((l, i) => {
      const bm = /\bborrow(s|ed|ing)?\b|\bon loan\b|\blends?\b/i.exec(l);
      if (!bm) return;
      const clause = l.slice(bm.index).split(/\.\s|\|/)[0];
      const named = c.matchers.filter((m) => m.re.test(clause)).map((m) => m.id);
      const purpose = /evaluation only|for evaluation/i.test(l) ? "evaluation only" : /\bbuild/i.test(l) ? "build" : "";
      if (!named.length && !purpose) return;
      stmts.push({ file: f.path, line: i + 1, quote: clipAround(clean(l), /borrow|on loan|lends?/i), agents: named, purpose });
    });
  }
  if (stmts.length < 2) return [];
  const purposes = new Set(stmts.map((s) => s.purpose).filter(Boolean));
  const withAgents = stmts.filter((s) => s.agents.length >= 2);
  const sets = new Set(withAgents.map((s) => [...s.agents].sort().join(",")));
  const issues = [];
  if (purposes.size > 1) issues.push(`the purpose differs (${[...purposes].join(" vs ")})`);
  if (sets.size > 1) {
    const union = new Set(withAgents.flatMap((s) => s.agents));
    const inAll = [...union].filter((id) => withAgents.every((s) => s.agents.includes(id)));
    const disputed = [...union].filter((id) => !inAll.includes(id)).map((id) => c.byId.get(id)?.persona || id);
    issues.push(`the list of borrowed agents differs (in some files only: ${disputed.join(", ")})`);
  }
  if (!issues.length) return [];
  return [
    finding2(
      "cross-team-boundary",
      "borrowing",
      "high",
      [...new Set(stmts.flatMap((s) => s.agents))],
      `${stmts.length} statements about borrowing agents across teams disagree: ${issues.join("; ")}. Nobody can tell whether a borrowed agent may build, or only evaluate.`,
      stmts.map(({ file, line: line2, quote }) => ({ file, line: line2, quote })),
      "Write the borrowing rule once (team charter), list the agents and what they may do, and link to it from the other files."
    )
  ];
}
var STOP = new Set(
  "a an and are as at be by for from in into is it its of on or that the this to with use used using when after before your you their them they will can all any each other also only not no new e g eg via per one two own such than then there these those which who what where how before every more most docs md agents agent team spark owner lead engineer developer specialist".split(" ")
);
var TOOL_WORDS = new Set(
  "read reads write writes edit edits multiedit bash grep glob webfetch websearch notebookedit todowrite tool tools permission permissions permitted permit allowed granted access readonly".split(" ")
);
function terms(s) {
  return new Set(
    s.toLowerCase().replace(/`[^`]*`/g, " ").split(/[^a-z]+/).filter((w) => w.length > 3 && !STOP.has(w) && !TOOL_WORDS.has(w)).map((w) => w.replace(/(ies)$/, "y").replace(/(s)$/, ""))
  );
}
var SPLIT = /\bsplit\b|\bowns?\b|\bowner of\b|\bwins\b|\bonly (reviews?|checks?|advises?)\b|\bresponsible for\b/i;
function statesSplit(c, a, b) {
  const file = c.agentFiles.find((f) => f.path === a.file);
  const other = c.matchers.find((m) => m.id === b.id);
  if (!file || !other) return false;
  return lines(file.text).some((l) => other.re.test(l) && SPLIT.test(l));
}
var LANE_RE = /\b(owns?|owner of|solely|exclusively|lanes?|responsible for|belongs? to|in charge of)\b/i;
var LANE_HEADING_RE = /\b(lanes?|ownership|who owns|who does what|division of (work|labou?r)|split)\b/i;
var LANE_WORDS = new Set("own owns owner solely exclusively lane lanes responsible belong belongs charge".split(" "));
var laneCache = /* @__PURE__ */ new WeakMap();
function laneLines(c) {
  const cached = laneCache.get(c);
  if (cached) return cached;
  const needles = new Map(c.agents.map((a) => [a.id, a.persona ? [a.id, a.persona] : [a.id]]));
  const docs = [];
  for (const f of c.snapshot.files) {
    if (c.agentFiles.includes(f)) continue;
    const out2 = [];
    let laneSection = false;
    for (const l of lines(f.text)) {
      const h = /^\s*#{1,6}\s+(.*)$/.exec(l);
      if (h) {
        laneSection = LANE_HEADING_RE.test(h[1]);
        continue;
      }
      if (!laneSection && !LANE_RE.test(l)) continue;
      const ms = c.matchers.filter((m) => needles.get(m.id).some((n) => l.includes(n)) && m.re.test(l));
      if (!ms.length) continue;
      const rest = ms.reduce((t, m) => t.replace(new RegExp(m.re.source, "g"), " "), l);
      const duty = new Set([...terms(rest)].filter((w) => !LANE_WORDS.has(w)));
      if (duty.size >= 2) out2.push({ agents: new Set(ms.map((m) => m.id)), duty });
    }
    if (out2.length) docs.push(out2);
  }
  laneCache.set(c, docs);
  return docs;
}
function docSplits(c, a, b) {
  return laneLines(c).some((doc) => {
    const own = (x, y) => doc.filter((l) => l.agents.has(x.id) && !l.agents.has(y.id)).map((l) => l.duty);
    const lanesA = own(a, b);
    const lanesB = own(b, a);
    return lanesA.some((x) => lanesB.some((y) => ![...x].some((w) => y.has(w))));
  });
}
var GENERIC = new Set(
  "check checked checking checklist step report reported reporting result statu summary passed pass failed fail skipped finding issue severity file line output command change changed changing protocol specification spec convention standard guideline rule follow following against ensure make sure always never guess short clear concise repository repo project code review reviewing reviewer proactively whenever before after task work job role mandatory verify verified suggest suggestion pull request open merge branch commit return returning evidence based without editing modifying changing touching".split(" ")
);
var taskTerms = (s) => new Set([...terms(s.replace(PATH_LIKE, " "))].filter((w) => !GENERIC.has(w)));
var PATH_LIKE = /\S*\/\S*|\S+\.(?:md|mdx|json|ya?ml|ts|js|mjs|py|txt)\b/gi;
var LANGUAGES = [
  ["go", /\bGo\b|\bgolang\b/],
  ["rust", /\brust\b/i],
  ["python", /\bpython\b/i],
  ["typescript", /\btypescript\b/i],
  ["javascript", /\bjavascript\b/i],
  ["java", /\bjava\b(?!script)/i],
  ["kotlin", /\bkotlin\b/i],
  ["swift", /\bswift\b/i],
  ["ruby", /\bruby\b/i],
  ["php", /\bphp\b/i],
  ["cpp", /\bc\+\+|\bcpp\b/i],
  ["csharp", /\bc#|\bcsharp\b/i],
  ["solidity", /\bsolidity\b/i],
  ["scala", /\bscala\b/i],
  ["elixir", /\belixir\b/i],
  ["dart", /\bdart\b/i],
  ["terraform", /\bterraform\b/i]
];
var languagesOf = (d) => new Set(LANGUAGES.filter(([, re]) => re.test(d)).map(([id]) => id));
var STEP_RE = /(?:(?:^|[\s(`'"])(\/[a-z][\w:-]*))?\s*\bstep\s+(\d+[a-z]?|[a-z])\b/gi;
var DISPATCH_CMD_RE = /\b(?:invoked|dispatched|spawned|called|triggered|launched|delegated|started|run)(?: (?:automatically|only|directly|manually|explicitly))? (?:by|via|from)\b[^.;]{0,60}?(?:^|[\s(`'"])(\/[a-z][\w:-]*)(?![\w:/-]|\.\w)/gi;
function stepsOf(d) {
  const out2 = /* @__PURE__ */ new Set();
  const cmds = [...d.matchAll(DISPATCH_CMD_RE)].map((m) => m[1].toLowerCase());
  for (const m of d.matchAll(STEP_RE)) out2.add(`${(m[1] || cmds[0] || "").toLowerCase()}#${m[2].toLowerCase()}`);
  if (!out2.size) for (const cmd of cmds) out2.add(`${cmd}#`);
  return out2;
}
var disjoint = (x, y) => x.size > 0 && y.size > 0 && ![...x].some((v) => y.has(v));
var SPAWN_RE = /\b(spawn\w*|delegat\w*|dispatch\w*|invoke[sd]?|launch\w*|subagent_type)\b/i;
function dispatches(c, a, b) {
  const file = c.agentFiles.find((f) => f.path === a.file);
  const other = c.matchers.find((m) => m.id === b.id);
  if (!file || !other) return false;
  return lines(file.text).some((l) => other.re.test(l) && SPAWN_RE.test(l));
}
var CONTRACT_RE = /\b(tell|tells|ask|asks|notify|notifies|inform|informs|report to|reports to|hand|pass|send|sent|forward|give|delegat\w*|assign\w*|route|dispatch\w*|submit|receiv\w*|gets?|takes?|picks? up|accepts?|inputs?|called|invoked|requested|briefed|triggered)\b|→/i;
var WORK_KIND = new Map(
  Object.entries({
    plan: "design plan architect specify scope define propose outline",
    create: "write add build implement create develop code author draft produce deliver generate cover",
    operate: "monitor observe alert operate deploy release ship triage investigate debug respond watch",
    assess: "review audit check verify validate approve sign test",
    explain: "explain document describe teach summarize summarise",
    research: "research analyse analyze measure score rank evaluate benchmark"
  }).flatMap(([kind, verbs]) => verbs.split(" ").map((v) => [v, kind]))
);
function workOf(line2) {
  const w = (/^[^A-Za-z]*([A-Za-z]+)/.exec(clean(line2))?.[1] || "").toLowerCase();
  return WORK_KIND.get(w) ?? WORK_KIND.get(w.replace(/s$/, "")) ?? WORK_KIND.get(w.replace(/es$/, ""));
}
function listedTerms(line2) {
  const inList = /* @__PURE__ */ new Set();
  const outside = /* @__PURE__ */ new Set();
  for (const chunk of line2.split(/[;:()[\]–—]|\.\s/)) {
    const items = chunk.split(/,|\s(?:and|or|&)\s/).map((x) => x.trim()).filter(Boolean);
    const isList = items.length >= 3 && items.every((x) => x.split(/\s+/).length <= 4);
    for (const w of terms(chunk)) (isList ? inList : outside).add(w);
  }
  return new Set([...inList].filter((w) => !outside.has(w)));
}
var SHARED_TASK_TERMS = 4;
function ruleOverlappingRoles(c) {
  const out2 = [];
  const namesOther = (a, line2) => c.matchers.some((m) => m.id !== a.id && m.re.test(line2));
  const jobText = (a) => `${a.description} ${a.responsibilities.filter((r) => !namesOther(a, r)).join(" ")}`;
  const raw = c.agents.map((a) => ({ a, s: taskTerms(jobText(a)) }));
  const withGeneric = c.agents.map((a) => terms(jobText(a)));
  const df = /* @__PURE__ */ new Map();
  for (const x of raw) for (const w of x.s) df.set(w, (df.get(w) || 0) + 1);
  const share = raw.length >= 20 ? 0.4 : raw.length >= 4 ? 0.8 : Infinity;
  const common = new Set([...df].filter(([, n]) => n / raw.length >= share).map(([w]) => w));
  const t = raw.map((x) => ({ a: x.a, s: new Set([...x.s].filter((w) => !common.has(w))) }));
  const lineCommon = raw.length >= 20 ? common : /* @__PURE__ */ new Set();
  const inputFrom = (a, l) => c.matchers.some((m) => {
    if (m.id === a.id) return false;
    const at = l.search(m.re);
    return at >= 0 && /\b(from|by)\s+(?:\S+\s+){0,2}[`*]*$/i.test(l.slice(Math.max(0, at - 40), at));
  });
  const dutiesRaw = c.agents.map((a) => {
    const sentences = a.description.split(/(?<=[.!?;])\s+/).slice(0, 6).map((x) => x.slice(0, 300));
    const descLangs = languagesOf(a.description);
    const duty = (l, fromDescription) => {
      const bare = c.matchers.filter((m) => m.id !== a.id).reduce((x, m) => x.replace(new RegExp(m.re.source, "g"), " "), l);
      const own = languagesOf(l);
      return { text: l, terms: new Set([...taskTerms(bare)].filter((w) => !lineCommon.has(w))), listed: listedTerms(bare), langs: own.size || !fromDescription ? own : descLangs, work: workOf(l) };
    };
    const keep = (l) => !(namesOther(a, l) && (CONTRACT_RE.test(l) || inputFrom(a, l)));
    return [...sentences.filter(keep).map((l) => duty(l, true)), ...a.responsibilities.filter(keep).map((l) => duty(l, false))];
  });
  const lineKey = (d) => [...d.terms].sort().join(" ");
  const lineAgents = /* @__PURE__ */ new Map();
  for (const ds of dutiesRaw) for (const k of new Set(ds.map(lineKey))) if (k) lineAgents.set(k, (lineAgents.get(k) || 0) + 1);
  const duties = dutiesRaw.map((ds) => ds.filter((d) => (lineAgents.get(lineKey(d)) || 0) < 3));
  const specificMax = Math.max(2, Math.floor(raw.length / 4));
  const bestTask = (i, j) => {
    let best = { shared: [], x: void 0, y: void 0 };
    for (const x of duties[i]) for (const y of duties[j]) {
      const shared = [...x.terms].filter((w) => y.terms.has(w));
      if (shared.length <= best.shared.length) continue;
      if (shared.length / Math.min(x.terms.size, y.terms.size) < 0.4) continue;
      if (x.work && y.work && x.work !== y.work) continue;
      if (shared.reduce((n, w) => n + (x.listed.has(w) || y.listed.has(w) ? 0.5 : 1), 0) < SHARED_TASK_TERMS) continue;
      if (shared.filter((w) => (df.get(w) || 0) <= specificMax).length < 2) continue;
      best = { shared, x, y };
    }
    return best;
  };
  const pairs = [];
  for (let i = 0; i < t.length; i++) {
    for (let j = i + 1; j < t.length; j++) {
      const jac = (x, y) => {
        const shared = [...x].filter((w) => y.has(w));
        const union = (/* @__PURE__ */ new Set([...x, ...y])).size;
        return { shared, jaccard: union ? shared.length / union : 0 };
      };
      const task = bestTask(i, j);
      const full = jac(raw[i].s, raw[j].s);
      const all = jac(withGeneric[i], withGeneric[j]);
      const own = jac(t[i].s, t[j].s);
      if (full.jaccard >= 0.6 && full.shared.length >= 4) pairs.push({ i, j, ...full, task });
      else if (all.jaccard >= 0.9 && all.shared.length >= 6) pairs.push({ i, j, ...all, task });
      else if (task.shared.length) pairs.push({ i, j, ...own, task });
      else if (own.jaccard >= 0.16 && own.shared.length >= 6 && own.shared.filter((w) => (df.get(w) || 0) <= specificMax).length >= 2) pairs.push({ i, j, ...own, task });
    }
  }
  const MAX_PER_AGENT = 3;
  const used = /* @__PURE__ */ new Map();
  pairs.sort((x, y) => y.jaccard - x.jaccard || y.task.shared.length - x.task.shared.length || x.i - y.i || x.j - y.j);
  for (const { i, j, jaccard, shared, task } of pairs) {
    {
      const A = t[i].a;
      const B = t[j].a;
      if (task.x && task.y ? disjoint(task.x.langs, task.y.langs) : disjoint(languagesOf(A.description), languagesOf(B.description))) continue;
      if (disjoint(stepsOf(A.description), stepsOf(B.description))) continue;
      if (dispatches(c, A, B) || dispatches(c, B, A)) continue;
      if ((used.get(i) || 0) >= MAX_PER_AGENT || (used.get(j) || 0) >= MAX_PER_AGENT) continue;
      used.set(i, (used.get(i) || 0) + 1);
      used.set(j, (used.get(j) || 0) + 1);
      if (statesSplit(c, A, B) && statesSplit(c, B, A)) continue;
      if (docSplits(c, A, B)) continue;
      const fileA = c.agentFiles.find((f) => f.path === A.file).text;
      const fileB = c.agentFiles.find((f) => f.path === B.file).text;
      const at = (text2, d) => {
        const head = d ? clean(d.text).slice(0, 40) : "";
        const k = head && !d.text.startsWith(A.description.slice(0, 20)) ? lines(text2).findIndex((l) => clean(l).startsWith(head)) : -1;
        return k >= 0 ? k + 1 : lineOf(text2, /^description:/);
      };
      const byTask = !!task.x && !!task.y;
      out2.push(
        finding2(
          "overlapping-roles",
          `${A.id}+${B.id}`,
          byTask || jaccard >= 0.25 ? "medium" : "low",
          [A.id, B.id],
          byTask ? `${A.persona || A.id} and ${B.persona || B.id} both list the same task (${shared.length ? `${Math.round(jaccard * 100)}% shared terms: ${shared.slice(0, 8).join(", ")}; ` : ""}same duty: ${task.shared.slice(0, 8).join(", ")}). Without a split, both may do it, or each may assume the other did.` : `${A.persona || A.id} and ${B.persona || B.id} describe overlapping jobs (${Math.round(jaccard * 100)}% shared terms: ${shared.slice(0, 8).join(", ")}). Without a split, both may do the same task, or each may assume the other did.`,
          byTask ? [
            { file: A.file, line: at(fileA, task.x), quote: clip(clean(task.x.text), 160) },
            { file: B.file, line: at(fileB, task.y), quote: clip(clean(task.y.text), 160) }
          ] : [
            { file: A.file, line: lineOf(fileA, /^description:/), quote: clip(A.description, 160) },
            { file: B.file, line: lineOf(fileB, /^description:/), quote: clip(B.description, 160) }
          ],
          `State who owns the shared part in both files (e.g. "${A.persona || A.id} does X; ${B.persona || B.id} only reviews X").`
        )
      );
    }
  }
  return out2;
}
var HANDS_OBJECT_TO = /\b(hand|pass|send|forward|give)(s|ed|ing)?\b[^.;|]{0,60}?\b(back |over |on )?to\s*$/i;
function handsWorkTo(text2, agentRe) {
  return text2.split(/(?<=[.!?;])\s+|\|/).some((clause) => {
    const m = agentRe.exec(clause);
    return !!m && HANDS_OBJECT_TO.test(clause.slice(0, m.index));
  });
}
function ruleOneWayHandoff(c) {
  const out2 = [];
  for (const a of c.agents) {
    const targets = /* @__PURE__ */ new Map();
    const text2 = lines(c.agentFiles.find((f) => f.path === a.file)?.text || "");
    const handsTo = (h) => {
      const re = c.matchers.find((m) => m.id === h.to)?.re;
      return !!re && h.file === a.file && handsWorkTo(text2[h.line - 1] || "", re);
    };
    for (const h of a.handoffs) if ((h.explicit || handsTo(h)) && !targets.has(h.to)) targets.set(h.to, h);
    for (const [to, h] of targets) {
      const b = c.byId.get(to);
      if (b.isLead || a.isLead) continue;
      if (b.handoffs.some((x) => x.to === a.id)) continue;
      out2.push(
        finding2(
          "one-way-handoff",
          `${a.id}->${to}`,
          "low",
          [a.id, to],
          `${a.persona || a.id} hands work to ${b.persona || b.id}, but ${b.persona || b.id}'s file never mentions ${a.persona || a.id}: the receiver has no contract for what arrives or what to return.`,
          [{ file: h.file, line: h.line, quote: h.quote }],
          `Add an "Inputs" line to ${b.file}: what ${b.persona || b.id} expects from ${a.persona || a.id} and what it hands back.`
        )
      );
    }
  }
  return out2;
}
var RECEIVES_FROM = /\b(receiv(e|es|ed|ing)|gets?|takes?|picks? up|accepts?|inputs?|assigned|handed|passed|sent|delegated|forwarded|routed|called|invoked|requested|briefed|triggered)\b[^.;|]{0,60}?\b(from|by)\b/i;
var SENDS_TO = /\b(hand|pass|send|forward|give|delegat\w*|assign|route|dispatch|submit)(s|ed|ing)?\b[^.;|]{0,60}?\bto\b/i;
var WORK_CUE = /→|\b(hand|pass|send|sent|forward|give|delegat|assign|route|dispatch|submit|receiv|get|take|pick|accept|input|called|invoked|requested|briefed|triggered)/i;
var LIST_GLUE = /^(?:[\s,()`*]|\band\b|\bor\b)*$/i;
var receiversCache = /* @__PURE__ */ new WeakMap();
function receivers(c) {
  const cached = receiversCache.get(c);
  if (cached) return cached;
  const out2 = /* @__PURE__ */ new Set();
  const needles = new Map(c.agents.map((a) => [a.id, a.persona ? [a.id, a.persona] : [a.id]]));
  const fileAgent = new Map(c.agents.map((a) => [a.file, a.id]));
  const global = new Map(c.matchers.map((m) => [m.id, new RegExp(m.re.source, "g")]));
  const candidates = mentionCandidates(c.matchers.map((m) => ({ id: m.id, needles: needles.get(m.id), re: global.get(m.id) })));
  const named = (clause) => candidates(clause).flatMap((m) => [...clause.matchAll(m.re)].map((x) => ({ id: m.id, at: x.index, end: x.index + x[0].length }))).sort((x, y) => x.at - y.at || y.end - x.end);
  const listedAfter = (clause, from, hits) => {
    const ids = [];
    let pos = from;
    let lastAt = -1;
    for (const h of hits) {
      if (h.at === lastAt) {
        ids.push(h.id);
        continue;
      }
      if (h.at < pos) continue;
      if (!LIST_GLUE.test(clause.slice(pos, h.at))) break;
      ids.push(h.id);
      pos = h.end;
      lastAt = h.at;
    }
    return ids;
  };
  for (const f of c.snapshot.files) {
    const owner = fileAgent.get(f.path);
    for (const clause of f.text.split(/\n|(?<=[.!?;])\s+|\|/)) {
      if (!WORK_CUE.test(clause)) continue;
      const hits = named(clause);
      if (!hits.length) continue;
      const r = owner ? RECEIVES_FROM.exec(clause) : null;
      if (r && owner && listedAfter(clause, r.index + r[0].length, hits).some((id) => id !== owner)) out2.add(owner);
      const s = SENDS_TO.exec(clause);
      const sent = s ? listedAfter(clause, s.index + s[0].length, hits) : [];
      for (const h of hits) if (/→\s*[`*]*$/.test(clause.slice(Math.max(0, h.at - 8), h.at))) sent.push(h.id);
      for (const id of sent) if (id !== owner) out2.add(id);
    }
  }
  receiversCache.set(c, out2);
  return out2;
}
var receivesWork = (c, a) => receivers(c).has(a.id);
function ruleOrphanAgent(c) {
  const out2 = [];
  const others = c.snapshot.files.filter((f) => !c.agentFiles.includes(f));
  if (c.agents.length < 2) return out2;
  for (const a of c.agents) {
    if (a.isLead || a.mentionedBy.length) continue;
    const m = c.matchers.find((x) => x.id === a.id);
    const elsewhere = others.find((f) => m.re.test(f.text));
    if (elsewhere) continue;
    if (dispatchedByCommand(c.agentFiles.find((f) => f.path === a.file)?.text || "")) continue;
    const chained = receivesWork(c, a);
    out2.push(
      finding2(
        "orphan-agent",
        a.id,
        chained ? "medium" : "low",
        [a.id],
        chained ? `${a.persona || a.id}'s file says it receives work from another agent, but no other agent, skill or team document names ${a.persona || a.id}: nobody sends that work.` : `No other agent, skill or team document names ${a.persona || a.id}; only the orchestrator's guess from the description routes work to it.`,
        [{ file: a.file, line: 1, quote: clip(a.role) }],
        "Name the agent in the workflow step where it acts, or merge it into the agent that does that step today."
      )
    );
  }
  return out2;
}
function ruleMissingBoundaries(c) {
  return c.agents.filter((a) => a.boundaries.length === 0).map(
    (a) => finding2(
      "missing-boundaries",
      a.id,
      // Always a minor note (#620, owner decision on #616 option A): the rule reads only the absence of limit wording, and
      // on the UC-core clean control it flagged agents that work fine without a written limit. Before #620 it was medium
      // when the agent receives work from another agent (#577, F7).
      "low",
      [a.id],
      `${a.persona || a.id}'s file never says what the agent must not do (no "never", "do not", "out of scope").`,
      [{ file: a.file, line: 1, quote: clip(a.role) }],
      'Add a short "Boundaries" list: what the agent never decides, never edits and hands back instead.'
    )
  );
}
var CODE_JOB_RE = /\b(developer|developers|programm(er|ing)|coder|coding|implement(s|er|ing)?|(software|backend|back-end|frontend|front-end|full-?stack|mobile|platform|data|ml|machine learning|api) engineers?|build(s|ing)? (the |an? |new )?(code|features?|endpoints?|pages?|apps?|services?|apis?|components?|pipelines?)|fix(es|ing)? bugs?)\b/i;
var VERIFY_RE = /\b(tests?|testing|tested|verif(y|ies|ied|ication)|lint(er|ing)?|typecheck(s|ing)?|type-check|qa|quality|review(s|ed|er|ing)?|checks?|checked|validat(e|es|ed|ion)|e2e|smoke|sign(s|ed)? (it )?off)\b/i;
var LOOP_RE = /\b(until (the |all )?(tests?|suite|checks?|build|ci|it|they) (pass(es)?|is green|are green|succeeds?|succeed|works?)|until (it is |it's |they are )?green|keep (trying|fixing|retrying|iterating|going)|repeat until|try again until|loop until)\b/i;
var LIMIT_RE = /\b(at most|max(imum)?|up to|after|no more than|stop after)\s+(\d+|one|two|three|four|five)\s+(failed\s+)?(attempts?|rounds?|tries|passes|iterations|retries|times)\b|\bhand (it |the task |work )?back\b|\bescalat(e|es|ion)\b|\bBLOCKED\b|\bask (a human|the (lead|owner|user))\b/i;
var FLAKY_RE = /\b(skip (it|them|the (failing|flaky|broken|red) tests?|(failing|flaky|broken|red) tests?)|(re-?run|retry) (the )?(tests?|suite|it|them|ci)( again)? until|mark (it|them|the test) as (skipped|flaky|pending)|add (a )?(sleep|wait|delay)|disable (the )?(failing|flaky|broken) tests?|comment out (the )?(failing|flaky) tests?)\b|\.skip\(|\bxit\(/i;
var TEST_CONTEXT_RE = /\b(tests?|testing|tested|suites?|ci|checks?|specs?|e2e|flaky|assertions?)\b|\.skip\(|\bxit\(/i;
function flakyInTestContext(line2) {
  return line2.split(/(?<=[.!?;])\s+/).some((s) => FLAKY_RE.test(s) && TEST_CONTEXT_RE.test(s));
}
var NEGATED_RE = /\b(never|do not|don't|must not|not allowed|no)\b/i;
var WRITE_TOOLS = ["Write", "Edit", "MultiEdit", "Bash", "NotebookEdit"];
function canWrite(a) {
  const fm = a.frontmatter || {};
  if (!a.tools.length) return !(fm.tools || "").trim() && fm.readonly !== "true";
  const granted = a.tools.map((t) => t.replace(/\(.*$/, "").trim());
  return granted.includes("*") || WRITE_TOOLS.some((t) => granted.includes(t));
}
function textOf(c, a) {
  return c.agentFiles.find((f) => f.path === a.file)?.text || "";
}
function ruleMissingVerification(c) {
  const checks = (a) => VERIFY_RE.test(textOf(c, a));
  const isChecker = (a) => VERIFY_RE.test(`${a.id.replace(/-/g, " ")} ${a.role} ${a.description}`);
  return c.agents.filter((a) => canWrite(a) && CODE_JOB_RE.test(`${a.id.replace(/-/g, " ")} ${a.role} ${a.description}`) && !checks(a)).filter((a) => !a.handoffs.some((h) => c.byId.get(h.to) && isChecker(c.byId.get(h.to)))).map(
    (a) => finding2(
      "missing-verification",
      a.id,
      "medium",
      [a.id],
      `${a.persona || a.id} writes code, but the file names no test, check or review step and hands the work to nobody who tests it. Broken changes reach the user unchecked.`,
      [{ file: a.file, line: lineOf(textOf(c, a), /^description:/), quote: clip(a.description) }],
      "Add the checks the agent runs before handing back (tests, build, lint \u2013 quote the result), or a handoff to the agent that tests or reviews its changes."
    )
  );
}
function ruleUnboundedRetry(c) {
  const out2 = [];
  const claudeMd = c.snapshot.files.find((f) => f.path === "CLAUDE.md" || f.path === "AGENTS.md")?.text || "";
  const teamLimit = LIMIT_RE.test(claudeMd);
  for (const f of c.agentFiles) {
    if (teamLimit || LIMIT_RE.test(f.text)) continue;
    const a = c.agents.find((x) => x.file === f.path);
    lines(f.text).forEach((l, i) => {
      if (!LOOP_RE.test(l) || NEGATED_RE.test(l)) return;
      out2.push(
        finding2(
          "unbounded-retry",
          `${f.path}:${i + 1}`,
          "medium",
          a ? [a.id] : [],
          `${a ? a.persona || a.id : f.path} is told to keep going until the checks pass, with no limit on rounds and no point where it hands back. An agent stuck on a wrong approach loops, or weakens the check to get green.`,
          [{ file: f.path, line: i + 1, quote: clipAround(clean(l), LOOP_RE) }],
          'Set a limit and a hand-back: e.g. "after 3 failed rounds on the same check, stop and hand back BLOCKED with the failing output".'
        )
      );
    });
  }
  return out2;
}
function ruleFlakyTestLoophole(c) {
  const out2 = [];
  for (const f of c.snapshot.files) {
    const a = c.agents.find((x) => x.file === f.path);
    lines(f.text).forEach((l, i) => {
      if (!flakyInTestContext(l) || NEGATED_RE.test(l)) return;
      out2.push(
        finding2(
          "flaky-test-loophole",
          `${f.path}:${i + 1}`,
          "medium",
          a ? [a.id] : [],
          `${a ? a.persona || a.id : f.path} may work around a failing test (skip, disable, retry or wait) instead of finding the cause, so the suite can be green while the feature is broken.`,
          [{ file: f.path, line: i + 1, quote: clipAround(clean(l), FLAKY_RE) }],
          "Replace it with: never skip, sleep or retry a failing test to get green; find the cause, and if it cannot be found, delete the test with a written reason."
        )
      );
    });
  }
  return out2;
}

// ../../libs/athena-engine-rules/src/check.ts
var NO_GAPS = { capabilities: [], tasks: [] };
function checkWithReport(snapshot, options = {}) {
  const { tiers, capabilities = {}, exclude, tasks = [] } = options;
  const report = checkQuality(snapshot, { ...tiers ? { tiers } : {}, ...exclude ? { exclude } : {} });
  const cov = capabilities.gapCheck === false && capabilities.bench === false ? void 0 : coverage(snapshot);
  const result = {
    quality: { findings: report.findings, summary: report.summary, locked: 0, truncated: 0 },
    rules: report.rules,
    ...exclude ? { disabledRules: RULES.filter((r) => exclude.includes(r.id)) } : {},
    gaps: capabilities.gapCheck === false ? NO_GAPS : checkGaps(snapshot, [...tasks], cov),
    bench: capabilities.bench === false ? [] : benchFit(snapshot, cov)
  };
  return { result, report };
}
function check(snapshot, options = {}) {
  return checkWithReport(snapshot, options).result;
}

// src/offline.mjs
var FREE_RULES_BUILD = true ? "6fe82d09ffe63a36" : "unbundled";
var OFFLINE_VERSION = `offline-${true ? "0.1.0+a1ad6629" : "0.0.0-dev"}`;
function tasksOf(body) {
  return Array.isArray(body?.tasks) ? body.tasks.filter((t) => typeof t === "string").slice(0, 10).map((t) => t.slice(0, 2e3)) : [];
}
var snapshotOf = (body) => ({ files: body.files, allPaths: body.allPaths, ...body.teamLabels ? { teamLabels: body.teamLabels } : {} });
function offlineResult(snapshot, tier = "free", { disabled = DISABLED_RULES } = {}) {
  const caps = capabilitiesOf(tier);
  const r = check(snapshotOf(snapshot), { tiers: caps.ruleTiers, capabilities: caps, exclude: disabled, tasks: tasksOf(snapshot) });
  return { version: OFFLINE_VERSION, rulesBuild: FREE_RULES_BUILD, tier, offline: true, quality: r.quality, rules: r.rules, disabledRules: r.disabledRules ?? [], gaps: r.gaps, bench: r.bench };
}
function offlineGaps(body, tier = "free") {
  const caps = capabilitiesOf(tier);
  const { gaps } = check(snapshotOf(body), { tiers: [], capabilities: { gapCheck: caps.gapCheck, bench: false }, tasks: tasksOf(body) });
  return { version: OFFLINE_VERSION, tier, offline: true, gaps };
}

// src/offline-only/result-page.mjs
var SIGN_IN_HINT = "";
var planStore = () => "off";
var resultPage = () => null;
var showResultPage = async () => ({ opened: false });

// src/check.mjs
var SUPPORTED = "Crafthall HQ checks Claude Code teams: .claude/agents/*.md, .claude/skills/ and CLAUDE.md. Nothing was checked.";
var OFFLINE_LABEL = "on this machine (offline, nothing sent)";
async function checkRepo(o) {
  const repo = resolve3(o.path);
  if (!existsSync4(repo) || !statSync4(repo).isDirectory()) return { code: 2, message: `crafthall-hq: ${o.path} is not a folder`, sent: false };
  const { snapshot, skipped, otherFormats } = collectRepo(repo, { teamLabels: repoTeamLabels(repo) });
  const team = buildTeam(snapshot);
  const repoName = basename(repo);
  if (team.agents.length === 0) {
    const message = otherFormats.length ? `Crafthall HQ: format not supported yet. Found ${otherFormats.join(" and ")} in ${repoName}. ${SUPPORTED}` : `Crafthall HQ: no agent team found in ${repoName}. ${SUPPORTED}`;
    const empty = { kind: otherFormats.length ? "other-format" : "no-team", message, formats: otherFormats };
    return { code: 3, message, sent: false, empty, repo, repoName, snapshot, team: { agents: team.agents, teams: team.teams }, commit: gitIn(repo, "rev-parse", "--short", "HEAD"), generatedAt: (/* @__PURE__ */ new Date()).toISOString(), filesRead: snapshot.files.map((f) => f.path), skills: snapshot.files.filter((f) => /\.claude\/skills\/[^/]+\/SKILL\.md$/.test(f.path)).length };
  }
  if (o.offline) return finish(o, { repo, repoName, snapshot, skipped, otherFormats, team, result: offlineResult(snapshot), store: false, offline: true });
  return engineCheck(o, { repo, repoName, snapshot, skipped, otherFormats, team }, finish);
}
function finish(o, { repo, repoName, snapshot, skipped, otherFormats, team, result, store, offline }) {
  const summary = teamSummary(team);
  const files = snapshot.files;
  const filesRead = files.map((f) => f.path);
  const skills = filesRead.filter((p) => /\.claude\/skills\/[^/]+\/SKILL\.md$/.test(p)).length;
  const commit = gitIn(repo, "rev-parse", "--short", "HEAD");
  const generatedAt = (/* @__PURE__ */ new Date()).toISOString();
  const engineLabel = offline ? OFFLINE_LABEL : `${o.engine}${isLocalEngine(o.engine) ? " (this machine)" : ""}`;
  const notChecked = [
    otherFormats.length && `Also found ${otherFormats.join(" and ")}: read as context only \u2013 this format is not supported yet, so agents defined there were not checked.`,
    ...skipped.map((p) => `${p}: skipped, over the ${MAX_FILE_BYTES / 1024} KB file limit.`),
    files.length > MAX_FILES && `${files.length} files collected; the engine reads at most ${MAX_FILES}.`,
    "Other agent formats (AGENTS.md, .cursor/rules/) and files outside the include list."
  ].filter(Boolean);
  const scope = { repo: repoName, commit, date: generatedAt.slice(0, 10), athenaVersion: o.version, engine: engineLabel, filesRead, agents: summary.agents, teams: summary.teams, skills };
  const lines2 = formatVerdict({ result, scope, notChecked, rerun: o.rerun, all: !!o.all, compareCmd: o.compareCmd, offline });
  const code = counts(result.quality).n > 0 ? 1 : 0;
  const page = store ? resultPage(result, o.ui || "") : null;
  return { code, lines: lines2, result, scope, notChecked, repo, snapshot, team: { agents: team.agents, teams: team.teams }, summary, repoName, commit, generatedAt, filesRead, skills, sent: !offline, stored: store, page, offline };
}

// src/mcp.mjs
import { resolve as resolve4 } from "node:path";
import { createInterface } from "node:readline";

// src/mode.mjs
function checkMode(o) {
  return o.signedIn || o.engineExplicit || !!o.key || o.store ? "engine" : "offline";
}

// src/mcp.mjs
var PROTOCOL_VERSION = "2025-06-18";
var ATHENA_CHECK_TOOL = {
  name: "check_agent_team",
  title: "Crafthall HQ team check",
  description: MCP_TOOL_DESCRIPTION,
  inputSchema: {
    type: "object",
    properties: {
      path: { type: "string", description: "Folder to check, relative to the project (default: the project root)." },
      all: { type: "boolean", description: "List every hint instead of the top 5." },
      ...MCP_CONSENT_ARG
    },
    additionalProperties: false
  }
};
var text = (t, isError = false, structured = void 0) => ({ content: [{ type: "text", text: t }], isError, ...structured ? { structuredContent: structured } : {} });
async function athenaCheck(args, ctx) {
  const base = ctx.env.CLAUDE_PROJECT_DIR || ctx.cwd || process.cwd();
  const path = resolve4(base, typeof args.path === "string" && args.path ? args.path : ".");
  const signedIn = !!readSession(ctx.engine, ctx.env);
  if (checkMode({ engineExplicit: ctx.engineExplicit, key: ctx.key, signedIn }) === "offline") return offlineCheck(args, ctx, path);
  return engineToolCheck(args, ctx, path, signedIn);
}
async function offlineCheck(args, ctx, path) {
  const r = await checkRepo({ path, engine: ctx.engine, offline: true, all: !!args.all, env: ctx.env, version: ctx.versionLabel || ctx.version, rerun: "check_agent_team (or /crafthall-hq:open)", compareCmd: "crafthall-hq compare" });
  if (!r.lines) return text(r.message || "crafthall-hq: failed", r.code !== 3, { status: r.code === 3 ? "nothing-checked" : "error", exitCode: r.code });
  return text(r.lines.join("\n"), false, { status: "checked", verdict: r.lines[0], exitCode: r.code, engine: "offline", offline: true, tier: "free", findings: r.result.quality.summary.findings, healthScore: r.result.quality.summary.healthScore });
}
function serveMcp(o) {
  const input = o.input || process.stdin;
  const output = o.output || process.stdout;
  const send = (msg) => output.write(JSON.stringify({ jsonrpc: "2.0", ...msg }) + "\n");
  const pending = /* @__PURE__ */ new Set();
  async function handle(msg) {
    const { id, method, params } = msg;
    const reply = (result) => id !== void 0 && send({ id, result });
    const fail = (code, message) => id !== void 0 && send({ id, error: { code, message } });
    switch (method) {
      case "initialize":
        return reply({
          protocolVersion: typeof params?.protocolVersion === "string" ? params.protocolVersion : PROTOCOL_VERSION,
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: "crafthall-hq", title: "Crafthall HQ", version: o.version },
          instructions: mcpInstructions(o.engine)
        });
      case "notifications/initialized":
      case "notifications/cancelled":
        return void 0;
      case "ping":
        return reply({});
      case "tools/list":
        return reply({ tools: [ATHENA_CHECK_TOOL] });
      case "tools/call": {
        if (params?.name !== ATHENA_CHECK_TOOL.name) return fail(-32602, `unknown tool ${params?.name}`);
        try {
          return reply(await athenaCheck(params.arguments || {}, { engine: o.engine, engineExplicit: o.engineExplicit, key: o.key, version: o.version, versionLabel: o.versionLabel, env: o.env, postCheckImpl: o.postCheckImpl }));
        } catch (e) {
          return reply(text(`crafthall-hq: ${e instanceof Error ? e.message : e}`, true));
        }
      }
      default:
        if (typeof method === "string" && method.startsWith("notifications/")) return void 0;
        return fail(-32601, `method not found: ${method}`);
    }
  }
  return new Promise((done) => {
    const rl = createInterface({ input, crlfDelay: Infinity });
    rl.on("line", (line2) => {
      if (!line2.trim()) return;
      let msg;
      try {
        msg = JSON.parse(line2);
      } catch {
        send({ id: null, error: { code: -32700, message: "parse error" } });
        return;
      }
      const p = handle(msg).finally(() => pending.delete(p));
      pending.add(p);
    });
    rl.on("close", async () => {
      await Promise.allSettled([...pending]);
      done(0);
    });
  });
}

// src/open.mjs
import { timingSafeEqual } from "node:crypto";
import { createServer } from "node:http";
import { existsSync as existsSync5, readFileSync as readFileSync4, statSync as statSync5 } from "node:fs";
import { extname, join as join4, normalize as normalize2, resolve as resolve5, sep as sep4 } from "node:path";
var TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".ico": "image/x-icon"
};
var MAX_BODY = 2 * 1024 * 1024;
function findViewer(bundleDir) {
  const dir = join4(bundleDir, "viewer");
  return existsSync5(join4(dir, "index.html")) ? dir : null;
}
function readBody(req) {
  return new Promise((ok, fail) => {
    const chunks = [];
    let size = 0;
    req.on("data", (c) => {
      size += c.length;
      if (size > MAX_BODY) {
        fail(new Error("body too large"));
        req.destroy();
      } else chunks.push(c);
    });
    req.on("end", () => ok(Buffer.concat(chunks).toString("utf8")));
    req.on("error", fail);
  });
}
function tokenOk(given, token) {
  if (typeof given !== "string" || !token) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}
function startViewer(o) {
  const root = resolve5(o.viewerDir);
  const label = o.report.label;
  const index = [{ label, repo: o.report.repo, commit: o.report.commit, generatedAt: o.report.generatedAt, agents: o.report.summary?.agents ?? 0 }];
  const reports = /* @__PURE__ */ new Map([
    ["reports/index.json", JSON.stringify(index)],
    [`reports/${label}.json`, JSON.stringify(o.report)]
  ]);
  const write = o.write;
  const portraits = o.portraits ?? /* @__PURE__ */ new Map();
  let origin = "";
  const send = (res, status, type, body) => {
    res.writeHead(status, { "content-type": type, "cache-control": "no-store", "x-content-type-options": "nosniff", "referrer-policy": "no-referrer" });
    res.end(body);
  };
  const json = (res, status, body) => send(res, status, TYPES[".json"], JSON.stringify(body));
  const server = createServer(async (req, res) => {
    try {
      const host = req.headers.host || "";
      if (host !== new URL(origin).host) return json(res, 403, { error: "wrong host" });
      if (req.headers.origin && req.headers.origin !== origin) return json(res, 403, { error: "wrong origin" });
      let path;
      try {
        path = decodeURIComponent(new URL(req.url || "/", origin).pathname);
      } catch {
        return json(res, 400, { error: "bad path" });
      }
      if (path === "/v1/health") return json(res, 200, { ok: true, version: o.version });
      if (path.startsWith("/v1/identity/")) {
        if (!write) return json(res, 404, { error: "not found" });
        if (path === "/v1/identity/session") {
          if (req.method !== "GET") return json(res, 405, { error: "GET only" });
          if (req.headers["x-athena-session"] !== "1") return json(res, 403, { error: "same-origin only" });
          return json(res, 200, { token: write.token });
        }
        if (path !== "/v1/identity/preview" && path !== "/v1/identity/apply") return json(res, 404, { error: "not found" });
        if (req.method !== "POST") return json(res, 405, { error: "POST only" });
        if (req.headers.origin !== origin) return json(res, 403, { error: "wrong origin" });
        if (!tokenOk(req.headers["x-athena-token"], write.token)) return json(res, 403, { error: "missing or wrong session token" });
        if (!/^application\/json\b/.test(req.headers["content-type"] || "")) return json(res, 415, { error: "JSON only" });
        let body;
        try {
          body = JSON.parse(await readBody(req));
        } catch {
          return json(res, 400, { error: "body is not JSON" });
        }
        try {
          if (path === "/v1/identity/preview") {
            const plan = write.plan(body);
            return json(res, 200, { ...plan, changes: plan.changes.map(({ path: p, kind, hash, diff }) => ({ path: p, kind, hash, diff })) });
          }
          const done = write.apply(body);
          const next = await write.rescan();
          reports.set(`reports/${label}.json`, JSON.stringify({ ...next, label }));
          return json(res, 200, { ...done, summary: next.summary ?? null });
        } catch (e) {
          const status = e && typeof e === "object" && "status" in e && typeof e.status === "number" ? e.status : 500;
          return json(res, status, { error: e instanceof Error ? e.message : String(e), code: e && typeof e === "object" && "code" in e ? e.code : "error" });
        }
      }
      if (path === "/v1/check" || path === "/v1/gaps") {
        if (req.method !== "POST") return json(res, 405, { error: "POST only" });
        let snapshot;
        try {
          snapshot = JSON.parse(await readBody(req));
        } catch {
          return json(res, 400, { error: "body is not JSON" });
        }
        if (!snapshot || !Array.isArray(snapshot.files) || !Array.isArray(snapshot.allPaths)) return json(res, 400, { error: "expected { files, allPaths }" });
        if (o.offline) {
          return json(res, 200, path === "/v1/check" ? o.offline.check(snapshot) : o.offline.gaps(snapshot));
        }
        const r = await forwardFromView(o, path, snapshot);
        return send(res, r.status, TYPES[".json"], r.body);
      }
      if (req.method !== "GET" && req.method !== "HEAD") return json(res, 405, { error: "GET only" });
      const rel = path.replace(/^\/+/, "");
      if (reports.has(rel)) return send(res, 200, TYPES[".json"], reports.get(rel));
      if (rel.startsWith("reports/portraits/")) {
        const p = portraits.get(rel);
        const file2 = p && portraitFile(p.dir, p.name);
        if (!file2) return json(res, 404, { error: "no such portrait" });
        return send(res, 200, p.type, readFileSync4(file2));
      }
      if (rel.startsWith("reports/")) return json(res, 404, { error: "no such report" });
      const file = resolve5(root, normalize2(rel || "index.html"));
      if (file !== root && !file.startsWith(root + sep4)) return json(res, 403, { error: "outside the viewer" });
      if (!existsSync5(file) || !statSync5(file).isFile()) return json(res, 404, { error: "not found" });
      return send(res, 200, TYPES[extname(file)] || "application/octet-stream", readFileSync4(file));
    } catch (e) {
      return json(res, 500, { error: e instanceof Error ? e.message : String(e) });
    }
  });
  return new Promise((ok, fail) => {
    server.once("error", fail);
    server.listen(o.port ?? 0, "127.0.0.1", () => {
      const { port } = server.address();
      origin = `http://127.0.0.1:${port}`;
      ok({ url: `${origin}/#/p/scan-${label}/overview`, close: () => new Promise((done) => server.close(() => done())) });
    });
  });
}
async function openBrowser(url, { platform = process.platform } = {}) {
  const { spawn } = await import("node:child_process");
  const [cmd, args] = platform === "darwin" ? ["open", [url]] : platform === "win32" ? ["cmd", ["/c", "start", "", url]] : ["xdg-open", [url]];
  return new Promise((ok) => {
    try {
      const child = spawn(cmd, args, { stdio: "ignore", detached: true });
      child.once("error", () => ok(false));
      child.once("spawn", () => {
        child.unref();
        ok(true);
      });
    } catch {
      ok(false);
    }
  });
}

// src/port.mjs
var DEFAULT_PORT = 4747;
var PORT_TRIES = 10;
async function startOnStablePort(start, { base = DEFAULT_PORT, tries = PORT_TRIES } = {}) {
  for (let i = 0; i < tries; i++) {
    const port = base + i;
    if (port > 65535) break;
    try {
      return await start(port);
    } catch (e) {
      const code = (
        /** @type {{ code?: string }} */
        e?.code
      );
      if (code !== "EADDRINUSE" && code !== "EACCES") throw e;
    }
  }
  return start(0);
}

// src/set.mjs
var SET_USAGE = `Usage:
  crafthall-hq set <agent-id> persona=<name> [--repo <path>] [--yes]

Shows the diff first and changes the files only after you confirm (or with --yes). An empty value removes the key.
${WRITE_CLAIM.replace(/`/g, "")} Agent ids are never renamed. ${COMMIT_FIRST}`;
function parseSet(argv) {
  const o = { cmd: (
    /** @type {const} */
    "set"
  ), repo: ".", yes: false, request: {} };
  const positional = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--yes") o.yes = true;
    else if (a === "--repo") {
      if (!argv[i + 1] || argv[i + 1].startsWith("--")) return { ...o, error: "--repo needs a path" };
      o.repo = argv[++i];
    } else if (a.startsWith("-")) return { ...o, error: `unknown option ${a}` };
    else positional.push(a);
  }
  const [target, ...pairs] = positional;
  if (!target || !pairs.length) return { ...o, error: "crafthall-hq set needs a target and at least one key=value" };
  const kv = {};
  for (const p of pairs) {
    const at = p.indexOf("=");
    if (at < 1) return { ...o, error: `expected key=value, got "${p}"` };
    kv[p.slice(0, at)] = p.slice(at + 1);
  }
  if (target.startsWith("team:")) return { ...o, error: "team editing is not available (parked, #851); Crafthall HQ can change only persona" };
  const bad = Object.keys(kv).filter((k) => k !== "persona");
  if (bad.length) return { ...o, error: `Crafthall HQ can change only the persona of an agent, not ${bad.join(", ")} (ids are never renamed)` };
  o.request = { agents: [{ id: target, ...Object.fromEntries(Object.entries(kv).map(([k, v]) => [k, v || null])) }] };
  return o;
}
async function runSet(o, io) {
  if (o.error) {
    io.err(`crafthall-hq: ${o.error}

${SET_USAGE}`);
    return 2;
  }
  let plan;
  try {
    plan = planIdentity(o.repo, o.request);
  } catch (e) {
    if (e instanceof WriteRefused) {
      io.err(`crafthall-hq: nothing changed \u2013 ${e.message}`);
      return e.code === "bad-request" || e.code === "not-writable-key" ? 2 : 1;
    }
    throw e;
  }
  for (const c of plan.changes) io.out(c.diff);
  for (const w of plan.warnings) io.err(`crafthall-hq: warning \u2013 ${w}`);
  io.out(WRITE_CLAIM.replace(/`/g, ""));
  if (!o.yes) {
    if (!io.interactive) {
      io.err("crafthall-hq: nothing changed \u2013 rerun with --yes to apply this diff.");
      return 1;
    }
    const a = (await io.ask(`Apply ${plan.changes.length === 1 ? "this change" : `these ${plan.changes.length} changes`}? [y/N] `)).trim().toLowerCase();
    if (a !== "y" && a !== "yes") {
      io.err("crafthall-hq: nothing changed.");
      return 1;
    }
  }
  let done;
  try {
    done = applyIdentity(o.repo, { ...o.request, hashes: Object.fromEntries(plan.changes.map((c) => [c.path, c.hash])) });
  } catch (e) {
    if (e instanceof WriteRefused) {
      io.err(`crafthall-hq: nothing changed \u2013 ${e.message}`);
      return 1;
    }
    throw e;
  }
  io.out(`changed: ${done.written.join(", ")}`);
  const team = buildTeam(collectRepo(o.repo, { warn: () => void 0, teamLabels: repoTeamLabels(o.repo) }).snapshot);
  for (const a of o.request.agents ?? []) {
    const now = team.agents.find((x) => x.id === a.id);
    const t = team.teams.find((x) => x.id === now?.team);
    if (now) io.out(`re-scan: ${now.id} \u2013 persona ${now.persona || "(none)"}, team ${t?.label ?? now.team}`);
  }
  return 0;
}

// src/offline-only/sign-in.mjs
var offerSignIn = async () => false;
var runLogin = () => 2;
var runLogout = () => 2;

// src/cli.mjs
var VERSION = true ? "0.1.0+a1ad6629" : "0.0.0-dev";
var CHANNEL = true ? "public" : "dev";
var VERSION_LABEL = `${VERSION} (${CHANNEL} channel)`;
var USAGE2 = usageFor(CHANNEL);
var out = (s) => process.stdout.write(s.endsWith("\n") ? s : `${s}
`);
var err = (s) => process.stderr.write(`${s}
`);
function selfCommand() {
  const main2 = process.argv[1] || CLI_BIN;
  if (basename2(main2) === CLI_BIN || process.env.npm_lifecycle_event === "npx") return CLI_BIN;
  const rel = relative3(process.cwd(), main2);
  return `node ${rel.startsWith("..") ? main2 : rel}`;
}
function loadCheck(path) {
  const data = JSON.parse(readFileSync5(path, "utf8"));
  if (!data || !data.quality || !Array.isArray(data.quality.findings)) throw new Error("no quality.findings \u2013 save it with crafthall-hq --save-check <file>");
  return data;
}
function runCompare(o) {
  const loaded = [];
  for (const f of o.files) {
    try {
      loaded.push(loadCheck(f));
    } catch (e) {
      err(`crafthall-hq compare: cannot read ${f}: ${e instanceof Error ? e.message : e}`);
      return 2;
    }
  }
  const result = compareChecks(loaded[0], loaded[1]);
  if (o.json) out(JSON.stringify(result, null, 2));
  else process.stdout.write(formatText(result, { allowRuleChange: o.allowRuleChange }));
  return result.comparability.comparable ? 0 : 2;
}
var untilStopped = () => new Promise((ok) => {
  process.once("SIGINT", ok);
  process.once("SIGTERM", ok);
});
function reportOf(r, label) {
  const summary = r.summary ?? { agents: 0, teams: 0, handoffs: 0 };
  return { generatedAt: r.generatedAt, label, repo: r.repoName, commit: r.commit, filesRead: r.filesRead, skills: r.skills, agents: r.team.agents, teams: r.team.teams, summary: { agents: summary.agents, teams: summary.teams, handoffs: summary.handoffs }, snapshot: r.snapshot, portraits: {}, notChecked: r.notChecked ?? [], rerun: r.rerun, ...r.offline ? { offline: true } : {}, ...r.empty ? { empty: r.empty } : {} };
}
async function openView({ o, viewerDir, r, recheck }) {
  const label = r.repoName.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/^-+|-+$/g, "") || "repo";
  const report = reportOf(r, label);
  const portraitsDir = portraitsDirOf(r.repo, readRepoConfig(r.repo));
  const { portraits, files: portraitFiles } = portraitEntries(label, findPortraits(portraitsDir, r.team.agents.map((a) => a.id)), portraitsDir);
  report.portraits = portraits;
  let view;
  try {
    const local = r.offline ? { check: (body) => offlineResult(body), gaps: (body) => offlineGaps(body) } : void 0;
    const write = {
      token: sessionToken(),
      plan: (body) => planIdentity(r.repo, body),
      apply: (body) => applyIdentity(r.repo, body),
      rescan: async () => {
        const n = await recheck();
        return n && n.team ? { ...reportOf({ ...n, rerun: r.rerun, offline: r.offline }, label), portraits: report.portraits } : report;
      }
    };
    view = await startOnStablePort((port) => startViewer({ viewerDir, report, engine: o.engine, key: o.key, auth: engineAuth({ engine: o.engine, env: process.env, key: o.key }), version: VERSION, offline: local, portraits: portraitFiles, port, write }));
  } catch (e) {
    err(`crafthall-hq: cannot start the web view (${e instanceof Error ? e.message : e})`);
    return null;
  }
  const say = o.json ? err : out;
  say(`
Web view: ${view.url}  (${r.offline ? "all checks, offline" : `engine ${o.engine}`}; served from this machine only \u2013 stop with Ctrl+C)`);
  if (!o.noBrowser && !await openBrowser(view.url)) say("crafthall-hq: could not start a browser \u2013 open the address above yourself.");
  await untilStopped();
  await view.close();
  return true;
}
async function runCheck(o) {
  const viewerDir = o.open ? findViewer(dirname2(fileURLToPath(import.meta.url))) : null;
  if (o.open && !viewerDir) {
    err("crafthall-hq: --open needs the built web view (a viewer folder next to this file), which a source run does not have. Use the npm package or the Claude Code plugin, or build it with: npx nx build athena. Nothing was checked.");
    return 2;
  }
  const shellArg = (a) => /^[\w./:@=+-]+$/.test(a) ? a : `'${a.replace(/'/g, `'\\''`)}'`;
  const self = selfCommand();
  const rerunArgs = [];
  const argv = commandArgv(process.argv.slice(2));
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--save-check") i++;
    else if (argv[i] !== "--yes") rerunArgs.push(argv[i]);
  }
  const rerun = [self, ...rerunArgs.map(shellArg)].join(" ");
  const viewArgs = [];
  for (let i = 0; i < rerunArgs.length; i++) {
    if (rerunArgs[i] === "--port") i++;
    else if (!["--open", "--no-browser"].includes(rerunArgs[i]) && !rerunArgs[i].startsWith("--port=")) viewArgs.push(rerunArgs[i]);
  }
  const main2 = resolve6(process.argv[1] || "");
  const fromPlugin = process.env.CLAUDE_PLUGIN_ROOT && main2 === resolve6(process.env.CLAUDE_PLUGIN_ROOT, "scripts", "athena.mjs") || /[\\/]plugin[\\/]scripts[\\/]athena\.mjs$/.test(main2);
  const viewRerun = [fromPlugin ? FIRST_RUN : self, ...viewArgs.map(shellArg)].join(" ");
  const interactive = !!process.stdin.isTTY && !o.json;
  const ask = async (q) => {
    const rl = createInterface2({ input: process.stdin, output: process.stderr });
    try {
      return await rl.question(q);
    } finally {
      rl.close();
    }
  };
  const signedIn = !!readSession(o.engine, process.env);
  const offline = checkMode({ engineExplicit: o.engineExplicit, key: o.key, store: o.store, signedIn }) === "offline";
  const plan = offline ? "off" : planStore({ engine: o.engine, ui: o.ui, store: o.store, open: o.open, signedIn, signInAvailable: signInAvailable(o.engine, process.env), interactive });
  const store = plan === "store" ? true : plan === "ask-sign-in" ? () => offerSignIn(o, ask) : false;
  const checkOpts = { path: o.path, engine: o.engine, offline, key: o.key, all: o.all, yes: o.yes, env: process.env, interactive, ask, say: err, version: VERSION_LABEL, rerun, compareCmd: `${self} compare`, ui: o.ui, store };
  const r = await checkRepo(checkOpts);
  const recheck = () => checkRepo({ ...checkOpts, yes: true, interactive: false, say: () => void 0, store: false });
  if (!r.lines) {
    (r.code === 3 ? out : err)(r.message);
    if (r.code === 3 && o.open && r.empty) await openView({ o, viewerDir, r: { ...r, rerun: viewRerun, offline }, recheck });
    return r.code;
  }
  const { lines: lines2, result, scope, notChecked } = r;
  let code = r.code;
  if (o.json) out(JSON.stringify({ verdict: lines2[0], exitCode: code, ...r.offline ? { offline: true } : {}, scope, notChecked, result, ...r.page ? { resultPage: { url: r.page.url, expiresAt: r.page.expiresAt } } : {} }, null, 2));
  else out((o.quiet ? lines2.slice(0, 1) : lines2).join("\n"));
  if (r.page && !o.json) {
    out("");
    await showResultPage({ page: r.page, interactive: interactive && !!process.stdout.isTTY, noOpen: o.noOpen, say: out, warn: err, opener: openBrowser });
  } else if (r.stored && !r.page) err("\ncrafthall-hq: the engine did not keep a result page for this check (no result id in its answer).");
  else if (plan === "hint" && !o.json) err(`
${SIGN_IN_HINT}`);
  if (o.saveCheck) {
    const ruleKey = (result.rules || []).map((x) => [x.id, x.title, x.tier, x.category]).sort((x, y) => String(x[0]).localeCompare(String(y[0])));
    const rulesHash = createHash2("sha256").update(JSON.stringify(ruleKey)).digest("hex").slice(0, 16);
    const check2 = { repo: r.repoName, commit: r.commit, generatedAt: r.generatedAt, engineVersion: result.version, rulesHash, rulesBuild: result.rulesBuild, tier: result.tier, ...result.offline ? { offline: true } : {}, quality: result.quality };
    const target = resolve6(o.saveCheck);
    try {
      mkdirSync(dirname2(target), { recursive: true });
      writeFileSync2(target, JSON.stringify(check2, null, 2) + "\n");
      if (!o.quiet && !o.json) out(`
check saved: ${relative3(process.cwd(), target) || target}`);
    } catch (e) {
      err(`crafthall-hq: cannot save the check to ${target} (${e instanceof Error ? e.message : e})`);
      code = 1;
    }
  }
  if (o.open) await openView({ o, viewerDir, r: { ...r, rerun: viewRerun }, recheck });
  return code;
}
async function main() {
  if (process.argv[2] === "set") {
    if (process.argv.includes("--help") || process.argv.includes("-h")) {
      out(SET_USAGE);
      return 0;
    }
    const ask = async (q) => {
      const rl = createInterface2({ input: process.stdin, output: process.stderr });
      try {
        return await rl.question(q);
      } finally {
        rl.close();
      }
    };
    return runSet(parseSet(process.argv.slice(3)), { out, err, interactive: !!process.stdin.isTTY, ask });
  }
  const o = parseArgs(process.argv.slice(2), process.env);
  if (o.cmd === "help") {
    out(USAGE2);
    return 0;
  }
  if (o.cmd === "version") {
    out(`crafthall-hq ${VERSION_LABEL}, engine ${engineUrl("", process.env)}`);
    return 0;
  }
  if (o.error) {
    err(`crafthall-hq: ${o.error}

${USAGE2}`);
    return 2;
  }
  if (o.cmd === "login") return runLogin(o);
  if (o.cmd === "logout") return runLogout(o);
  if (o.cmd === "mcp") return serveMcp({ engine: o.engine, engineExplicit: o.engineExplicit, key: o.key, version: VERSION, versionLabel: VERSION_LABEL, env: process.env });
  return o.cmd === "compare" ? runCompare(o) : runCheck(o);
}
process.exitCode = await main();
