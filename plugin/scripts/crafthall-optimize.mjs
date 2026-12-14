#!/usr/bin/env node

// ../../libs/crafthall-optimize-engine/src/schema.ts
var SCHEMA_VERSION = "1.5.0";
var SCHEMA_ID = "urn:crafthall:optimize:record:v1";
var SEMVER = "^(0|[1-9][0-9]*)\\.(0|[1-9][0-9]*)\\.(0|[1-9][0-9]*)(-[0-9A-Za-z.-]+)?$";
var REPO_RELATIVE_PATH = "^(?![A-Za-z]:)(?!~)(?!/)(?!.*(^|/)\\.\\.(/|$))(?!.*\\\\)[^\\u0000-\\u001f]{1,512}$";
var recordSchemaV1 = {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  $id: SCHEMA_ID,
  title: "Crafthall Optimize record v1",
  description: "A fixture or a comparison record of Crafthall Optimize, stored locally under <repo>/.crafthall/optimize/.",
  oneOf: [{ $ref: "#/$defs/fixture" }, { $ref: "#/$defs/comparison" }],
  $defs: {
    costLabel: { type: "string", enum: ["api-billing", "api-equivalent-estimate", "subscription-capacity", "usage-credits"], description: "One of the four cost labels." },
    schemaVersion: { type: "string", pattern: "^1\\.(0|[1-9][0-9]*)\\.(0|[1-9][0-9]*)$", description: "Semver of the record schema; major 1." },
    semver: { type: "string", pattern: SEMVER },
    timestamp: { type: "string", pattern: "^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\\.[0-9]{1,3})?Z$", description: "UTC, ISO 8601." },
    name: { type: "string", pattern: "^[a-z0-9][a-z0-9-]{0,62}$" },
    commit: { type: "string", pattern: "^[0-9a-f]{40}([0-9a-f]{24})?$", description: "Full git commit id (SHA-1 or SHA-256)." },
    hash: { type: "string", pattern: "^sha256(-salted)?:[0-9a-f]{64}$", description: "Hash of content that is never stored itself." },
    repoPath: { type: "string", pattern: REPO_RELATIVE_PATH, description: "Repo-relative POSIX path." },
    nonNegInt: { type: "integer", minimum: 0 },
    usd: { type: "number", minimum: 0, maximum: 1e5 },
    arm: { type: "string", enum: ["baseline", "changed"] },
    passCount: {
      type: "object",
      additionalProperties: false,
      required: ["passed", "total"],
      properties: { passed: { $ref: "#/$defs/nonNegInt" }, total: { $ref: "#/$defs/nonNegInt" } }
    },
    fixture: {
      type: "object",
      additionalProperties: false,
      required: ["schemaVersion", "kind", "name", "createdAt", "commit", "promptHash", "check", "caps", "oracleTools"],
      properties: {
        schemaVersion: { $ref: "#/$defs/schemaVersion" },
        kind: { const: "fixture" },
        name: { $ref: "#/$defs/name" },
        createdAt: { $ref: "#/$defs/timestamp" },
        commit: { $ref: "#/$defs/commit" },
        promptHash: { $ref: "#/$defs/hash" },
        promptFile: { $ref: "#/$defs/repoPath" },
        check: { type: "string", minLength: 1, maxLength: 500, description: "The success command; its exit code is the oracle." },
        caps: {
          type: "object",
          additionalProperties: false,
          required: ["timeoutMin", "maxBudgetUsd"],
          properties: {
            timeoutMin: { type: "number", exclusiveMinimum: 0, maximum: 240 },
            maxBudgetUsd: { type: "number", exclusiveMinimum: 0, maximum: 100 }
          }
        },
        oracleTools: {
          type: "array",
          maxItems: 32,
          items: {
            type: "object",
            additionalProperties: false,
            required: ["name", "version"],
            properties: { name: { type: "string", pattern: "^[A-Za-z0-9@._/-]{1,64}$" }, version: { type: "string", pattern: "^[0-9A-Za-z.+_-]{1,64}$" } }
          }
        }
      }
    },
    comparison: {
      type: "object",
      additionalProperties: false,
      required: ["schemaVersion", "kind", "id", "createdAt", "status", "versions", "hashes", "change", "fixtures", "arms", "plan", "runs", "exclusions", "result", "verdict"],
      properties: {
        schemaVersion: { $ref: "#/$defs/schemaVersion" },
        kind: { const: "comparison" },
        id: { type: "string", pattern: "^[0-9]{8}T[0-9]{6}Z-[0-9a-f]{8}$", description: "UTC start time plus 8 hex of the diff hash." },
        createdAt: { $ref: "#/$defs/timestamp" },
        status: { type: "string", enum: ["complete", "incomplete"] },
        stop: {
          type: "string",
          enum: ["run-cap", "claude-code-version", "interrupted", "error"],
          description: "Since 1.4.0: why an incomplete record stopped. `interrupted` (Ctrl-C or a kill) caps the verdict at likely-saving."
        },
        metric: {
          type: "string",
          enum: ["tokens", "cost"],
          description: "Since 1.5.0: what the verdict measures \u2013 token use per run or total_cost_usd. Absent = cost. result.costRatio and result.ci95 hold the ratio of this metric."
        },
        auth: { type: "string", enum: ["api-key", "subscription"], description: "How the runs authenticated (`compare --auth`; since 1.1.0). The mode only, never a key or token." },
        labels: {
          type: "object",
          additionalProperties: false,
          required: ["billing", "measurementCost", "saving"],
          description: "Cost labels (since 1.2.0): the billing mode at compare time (`config set billing`) and the label of the measurement cost and of a saving.",
          properties: {
            billing: { type: "string", enum: ["api", "subscription", "credits", "unset"] },
            measurementCost: { $ref: "#/$defs/costLabel" },
            saving: { $ref: "#/$defs/costLabel" }
          }
        },
        versions: {
          type: "object",
          additionalProperties: false,
          required: ["optimize", "claudeCode", "model"],
          properties: {
            optimize: { $ref: "#/$defs/semver" },
            claudeCode: { type: "string", pattern: "^[0-9A-Za-z.+_ ()-]{1,64}$" },
            model: { type: "string", pattern: "^[0-9A-Za-z.:@_-]{1,128}$", description: "Resolved model id." },
            effort: { type: "string", pattern: "^[a-z]{1,16}$" },
            modelByArm: {
              type: "object",
              additionalProperties: false,
              description: "Since 1.3.0: the model of each arm's first counted run (since 1.4.0 each fixture of an arm pins its own model); an arm without a counted run is absent.",
              properties: {
                baseline: { type: "string", pattern: "^[0-9A-Za-z.:@_-]{1,128}$" },
                changed: { type: "string", pattern: "^[0-9A-Za-z.:@_-]{1,128}$" }
              }
            }
          }
        },
        hashes: {
          type: "object",
          additionalProperties: false,
          required: ["config", "diff", "pluginList"],
          properties: { config: { $ref: "#/$defs/hash" }, diff: { $ref: "#/$defs/hash" }, pluginList: { $ref: "#/$defs/hash" } }
        },
        change: {
          type: "object",
          additionalProperties: false,
          required: ["changedFiles"],
          properties: { changedFiles: { type: "array", maxItems: 1e3, items: { $ref: "#/$defs/repoPath" }, description: "Repo-relative paths the change touches." } }
        },
        fixtures: {
          type: "array",
          minItems: 1,
          maxItems: 50,
          items: {
            type: "object",
            additionalProperties: false,
            required: ["name", "commit", "promptHash"],
            properties: { name: { $ref: "#/$defs/name" }, commit: { $ref: "#/$defs/commit" }, promptHash: { $ref: "#/$defs/hash" } }
          }
        },
        arms: {
          type: "array",
          minItems: 2,
          maxItems: 2,
          items: {
            type: "object",
            additionalProperties: false,
            required: ["arm", "configHash"],
            properties: { arm: { $ref: "#/$defs/arm" }, configHash: { $ref: "#/$defs/hash" } }
          }
        },
        plan: {
          type: "object",
          additionalProperties: false,
          required: ["runsPerArm", "cv", "mde", "expectedCostUsd", "maxRuns", "maxBudgetUsdPerRun"],
          properties: {
            runsPerArm: { type: "integer", minimum: 1 },
            cv: { type: "number", exclusiveMinimum: 0, maximum: 10 },
            mde: { type: "number", minimum: 0, maximum: 1, description: "Planned minimum detectable effect as a fraction." },
            expectedCostUsd: { $ref: "#/$defs/usd" },
            paybackMonths: { type: ["number", "null"], minimum: 0 },
            maxRuns: { type: "integer", minimum: 1 },
            maxBudgetUsdPerRun: { type: "number", exclusiveMinimum: 0, maximum: 100 }
          }
        },
        runs: {
          type: "array",
          maxItems: 1e4,
          items: {
            type: "object",
            additionalProperties: false,
            required: ["seq", "fixture", "arm", "oracleExitCode", "metrics"],
            properties: {
              seq: { $ref: "#/$defs/nonNegInt" },
              fixture: { $ref: "#/$defs/name" },
              arm: { $ref: "#/$defs/arm" },
              oracleExitCode: { type: ["integer", "null"], minimum: 0, maximum: 255 },
              metrics: {
                type: "object",
                additionalProperties: false,
                required: ["inputTokens", "cacheCreation5mTokens", "cacheCreation1hTokens", "cacheReadTokens", "outputTokens", "totalCostUsd", "durationApiMs", "model"],
                properties: {
                  inputTokens: { $ref: "#/$defs/nonNegInt" },
                  cacheCreation5mTokens: { $ref: "#/$defs/nonNegInt" },
                  cacheCreation1hTokens: { $ref: "#/$defs/nonNegInt" },
                  cacheReadTokens: { $ref: "#/$defs/nonNegInt" },
                  outputTokens: { $ref: "#/$defs/nonNegInt" },
                  totalCostUsd: { $ref: "#/$defs/usd" },
                  durationApiMs: { $ref: "#/$defs/nonNegInt" },
                  model: { type: "string", pattern: "^[0-9A-Za-z.:@_-]{1,128}$" },
                  modelUsageTokens: {
                    type: "object",
                    additionalProperties: false,
                    required: ["input", "cacheWrite", "cacheRead", "output"],
                    description: "Since 1.5.0: tokens summed over every model of modelUsage (cache write = 5m + 1h).",
                    properties: {
                      input: { $ref: "#/$defs/nonNegInt" },
                      cacheWrite: { $ref: "#/$defs/nonNegInt" },
                      cacheRead: { $ref: "#/$defs/nonNegInt" },
                      output: { $ref: "#/$defs/nonNegInt" }
                    }
                  }
                }
              }
            }
          }
        },
        exclusions: {
          type: "array",
          maxItems: 1e4,
          items: {
            type: "object",
            additionalProperties: false,
            required: ["seq", "reason"],
            properties: { seq: { $ref: "#/$defs/nonNegInt" }, reason: { type: "string", enum: ["model-fallback", "run-error", "timeout", "budget-cap"] } }
          }
        },
        result: {
          type: "object",
          additionalProperties: false,
          required: ["costRatio", "ci95", "passes"],
          properties: {
            costRatio: { type: ["number", "null"], exclusiveMinimum: 0, description: "Geometric-mean ratio changed \xF7 baseline of the record metric (cost, or token use when metric is tokens); null when not computable." },
            ci95: {
              oneOf: [{ type: "null" }, { type: "array", minItems: 2, maxItems: 2, items: { type: "number", exclusiveMinimum: 0 } }]
            },
            passes: {
              type: "object",
              additionalProperties: false,
              required: ["baseline", "changed"],
              properties: { baseline: { $ref: "#/$defs/passCount" }, changed: { $ref: "#/$defs/passCount" } }
            }
          }
        },
        verdict: {
          type: "object",
          additionalProperties: false,
          required: ["code", "text"],
          properties: {
            code: { type: "string", enum: ["measured-saving", "likely-saving", "not-enough-evidence"] },
            text: { type: "string", minLength: 1, maxLength: 500 }
          }
        }
      }
    }
  }
};

// ../../libs/crafthall-optimize-engine/src/validate.ts
var SUPPORTED = /* @__PURE__ */ new Set([
  "$schema",
  "$id",
  "$ref",
  "$defs",
  "title",
  "description",
  "type",
  "const",
  "enum",
  "pattern",
  "minLength",
  "maxLength",
  "minimum",
  "maximum",
  "exclusiveMinimum",
  "required",
  "properties",
  "additionalProperties",
  "items",
  "minItems",
  "maxItems",
  "oneOf"
]);
var typeOf = (v) => {
  if (v === null) return "null";
  if (Array.isArray(v)) return "array";
  if (typeof v === "number") return Number.isInteger(v) ? "integer" : "number";
  return typeof v;
};
var matchesType = (v, t) => {
  const actual = typeOf(v);
  return actual === t || t === "number" && actual === "integer";
};
var ptr = (base, key) => `${base}/${String(key).replace(/~/g, "~0").replace(/\//g, "~1")}`;
var stringLength = (s) => [...s].length;
var patternCache = /* @__PURE__ */ new Map();
var regex = (p) => {
  let r = patternCache.get(p);
  if (!r) patternCache.set(p, r = new RegExp(p, "u"));
  return r;
};
function validateAgainst(schema, value, root = schema, path = "") {
  for (const k of Object.keys(schema)) if (!SUPPORTED.has(k)) throw new Error(`schema keyword "${k}" is not supported by the Optimize validator`);
  const errors = [];
  const fail = (message, at = path) => void errors.push({ path: at, message });
  if (typeof schema["$ref"] === "string") {
    const ref = schema["$ref"];
    const m = /^#\/\$defs\/([A-Za-z0-9_-]+)$/.exec(ref);
    const target = m ? root["$defs"]?.[m[1]] : void 0;
    if (!target) throw new Error(`unresolvable $ref ${ref}`);
    errors.push(...validateAgainst(target, value, root, path));
  }
  if (Array.isArray(schema["oneOf"])) {
    const branches = schema["oneOf"].map((s) => validateAgainst(s, value, root, path));
    const passing = branches.filter((b) => b.length === 0).length;
    if (passing !== 1) {
      if (passing > 1) fail("matches more than one allowed shape");
      else errors.push(...branches.reduce((best, b) => b.length < best.length ? b : best));
    }
  }
  if (schema["type"] !== void 0) {
    const types = Array.isArray(schema["type"]) ? schema["type"] : [schema["type"]];
    if (!types.some((t) => matchesType(value, t))) {
      fail(`expected ${types.join(" or ")}, got ${typeOf(value)}`);
      return errors;
    }
  }
  if ("const" in schema && value !== schema["const"]) fail(`must be ${JSON.stringify(schema["const"])}`);
  if (Array.isArray(schema["enum"]) && !schema["enum"].includes(value)) fail(`must be one of ${schema["enum"].map((e) => JSON.stringify(e)).join(", ")}`);
  if (typeof value === "string") {
    if (typeof schema["minLength"] === "number" && stringLength(value) < schema["minLength"]) fail(`shorter than ${schema["minLength"]} characters`);
    if (typeof schema["maxLength"] === "number" && stringLength(value) > schema["maxLength"]) fail(`longer than ${schema["maxLength"]} characters`);
    if (typeof schema["pattern"] === "string" && !regex(schema["pattern"]).test(value)) fail("does not match the required format");
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) fail("must be a finite number");
    if (typeof schema["minimum"] === "number" && value < schema["minimum"]) fail(`must be >= ${schema["minimum"]}`);
    if (typeof schema["maximum"] === "number" && value > schema["maximum"]) fail(`must be <= ${schema["maximum"]}`);
    if (typeof schema["exclusiveMinimum"] === "number" && value <= schema["exclusiveMinimum"]) fail(`must be > ${schema["exclusiveMinimum"]}`);
  }
  if (Array.isArray(value)) {
    if (typeof schema["minItems"] === "number" && value.length < schema["minItems"]) fail(`needs at least ${schema["minItems"]} items`);
    if (typeof schema["maxItems"] === "number" && value.length > schema["maxItems"]) fail(`allows at most ${schema["maxItems"]} items`);
    if (schema["items"] && typeof schema["items"] === "object") value.forEach((item, i) => errors.push(...validateAgainst(schema["items"], item, root, ptr(path, i))));
  }
  if (typeOf(value) === "object") {
    const obj2 = value;
    const props = schema["properties"] ?? {};
    for (const req of schema["required"] ?? []) if (!(req in obj2)) fail(`missing required field "${req}"`, ptr(path, req));
    for (const [k, v] of Object.entries(obj2)) {
      if (props[k]) errors.push(...validateAgainst(props[k], v, root, ptr(path, k)));
      else if (schema["additionalProperties"] === false) fail(`unknown field "${k}"`, ptr(path, k));
    }
  }
  return errors;
}
function validateRecord(value) {
  const kind = value && typeof value === "object" && !Array.isArray(value) ? value.kind : void 0;
  const root = recordSchemaV1;
  if (kind === "fixture" || kind === "comparison") return validateAgainst({ $ref: `#/$defs/${kind}` }, value, root);
  const errors = validateAgainst(root, value, root);
  return errors.length ? errors : [{ path: "/kind", message: "missing or unknown record kind" }];
}
var formatErrors = (errors) => errors.map((e) => `${e.path || "/"}: ${e.message}`).join("; ");

// ../../libs/crafthall-optimize-engine/src/privacy.ts
var ABSOLUTE_PATH = /(?:^|[\s"'=:(,;])(?:\/(?![a-z][a-z0-9-]*(?:$|[\s"'`),;:!?]|\.(?![A-Za-z0-9])))(?=[A-Za-z0-9._-])|~[\\/]|[A-Za-z]:[\\/]|\\\\[A-Za-z0-9])/;
var SECRET_PATTERNS = [
  /sk-ant-[A-Za-z0-9_-]{8,}/,
  /\bsk-[A-Za-z0-9_-]{20,}/,
  /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}/,
  /\bgithub_pat_[A-Za-z0-9_]{20,}/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /\bxox[abprs]-[A-Za-z0-9-]{10,}/,
  /\bAIza[0-9A-Za-z_-]{30,}/,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /\b(?:api[_-]?key|token|secret|passw(?:or)?d|auth)\s*[=:]\s*['"]?[^\s'"]{8,}/i
];
var EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
var MIN_IDENTITY_LENGTH = 3;
var escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
var IDENTITY_STOP_WORDS = /* @__PURE__ */ new Set([
  "test",
  "tests",
  "testing",
  "user",
  "users",
  "admin",
  "administrator",
  "root",
  "guest",
  "owner",
  "team",
  "name",
  "dev",
  "developer",
  "build",
  "builder",
  "bot",
  "runner",
  "agent",
  "default",
  "local",
  "localhost",
  "host",
  "server",
  "main",
  "master",
  "trunk",
  "develop",
  "release",
  "feature",
  "fix",
  "docs",
  "the",
  "and",
  "for",
  "with",
  "new",
  "demo",
  "example",
  "sample",
  "node",
  "npm",
  "git",
  "github",
  "gitlab",
  "code",
  "claude",
  "app",
  "check",
  "run",
  "fixture",
  "ubuntu",
  "debian",
  "linux",
  "mac",
  "macbook",
  "pro",
  "air",
  "laptop",
  "desktop",
  "home",
  "work",
  "workstation"
]);
function identityTokens(identities = []) {
  const out = /* @__PURE__ */ new Set();
  for (const raw2 of identities) {
    const id = raw2.trim();
    for (const t of [id, .../\s/.test(id) ? id.split(/\s+/) : []])
      if (t.length >= MIN_IDENTITY_LENGTH && !IDENTITY_STOP_WORDS.has(t.toLowerCase())) out.add(t);
  }
  return [...out];
}
function findPrivacyLeaks(value, context = {}) {
  const identities = identityTokens(context.identities).map((s) => new RegExp(`(?:^|[^A-Za-z0-9])${escapeRegExp(s)}(?:$|[^A-Za-z0-9])`, "i"));
  const leaks = [];
  const check = (s, path) => {
    if (ABSOLUTE_PATH.test(s)) leaks.push({ path, kind: "absolute-path" });
    if (SECRET_PATTERNS.some((r) => r.test(s))) leaks.push({ path, kind: "secret" });
    if (EMAIL.test(s)) leaks.push({ path, kind: "email" });
    if (identities.some((r) => r.test(s))) leaks.push({ path, kind: "identity" });
  };
  const walk = (v, path) => {
    if (typeof v === "string") check(v, path);
    else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}/${i}`));
    else if (v && typeof v === "object")
      for (const [k, x] of Object.entries(v)) {
        check(k, `${path}/${k}`);
        walk(x, `${path}/${k}`);
      }
  };
  walk(value, "");
  return leaks;
}
function toRepoRelativePath(path, repoRoot) {
  const norm = (p) => p.replace(/\\/g, "/").split("/").filter((s) => s !== "" && s !== ".");
  const isAbs = (p) => /^(?:\/|[A-Za-z]:[\\/]|\\\\)/.test(p);
  const resolve6 = (segments) => {
    const out = [];
    for (const s of segments) {
      if (s === "..") {
        if (!out.length) return null;
        out.pop();
      } else out.push(s);
    }
    return out;
  };
  if (!isAbs(repoRoot)) throw new Error("repoRoot must be an absolute path");
  const root = resolve6(norm(repoRoot));
  const full = resolve6(isAbs(path) ? norm(path) : [...norm(repoRoot), ...norm(path)]);
  if (!root || !full || full.length <= root.length) return null;
  const caseFold = /^[A-Za-z]:/.test(repoRoot) ? (s) => s.toLowerCase() : (s) => s;
  for (let i = 0; i < root.length; i++) if (caseFold(root[i]) !== caseFold(full[i])) return null;
  return full.slice(root.length).join("/");
}

// ../../libs/crafthall-optimize-engine/src/fixture-config.ts
var HOOK_SETTINGS_FILES = [".claude/settings.json", ".claude/settings.local.json"];
var MCP_FILE = ".mcp.json";
var FIXTURE_CONFIG_FILES = [...HOOK_SETTINGS_FILES, MCP_FILE];
var SAFE_NAME = /^[A-Za-z0-9._@-]{1,64}$/;
var shown = (name) => SAFE_NAME.test(name) ? name : "<unnamed>";
var isObject = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
function hookCount(groups) {
  if (!Array.isArray(groups)) return isObject(groups) ? 1 : 0;
  return groups.reduce((n, g) => n + (isObject(g) && Array.isArray(g["hooks"]) ? g["hooks"].length : isObject(g) ? 1 : 0), 0);
}
function findFixtureConfigRisks(read) {
  const out = { hooks: [], mcpServers: [], unreadable: [] };
  const parse2 = (file) => {
    const text = read(file);
    if (text === void 0) return null;
    try {
      const v = JSON.parse(text);
      return isObject(v) ? v : null;
    } catch {
      out.unreadable.push(file);
      return null;
    }
  };
  for (const file of HOOK_SETTINGS_FILES) {
    const s = parse2(file);
    if (!s) continue;
    if (isObject(s["hooks"]))
      for (const [event, groups] of Object.entries(s["hooks"])) {
        const count2 = hookCount(groups);
        if (count2 > 0) out.hooks.push({ file, event: shown(event), count: count2 });
      }
    if (isObject(s["mcpServers"])) for (const name of Object.keys(s["mcpServers"])) out.mcpServers.push({ file, name: shown(name) });
  }
  const mcp = parse2(MCP_FILE);
  if (mcp && isObject(mcp["mcpServers"])) for (const name of Object.keys(mcp["mcpServers"])) out.mcpServers.push({ file: MCP_FILE, name: shown(name) });
  return out;
}
var hasFixtureConfigRisks = (r) => r.hooks.length > 0 || r.mcpServers.length > 0 || r.unreadable.length > 0;
function describeFixtureConfigRisks(r) {
  return [
    ...r.hooks.map((h) => `hook ${h.event} \xD7${h.count} (${h.file})`),
    ...r.mcpServers.map((m) => `MCP server ${m.name} (${m.file})`),
    ...r.unreadable.map((f) => `${f} is not valid JSON and could not be checked`)
  ];
}
function fixtureConfigWarning(r, bin) {
  return [
    "Security note: this repository configures hooks or MCP servers that Claude Code starts on its own (only these were checked):",
    ...describeFixtureConfigRisks(r).map((l) => `  - ${l}`),
    "Without --bare, a `claude -p` run starts these hooks and connects these MCP servers with no trust dialog, so commands from this repository run on your machine. Its settings `env` block and helper commands such as apiKeyHelper also apply and were not checked.",
    `\`${bin} compare\` runs with --bare by default (--auth api-key), which does not start them; --bare is not a sandbox, and the fixture's check command still runs this repository's code. With --auth subscription it refuses this fixture unless you pass --trust-fixture-config.`,
    "Add fixtures only from repositories whose code you trust."
  ];
}

// ../../libs/crafthall-optimize-engine/src/hash.ts
var K = new Uint32Array([
  1116352408,
  1899447441,
  3049323471,
  3921009573,
  961987163,
  1508970993,
  2453635748,
  2870763221,
  3624381080,
  310598401,
  607225278,
  1426881987,
  1925078388,
  2162078206,
  2614888103,
  3248222580,
  3835390401,
  4022224774,
  264347078,
  604807628,
  770255983,
  1249150122,
  1555081692,
  1996064986,
  2554220882,
  2821834349,
  2952996808,
  3210313671,
  3336571891,
  3584528711,
  113926993,
  338241895,
  666307205,
  773529912,
  1294757372,
  1396182291,
  1695183700,
  1986661051,
  2177026350,
  2456956037,
  2730485921,
  2820302411,
  3259730800,
  3345764771,
  3516065817,
  3600352804,
  4094571909,
  275423344,
  430227734,
  506948616,
  659060556,
  883997877,
  958139571,
  1322822218,
  1537002063,
  1747873779,
  1955562222,
  2024104815,
  2227730452,
  2361852424,
  2428436474,
  2756734187,
  3204031479,
  3329325298
]);
var rotr = (x, n) => x >>> n | x << 32 - n;
function utf8(text) {
  const out = [];
  for (const ch of text) {
    let c = ch.codePointAt(0);
    if (c >= 55296 && c <= 57343) c = 65533;
    if (c < 128) out.push(c);
    else if (c < 2048) out.push(192 | c >> 6, 128 | c & 63);
    else if (c < 65536) out.push(224 | c >> 12, 128 | c >> 6 & 63, 128 | c & 63);
    else out.push(240 | c >> 18, 128 | c >> 12 & 63, 128 | c >> 6 & 63, 128 | c & 63);
  }
  return Uint8Array.from(out);
}
function sha256Hex(input) {
  const msg = typeof input === "string" ? utf8(input) : input;
  const bitLen = msg.length * 8;
  const padded = new Uint8Array(msg.length + 9 + 63 >> 6 << 6);
  padded.set(msg);
  padded[msg.length] = 128;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 8, Math.floor(bitLen / 4294967296));
  view.setUint32(padded.length - 4, bitLen >>> 0);
  const h = new Uint32Array([1779033703, 3144134277, 1013904242, 2773480762, 1359893119, 2600822924, 528734635, 1541459225]);
  const w = new Uint32Array(64);
  for (let off = 0; off < padded.length; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(off + i * 4);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ w[i - 15] >>> 3;
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ w[i - 2] >>> 10;
      w[i] = w[i - 16] + s0 + w[i - 7] + s1 >>> 0;
    }
    let [a, b, c, d, e, f, g, hh] = [h[0], h[1], h[2], h[3], h[4], h[5], h[6], h[7]];
    for (let i = 0; i < 64; i++) {
      const t1 = hh + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + (e & f ^ ~e & g) + K[i] + w[i] >>> 0;
      const t2 = (rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + (a & b ^ a & c ^ b & c) >>> 0;
      hh = g;
      g = f;
      f = e;
      e = d + t1 >>> 0;
      d = c;
      c = b;
      b = a;
      a = t1 + t2 >>> 0;
    }
    h[0] = h[0] + a >>> 0;
    h[1] = h[1] + b >>> 0;
    h[2] = h[2] + c >>> 0;
    h[3] = h[3] + d >>> 0;
    h[4] = h[4] + e >>> 0;
    h[5] = h[5] + f >>> 0;
    h[6] = h[6] + g >>> 0;
    h[7] = h[7] + hh >>> 0;
  }
  return Array.from(h, (x) => x.toString(16).padStart(8, "0")).join("");
}
function contentHash(content, salt) {
  return salt ? `sha256-salted:${sha256Hex(`${salt}\0${content}`)}` : `sha256:${sha256Hex(content)}`;
}

// ../../libs/crafthall-optimize-engine/src/records.ts
var METRICS = ["tokens", "cost"];
var RecordSchemaError = class extends Error {
  constructor(errors) {
    super(`record does not match schema v${SCHEMA_VERSION}: ${formatErrors(errors)}`);
    this.errors = errors;
    this.name = "RecordSchemaError";
  }
  errors;
};
var RecordPrivacyError = class extends Error {
  constructor(leaks) {
    super(`record would store private data: ${leaks.map((l) => `${l.path || "/"} (${l.kind})`).join(", ")}`);
    this.leaks = leaks;
    this.name = "RecordPrivacyError";
  }
  leaks;
};
function assertStorable(record, context = {}) {
  const errors = validateRecord(record);
  if (errors.length) throw new RecordSchemaError(errors);
  const leaks = findPrivacyLeaks(record, context);
  if (leaks.length) throw new RecordPrivacyError(leaks);
  return record;
}
function createFixture(input, context = {}) {
  const promptFile = input.promptFile === void 0 ? void 0 : toRepoRelativePath(input.promptFile, input.repoRoot);
  const fixture = {
    schemaVersion: SCHEMA_VERSION,
    kind: "fixture",
    name: input.name,
    createdAt: input.createdAt,
    commit: input.commit,
    promptHash: contentHash(input.promptText, input.salt),
    ...promptFile ? { promptFile } : {},
    check: input.check,
    caps: { timeoutMin: input.caps.timeoutMin, maxBudgetUsd: input.caps.maxBudgetUsd },
    oracleTools: (input.oracleTools ?? []).map((t) => ({ name: t.name, version: t.version }))
  };
  return assertStorable(fixture, context);
}
var comparisonId = (createdAt, diffHash) => `${createdAt.replace(/\.\d+Z$/, "Z").replace(/[-:]/g, "")}-${diffHash.slice(diffHash.indexOf(":") + 1, diffHash.indexOf(":") + 9)}`;
function createComparisonRecord(input, context = {}) {
  const { content, changedFiles: rawChanged, repoRoot, salt, ...rest } = input;
  const hashes = {
    config: contentHash(content.config, salt),
    diff: contentHash(content.diff, salt),
    pluginList: contentHash(content.pluginList, salt)
  };
  const changedFiles = [...new Set(rawChanged.map((p) => toRepoRelativePath(p, repoRoot)).filter((p) => p !== null))].sort();
  const record = {
    schemaVersion: SCHEMA_VERSION,
    kind: "comparison",
    id: comparisonId(input.createdAt, hashes.diff),
    ...rest,
    hashes,
    change: { changedFiles }
  };
  return assertStorable(record, context);
}
function parseRecord(text) {
  let value;
  try {
    value = JSON.parse(text);
  } catch {
    return { ok: false, errors: [{ path: "", message: "not valid JSON" }] };
  }
  const errors = validateRecord(value);
  if (errors.length) return { ok: false, errors };
  const newer = newerMinor(value.schemaVersion);
  if (newer) return { ok: false, errors: [{ path: "/schemaVersion", message: newer }] };
  return { ok: true, record: value };
}
function newerMinor(version) {
  const [major, minor] = version.split(".").map(Number);
  const [ownMajor, ownMinor] = SCHEMA_VERSION.split(".").map(Number);
  if (major !== ownMajor || minor > ownMinor)
    return `written with record schema ${version}; this version of Crafthall Optimize reads ${ownMajor}.0 to ${ownMajor}.${ownMinor} \u2013 update it to read this record`;
  return null;
}
var serializeRecord = (record) => `${JSON.stringify(record, null, 2)}
`;

// ../../libs/crafthall-optimize-engine/src/redact.ts
var SHARE_SAFE_PATHS = /* @__PURE__ */ new Set([
  "CLAUDE.md",
  "CLAUDE.local.md",
  ".claude/CLAUDE.md",
  ".claude/settings.json",
  ".claude/settings.local.json",
  ".mcp.json"
]);
var CONFIG_KINDS = /* @__PURE__ */ new Set(["agents", "skills", "commands", "rules", "hooks", "output-styles"]);
var extension = (path) => {
  const base = path.split("/").pop() ?? "";
  const m = /(\.[A-Za-z0-9]{1,8})$/.exec(base);
  return m && m.index > 0 ? m[1] : "";
};
function redactPath(path, n) {
  if (SHARE_SAFE_PATHS.has(path)) return path;
  const parts = path.split("/");
  const name = `redacted-${n}`;
  if (parts[0] === ".claude" && parts.length > 2 && CONFIG_KINDS.has(parts[1])) {
    if (parts[1] === "skills" && parts[parts.length - 1] === "SKILL.md") return `.claude/skills/${name}/SKILL.md`;
    return `.claude/${parts[1]}/${name}${extension(path)}`;
  }
  if (parts[parts.length - 1] === "CLAUDE.md") return `${name}/CLAUDE.md`;
  return `${name}${extension(path)}`;
}
function redactRecord(record, options2) {
  if (!/^[0-9a-f]{32,}$/.test(options2.salt)) throw new RangeError("redactRecord: the salt must be at least 32 lower-case hex characters");
  const salt = options2.salt;
  const hash = (h) => contentHash(h, salt);
  const names = new Map(record.fixtures.map((f, i) => [f.name, `task-${i + 1}`]));
  const nameOf = (n) => {
    if (!names.has(n)) names.set(n, `task-${names.size + 1}`);
    return names.get(n);
  };
  const commit = (c) => sha256Hex(`${salt}\0commit\0${c}`).slice(0, c.length === 64 ? 64 : 40);
  let replaced = 0;
  const changedFiles = [...new Set(record.change.changedFiles.map((p) => SHARE_SAFE_PATHS.has(p) ? p : redactPath(p, ++replaced)))].sort();
  const createdAt = `${record.createdAt.slice(0, 10)}T00:00:00Z`;
  const hashes = { config: hash(record.hashes.config), diff: hash(record.hashes.diff), pluginList: hash(record.hashes.pluginList) };
  const redacted = {
    ...record,
    id: comparisonId(createdAt, hashes.diff),
    createdAt,
    hashes,
    change: { changedFiles },
    fixtures: record.fixtures.map((f) => ({ name: nameOf(f.name), commit: commit(f.commit), promptHash: hash(f.promptHash) })),
    arms: record.arms.map((a) => ({ arm: a.arm, configHash: hash(a.configHash) })),
    runs: record.runs.map((r) => ({ ...r, fixture: nameOf(r.fixture) }))
  };
  const text = serializeRecord(redacted);
  const originals = [
    record.id,
    ...Object.values(record.hashes),
    ...record.fixtures.flatMap((f) => [f.commit, f.promptHash]),
    ...record.arms.map((a) => a.configHash)
  ];
  if (originals.some((o) => text.includes(o.slice(o.indexOf(":") + 1))))
    throw new RecordPrivacyError([{ path: "", kind: "identity" }]);
  return assertStorable(redacted, { identities: options2.identities });
}

// ../../libs/crafthall-optimize-engine/src/labels.ts
var BILLING_MODES = ["api", "subscription", "credits"];
var isBillingMode = (v) => typeof v === "string" && BILLING_MODES.includes(v);
var COST_LABEL_NAMES = {
  "api-billing": "API billing",
  "api-equivalent-estimate": "API-equivalent estimate",
  "subscription-capacity": "subscription capacity",
  "usage-credits": "usage credits"
};
var CLIENT_SIDE_ESTIMATE = "Claude Code's client-side estimate; your bill may differ";
var ESTIMATED_NOT_MEASURED = "estimated, not measured";
var ESTIMATED_NOT_MEASURABLE = "estimated, not measurable";
var SUBSCRIPTION_QUALIFIER = "On a Pro, Max or Ultra plan a saving is plan capacity, not money; it does not lower your subscription price.";
var MEASURING_QUALIFIER = "Comparisons run on your own Claude account and use your tokens or plan capacity; the expected cost is shown before anything runs.";
var SCOPE_QUALIFIER = "Results hold for your fixtures, model and Claude Code version; re-measure after updates.";
function costLabelText(code) {
  if (code === "subscription-capacity") return `${COST_LABEL_NAMES[code]} valued at API list price, not money you pay \u2013 ${CLIENT_SIDE_ESTIMATE}`;
  return `${COST_LABEL_NAMES[code]} \u2013 ${CLIENT_SIDE_ESTIMATE}`;
}
function measurementLabel(auth, billing) {
  if (auth === "api-key") return "api-billing";
  if (billing === "api") return "api-billing";
  if (billing === "credits") return "usage-credits";
  if (billing === "subscription" || auth === "subscription") return "subscription-capacity";
  return "api-equivalent-estimate";
}
var MODEL_CHANGE_NOTE = "Anthropic does not publish how plan limits weight models, so no plan-capacity saving is claimed.";
function armModelsDiffer(models) {
  const b = models?.baseline;
  const c = models?.changed;
  return !!b && !!c && b !== c;
}
function savingLabel(billing, modelChange = false) {
  if (billing === "api") return "api-billing";
  if (modelChange && (billing === "subscription" || billing === "credits")) return "api-equivalent-estimate";
  if (billing === "subscription") return "subscription-capacity";
  if (billing === "credits") return "usage-credits";
  return "api-equivalent-estimate";
}
function costLabels(auth, billing, models) {
  return { billing: billing ?? "unset", measurementCost: measurementLabel(auth, billing), saving: savingLabel(billing, armModelsDiffer(models)) };
}
function withModelChange(labels, models) {
  if (!armModelsDiffer(models) || labels.billing !== "subscription" && labels.billing !== "credits") return labels;
  return labels.saving === "api-equivalent-estimate" ? labels : { ...labels, saving: "api-equivalent-estimate" };
}
var isModelChangeSaving = (labels) => (labels.billing === "subscription" || labels.billing === "credits") && labels.saving === "api-equivalent-estimate";
function savingMeaning(labels) {
  if (isModelChangeSaving(labels))
    return `${COST_LABEL_NAMES["api-equivalent-estimate"]}: ${MODEL_CHANGE_NOTE}${labels.billing === "subscription" ? ` ${SUBSCRIPTION_QUALIFIER}` : ""}`;
  switch (labels.billing) {
    case "api":
      return `${COST_LABEL_NAMES["api-billing"]}: a saving lowers your per-token cost (${CLIENT_SIDE_ESTIMATE}).`;
    case "subscription":
      return `${COST_LABEL_NAMES["subscription-capacity"]}: ${SUBSCRIPTION_QUALIFIER}`;
    case "credits":
      return `${COST_LABEL_NAMES["usage-credits"]}: a saving means fewer usage credits used (${CLIENT_SIDE_ESTIMATE}).`;
    default:
      return `${COST_LABEL_NAMES["api-equivalent-estimate"]} (billing mode not set; run \`crafthall-optimize config set billing <api|subscription|credits>\`): ${SUBSCRIPTION_QUALIFIER}`;
  }
}
var FORBIDDEN_CLAIMS = [
  /quality unchanged/i,
  /verified[- ]quality/i,
  /no quality loss/i,
  /\bsafe\b/i,
  /\bproves?\b/i,
  /nothing leaves/i,
  /you saved/i
];
var CURRENCY_AMOUNT = /(?:\b(?:USD|EUR|CHF|GBP)\s?\d|[$€£]\s?\d|\d\s?(?:USD|EUR|CHF|GBP)\b)/;
var SAVING_WORD = /\bsav(?:e|ed|es|ing|ings)\b/i;
var PRINTED_CI = /95% CI (\d+(?:\.\d+)?)[–-](\d+(?:\.\d+)?)/g;
var TOKEN_RESULT = /\btoken ratio\b|\bin token use\b/;
function claimViolations(lines, ctx) {
  const out = [];
  const text = lines.join("\n");
  for (const re of FORBIDDEN_CLAIMS) if (re.test(text)) out.push(`forbidden claim ${re}`);
  for (const line of lines) {
    if (!CURRENCY_AMOUNT.test(line)) continue;
    if (ctx.labels.billing !== "api" && SAVING_WORD.test(line)) out.push(`currency amount next to a saving without per-token billing: "${line}"`);
    const names = Object.values(COST_LABEL_NAMES).filter((n) => line.includes(n));
    if (names.length !== 1) out.push(`cost figure needs exactly one label, has ${names.length}: "${line}"`);
    if (!line.includes("Claude Code's client-side estimate")) out.push(`cost figure without the client-side-estimate note: "${line}"`);
  }
  if (ctx.metric === "tokens") {
    for (const [i, line] of lines.entries())
      if (CURRENCY_AMOUNT.test(line) && (TOKEN_RESULT.test(line) || ctx.report && i === 0)) out.push(`currency amount in a token-use result: "${line}"`);
  }
  if (!text.includes(MEASURING_QUALIFIER)) out.push("missing qualifier 6 (cost of measuring)");
  if (ctx.report) {
    for (const m of text.matchAll(PRINTED_CI)) {
      const lo = Number(m[1]);
      const hi = Number(m[2]);
      if (lo <= 1 && hi >= 1 && !/^Not enough evidence/.test(lines[0] ?? "")) out.push(`printed CI ${m[1]}\u2013${m[2]} contains 1 but the verdict is not "Not enough evidence"`);
    }
    if (!/measured on \d+ runs of your fixtures/.test(lines[0] ?? "")) out.push("missing qualifier 1 (measured on N runs) in the verdict line");
    if (!text.includes(SCOPE_QUALIFIER)) out.push("missing qualifier 7 (scope)");
    if ((ctx.labels.billing === "subscription" || ctx.labels.billing === "unset") && !text.includes(SUBSCRIPTION_QUALIFIER)) out.push("missing qualifier 3 (subscription)");
    if (isModelChangeSaving(ctx.labels) && !text.includes(MODEL_CHANGE_NOTE)) out.push("missing the model-change note (L6: no plan-capacity saving across models)");
  }
  return out;
}
var ClaimViolationError = class extends Error {
  constructor(violations) {
    super(`claim rules violated (legal note \xA72.2): ${violations.join("; ")}`);
    this.violations = violations;
    this.name = "ClaimViolationError";
  }
  violations;
};
function enforceClaims(lines, ctx) {
  const v = claimViolations(lines, ctx);
  if (v.length) throw new ClaimViolationError(v);
  return lines;
}

// ../../libs/crafthall-optimize-engine/src/store.ts
var STORE_DIR = ".crafthall/optimize";
var STORE_GITIGNORE = "# Crafthall Optimize local store (fixtures and comparison records). Never commit it.\n*\n";
var join = (...parts) => parts.map((p, i) => i === 0 ? p.replace(/[\\/]+$/, "") : p.replace(/^[\\/]+|[\\/]+$/g, "")).join("/");
function storeLayout(repoRoot) {
  const root = join(repoRoot, STORE_DIR);
  return { root, gitignore: join(root, ".gitignore"), salt: join(root, "salt"), fixturesDir: join(root, "fixtures"), recordsDir: join(root, "records") };
}
function initStore(fs, repoRoot) {
  const layout = storeLayout(repoRoot);
  fs.mkdirp(layout.fixturesDir);
  fs.mkdirp(layout.recordsDir);
  if (fs.readText(layout.gitignore) === void 0) fs.writeText(layout.gitignore, STORE_GITIGNORE);
  return layout;
}
var SALT = /^[0-9a-f]{32,128}$/;
function ensureSalt(fs, repoRoot, generate) {
  const layout = initStore(fs, repoRoot);
  const existing = fs.readText(layout.salt);
  if (existing !== void 0) {
    const salt2 = existing.trim();
    if (!SALT.test(salt2)) throw new Error(`the store salt file ${STORE_DIR}/salt is malformed; restore it or delete the store`);
    return salt2;
  }
  const salt = generate();
  if (!SALT.test(salt)) throw new Error("generated salt must be 32\u2013128 lower-case hex characters");
  fs.writeText(layout.salt, `${salt}
`);
  return salt;
}
function writeFixture(fs, repoRoot, fixture, context = {}) {
  assertStorable(fixture, context);
  const path = join(initStore(fs, repoRoot).fixturesDir, `${fixture.name}.json`);
  fs.writeText(path, serializeRecord(fixture));
  return path;
}
function writeComparison(fs, repoRoot, record, context = {}) {
  assertStorable(record, context);
  const path = join(initStore(fs, repoRoot).recordsDir, `${record.id}.json`);
  fs.writeText(path, serializeRecord(record));
  return path;
}
var notFound = (what) => ({ ok: false, errors: [{ path: "", message: `${what} not found` }] });
var ofKind = (r, kind) => !r.ok ? r : r.record.kind === kind ? r : { ok: false, errors: [{ path: "/kind", message: `expected a ${kind} record` }] };
var NAME = /^[a-z0-9][a-z0-9-]{0,62}$/;
var ID = /^[0-9]{8}T[0-9]{6}Z-[0-9a-f]{8}$/;
var badName = (what) => ({ ok: false, errors: [{ path: "", message: `invalid ${what}` }] });
function readFixture(fs, repoRoot, name) {
  if (!NAME.test(name)) return badName("fixture name");
  const text = fs.readText(join(storeLayout(repoRoot).fixturesDir, `${name}.json`));
  return text === void 0 ? notFound(`fixture "${name}"`) : ofKind(parseRecord(text), "fixture");
}
function readComparison(fs, repoRoot, id) {
  if (!ID.test(id)) return badName("record id");
  const text = fs.readText(join(storeLayout(repoRoot).recordsDir, `${id}.json`));
  return text === void 0 ? notFound(`record "${id}"`) : ofKind(parseRecord(text), "comparison");
}
function removeFixture(fs, repoRoot, name) {
  if (!NAME.test(name)) return false;
  return fs.remove(join(storeLayout(repoRoot).fixturesDir, `${name}.json`));
}
var listFixtures = (fs, repoRoot) => fs.list(storeLayout(repoRoot).fixturesDir).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5)).sort();
var configPath = (repoRoot) => `${storeLayout(repoRoot).root}/config.json`;
function readConfig(fs, repoRoot) {
  const text = fs.readText(configPath(repoRoot));
  if (text === void 0) return {};
  try {
    const v = JSON.parse(text);
    return v && typeof v === "object" && !Array.isArray(v) ? v : {};
  } catch {
    return {};
  }
}
function readBilling(fs, repoRoot) {
  const v = readConfig(fs, repoRoot).billing;
  return isBillingMode(v) ? v : null;
}
function writeBilling(fs, repoRoot, mode) {
  initStore(fs, repoRoot);
  fs.writeText(configPath(repoRoot), `${JSON.stringify({ ...readConfig(fs, repoRoot), billing: mode }, null, 2)}
`);
}

// ../../libs/crafthall-optimize-engine/src/fixtures.ts
var FIXTURE_DEFAULTS = { commit: "HEAD", timeoutMin: 15, maxBudgetUsd: 0.5 };
var CAP_MAX = { timeoutMin: 240, maxBudgetUsd: 100 };
var NAME2 = /^[a-z0-9][a-z0-9-]{0,62}$/;
var isFixtureName = (name) => NAME2.test(name);
function parseCap(value, cap) {
  if (value === void 0 || !/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(value.trim())) return null;
  const n = Number(value);
  return Number.isFinite(n) && n > 0 && n <= CAP_MAX[cap] ? n : null;
}
var KNOWN_TOOLS = /* @__PURE__ */ new Set([
  "node",
  "npm",
  "npx",
  "pnpm",
  "yarn",
  "bun",
  "deno",
  "tsc",
  "vitest",
  "jest",
  "nx",
  "python",
  "python3",
  "pytest",
  "uv",
  "go",
  "cargo",
  "rustc",
  "make",
  "java",
  "mvn",
  "gradle",
  "dotnet",
  "ruby",
  "bundle",
  "php",
  "composer"
]);
function oracleToolCandidates(check) {
  const out = /* @__PURE__ */ new Set(["node"]);
  for (const segment of check.split(/&&|\|\||[;|]/)) {
    const words = segment.trim().split(/\s+/).filter((w) => w && !/^[A-Za-z_][A-Za-z0-9_]*=/.test(w));
    const first = words[0];
    if (first && KNOWN_TOOLS.has(first)) out.add(first);
  }
  return [...out].sort();
}
function parseToolVersion(output) {
  const m = /(?:^|[^0-9A-Za-z.])v?(?:go)?(\d+(?:\.\d+)+(?:[-+][0-9A-Za-z.]+)*)/.exec(output);
  const v = m?.[1]?.slice(0, 64);
  return v && /^[0-9A-Za-z.+_-]{1,64}$/.test(v) ? v : null;
}
var describeFixture = (f) => ({
  name: f.name,
  commit: f.commit.slice(0, 12),
  check: f.check,
  caps: `${f.caps.timeoutMin} min, $${f.caps.maxBudgetUsd.toFixed(2)}`,
  createdAt: f.createdAt
});

// ../../libs/crafthall-optimize-engine/src/stats.ts
var ALPHA = 0.05;
var POWER = 0.8;
var BOOTSTRAP_RESAMPLES = 1e4;
var DEFAULT_CV = 0.3;
function logSigma(cv) {
  if (!(cv > 0) || !Number.isFinite(cv)) throw new RangeError(`cv must be a positive number, got ${cv}`);
  return Math.sqrt(Math.log(1 + cv * cv));
}
var planDegreesOfFreedom = (nPerArm, tasks) => 2 * (nPerArm - tasks);
var tSum = (df, alpha = ALPHA, power = POWER) => studentTQuantile(1 - alpha / 2, df) + studentTQuantile(power, df);
function minimumDetectableEffectT(cv, nPerArm, df) {
  if (!(nPerArm >= 1) || !(df > 0)) throw new RangeError(`need nPerArm >= 1 and df > 0, got ${nPerArm}, ${df}`);
  return 1 - Math.exp(-tSum(df) * logSigma(cv) * Math.sqrt(2 / nPerArm));
}
function measuredSavingMdeT(cv, nPerArm, df) {
  return 1 - VERDICT_THRESHOLDS.provenUpper * (1 - minimumDetectableEffectT(cv, nPerArm, df));
}
function mulberry32(seed) {
  let s = seed >>> 0;
  return () => {
    s = s + 1831565813 >>> 0;
    let t = s;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
var mean = (xs) => xs.reduce((s, x) => s + x, 0) / xs.length;
function stratifiedLogRatio(tasks) {
  const usable = tasks.filter((t) => t.baseline.length && t.changed.length);
  if (!usable.length) return null;
  return mean(usable.map((t) => mean(t.changed.map(Math.log)) - mean(t.baseline.map(Math.log))));
}
function geometricCostRatio(tasks) {
  const d = stratifiedLogRatio(tasks);
  return d === null ? null : Math.exp(d);
}
function quantileSorted(sorted, q) {
  const h = (sorted.length - 1) * q;
  const lo = Math.floor(h);
  const hi = Math.ceil(h);
  return sorted[lo] + (h - lo) * (sorted[hi] - sorted[lo]);
}
function bootstrapRatioCi(tasks, options2) {
  const usable = tasks.filter((t) => t.baseline.length && t.changed.length).map((t) => ({ a: t.baseline.map(Math.log), b: t.changed.map(Math.log) }));
  if (!usable.length) return null;
  const resamples = options2.resamples ?? BOOTSTRAP_RESAMPLES;
  const level = options2.level ?? 0.95;
  const rand = mulberry32(options2.seed);
  const draw = (xs) => {
    let s = 0;
    for (let i = 0; i < xs.length; i++) s += xs[Math.floor(rand() * xs.length)];
    return s / xs.length;
  };
  const stats = new Float64Array(resamples);
  for (let r = 0; r < resamples; r++) {
    let sum = 0;
    for (const t of usable) {
      const ma = draw(t.a);
      const mb = draw(t.b);
      sum += mb - ma;
    }
    stats[r] = sum / usable.length;
  }
  const sorted = Array.from(stats).sort((x, y) => x - y);
  const tail = (1 - level) / 2;
  return [Math.exp(quantileSorted(sorted, tail)), Math.exp(quantileSorted(sorted, 1 - tail))];
}
var ciContainsOne = (ci) => ci[0] <= 1 && ci[1] >= 1;
function lnGamma(x) {
  const g = [0.9999999999998099, 676.5203681218851, -1259.1392167224028, 771.3234287776531, -176.6150291621406, 12.507343278686905, -0.13857109526572012, 9984369578019572e-21, 15056327351493116e-23];
  if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - lnGamma(1 - x);
  x -= 1;
  let a = g[0];
  const t = x + 7.5;
  for (let i = 1; i < 9; i++) a += g[i] / (x + i);
  return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
}
function betaContinuedFraction(x, a, b) {
  const tiny = 1e-300;
  let c = 1;
  let d = 1 - (a + b) * x / (a + 1);
  d = 1 / (Math.abs(d) < tiny ? tiny : d);
  let h = d;
  for (let m = 1; m <= 300; m++) {
    const m2 = 2 * m;
    for (const num3 of [m * (b - m) * x / ((a + m2 - 1) * (a + m2)), -(a + m) * (a + b + m) * x / ((a + m2) * (a + m2 + 1))]) {
      d = 1 + num3 * d;
      d = 1 / (Math.abs(d) < tiny ? tiny : d);
      c = 1 + num3 / c;
      if (Math.abs(c) < tiny) c = tiny;
      h *= d * c;
    }
    if (Math.abs(d * c - 1) < 1e-15) break;
  }
  return h;
}
function regularizedBeta(x, a, b) {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const front = Math.exp(lnGamma(a + b) - lnGamma(a) - lnGamma(b) + a * Math.log(x) + b * Math.log(1 - x));
  return x < (a + 1) / (a + b + 2) ? front * betaContinuedFraction(x, a, b) / a : 1 - front * betaContinuedFraction(1 - x, b, a) / b;
}
function studentTQuantile(p, df) {
  if (!(p >= 0.5 && p < 1) || !(df > 0)) throw new RangeError(`studentTQuantile: need p in [0.5, 1) and df > 0, got ${p}, ${df}`);
  const upperTail = (t) => regularizedBeta(df / (df + t * t), df / 2, 0.5) / 2;
  let lo = 0;
  let hi = 1;
  while (upperTail(hi) > 1 - p) hi *= 2;
  for (let i = 0; i < 200 && hi - lo > 1e-12 * hi; i++) {
    const mid = (lo + hi) / 2;
    if (upperTail(mid) > 1 - p) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}
function binomialUpper(x, n, level = 0.95) {
  if (!(n >= 1) || !(x >= 0 && x <= n)) throw new RangeError(`binomialUpper: need 0 <= x <= n, n >= 1, got ${x}, ${n}`);
  if (x === n) return 1;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 100; i++) {
    const mid = (lo + hi) / 2;
    if (1 - regularizedBeta(mid, x + 1, n - x) > 1 - level) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}
function welchRatioCi(tasks, level = 0.95) {
  const usable = tasks.filter((t) => t.baseline.length && t.changed.length);
  if (!usable.length || usable.some((t) => t.baseline.length < 2 || t.changed.length < 2)) return null;
  const k2 = usable.length ** 2;
  let variance = 0;
  let dfDen = 0;
  for (const t of usable)
    for (const xs of [t.baseline.map(Math.log), t.changed.map(Math.log)]) {
      const m = mean(xs);
      const v = xs.reduce((s, x) => s + (x - m) ** 2, 0) / (xs.length - 1) / xs.length / k2;
      variance += v;
      dfDen += v * v / (xs.length - 1);
    }
  const d = stratifiedLogRatio(usable);
  if (!(variance > 0)) return [Math.exp(d), Math.exp(d)];
  const half = studentTQuantile(1 - (1 - level) / 2, variance * variance / dfDen) * Math.sqrt(variance);
  return [Math.exp(d - half), Math.exp(d + half)];
}
function ratioCi(tasks, options2) {
  const boot = bootstrapRatioCi(tasks, options2);
  const welch = welchRatioCi(tasks, options2.level ?? 0.95);
  if (!boot || !welch) return null;
  return [Math.min(boot[0], welch[0]), Math.max(boot[1], welch[1])];
}
function qualityBound(passes) {
  const { baseline: a, changed: b } = passes;
  if (!a.total || !b.total) return null;
  const observedDropPp = 100 * (a.passed / a.total - b.passed / b.total);
  const ruleOfThreePp = 300 / b.total;
  const failures = b.total - b.passed;
  if (failures === 0) return { observedDropPp, ruleOfThreePp, maxDropPp: Math.min(100, ruleOfThreePp), method: "rule-of-three" };
  return { observedDropPp, ruleOfThreePp, maxDropPp: Math.min(100, Math.max(ruleOfThreePp, 100 * binomialUpper(failures, b.total))), method: "exact-binomial" };
}
var VERDICT_THRESHOLDS = { provenUpper: 0.85, likelyPoint: 0.9 };
function verdictCode(ratio, ci) {
  if (ratio === null || ci === null || ciContainsOne(ci)) return "not-enough-evidence";
  if (ci[1] <= VERDICT_THRESHOLDS.provenUpper) return "measured-saving";
  if (ratio <= VERDICT_THRESHOLDS.likelyPoint) return "likely-saving";
  return "not-enough-evidence";
}
var PAYBACK_LIMIT_MONTHS = 3;
function paybackMonths(expectedCost, estimatedSaving, monthlyVolume) {
  if (monthlyVolume === null || !(monthlyVolume > 0) || !(estimatedSaving > 0)) return null;
  return expectedCost / (estimatedSaving * monthlyVolume);
}

// ../../libs/crafthall-optimize-engine/src/compare.ts
var nonNeg = (v) => typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : 0;
var int = (v) => Math.round(nonNeg(v));
var MODEL_ID = /^[0-9A-Za-z.:@_-]{1,128}$/;
function resolvedModel(modelUsage) {
  if (!modelUsage || typeof modelUsage !== "object") return null;
  let best = null;
  for (const [id, u] of Object.entries(modelUsage)) {
    if (!MODEL_ID.test(id)) continue;
    const cost = nonNeg(u?.costUSD);
    const tokens2 = nonNeg(u?.outputTokens) + nonNeg(u?.inputTokens);
    if (!best || cost > best.cost || cost === best.cost && tokens2 > best.tokens) best = { id, cost, tokens: tokens2 };
  }
  return best?.id ?? null;
}
function modelUsageTokens(modelUsage) {
  const out = { input: 0, cacheWrite: 0, cacheRead: 0, output: 0 };
  if (!modelUsage || typeof modelUsage !== "object") return out;
  for (const u of Object.values(modelUsage)) {
    if (!u || typeof u !== "object") continue;
    const m = u;
    out.input += int(m.inputTokens);
    out.cacheWrite += int(m.cacheCreationInputTokens);
    out.cacheRead += int(m.cacheReadInputTokens);
    out.output += int(m.outputTokens);
  }
  return out;
}
function parseClaudeJson(stdout) {
  let value;
  try {
    value = JSON.parse(stdout.trim());
  } catch {
    return null;
  }
  if (Array.isArray(value)) value = [...value].reverse().find((m) => m?.type === "result");
  if (!value || typeof value !== "object") return null;
  const r = value;
  if (typeof r.total_cost_usd !== "number" || !Number.isFinite(r.total_cost_usd)) return null;
  const model = resolvedModel(r.modelUsage);
  if (!model) return null;
  const usage2 = r.usage ?? {};
  const split = usage2.cache_creation ?? {};
  const hasSplit = "ephemeral_5m_input_tokens" in split || "ephemeral_1h_input_tokens" in split;
  return {
    subtype: typeof r.subtype === "string" ? r.subtype : "unknown",
    isError: r.is_error === true,
    metrics: {
      inputTokens: int(usage2.input_tokens),
      cacheCreation5mTokens: hasSplit ? int(split.ephemeral_5m_input_tokens) : int(usage2.cache_creation_input_tokens),
      cacheCreation1hTokens: hasSplit ? int(split.ephemeral_1h_input_tokens) : 0,
      cacheReadTokens: int(usage2.cache_read_input_tokens),
      outputTokens: int(usage2.output_tokens),
      totalCostUsd: Math.min(1e5, nonNeg(r.total_cost_usd)),
      durationApiMs: int(r.duration_api_ms),
      model,
      modelUsageTokens: modelUsageTokens(r.modelUsage)
    }
  };
}
var defaultMetric = (billing) => billing === "subscription" || billing === "credits" ? "tokens" : "cost";
var recordMetric = (record) => record.metric ?? "cost";
function runTokenComponents(m) {
  const u = m.modelUsageTokens;
  if (u && u.input + u.cacheWrite + u.cacheRead + u.output > 0) return u;
  return { input: m.inputTokens, cacheWrite: m.cacheCreation5mTokens + m.cacheCreation1hTokens, cacheRead: m.cacheReadTokens, output: m.outputTokens };
}
function runTokens(m) {
  const c = runTokenComponents(m);
  return c.input + c.cacheWrite + c.cacheRead + c.output;
}
var runValue = (m, metric) => metric === "tokens" ? runTokens(m) : m.totalCostUsd;
var TOKEN_COMPONENTS = [
  { key: "input", name: "input" },
  { key: "cacheWrite", name: "cache write" },
  { key: "cacheRead", name: "cache read" },
  { key: "output", name: "output" }
];
var modelPinKey = (arm, group3) => `${arm}/${group3}`;
var modelPinKeyFor = (arm, configured) => modelPinKey(arm, JSON.stringify(configured ?? null));
function isModelFallback(pins, key, model, planned) {
  const pinned = pins[key];
  if (pinned === void 0) {
    if (planned && !planned(model)) return true;
    pins[key] = model;
    return false;
  }
  return model !== pinned;
}
function plannedModelMatcher(configured) {
  if (!configured) return null;
  const alias = /^(opus|sonnet|haiku)(\[1m\])?$/.exec(configured);
  if (alias) return (m) => m.split(/[-.@:/]/).includes(alias[1]);
  if (/^claude-[0-9a-z.-]+$/.test(configured)) return (m) => m === configured || m.startsWith(`${configured}-`);
  return null;
}
function modelByArmText(models) {
  const b = models?.baseline;
  const c = models?.changed;
  if (b && c) return b === c ? `${b} (both arms)` : `baseline ${b}, changed ${c}`;
  if (b) return `baseline ${b}`;
  if (c) return `changed ${c}`;
  return null;
}
var COMPARE_DEFAULTS = { runsPerTask: 4, maxRuns: 60, maxBudgetUsd: 0.5 };
function runSchedule(fixtures, runsPerTask) {
  const out = [];
  for (let i = 0; i < runsPerTask; i++) for (const fixture of fixtures) out.push({ fixture, arm: "baseline" }, { fixture, arm: "changed" });
  return out;
}
var plannedMde = (cv, nPerArm, tasks) => {
  const df = planDegreesOfFreedom(nPerArm, tasks);
  return nPerArm < 1 || df <= 0 ? 1 : minimumDetectableEffectT(cv, nPerArm, df);
};
function planComparison(input) {
  const cvAssumed = input.cv === null;
  const cv = input.cv ?? DEFAULT_CV;
  const fullNPerArm = input.runsPerTask * input.fixtures.length;
  const schedule = runSchedule(input.fixtures.map((f) => f.name), input.runsPerTask);
  const budget = new Map(input.fixtures.map((f) => [f.name, f.maxBudgetUsd]));
  const planned = schedule.slice(0, input.maxRuns);
  const expectedCostUsd = Math.round(planned.reduce((s, r) => s + budget.get(r.fixture), 0) * 100) / 100;
  const nPerArm = Math.min(...["baseline", "changed"].map((arm) => planned.filter((r) => r.arm === arm).length));
  const perCell = (fixture, arm) => planned.filter((r) => r.fixture === fixture && r.arm === arm).length;
  const intervalPossible = input.fixtures.length > 0 && input.fixtures.every((f) => perCell(f.name, "baseline") >= 2 && perCell(f.name, "changed") >= 2);
  const K2 = input.fixtures.length;
  const mde = intervalPossible ? plannedMde(cv, nPerArm, K2) : 1;
  const mdeMeasured = intervalPossible ? measuredSavingMdeT(cv, nPerArm, planDegreesOfFreedom(nPerArm, K2)) : 1;
  const payback = intervalPossible ? paybackMonths(expectedCostUsd, mde, input.monthlyVolume) : null;
  const refusal = !intervalPossible ? `no interval and no verdict are possible: every fixture needs at least 2 runs per arm (--runs-per-arm \u2265 2 and --max-runs \u2265 ${4 * input.fixtures.length}); the result could only be "not enough evidence". Raise them, or --force` : payback === null ? "the payback horizon is unknown: pass --monthly-volume <usd> (your monthly Claude spend) or --force" : payback > PAYBACK_LIMIT_MONTHS ? `the measurement would take ${payback.toFixed(1)} months to pay back (limit ${PAYBACK_LIMIT_MONTHS}); use fewer runs, a larger change, or --force` : null;
  return { nPerArm, fullNPerArm, totalRuns: schedule.length, cv, cvAssumed, mde, mdeMeasured, expectedCostUsd, expectedCostIsUpperBound: true, paybackMonths: payback, capped: schedule.length > input.maxRuns, intervalPossible, refusal };
}
var pct = (x, digits = 1) => `${(100 * x).toFixed(digits)}%`;
var usd = (x) => `USD ${x.toFixed(2)}`;
function formatPlan(plan, opts) {
  const label = costLabelText(opts.labels.measurementCost);
  const tokens2 = opts.metric === "tokens";
  const saving = tokens2 ? "saving in token use" : "saving";
  const noInterval = `  planned MDE:      none \u2013 some fixture gets fewer than 2 runs per arm, so no confidence interval and no verdict but "not enough evidence" are possible`;
  const lines = [
    `Plan: ${plan.totalRuns} runs (${opts.runsPerTask} per arm per fixture \xD7 ${opts.fixtures} fixture${opts.fixtures === 1 ? "" : "s"} \xD7 2 arms), interleaved, every run cold`,
    ...plan.intervalPossible ? [
      `  planned MDE:      ${pct(plan.mde)} ${saving} detectable at n = ${plan.nPerArm} per arm (CV ${plan.cv.toFixed(2)}${tokens2 ? " of token use per run" : ""}${plan.cvAssumed ? ", assumed \u2013 no pilot" : ""}; \u03B1 0.05; t-based, \u2248 80% power): the 95% CI excludes 1.0`,
      `  measured saving:  ${pct(plan.mdeMeasured)} ${saving} needed for a "measured saving" verdict (CI upper bound \u2264 ${VERDICT_THRESHOLDS.provenUpper.toFixed(2)}) at the same n (t-based, \u2248 80% power)`
    ] : [noInterval],
    ...plan.capped && plan.intervalPossible ? [`  capped n:         both figures use the ${plan.nPerArm} runs per arm that fit under the run cap; the full plan (n = ${plan.fullNPerArm} per arm) would detect ${pct(plannedMde(plan.cv, plan.fullNPerArm, opts.fixtures))}`] : [],
    `  expected cost:    at most ${usd(plan.expectedCostUsd)}, every run at its --max-budget-usd cap (${label})`,
    `  payback horizon:  ${plan.paybackMonths === null ? "unknown (no --monthly-volume)" : `${plan.paybackMonths.toFixed(2)} months at a ${pct(plan.mde)} ${saving}${tokens2 ? " (assumes your monthly volume falls by the same share)" : ""}`}`,
    `  run cap:          ${opts.maxRuns}${plan.capped ? ` \u2013 the plan needs ${plan.totalRuns}; the comparison stops at the cap and is marked incomplete` : ""}`,
    ...tokens2 ? [TOKEN_METRIC_LINE] : [],
    ...opts.configuredModels ? [
      `  model per arm:    baseline ${opts.configuredModels.baseline ?? "your Claude Code default"}, changed ${opts.configuredModels.changed ?? "your Claude Code default"} (.claude/settings.json \`model\` at the fixture commit; each arm pins the model of its first counted run, and a later run of that arm on another model is excluded)`
    ] : [],
    MEASURING_QUALIFIER
  ];
  return enforceClaims(lines, { labels: opts.labels, report: false, metric: opts.metric ?? "cost" });
}
var TOKEN_METRIC_LINE = "  metric:           token use \u2013 raw count of input, cache write (5m + 1h), cache read and output tokens, summed over every model of the run; cache reads count at full weight (how your plan's limit weighs token kinds is not published; a model switch can change cost without changing token use)";
function taskValues(runs, exclusions, metric) {
  const excluded = new Set(exclusions.map((e) => e.seq));
  const byTask = /* @__PURE__ */ new Map();
  for (const r of runs) {
    const v = runValue(r.metrics, metric);
    if (excluded.has(r.seq) || !(v > 0)) continue;
    const t = byTask.get(r.fixture) ?? { task: r.fixture, baseline: [], changed: [] };
    t[r.arm].push(v);
    byTask.set(r.fixture, t);
  }
  return [...byTask.values()];
}
function componentRatios(runs, exclusions) {
  const excluded = new Set(exclusions.map((e) => e.seq));
  const byTask = /* @__PURE__ */ new Map();
  for (const r of runs) {
    if (excluded.has(r.seq) || !(runTokens(r.metrics) > 0)) continue;
    const t = byTask.get(r.fixture) ?? { baseline: [], changed: [] };
    t[r.arm].push(runTokenComponents(r.metrics));
    byTask.set(r.fixture, t);
  }
  const out = { input: null, cacheWrite: null, cacheRead: null, output: null };
  for (const { key } of TOKEN_COMPONENTS) {
    const logs = [];
    for (const t of byTask.values()) {
      if (!t.baseline.length || !t.changed.length) continue;
      const a = t.baseline.reduce((s, c) => s + c[key], 0) / t.baseline.length;
      const b = t.changed.reduce((s, c) => s + c[key], 0) / t.changed.length;
      if (a > 0 && b > 0) logs.push(Math.log(b / a));
    }
    out[key] = logs.length ? Math.exp(logs.reduce((s, x) => s + x, 0) / logs.length) : null;
  }
  return out;
}
function passCounts(runs, exclusions) {
  const excluded = new Set(exclusions.map((e) => e.seq));
  const out = { baseline: { passed: 0, total: 0 }, changed: { passed: 0, total: 0 } };
  for (const r of runs) {
    if (excluded.has(r.seq)) continue;
    out[r.arm].total++;
    if (r.oracleExitCode === 0) out[r.arm].passed++;
  }
  return out;
}
var seedFromHash = (hash) => parseInt(hash.slice(hash.indexOf(":") + 1, hash.indexOf(":") + 9), 16) >>> 0;
var PRINT_DECIMALS = 3;
var round = (x) => Number(x.toFixed(PRINT_DECIMALS));
var printedCi = (ci) => ci === null ? null : [round(ci[0]), round(ci[1])];
var STRENGTH = { "not-enough-evidence": 0, "likely-saving": 1, "measured-saving": 2 };
var printedVerdictCode = (ratio, ci) => {
  const raw2 = verdictCode(ratio, ci);
  const shown2 = verdictCode(ratio === null ? null : round(ratio), printedCi(ci));
  return STRENGTH[shown2] < STRENGTH[raw2] ? shown2 : raw2;
};
var fmt = (x) => x.toFixed(PRINT_DECIMALS);
var metricWord = (metric) => metric === "tokens" ? "token" : "cost";
var ratioText = (ratio, ci, metric) => `${metricWord(metric)} ratio ${fmt(ratio)} (95% CI ${fmt(ci[0])}\u2013${fmt(ci[1])})`;
function capVerdictForStop(code, stop) {
  return stop === "interrupted" && code === "measured-saving" ? "likely-saving" : code;
}
function verdictText(code, ratio, ci, pairedRuns, status, stop, metric) {
  const tokens2 = metric === "tokens";
  const measured = `measured on ${pairedRuns} runs of your fixtures${status === "incomplete" ? stop === "interrupted" ? ", incomplete \u2013 interrupted" : ", incomplete" : ""}`;
  if (ratio === null) return `Not enough evidence: no fixture has a counted run in both arms (${measured}).`;
  if (ci === null) return `Not enough evidence: at least 2 counted runs per arm in every fixture are needed for an interval; ${metricWord(metric)} ratio ${fmt(ratio)} (${measured}).`;
  const shown2 = printedCi(ci);
  const body = `${ratioText(ratio, ci, metric)}, ${measured}`;
  const inTokens = tokens2 ? " in token use" : "";
  if (code === "measured-saving") return `Measured saving of ${pct(1 - ratio, 0)}${inTokens}: ${body}.`;
  if (code === "likely-saving") return `Likely saving${inTokens}, not proven: ${body}.`;
  if (shown2[0] > 1) return `Not enough evidence of a saving \u2013 the change measured ${tokens2 ? "more token use" : "more expensive"}: ${body}.`;
  if (shown2[1] < 1) return `Not enough evidence of a saving${inTokens} of 10% or more: ${body}.`;
  return `Not enough evidence: ${body}.`;
}
var countedRuns = (tasks) => tasks.reduce((s, t) => s + t.baseline.length + t.changed.length, 0);
function recordVerdictText(record) {
  const { costRatio, ci95 } = record.result;
  const code = capVerdictForStop(printedVerdictCode(costRatio, ci95), record.stop ?? (record.status === "incomplete" ? "interrupted" : void 0));
  const metric = recordMetric(record);
  return verdictText(code, costRatio, ci95, countedRuns(taskValues(record.runs, record.exclusions, metric)), record.status, record.stop, record.metric);
}
function analyzeRuns(runs, exclusions, opts) {
  const tasks = taskValues(runs, exclusions, opts.metric ?? "cost");
  const ratio = geometricCostRatio(tasks);
  const ci = ratioCi(tasks, { seed: opts.seed, ...opts.resamples ? { resamples: opts.resamples } : {} });
  const passes = passCounts(runs, exclusions);
  const code = capVerdictForStop(printedVerdictCode(ratio, ci), opts.stop);
  const counted = countedRuns(tasks);
  return { result: { costRatio: ratio, ci95: ci, passes }, verdict: { code, text: verdictText(code, ratio, ci, counted, opts.status, opts.stop, opts.metric) } };
}
function measurementCost(record) {
  let cost = 0;
  let tokens2 = 0;
  const tokenMetric = record.metric === "tokens";
  for (const r of record.runs) {
    const m = r.metrics;
    cost += m.totalCostUsd;
    tokens2 += tokenMetric ? runTokens(m) : m.inputTokens + m.cacheCreation5mTokens + m.cacheCreation1hTokens + m.cacheReadTokens + m.outputTokens;
  }
  return { usd: cost, tokens: tokens2, runs: record.runs.length };
}
function formatReport(record, opts = {}) {
  const labels = recordLabels(record, opts.billing ?? null);
  const label = costLabelText(labels.measurementCost);
  const { result, plan } = record;
  const p = result.passes;
  const q = qualityBound(p);
  const cost = measurementCost(record);
  const lines = [recordVerdictText(record)];
  const tokens2 = recordMetric(record) === "tokens";
  if (tokens2) {
    lines.push(
      result.costRatio !== null && result.ci95 !== null ? `  token ratio:      ${result.costRatio.toFixed(3)} changed \xF7 baseline, 95% CI ${result.ci95[0].toFixed(3)}\u2013${result.ci95[1].toFixed(3)} (geometric mean of token use per run, fixture-stratified bootstrap with a Welch floor)` : result.costRatio !== null ? `  token ratio:      ${result.costRatio.toFixed(3)} changed \xF7 baseline, no interval (a fixture arm has fewer than 2 counted runs)` : "  token ratio:      not computable"
    );
    lines.push(TOKEN_METRIC_LINE);
    const parts = componentRatios(record.runs, record.exclusions);
    for (const { key, name } of TOKEN_COMPONENTS) {
      const r = parts[key];
      lines.push(`  ${`${name}:`.padEnd(17)} ${r === null ? "not computable (no tokens of this kind in an arm)" : `${r.toFixed(3)} changed \xF7 baseline`} \u2013 descriptive only, no interval, no verdict`);
    }
  } else lines.push(
    result.costRatio !== null && result.ci95 !== null ? `  cost ratio:       ${result.costRatio.toFixed(3)} changed \xF7 baseline, 95% CI ${result.ci95[0].toFixed(3)}\u2013${result.ci95[1].toFixed(3)} (geometric mean, fixture-stratified bootstrap with a Welch floor)` : result.costRatio !== null ? `  cost ratio:       ${result.costRatio.toFixed(3)} changed \xF7 baseline, no interval (a fixture arm has fewer than 2 counted runs)` : "  cost ratio:       not computable"
  );
  lines.push(`  saving counts as: ${savingMeaning(labels)}`);
  lines.push(`  passes:           baseline ${p.baseline.passed}/${p.baseline.total}, changed ${p.changed.passed}/${p.changed.total} (your success commands)`);
  if (q)
    lines.push(
      `  quality:          no drop larger than ${Math.ceil(q.maxDropPp)} pp detected on your success commands (${p.changed.total} runs; ${q.method === "rule-of-three" ? "rule of three" : "exact binomial bound"})${q.observedDropPp > 0 ? `, observed drop ${q.observedDropPp.toFixed(0)} pp` : ""}`
    );
  lines.push(`  measurement cost: ${usd(cost.usd)} and ${cost.tokens.toLocaleString("en-US")} tokens over ${cost.runs} runs (${label})`);
  lines.push(`  plan:             planned MDE ${pct(plan.mde)} (${tokens2 ? "token use; " : ""}CI excludes 1.0; ${pct(1 - VERDICT_THRESHOLDS.provenUpper * (1 - plan.mde))} for CI upper \u2264 ${VERDICT_THRESHOLDS.provenUpper.toFixed(2)}) at n = ${plan.runsPerArm} per arm (CV ${plan.cv.toFixed(2)}), expected cost at most ${usd(plan.expectedCostUsd)}${plan.paybackMonths != null ? `, payback ${plan.paybackMonths.toFixed(2)} months` : ""} (${label})`);
  if (record.exclusions.length) {
    const counts = /* @__PURE__ */ new Map();
    for (const e of record.exclusions) counts.set(e.reason, (counts.get(e.reason) ?? 0) + 1);
    lines.push(`  excluded runs:    ${[...counts].map(([r, n]) => `${n} ${r}`).join(", ")}`);
  }
  const perArm = modelByArmText(record.versions.modelByArm);
  lines.push(`  pinned:           Claude Code ${record.versions.claudeCode}, ${perArm ? `model ${perArm}` : `model ${record.versions.model}`}; status ${record.status}`);
  lines.push(MEASURING_QUALIFIER);
  lines.push(SCOPE_QUALIFIER);
  return enforceClaims(lines, { labels, report: true, metric: recordMetric(record) });
}
function recordLabels(record, billing) {
  const models = record.versions?.modelByArm;
  if (record.labels) return withModelChange(record.labels, models);
  return costLabels(record.auth, billing === "unset" ? null : billing, models);
}

// ../../libs/crafthall-optimize-engine/src/usage-rows.ts
var UsageParseError = class extends Error {
  constructor(message, line) {
    super(message);
    this.line = line;
    this.name = "UsageParseError";
  }
  line;
};
var FRAME = /^[\s│┃|•·*>\-–]+|[\s│┃|]+$/g;
var SEPARATOR = /\s+·\s+|\s*·\s*|\s+\|\s+|\t+/;
var ROW = /^(\d{1,4}(?:\.\d+)?)\s*%\s+(.+)$/;
var SESSION_LINE = /^(?:estimated cost|total duration|total code changes|usage by model|claude-[a-z0-9.-]+\s*:|f to fix|session\b|recommendations\b|showing last-known usage)/i;
function parseTokenCount(text) {
  const m = /^(\d+(?:\.\d+)?)\s*([kKmM]?)$/.exec(text.trim());
  if (!m) return null;
  const n = Number(m[1]) * (m[2]?.toLowerCase() === "k" ? 1e3 : m[2]?.toLowerCase() === "m" ? 1e6 : 1);
  return Number.isFinite(n) ? Math.round(n) : null;
}
function parseRow(text, line) {
  const m = ROW.exec(text);
  if (!m) return "not-a-row";
  const pct3 = Number(m[1]);
  if (!(pct3 >= 0 && pct3 <= 100)) throw new UsageParseError(`line ${line}: a /usage row share must be between 0% and 100%, got ${m[1]}%`, line);
  const parts = m[2].split(SEPARATOR).map((s) => s.trim()).filter(Boolean);
  const action = parts[0] ?? "";
  if (!/[A-Za-z]{2,}/.test(action)) throw new UsageParseError(`line ${line}: a /usage row needs the suggested change after the share`, line);
  const detail = parts.length > 1 ? parts.slice(1).join(" \xB7 ") : null;
  const shape = detail && /^\/effort\b/.test(detail) ? "effort" : detail && /^run\s+\//.test(detail) ? "run" : "other";
  const tokens2 = detail ? /(\d+(?:\.\d+)?\s*[kKmM]?)\s+tokens per request/.exec(detail) : null;
  return { line, share: pct3 / 100, action, detail, shape, tokensPerRequest: tokens2 ? parseTokenCount(tokens2[1]) : null };
}
function parsePromptCache(text, line) {
  if (!/^prompt cache \(main\)\s*:/i.test(text)) return null;
  const num3 = (re) => {
    const m = re.exec(text);
    return m ? Number(m[1]) : null;
  };
  const hit = num3(/(\d{1,3}(?:\.\d+)?)%\s+of input tokens from cache/i);
  const cause = /likely cause:\s*([A-Za-z][A-Za-z ,-]{0,80})/i.exec(text);
  const ttl = /\b(5m|1h)\s+TTL\b/i.exec(text);
  return {
    line,
    requests: num3(/(\d+)\s+requests?\b/i),
    hitShare: hit === null ? null : Math.min(1, hit / 100),
    misses: num3(/(\d+)\s+miss(?:es)?\b/i),
    likelyCause: cause ? cause[1].toLowerCase().replace(/[^a-z ,-]/g, "").replace(/\s+/g, " ").trim().slice(0, 60) : null,
    ttl: ttl ? ttl[1].toLowerCase() : null
  };
}
function parseUsageText(text) {
  const out = { rows: [], promptCache: null, recognized: 0, ignored: 0 };
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  lines.forEach((raw2, i) => {
    const line = i + 1;
    const t = raw2.replace(FRAME, "").trim();
    if (!t) return;
    const cache = parsePromptCache(t, line);
    if (cache) {
      out.promptCache = cache;
      out.recognized++;
      return;
    }
    const row = parseRow(t, line);
    if (row !== "not-a-row") {
      out.rows.push(row);
      out.recognized++;
      return;
    }
    if (SESSION_LINE.test(t)) out.recognized++;
    else out.ignored++;
  });
  if (out.recognized === 0 && out.ignored > 0)
    throw new UsageParseError(
      'no /usage line found in the pasted text: paste the recommendation rows (for example "25%  Trim CLAUDE.md \xB7 49k tokens per request") or the Session block',
      null
    );
  return out;
}

// ../../libs/crafthall-optimize-engine/src/transcripts.ts
var num = (v) => typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : 0;
var obj = (v) => v && typeof v === "object" && !Array.isArray(v) ? v : null;
var time = (v) => typeof v === "string" ? Date.parse(v) : NaN;
function contentChars(content) {
  if (typeof content === "string") return content.length;
  if (!Array.isArray(content)) return 0;
  let n = 0;
  for (const b of content) {
    const text = obj(b)?.["text"];
    if (typeof text === "string") n += text.length;
  }
  return n;
}
var KNOWN_TYPES = /* @__PURE__ */ new Set(["assistant", "user"]);
var MODEL_ID2 = /^[A-Za-z0-9<][A-Za-z0-9._:@/\-[\]<>]{0,99}$/;
var ATTRIBUTION_ID = /^[A-Za-z0-9][A-Za-z0-9._:@-]{0,99}$/;
var attribution = (v) => typeof v === "string" && ATTRIBUTION_ID.test(v) ? v : null;
function readSessionFields(jsonl, stats) {
  const out = { requests: [], toolResults: [], ttlSplit: false };
  const seen = /* @__PURE__ */ new Set();
  const bashIds = /* @__PURE__ */ new Set();
  const pendingResults = [];
  const children = /* @__PURE__ */ new Map();
  const requestKeyOf = /* @__PURE__ */ new Map();
  const batchOf = /* @__PURE__ */ new Map();
  const requestKeys = [];
  let linked = false;
  for (const line of jsonl.split("\n")) {
    if (!line.trim()) continue;
    let rec;
    try {
      rec = obj(JSON.parse(line));
    } catch {
      rec = null;
    }
    if (!rec) {
      if (stats) stats.malformedLines++;
      continue;
    }
    if (stats) stats.records++;
    const uuid = typeof rec["uuid"] === "string" ? rec["uuid"] : null;
    if ("parentUuid" in rec) linked = true;
    const parent = typeof rec["parentUuid"] === "string" ? rec["parentUuid"] : typeof rec["logicalParentUuid"] === "string" ? rec["logicalParentUuid"] : null;
    if (uuid && parent) children.set(parent, [...children.get(parent) ?? [], uuid]);
    const type = rec["type"];
    if (typeof type !== "string" || !KNOWN_TYPES.has(type)) {
      if (stats) stats.unknownRecords++;
      continue;
    }
    const message = obj(rec["message"]);
    const content = message?.["content"];
    if (type === "assistant") {
      const batch = typeof rec["requestId"] === "string" ? rec["requestId"] : typeof message?.["id"] === "string" ? message["id"] : uuid;
      if (Array.isArray(content))
        for (const b of content) {
          const block = obj(b);
          if (block?.["type"] !== "tool_use" || typeof block["id"] !== "string") continue;
          if (block["name"] === "Bash") bashIds.add(block["id"]);
          if (batch) batchOf.set(block["id"], batch);
        }
      const usage2 = obj(message?.["usage"]);
      if (!usage2) continue;
      const key = typeof rec["requestId"] === "string" ? rec["requestId"] : typeof message?.["id"] === "string" ? message["id"] : null;
      const reqKey = key ?? `record:${uuid ?? out.requests.length}`;
      if (uuid) requestKeyOf.set(uuid, reqKey);
      if (key !== null) {
        if (seen.has(key)) continue;
        seen.add(key);
      }
      requestKeys.push(reqKey);
      const model = message?.["model"];
      const split = obj(usage2["cache_creation"]);
      const written = num(usage2["cache_creation_input_tokens"]);
      const w1h = split ? num(split["ephemeral_1h_input_tokens"]) : 0;
      const w5m = split ? num(split["ephemeral_5m_input_tokens"]) : written;
      if (split) out.ttlSplit = true;
      out.requests.push({
        t: time(rec["timestamp"]),
        sidechain: rec["isSidechain"] === true,
        input: num(usage2["input_tokens"]),
        write5m: split && w5m + w1h === 0 ? written : w5m,
        write1h: w1h,
        read: num(usage2["cache_read_input_tokens"]),
        output: num(usage2["output_tokens"]),
        model: typeof model === "string" && MODEL_ID2.test(model) ? model : null,
        agent: attribution(rec["attributionAgent"]),
        skill: attribution(rec["attributionSkill"]),
        key
      });
    } else if (Array.isArray(content)) {
      for (const b of content) {
        const block = obj(b);
        if (block?.["type"] !== "tool_result") continue;
        pendingResults.push({
          t: time(rec["timestamp"]),
          id: typeof block["tool_use_id"] === "string" ? block["tool_use_id"] : "",
          chars: contentChars(block["content"]),
          sidechain: rec["isSidechain"] === true,
          uuid
        });
      }
    }
  }
  const order = out.requests.map((_, i) => i).sort((a, b) => (out.requests[a].t || 0) - (out.requests[b].t || 0) || a - b);
  out.requests = order.map((i) => out.requests[i]);
  const indexOfKey = /* @__PURE__ */ new Map();
  order.forEach((orig, sorted) => indexOfKey.set(requestKeys[orig], sorted));
  const batchResults = /* @__PURE__ */ new Map();
  for (const r of pendingResults) {
    const batch = batchOf.get(r.id);
    if (batch && r.uuid) batchResults.set(batch, [...batchResults.get(batch) ?? [], r.uuid]);
  }
  for (const r of pendingResults) {
    const bash = bashIds.has(r.id);
    const field = { t: r.t, bash, chars: r.chars, sidechain: r.sidechain };
    if (bash && linked && r.uuid) {
      const batch = batchOf.get(r.id);
      const roots = batch ? batchResults.get(batch) ?? [r.uuid] : [r.uuid];
      field.later = [...new Set(roots.flatMap((u) => laterOnChain(u, children, requestKeyOf, indexOfKey)))].sort((a, b) => a - b);
    }
    out.toolResults.push(field);
  }
  return out;
}
function laterOnChain(root, children, requestKeyOf, indexOfKey) {
  const found = /* @__PURE__ */ new Set();
  const visited = /* @__PURE__ */ new Set([root]);
  const queue = [...children.get(root) ?? []];
  while (queue.length) {
    const u = queue.pop();
    if (visited.has(u)) continue;
    visited.add(u);
    const key = requestKeyOf.get(u);
    const i = key === void 0 ? void 0 : indexOfKey.get(key);
    if (i !== void 0) found.add(i);
    for (const c of children.get(u) ?? []) queue.push(c);
  }
  return [...found].sort((a, b) => a - b);
}
var emptyTranscriptStats = () => ({ sessions: 0, records: 0, unknownRecords: 0, malformedLines: 0 });

// ../../libs/crafthall-optimize-engine/src/context-cost.ts
var CHARS_PER_TOKEN = 4;
var ROOT_INSTRUCTIONS = /^(?:CLAUDE\.md|CLAUDE\.local\.md|\.claude\/CLAUDE\.md)$/;
var RULE = /^\.claude\/rules\/.+\.md$/i;
function frontmatterFields(text) {
  const fields = /* @__PURE__ */ new Map();
  const lines = text.split(/\r?\n/);
  if (lines[0]?.trim() !== "---") return { fields, bodyStart: 0 };
  let key = null;
  for (let i = 1; i < lines.length; i++) {
    const l = lines[i];
    if (l.trim() === "---") return { fields, bodyStart: lines.slice(0, i + 1).join("\n").length + 1 };
    const m = /^([A-Za-z][\w-]*)\s*:\s*(.*)$/.exec(l);
    if (m) {
      key = m[1];
      const v = m[2].trim();
      fields.set(key, { value: /^[>|][-+]?$/.test(v) ? "" : v.replace(/^["']|["']$/g, ""), line: i + 1 });
    } else if (key && /^\s+\S/.test(l)) {
      const f = fields.get(key);
      f.value = f.value ? `${f.value} ${l.trim()}` : l.trim();
    }
  }
  return { fields, bodyStart: text.length };
}
function isAlwaysLoadedPath(path, text) {
  return ROOT_INSTRUCTIONS.test(path) || RULE.test(path) && !frontmatterFields(text).fields.has("paths");
}

// ../../libs/crafthall-optimize-engine/src/model-weights.ts
var NEW_TOKENIZER_FACTOR = 1.3;
var DEFAULT_MODEL_WEIGHTS = { read: 0.1, tokenizer: 1 };
function parseModelId(model) {
  if (typeof model !== "string") return null;
  const m = /claude-(opus|sonnet|haiku|fable|mythos)-(\d{1,2})(?:[-.](\d{1,2}))?(?!\d)/.exec(model.toLowerCase());
  if (m) return { family: m[1], major: Number(m[2]), minor: m[3] === void 0 ? 0 : Number(m[3]) };
  const old = /claude-(\d)-(?:(\d)-)?(opus|sonnet|haiku)(?![a-z])/.exec(model.toLowerCase());
  if (old) return { family: old[3], major: Number(old[1]), minor: old[2] === void 0 ? 0 : Number(old[2]) };
  return null;
}
var atLeast = (v, major, minor) => v.major > major || v.major === major && v.minor >= minor;
function modelWeights(model) {
  const v = parseModelId(model);
  if (!v) return typeof model === "string" && /claude-mythos-preview/i.test(model) ? { read: 0.1, tokenizer: NEW_TOKENIZER_FACTOR } : DEFAULT_MODEL_WEIGHTS;
  let read = 0.1;
  if ((v.family === "fable" || v.family === "mythos") && v.major === 5 && (v.minor === 1 || v.minor === 2)) read = 0.025;
  else if ((v.family === "opus" || v.family === "sonnet") && v.major === 5 && v.minor === 5) read = 0.05;
  const newTokenizer = v.family === "fable" || v.family === "mythos" || v.family === "opus" && atLeast(v, 4, 7) || v.family === "sonnet" && atLeast(v, 5, 0) || v.family === "haiku" && atLeast(v, 5, 5);
  return { read, tokenizer: newTokenizer ? NEW_TOKENIZER_FACTOR : 1 };
}
var tokensFromChars = (chars, model) => chars / CHARS_PER_TOKEN * modelWeights(model).tokenizer;

// ../../libs/crafthall-optimize-engine/src/hypotheses.ts
var HYPOTHESIS_LABELS = { notMeasured: ESTIMATED_NOT_MEASURED, notMeasurable: ESTIMATED_NOT_MEASURABLE };
var REFERENCE_TASKS = 3;
var MDE_AT_RUN_CAP = minimumDetectableEffectT(DEFAULT_CV, COMPARE_DEFAULTS.maxRuns / 2, planDegreesOfFreedom(COMPARE_DEFAULTS.maxRuns / 2, REFERENCE_TASKS));
var TOKEN_WEIGHTS = { input: 1, write5m: 1.25, write1h: 2, read: DEFAULT_MODEL_WEIGHTS.read, output: 5 };
var TTL_5M_MS = 5 * 6e4;
var TTL_1H_MS = 60 * 6e4;
var LARGE_RESULT_CHARS = 2e4;
var KEPT_CHARS = 8e3;
var REDACTED = "[redacted]";
var escapeRegExp2 = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
var PATH_TOKEN = /(^|[\s"'=:(,;])((?:~[\\/]|\/|[A-Za-z]:[\\/]|\\\\)[^\s"'·|,;)]*)/g;
var SLASH_COMMAND = /^\/[a-z][a-z0-9-]*$/;
var CONFIG_BASENAMES = /* @__PURE__ */ new Set(["CLAUDE.md", "CLAUDE.local.md", "settings.json", "settings.local.json", ".mcp.json", "SKILL.md"]);
var EMAIL_G = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
function scrubText(text, ctx = {}) {
  let s = text.replace(PATH_TOKEN, (_m, pre, path) => {
    if (SLASH_COMMAND.test(path)) return pre + path;
    const expanded = /^~[\\/]/.test(path) && ctx.home ? ctx.home.replace(/[\\/]+$/, "") + path.slice(1) : path;
    const rel = ctx.repoRoot && !/^~/.test(expanded) ? toRepoRelativePath(expanded, ctx.repoRoot) : null;
    if (rel) return pre + rel;
    const base = path.replace(/[\\/]+$/, "").split(/[\\/]/).pop() ?? "";
    return `${pre}<outside repo>${CONFIG_BASENAMES.has(base) ? `/${base}` : ""}`;
  });
  for (const re of SECRET_PATTERNS) s = s.replace(new RegExp(re.source, re.flags.includes("g") ? re.flags : `${re.flags}g`), REDACTED);
  s = s.replace(EMAIL_G, REDACTED);
  for (const t of identityTokens(ctx.identities).sort((a, b) => b.length - a.length)) {
    s = s.replace(new RegExp(`(^|[^A-Za-z0-9])${escapeRegExp2(t)}(?=$|[^A-Za-z0-9])`, "gi"), `$1${REDACTED}`);
  }
  return s;
}
function outputLeaks(value, identities = []) {
  const neutral = JSON.parse(
    JSON.stringify(value),
    (_k, v) => typeof v === "string" ? v.replace(/(^|[\s"'=:(,;])\/[a-z][a-z0-9-]*(?=$|[\s"'`),.;])/g, "$1cmd") : v
  );
  return findPrivacyLeaks(neutral, { identities });
}
function frontmatter(text) {
  const out = /* @__PURE__ */ new Map();
  const lines = text.split(/\r?\n/);
  if (lines[0]?.trim() !== "---") return out;
  for (let i = 1; i < lines.length; i++) {
    const l = lines[i];
    if (l.trim() === "---") break;
    const m = /^([A-Za-z][\w-]*)\s*:\s*(.*)$/.exec(l);
    if (m) out.set(m[1], { value: m[2].trim().replace(/^["']|["']$/g, ""), line: i + 1 });
  }
  return out;
}
var jsonKeyLine = (text, key) => {
  const i = text.split(/\r?\n/).findIndex((l) => l.includes(`"${key}"`));
  return i < 0 ? 1 : i + 1;
};
var parseJson = (text) => {
  try {
    const v = JSON.parse(text);
    return v && typeof v === "object" && !Array.isArray(v) ? v : null;
  } catch {
    return null;
  }
};
var SETTINGS_FILES = [".claude/settings.json", ".claude/settings.local.json"];
var isMarkdown = (p) => /\.md$/i.test(p);
var isAlwaysLoaded = (f) => isAlwaysLoadedPath(f.path, f.text);
var MODEL_ID3 = /^[A-Za-z0-9][A-Za-z0-9._\-[\]]{0,63}$/;
var readWeight = (r) => modelWeights(r.model).read;
var requestUnits = (r) => r.input * TOKEN_WEIGHTS.input + r.write5m * TOKEN_WEIGHTS.write5m + r.write1h * TOKEN_WEIGHTS.write1h + r.read * readWeight(r) + r.output * TOKEN_WEIGHTS.output;
var units = requestUnits;
var totalUnits = (sessions) => sessions.reduce((a, s) => a + s.requests.reduce((b, r) => b + units(r), 0), 0);
function checkD2(sessions) {
  let w5 = 0;
  let w1 = 0;
  let rewritesAfterMidGap = 0;
  let readsAfterMidGap = 0;
  let rewriteGain = 0;
  let readLoss = 0;
  let gaps = 0;
  for (const s of sessions) {
    const main2 = s.requests.filter((r) => !r.sidechain && Number.isFinite(r.t));
    for (const r of main2) {
      w5 += r.write5m;
      w1 += r.write1h;
    }
    for (let i = 1; i < main2.length; i++) {
      const gap = main2[i].t - main2[i - 1].t;
      if (gap <= TTL_5M_MS || gap > TTL_1H_MS) continue;
      gaps++;
      const r = main2[i];
      rewritesAfterMidGap += r.write5m;
      readsAfterMidGap += r.read;
      rewriteGain += r.write5m * (TOKEN_WEIGHTS.write1h - readWeight(r));
      readLoss += r.read * (TOKEN_WEIGHTS.write5m - readWeight(r));
    }
  }
  const total = totalUnits(sessions);
  if (total <= 0 || w5 + w1 <= 0) return [];
  const on1h = w1 > w5;
  const delta = on1h ? w1 * (TOKEN_WEIGHTS.write1h - TOKEN_WEIGHTS.write5m) - readLoss : rewriteGain - w5 * (TOKEN_WEIGHTS.write1h - TOKEN_WEIGHTS.write5m);
  if (delta <= 0) return [];
  const target = on1h ? "5m" : "1h";
  return [
    {
      id: `D2-ttl-${target}`,
      source: "D2",
      nativeRow: false,
      change: `Set the main-conversation prompt cache TTL to ${target} (promptCacheTtl)`,
      effect: { kind: "estimate", share: delta / total },
      note: "share of the token cost in the sessions read (output included); from your own idle gaps",
      evidence: [
        { note: `idle gaps between 5 and 60 minutes in the main conversation: ${gaps} (session files: ${sessions.length})` },
        { note: `cache writes: ${Math.round(w1 / (w1 + w5) * 100)}% at the 1-hour TTL, ${Math.round(w5 / (w1 + w5) * 100)}% at 5 minutes` }
      ],
      patch: `add "promptCacheTtl": "${target}" to .claude/settings.json`,
      forceNotMeasurable: "compare runs are back-to-back headless runs with no idle gaps, so a TTL change does not show in them"
    }
  ];
}
function checkD3(config, usage2) {
  const out = [];
  let sessionModel = null;
  for (const path of SETTINGS_FILES) {
    const f = config.find((c) => c.path === path);
    const json = f ? parseJson(f.text) : null;
    if (!f || !json) continue;
    if (typeof json["model"] === "string") sessionModel = json["model"];
    if (json["model"] === "opusplan")
      out.push({
        id: "D3-opusplan",
        source: "D3",
        nativeRow: false,
        change: "Use one model instead of opusplan",
        effect: { kind: "unknown" },
        note: "opusplan switches model on every plan-mode toggle, and each switch reads the whole conversation with no cache hits",
        evidence: [{ note: "model is opusplan", file: path, line: jsonKeyLine(f.text, "model") }],
        patch: `set "model" in ${path} to the model you use for execution`
      });
    const env = json["env"] && typeof json["env"] === "object" ? json["env"] : {};
    for (const [k, v] of Object.entries(env)) {
      if (!/^DISABLE_PROMPT_CACHING(?:_HAIKU|_SONNET|_OPUS|_FABLE)?$/.test(k) || !/^(?:1|true|yes)$/i.test(String(v))) continue;
      out.push({
        id: `D3-${k.toLowerCase().replace(/_/g, "-")}`,
        source: "D3",
        nativeRow: false,
        change: `Turn prompt caching back on (remove ${k})`,
        effect: { kind: "unknown" },
        note: "with caching off every request is billed as uncached input",
        evidence: [{ note: `${k} is set`, file: path, line: jsonKeyLine(f.text, k) }],
        patch: `remove ${k} from the env block of ${path}`
      });
    }
  }
  const switching = [];
  for (const f of config) {
    if (!/^\.claude\/(?:skills\/[^/]+\/SKILL\.md|commands\/.+\.md)$/.test(f.path)) continue;
    const fm = frontmatter(f.text);
    const model = fm.get("model");
    if (!model || !model.value || model.value === "inherit" || fm.get("context")?.value === "fork") continue;
    if (sessionModel && model.value === sessionModel) continue;
    const shown2 = MODEL_ID3.test(model.value) ? model.value : "another model";
    switching.push({ note: `sets model ${shown2}`, file: f.path, line: model.line });
  }
  if (switching.length)
    out.push({
      id: "D3-skill-model",
      source: "D3",
      nativeRow: false,
      change: "Remove the model setting from skills and commands that run in the main conversation, or run them with context: fork",
      effect: { kind: "unknown" },
      note: "a skill or command whose model differs from the session model is a model switch: the next request reads the whole conversation with no cache hits",
      evidence: switching,
      patch: "delete the model: line (or add context: fork) in the files listed"
    });
  const cause = usage2?.promptCache?.likelyCause;
  if (cause)
    out.push({
      id: "D3-native-miss-cause",
      source: "D3",
      nativeRow: false,
      change: `Remove what causes the cache misses /usage reports (likely cause: ${cause})`,
      effect: { kind: "unknown" },
      note: `/usage names only the last miss; ${usage2?.promptCache?.misses ?? "some"} misses in the session`,
      evidence: [{ note: `pasted Prompt cache (main) line ${usage2?.promptCache?.line}` }],
      patch: "the setup change that stops the named cause (for example, connect MCP servers before the session starts)"
    });
  return out;
}
var normalize = (line) => line.toLowerCase().replace(/['’`]/g, "").replace(/^\s*(?:[#>*+-]+|\d+[.)])\s*/, "").replace(/[^a-z0-9]+/g, " ").trim();
function proseLines(text) {
  const out = [];
  let fence = false;
  text.split(/\r?\n/).forEach((raw2, i) => {
    if (/^\s*(```|~~~)/.test(raw2)) fence = !fence;
    else if (!fence) out.push({ line: i + 1, raw: raw2 });
  });
  return out;
}
var POSITIVE = /* @__PURE__ */ new Set(["always", "must"]);
var POLARITY = /\b(always|never|must not|must|do not|dont|avoid)\s+((?:[a-z0-9]+\s+){3,}[a-z0-9]+)/;
function duplicateLines(config) {
  const groups = /* @__PURE__ */ new Map();
  for (const f of config.filter((c) => isMarkdown(c.path))) {
    const always = isAlwaysLoaded(f);
    for (const { line, raw: raw2 } of proseLines(f.text)) {
      const n = normalize(raw2);
      if (n.split(" ").length >= 8 && n.length >= 40) groups.set(n, [...groups.get(n) ?? [], { file: f.path, line, always, chars: raw2.trim().length }]);
    }
  }
  const dups = [...groups.values()].filter((g) => g.length > 1).sort((a, b) => b.length - a.length || a[0].file.localeCompare(b[0].file) || a[0].line - b[0].line);
  let redundantChars = 0;
  let redundantOldTokens = 0;
  for (const g of dups) {
    const always = g.filter((l) => l.always);
    if (always.length > 1) {
      redundantChars += (always.length - 1) * always[0].chars;
      redundantOldTokens += (always.length - 1) * Math.ceil(always[0].chars / CHARS_PER_TOKEN);
    }
  }
  return { dups, redundantChars, redundantOldTokens };
}
var alwaysLoadedFiles = (config) => config.filter((f) => isMarkdown(f.path) && isAlwaysLoaded(f));
function checkD5(config, sessions) {
  const files = config.filter((f) => isMarkdown(f.path));
  const polar = /* @__PURE__ */ new Map();
  for (const f of files) {
    const always = isAlwaysLoaded(f);
    for (const { line, raw: raw2 } of proseLines(f.text)) {
      const n = normalize(raw2);
      const loc = { file: f.path, line, always, chars: raw2.trim().length };
      const m = POLARITY.exec(n);
      if (m) {
        const key = m[2].split(" ").slice(0, 6).join(" ");
        const entry = polar.get(key) ?? { positive: [], negative: [] };
        (POSITIVE.has(m[1]) ? entry.positive : entry.negative).push(loc);
        polar.set(key, entry);
      }
    }
  }
  const out = [];
  const { dups, redundantChars, redundantOldTokens } = duplicateLines(config);
  if (dups.length) {
    const main2 = sessions ? sessions.flatMap((s) => s.requests.filter((r) => !r.sidechain)) : [];
    const mainUnits = main2.reduce((a, r) => a + units(r), 0);
    const redundantUnits = main2.reduce((a, r) => a + redundantOldTokens * modelWeights(r.model).tokenizer * readWeight(r), 0);
    const modelled = main2.length ? Math.round(main2.reduce((a, r) => a + redundantOldTokens * modelWeights(r.model).tokenizer, 0) / main2.length) : redundantOldTokens;
    const redundantAlways = redundantChars > 0 ? modelled : 0;
    const effect2 = redundantAlways > 0 && mainUnits > 0 ? { kind: "estimate", share: redundantUnits / mainUnits } : { kind: "unknown" };
    out.push({
      id: "D5-duplicates",
      source: "D5",
      nativeRow: false,
      change: "Keep one copy of each duplicated instruction",
      effect: effect2,
      note: effect2.kind === "estimate" ? `about ${redundantAlways} redundant tokens in always-loaded files, read from cache on every request; share of the mean token cost per request` : redundantAlways > 0 ? `about ${redundantAlways} redundant tokens in always-loaded files; pass --read-transcripts for a share` : "duplicates are in files loaded on demand (skills, agents); their cost depends on how often they load",
      evidence: dups.slice(0, 5).map((g) => ({
        note: `same line in ${g.length} places: ${g.slice(0, 4).map((l) => `${l.file}:${l.line}`).join(", ")}${g.length > 4 ? ` (+${g.length - 4} more)` : ""}`,
        file: g[0].file,
        line: g[0].line
      })),
      patch: `remove the extra copies (${dups.length} duplicated line${dups.length === 1 ? "" : "s"}); keep the one in the file that owns the rule`
    });
  }
  const contradictions = [...polar.entries()].filter(([, e]) => e.positive.length && e.negative.length);
  if (contradictions.length)
    out.push({
      id: "D5-contradictions",
      source: "D5",
      nativeRow: false,
      change: 'Resolve instructions that say both "always" and "never" about the same thing',
      effect: { kind: "unknown" },
      note: "contradictions cost retries and rework rather than tokens per request; the effect shows only in compare",
      evidence: contradictions.slice(0, 5).map(([, e]) => ({
        note: `"always/must" at ${e.positive[0].file}:${e.positive[0].line} vs "never/do not" at ${e.negative[0].file}:${e.negative[0].line}`,
        file: e.positive[0].file,
        line: e.positive[0].line
      })),
      patch: "reword or delete one side of each pair"
    });
  return out;
}
function hasBashPreToolUseHook(config) {
  for (const path of SETTINGS_FILES) {
    const f = config.find((c) => c.path === path);
    const json = f ? parseJson(f.text) : null;
    const hooks = json?.["hooks"] && typeof json["hooks"] === "object" ? json["hooks"]["PreToolUse"] : void 0;
    if (!f || !Array.isArray(hooks)) continue;
    for (const h of hooks) {
      const matcher = h && typeof h === "object" ? h["matcher"] : void 0;
      let matches = matcher === void 0 || matcher === "" || matcher === "*";
      if (!matches && typeof matcher === "string")
        try {
          matches = new RegExp(`^(?:${matcher})$`).test("Bash");
        } catch {
          matches = matcher.split("|").includes("Bash");
        }
      if (matches) return { found: true, file: path, line: jsonKeyLine(f.text, "PreToolUse") };
    }
  }
  return { found: false };
}
var hasTestCommand = (config) => {
  const pkg = config.find((c) => c.path === "package.json");
  const scripts = pkg ? parseJson(pkg.text)?.["scripts"] : void 0;
  if (scripts && typeof scripts === "object" && typeof scripts["test"] === "string") return "package.json";
  return config.find((c) => ["pytest.ini", "pyproject.toml", "go.mod", "Cargo.toml"].includes(c.path))?.path ?? null;
};
function checkD6(config, sessions) {
  const hook = hasBashPreToolUseHook(config);
  if (hook.found) return [];
  const base = {
    id: "D6-bash-output-filter",
    source: "D6",
    nativeRow: false,
    change: "Add a PreToolUse hook on Bash that keeps the last 100 lines of test and build output",
    patch: 'add a PreToolUse hook with matcher "Bash" to .claude/settings.json (the costs page has a ready example)'
  };
  if (!sessions) {
    const test = hasTestCommand(config);
    if (!test) return [];
    return [
      {
        ...base,
        effect: { kind: "unknown" },
        note: "no PreToolUse filter on Bash and the repo has a test command; pass --read-transcripts to size the output",
        evidence: [{ note: "test command found", file: test, line: test === "package.json" ? jsonKeyLine(config.find((c) => c.path === test).text, "test") : 1 }]
      }
    ];
  }
  let large = 0;
  let excessUnits = 0;
  for (const s of sessions) {
    const w1 = s.requests.reduce((a, r) => a + r.write1h, 0);
    const w5 = s.requests.reduce((a, r) => a + r.write5m, 0);
    const writeWeight = w1 > w5 ? TOKEN_WEIGHTS.write1h : TOKEN_WEIGHTS.write5m;
    for (const r of s.toolResults) {
      if (!r.bash || r.chars <= LARGE_RESULT_CHARS) continue;
      large++;
      const later = r.later ? r.later.map((i) => s.requests[i]).filter(Boolean) : Number.isFinite(r.t) ? s.requests.filter((q) => q.t > r.t && (r.sidechain === void 0 || q.sidechain === r.sidechain)) : [];
      const [writer, ...readers] = later;
      const excess = tokensFromChars(r.chars - KEPT_CHARS, writer?.model);
      excessUnits += excess * writeWeight + readers.reduce((a, q) => a + excess * readWeight(q), 0);
    }
  }
  const total = totalUnits(sessions);
  if (!large || total <= 0) return [];
  return [
    {
      ...base,
      effect: { kind: "estimate", share: Math.min(1, excessUnits / total) },
      note: `share of the token cost in the sessions read (output included): the part of large Bash results beyond about 100 lines, written once and re-read by later requests on the same chain`,
      evidence: [{ note: `${large} Bash results over ${LARGE_RESULT_CHARS} characters, no PreToolUse filter on Bash` }]
    }
  ];
}
function nativeDrafts(usage2, ctx) {
  return (usage2?.rows ?? []).map((row, i) => {
    const change = scrubText(row.action, ctx).slice(0, 120);
    const detail = row.detail ? scrubText(row.detail, ctx).slice(0, 80) : null;
    return {
      id: `native-${i + 1}`,
      source: "native",
      nativeRow: true,
      change: detail ? `${change} \xB7 ${detail}` : change,
      effect: { kind: "applies-to", share: row.share },
      note: "the share of recent usage this row applies to, not what the change would change (Claude Code costs page)",
      evidence: [{ note: `pasted /usage row, line ${row.line}` }],
      patch: row.shape === "effort" ? `set the effort level the row names (${detail ?? "/effort"}) in your settings` : row.shape === "run" ? "a habit, not a setup change: run the command the row names" : "make the change this row describes",
      ...row.shape === "run" ? { forceNotMeasurable: "the row asks for a habit at the prompt, which a fixture run cannot reproduce" } : {}
    };
  });
}
var SOURCE_ORDER = { native: 0, D3: 1, D6: 2, D2: 3, D5: 4 };
var effectValue = (e) => e.kind === "unknown" ? -1 : e.share;
var pct2 = (x) => `${x < 1e-3 ? "<0.1" : (x * 100).toFixed(x < 0.1 ? 1 : 0)}%`;
function labelOf(d) {
  if (d.forceNotMeasurable) return { label: HYPOTHESIS_LABELS.notMeasurable, note: `${d.note}; not measurable: ${d.forceNotMeasurable}` };
  if (d.effect.kind !== "unknown" && d.effect.share < MDE_AT_RUN_CAP)
    return {
      label: HYPOTHESIS_LABELS.notMeasurable,
      note: `${d.note}; not measurable: below ${pct2(MDE_AT_RUN_CAP)}, the smallest effect compare can detect at its ${COMPARE_DEFAULTS.maxRuns}-run cap (CV ${DEFAULT_CV} assumed)`
    };
  return { label: HYPOTHESIS_LABELS.notMeasured, note: d.note };
}
function buildHypotheses(input) {
  const ctx = { identities: input.identities ?? [], repoRoot: input.repoRoot, home: input.home };
  const sessions = input.transcripts?.sessions ?? null;
  const drafts = [
    ...nativeDrafts(input.usage, ctx),
    ...sessions ? checkD2(sessions) : [],
    ...checkD3(input.config, input.usage),
    ...checkD5(input.config, sessions),
    ...checkD6(input.config, sessions)
  ];
  drafts.sort((a, b) => effectValue(b.effect) - effectValue(a.effect) || SOURCE_ORDER[a.source] - SOURCE_ORDER[b.source] || a.id.localeCompare(b.id));
  const hypotheses = drafts.map((d, i) => {
    const rest = { ...d };
    delete rest.forceNotMeasurable;
    const { label, note } = labelOf(d);
    return {
      ...rest,
      change: scrubText(rest.change, ctx),
      evidence: rest.evidence.map((e) => ({ ...e, note: scrubText(e.note, ctx), ...e.file ? { file: scrubText(e.file, ctx) } : {} })),
      rank: i + 1,
      label,
      note: scrubText(note, ctx),
      patch: scrubText(rest.patch, ctx),
      compare: `${input.bin} compare --change optimize-${d.id}.patch --plan-only`
    };
  });
  const checks = [
    sessions ? { id: "D2", name: "idle-gap vs cache TTL fit", status: "ran", detail: `${input.transcripts.stats.sessions} session files` } : { id: "D2", name: "idle-gap vs cache TTL fit", status: "skipped", detail: "needs your session timestamps: pass --read-transcripts <dir>" },
    { id: "D3", name: "cache-invalidating setup", status: "ran", detail: `settings, skills and commands${input.usage?.promptCache ? " plus the pasted Prompt cache line" : ""}` },
    { id: "D5", name: "duplicate and contradictory text", status: "ran", detail: `${input.config.filter((f) => isMarkdown(f.path)).length} Markdown config files` },
    { id: "D6", name: "verbose-output hooks", status: "ran", detail: sessions ? "settings plus tool-result sizes" : "settings only (sizes need --read-transcripts)" }
  ];
  const native = hypotheses.filter((h) => h.nativeRow).length;
  const fromChecks = hypotheses.length - native;
  const notMeasurable = hypotheses.filter((h) => h.label === HYPOTHESIS_LABELS.notMeasurable).length;
  const summary = hypotheses.length ? `${hypotheses.length} hypothes${hypotheses.length === 1 ? "is" : "es"} to test with compare (${HYPOTHESIS_LABELS.notMeasured}): ${native} from native /usage rows, ${fromChecks} from non-native checks; ${notMeasurable} ${HYPOTHESIS_LABELS.notMeasurable}` : `No hypotheses (${HYPOTHESIS_LABELS.notMeasured}): no /usage rows pasted and the non-native checks found nothing`;
  const requests = sessions ? sessions.reduce((a, s) => a + s.requests.length, 0) : 0;
  return {
    kind: "crafthall-optimize/hypotheses",
    format: 1,
    summary,
    hypotheses,
    checks,
    inputs: {
      usageRows: input.usage?.rows.length ?? 0,
      usageLinesIgnored: input.usage?.ignored ?? 0,
      configFiles: input.config.length,
      transcripts: input.transcripts ? { ...input.transcripts.stats, requests } : null
    },
    mdeAtRunCap: MDE_AT_RUN_CAP
  };
}
function ownWording(list) {
  return { ...list, hypotheses: list.hypotheses.map((h) => h.nativeRow ? { ...h, change: "native /usage row", patch: "the change the row describes" } : h) };
}
var effectText = (e) => e.kind === "applies-to" ? `applies to ${pct2(e.share)} of recent usage (upper bound, not the effect)` : e.kind === "estimate" ? `about ${pct2(e.share)} of token cost` : "effect size unknown";
function formatHypotheses(list) {
  const lines = [list.summary, ""];
  for (const h of list.hypotheses) {
    lines.push(`${h.rank}. [${h.nativeRow ? "native /usage row" : `${h.source}, not native`}] ${h.change}`);
    lines.push(`   ${effectText(h.effect)} \u2013 ${h.label}`);
    lines.push(`   ${h.note}`);
    for (const e of h.evidence) {
      const at = e.file ? `${e.file}:${e.line ?? 1}` : null;
      lines.push(`   evidence: ${e.note}${at && !e.note.includes(at) ? ` (${at})` : ""}`);
    }
    lines.push(`   patch: ${h.patch}`);
    lines.push(`   try: ${h.compare}`);
    lines.push("");
  }
  lines.push("Checks:");
  for (const c of list.checks) lines.push(`  ${c.id} ${c.name}: ${c.status} \u2013 ${c.detail}`);
  const t = list.inputs.transcripts;
  lines.push(
    "",
    `Read: ${list.inputs.configFiles} config files in this repository; ${list.inputs.usageRows} pasted /usage rows${list.inputs.usageLinesIgnored ? ` (${list.inputs.usageLinesIgnored} other lines ignored)` : ""}; ` + (t ? `${t.sessions} session files (usage fields only, ${t.requests} requests; ${t.unknownRecords} records of other types skipped).` : "session records: not read (opt in with --read-transcripts <dir>)."),
    "These are hypotheses, not results: write the change as a patch and measure it with compare. Nothing was stored.",
    MEASURING_QUALIFIER
  );
  return lines;
}

// ../../libs/crafthall-optimize-engine/src/provenance.ts
var PROVENANCES = ["official", "derived", "estimate"];
var SUMS = "sums of the per-request usage fields Claude Code recorded in your session files (deduplicated by request id)";
var USAGE_PROVENANCE = [
  { field: "totals", section: "Tokens by component", provenance: "derived", basis: SUMS },
  { field: "byModel", section: "By model", provenance: "derived", basis: SUMS },
  { field: "byDay", section: "By day (UTC)", provenance: "derived", basis: SUMS },
  { field: "byRole", section: "Main conversation vs subagents", provenance: "derived", basis: SUMS },
  { field: "topSessions", section: "Top sessions", provenance: "derived", basis: SUMS },
  { field: "byAgent", section: "By agent", provenance: "derived", basis: `${SUMS}, grouped by the agent Claude Code recorded for each request (attributionAgent, or the subagent file's agent type)` },
  { field: "bySkill", section: "By skill", provenance: "derived", basis: `${SUMS}, grouped by the skill Claude Code recorded for each request (attributionSkill)` },
  { field: "checks", section: "Where the tokens go", provenance: "estimate", basis: "a model of which tokens each check is about (counted characters \xF7 characters per token for text the records do not count)" },
  { field: "improvements", section: "How to improve", provenance: "estimate", basis: "the expected effect of each change, until compare measures it" },
  { field: "limits", section: "Rate limits", provenance: "official", basis: "Claude Code's own rate_limits (used percentage and reset time), passed through unchanged; the repository's tokens beside them are derived" }
];
var LIMIT_WINDOWS = ["five_hour", "seven_day"];
var WINDOW_MS = { five_hour: 5 * 36e5, seven_day: 7 * 864e5 };
var WINDOW_NAME = { five_hour: "5-hour", seven_day: "7-day" };
var RateLimitsError = class extends Error {
  constructor(message) {
    super(message);
    this.name = "RateLimitsError";
  }
};
function parseRateLimits(text) {
  let json;
  try {
    json = JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch {
    throw new RateLimitsError("the --rate-limits file is not valid JSON");
  }
  const root = json && typeof json === "object" && !Array.isArray(json) ? json : null;
  if (!root) throw new RateLimitsError("the --rate-limits file must be a JSON object");
  const limits = root.rate_limits ?? root;
  if (!limits || typeof limits !== "object" || Array.isArray(limits)) throw new RateLimitsError('"rate_limits" must be an object');
  const out = [];
  for (const window of LIMIT_WINDOWS) {
    const w = limits[window];
    if (w === void 0 || w === null) continue;
    if (typeof w !== "object" || Array.isArray(w)) throw new RateLimitsError(`rate_limits.${window} must be an object`);
    const { used_percentage: used, resets_at: resets } = w;
    if (typeof used !== "number" || !Number.isFinite(used) || used < 0 || used > 100) throw new RateLimitsError(`rate_limits.${window}.used_percentage must be a number from 0 to 100`);
    const ms = typeof resets === "number" && Number.isFinite(resets) && resets > 0 ? resets * 1e3 : typeof resets === "string" ? Date.parse(resets) : NaN;
    if (!Number.isFinite(ms)) throw new RateLimitsError(`rate_limits.${window}.resets_at must be Unix seconds or an ISO time`);
    out.push({ window, usedPercent: used, resetsAt: new Date(ms).toISOString() });
  }
  if (!out.length) throw new RateLimitsError("the --rate-limits file has no five_hour or seven_day window (Claude Code sends rate_limits to the status line only on a Claude subscription)");
  return out;
}
var requestTokens = (r) => r.input + r.write5m + r.write1h + r.read + r.output;
var group = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
function reconcileLimits(samples, sessions, now) {
  const nowMs = now.getTime();
  return samples.map((s) => {
    const resetMs = Date.parse(s.resetsAt);
    const fromMs = resetMs - WINDOW_MS[s.window];
    const toMs = Math.min(nowMs, resetMs);
    let repoTokens = 0;
    let repoRequests = 0;
    for (const session of sessions)
      for (const r of session.fields.requests)
        if (Number.isFinite(r.t) && r.t >= fromMs && r.t < toMs) {
          repoTokens += requestTokens(r);
          repoRequests++;
        }
    const name = WINDOW_NAME[s.window];
    let gap = "none";
    let note = `this repository's records hold ${group(repoTokens)} tokens of the ${name} window; the limit also counts other repositories, machines and claude.ai`;
    if (nowMs >= resetMs) {
      gap = "window-over";
      note = `the sample's ${name} window ended at ${s.resetsAt}, so its percentage no longer describes now \u2013 record a new sample`;
    } else if (s.usedPercent > 0 && repoRequests === 0) {
      gap = "use-outside-records";
      note = `Claude Code counts ${s.usedPercent}% of the ${name} limit used, but this repository's records hold no request in that window \u2013 the use is elsewhere (another repository, machine or claude.ai)`;
    } else if (s.usedPercent === 0 && repoRequests > 0) {
      gap = "records-above-zero";
      note = `this repository's records hold ${group(repoTokens)} tokens in the ${name} window but Claude Code reports 0% used \u2013 the sample was probably taken before those requests; record a new sample`;
    }
    return { window: s.window, usedPercent: s.usedPercent, resetsAt: s.resetsAt, from: new Date(fromMs).toISOString(), repoTokens, repoRequests, gap, note };
  });
}
function formatLimits(limits) {
  if (!limits?.length) return [];
  const lines = ["Rate limits (official: Claude Code's rate_limits sample, for your whole Claude plan; this repository's tokens beside them are derived):"];
  for (const l of limits) {
    lines.push(`  ${WINDOW_NAME[l.window]} window: ${l.usedPercent}% used (official), resets ${l.resetsAt}; this repository: ${group(l.repoTokens)} tokens in ${group(l.repoRequests)} requests since ${l.from} (derived)`);
    lines.push(`     ${l.gap === "none" ? "" : "gap: "}${l.note}`);
  }
  lines.push("");
  return lines;
}
function formatProvenance(withLimits) {
  return [
    "Where each number comes from (official = reported by Claude Code; derived = arithmetic on official values; estimate = a model):",
    ...USAGE_PROVENANCE.filter((p) => withLimits || p.field !== "limits").map((p) => `  ${p.section}: ${p.provenance} \u2013 ${p.basis}`)
  ];
}
var provenanceSchema = {
  type: "array",
  items: {
    type: "object",
    required: ["field", "section", "provenance", "basis"],
    additionalProperties: false,
    properties: { field: { type: "string" }, section: { type: "string" }, provenance: { enum: [...PROVENANCES] }, basis: { type: "string" } }
  }
};
var limitsSchema = {
  type: ["array", "null"],
  items: {
    type: "object",
    required: ["window", "usedPercent", "resetsAt", "from", "repoTokens", "repoRequests", "gap", "note"],
    additionalProperties: false,
    properties: {
      window: { enum: [...LIMIT_WINDOWS] },
      usedPercent: { type: "number", minimum: 0, maximum: 100 },
      resetsAt: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}T" },
      from: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}T" },
      repoTokens: { type: "number", minimum: 0 },
      repoRequests: { type: "integer", minimum: 0 },
      gap: { enum: ["none", "window-over", "use-outside-records", "records-above-zero"] },
      note: { type: "string" }
    }
  }
};

// ../../libs/crafthall-optimize-engine/src/usage-source.ts
var projectFolderName = (repoRoot) => repoRoot.replace(/[^A-Za-z0-9]/g, "-");
var claudeProjectFolder = (home, repoRoot) => `${home.replace(/[\\/]+$/, "")}/.claude/projects/${projectFolderName(repoRoot)}`;
function readUsageFolder(fs, dir) {
  const stats = emptyTranscriptStats();
  const sessions = [];
  const names = /* @__PURE__ */ new Map();
  let unnamed = 0;
  const idOf = (name) => {
    let id = names.get(name);
    if (!id) names.set(name, id = printableSessionId(name) ?? `session-${++unnamed}`);
    return id;
  };
  const read = (path, id, subagent) => {
    const text = fs.readText(path);
    if (text === void 0) return;
    const agentType = subagent ? metaAgentType(fs.readText(`${path.slice(0, -".jsonl".length)}.meta.json`)) : null;
    sessions.push({ id, subagent, fields: readSessionFields(text, stats), ...agentType ? { agentType } : {} });
  };
  for (const name of fs.list(dir).sort()) {
    if (name.endsWith(".jsonl")) read(`${dir}/${name}`, idOf(name.slice(0, -".jsonl".length)), false);
    else for (const sub of fs.list(`${dir}/${name}/subagents`).sort()) if (sub.endsWith(".jsonl")) read(`${dir}/${name}/subagents/${sub}`, idOf(name), true);
  }
  stats.sessions = sessions.length;
  return { sessions, stats };
}
function metaAgentType(text) {
  if (text === void 0) return null;
  try {
    const v = JSON.parse(text)?.agentType;
    return typeof v === "string" && ATTRIBUTION_ID.test(v) ? v : null;
  } catch {
    return null;
  }
}
var ROOT_FILES = ["CLAUDE.md", "CLAUDE.local.md", ".claude/CLAUDE.md", ".claude/settings.json", ".claude/settings.local.json", ".mcp.json", "package.json", "pytest.ini", "pyproject.toml", "go.mod", "Cargo.toml"];
var MAX_CONFIG_BYTES = 1024 * 1024;
function collectConfig(fs, repoRoot) {
  const out = [];
  const add = (rel) => {
    const text = fs.readText(`${repoRoot}/${rel}`);
    if (text !== void 0 && text.length <= MAX_CONFIG_BYTES) out.push({ path: rel, text });
  };
  ROOT_FILES.forEach(add);
  const mdIn = (dir, depth) => {
    for (const name of fs.list(`${repoRoot}/${dir}`).sort()) {
      if (name.endsWith(".md")) add(`${dir}/${name}`);
      else if (depth > 0 && !name.startsWith(".")) mdIn(`${dir}/${name}`, depth - 1);
    }
  };
  mdIn(".claude/rules", 1);
  mdIn(".claude/agents", 0);
  mdIn(".claude/commands", 1);
  for (const name of fs.list(`${repoRoot}/.claude/skills`).sort()) if (!name.startsWith(".")) add(`.claude/skills/${name}/SKILL.md`);
  return out;
}
var COMMON_BRANCHES = /* @__PURE__ */ new Set(["main", "master", "develop", "dev", "trunk", "HEAD"]);
var BRANCH_PREFIXES = /* @__PURE__ */ new Set(["feature", "feat", "fix", "bugfix", "hotfix", "release", "chore", "docs", "refactor", "test", "tests", "users", "user"]);
function branchIdentities(branch) {
  if (!branch || COMMON_BRANCHES.has(branch)) return [];
  const segments = branch.split("/").filter((s) => s && !BRANCH_PREFIXES.has(s.toLowerCase()) && !COMMON_BRANCHES.has(s));
  return [.../* @__PURE__ */ new Set([branch, ...segments])];
}
var UsageSourceError = class extends Error {
  constructor(problem) {
    super("no session records (*.jsonl) in the session folder");
    this.problem = problem;
    this.name = "UsageSourceError";
  }
  problem;
};
function analyzeUsage(input) {
  let usage2 = null;
  if (input.usageText !== null) {
    const parsed = parseUsageText(input.usageText);
    usage2 = parsed.recognized ? parsed : null;
  }
  const rateLimits = input.rateLimitsText != null ? parseRateLimits(input.rateLimitsText) : null;
  const dirs = input.sessionsDirs?.length ? input.sessionsDirs : [input.sessionsDir];
  const scope = input.sessionsDirs?.length ? "worktrees" : input.source === "read-transcripts" ? "read-transcripts" : "repository";
  const { sessions, stats, sources } = readUsageFolders(input.fs, dirs, scope);
  if (!sessions.length) throw new UsageSourceError("no-sessions");
  const report2 = buildTokenUsage({
    sessions,
    stats,
    now: input.now,
    days: input.days,
    source: input.source,
    usage: usage2,
    config: collectConfig(input.fs, input.repoRoot),
    identities: input.identities,
    repoRoot: input.repoRoot,
    home: input.home,
    bin: input.bin,
    rateLimits
  });
  report2.sources = sources;
  const leaks = outputLeaks(report2, input.identities);
  if (leaks.length) throw new Error(`privacy guard stopped the output (${leaks.map((l) => `${l.kind} at ${l.path}`).join(", ")})`);
  const own = {
    ...report2,
    improvements: report2.improvements.map((h) => h.nativeRow ? { ...h, change: "native /usage row", patch: "the change the row describes" } : h)
  };
  enforceClaims(formatTokenUsage(own), { labels: costLabels(void 0, readBilling(input.fs, input.repoRoot)), report: false });
  return report2;
}

// ../../libs/crafthall-optimize-engine/src/worktrees.ts
function parseWorktreeList(porcelain) {
  const out = [];
  for (const line of porcelain.split(/\r?\n/)) if (line.startsWith("worktree ")) out.push(line.slice("worktree ".length));
  return [...new Set(out)];
}
function parseWorktreeBranches(porcelain) {
  const out = [];
  for (const line of porcelain.split(/\r?\n/)) if (line.startsWith("branch refs/heads/")) out.push(line.slice("branch refs/heads/".length));
  return [...new Set(out)];
}
var projectFolders = (home, roots) => [...new Set(roots.map((r) => claudeProjectFolder(home, r)))];
function readUsageFolders(fs, dirs, scope) {
  const stats = emptyTranscriptStats();
  const sessions = [];
  const seen = /* @__PURE__ */ new Set();
  let read = 0;
  let duplicateRequests = 0;
  let unkeyedRequests = 0;
  dirs.forEach((dir, k) => {
    const one = readUsageFolder(fs, dir);
    if (!one.sessions.length) return;
    read++;
    for (const key of Object.keys(stats)) stats[key] += one.stats[key];
    for (const s of one.sessions) {
      const requests = s.fields.requests.filter((r) => {
        if (!r.key) {
          unkeyedRequests++;
          return true;
        }
        if (seen.has(r.key)) {
          duplicateRequests++;
          return false;
        }
        return true;
      });
      for (const r of requests) if (r.key) seen.add(r.key);
      sessions.push({ ...s, id: k > 0 && s.id.startsWith("session-") ? `w${k + 1}-${s.id}` : s.id, fields: { ...s.fields, requests } });
    }
  });
  const missing = dirs.length - read;
  return { sessions, stats, sources: { scope, selected: dirs.length, read, missing, duplicateRequests, unkeyedRequests, coverage: missing ? "partial" : "full" } };
}
function formatSources(s) {
  if (!s || s.scope !== "worktrees" && s.coverage === "full" && !s.duplicateRequests) return [];
  const what = s.scope === "worktrees" ? `${s.read} of ${s.selected} worktree${s.selected === 1 ? "" : "s"} of this repository had session records` : `${s.read} of ${s.selected} session folder${s.selected === 1 ? "" : "s"} read`;
  const parts = [what];
  if (s.missing) parts.push(`${s.missing} without records, so the totals may be partial`);
  if (s.duplicateRequests) parts.push(`${s.duplicateRequests} request${s.duplicateRequests === 1 ? "" : "s"} found in two folders counted once`);
  if (s.unkeyedRequests && s.scope === "worktrees") parts.push(`${s.unkeyedRequests} request${s.unkeyedRequests === 1 ? "" : "s"} without a request id could not be matched across folders`);
  return [`Sources: ${parts.join("; ")}.`];
}
var sourcesSchema = {
  type: "object",
  required: ["scope", "selected", "read", "missing", "duplicateRequests", "unkeyedRequests", "coverage"],
  additionalProperties: false,
  properties: {
    scope: { enum: ["repository", "worktrees", "read-transcripts"] },
    selected: { type: "integer", minimum: 0 },
    read: { type: "integer", minimum: 0 },
    missing: { type: "integer", minimum: 0 },
    duplicateRequests: { type: "integer", minimum: 0 },
    unkeyedRequests: { type: "integer", minimum: 0 },
    coverage: { enum: ["full", "partial"] }
  }
};

// ../../libs/crafthall-optimize-engine/src/token-usage.ts
var TOKEN_USAGE_KIND = "crafthall-optimize/token-usage";
var TOKEN_USAGE_FORMAT = 1;
var DEFAULT_USAGE_DAYS = 7;
var MAX_USAGE_DAYS = 3650;
var DAY_MS = 864e5;
var TTL_5M_MS2 = 5 * 6e4;
var TTL_1H_MS2 = 60 * 6e4;
var TOP_SESSIONS = 5;
var MAX_EVIDENCE = 5;
function windowSession(fields, fromMs) {
  const index = /* @__PURE__ */ new Map();
  const requests = [];
  fields.requests.forEach((r, i) => {
    if (Number.isFinite(r.t) && r.t >= fromMs) {
      index.set(i, requests.length);
      requests.push(r);
    }
  });
  const toolResults = fields.toolResults.filter((r) => Number.isFinite(r.t) && r.t >= fromMs).map((r) => r.later ? { ...r, later: r.later.flatMap((i) => index.has(i) ? [index.get(i)] : []) } : r);
  return { requests, toolResults, ttlSplit: fields.ttlSplit };
}
var emptyComponents = () => ({ input: 0, cacheWrite5m: 0, cacheWrite1h: 0, cacheRead: 0, output: 0, total: 0 });
var requestTokens2 = (r) => r.input + r.write5m + r.write1h + r.read + r.output;
function addRequest(c, r) {
  c.input += r.input;
  c.cacheWrite5m += r.write5m;
  c.cacheWrite1h += r.write1h;
  c.cacheRead += r.read;
  c.output += r.output;
  c.total += requestTokens2(r);
}
var isSubagent = (s, r) => s.subagent || r.sidechain;
var MAIN_CONVERSATION = "main conversation";
var UNNAMED_SUBAGENT = "subagent, type not recorded";
var agentOf = (s, r) => r.agent ?? (isSubagent(s, r) ? s.agentType ?? UNNAMED_SUBAGENT : MAIN_CONVERSATION);
var rows = (m) => [...m.entries()].sort((a, b) => b[1].total - a[1].total || a[0].localeCompare(b[0]));
var utcDay = (t) => new Date(t).toISOString().slice(0, 10);
var UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
var printableSessionId = (name) => UUID.test(name) ? name.toLowerCase() : null;
var SETTINGS_FILES2 = [".claude/settings.json", ".claude/settings.local.json"];
var lineOf = (text, needle) => {
  const i = text.split(/\r?\n/).findIndex((l) => l.includes(needle));
  return i < 0 ? 1 : i + 1;
};
var parseJson2 = (text) => {
  try {
    const v = JSON.parse(text);
    return v && typeof v === "object" && !Array.isArray(v) ? v : null;
  } catch {
    return null;
  }
};
var inputSide = (r) => r.input + r.write5m + r.write1h + r.read;
function checkShares(sessions, config, hyp, total) {
  const all = sessions.flatMap((s) => s.fields.requests.map((r) => ({ s, r })));
  const main2 = all.filter((x) => !isSubagent(x.s, x.r));
  const cap = (n) => Math.round(Math.max(0, Math.min(total, n)));
  const make = (id, name, tokens2, basis, evidence2) => {
    const t = cap(tokens2);
    return { id, name, tokens: t, share: total > 0 ? t / total : 0, label: ESTIMATED_NOT_MEASURED, basis, evidence: evidence2.slice(0, MAX_EVIDENCE) };
  };
  const hypEvidence = (source) => hyp.hypotheses.filter((h) => h.source === source).flatMap((h) => h.evidence.filter((e) => e.file));
  const d1 = all.filter((x) => isSubagent(x.s, x.r) && parseModelId(x.r.model)?.family === "opus").reduce((a, x) => a + requestTokens2(x.r), 0);
  const d1Evidence = [];
  for (const path of SETTINGS_FILES2) {
    const f = config.find((c) => c.path === path);
    const model = f ? parseJson2(f.text)?.["model"] : void 0;
    if (f && typeof model === "string") d1Evidence.push({ note: "session model set in the settings", file: path, line: lineOf(f.text, '"model"') });
  }
  for (const f of config.filter((c) => /^\.claude\/agents\/(?:[^/]+\/)*[^/]+\.md$/.test(c.path))) {
    const m = frontmatter(f.text).get("model");
    if (!m || m.value === "inherit") d1Evidence.push({ note: "agent without its own model: runs on the session model", file: f.path, line: m?.line ?? 1 });
    else if (/opus/i.test(m.value)) d1Evidence.push({ note: "agent pinned to an Opus model", file: f.path, line: m.line });
  }
  const d1Share = make("D1", "model and effort pinning", d1, "tokens of subagent requests served by an Opus model", d1Evidence);
  let d2 = 0;
  let d3 = 0;
  let gaps = 0;
  let misses = 0;
  let gaps1h = 0;
  for (const s of sessions) {
    if (s.subagent) continue;
    const seq = s.fields.requests.filter((r) => !r.sidechain);
    const on1h = seq.reduce((a, r) => a + r.write1h, 0) > seq.reduce((a, r) => a + r.write5m, 0);
    for (let i = 1; i < seq.length; i++) {
      const prev = seq[i - 1];
      const r = seq[i];
      const gap = r.t - prev.t;
      if (gap > TTL_5M_MS2 && gap <= TTL_1H_MS2) {
        gaps++;
        if (on1h) {
          gaps1h++;
          d2 += r.read;
        } else d2 += r.write5m + r.write1h;
      }
      const ttl = prev.write1h > prev.write5m ? TTL_1H_MS2 : TTL_5M_MS2;
      if (r.read === 0 && r.write5m + r.write1h > 0 && gap <= ttl) {
        misses++;
        d3 += r.input + r.write5m + r.write1h;
      }
    }
  }
  const ttlEvidence = [];
  for (const path of SETTINGS_FILES2) {
    const f = config.find((c) => c.path === path);
    if (f && f.text.includes('"promptCacheTtl"')) ttlEvidence.push({ note: "promptCacheTtl set", file: path, line: lineOf(f.text, '"promptCacheTtl"') });
  }
  const d2Share = make("D2", "idle-gap vs cache TTL fit", d2, `after ${gaps} idle gap${gaps === 1 ? "" : "s"} of 5\u201360 minutes in the main conversation: the cache writes on 5m-TTL sessions (${gaps - gaps1h} gap${gaps - gaps1h === 1 ? "" : "s"}) and the cache reads on 1h-TTL sessions (${gaps1h}), as in the D2 fix`, [
    ...ttlEvidence,
    ...hypEvidence("D2")
  ]);
  const d3Share = make("D3", "cache-invalidating setup", d3, `uncached input and cache writes of ${misses} main request${misses === 1 ? "" : "s"} that read nothing from a cache still alive (cache misses)`, hypEvidence("D3"));
  const always = alwaysLoadedFiles(config);
  const described = config.filter((c) => /^\.claude\/(?:skills\/[^/]+\/SKILL\.md|agents\/(?:[^/]+\/)*[^/]+\.md)$/.test(c.path)).map((c) => ({ c, d: frontmatter(c.text).get("description") }));
  const descriptions = described.filter((x) => x.d && x.d.value);
  const fixedChars = always.reduce((a, f) => a + f.text.length, 0) + descriptions.reduce((a, x) => a + x.d.value.length, 0);
  const fixedOld = Math.ceil(fixedChars / CHARS_PER_TOKEN);
  const d4 = main2.reduce((a, x) => a + Math.min(inputSide(x.r), fixedOld * modelWeights(x.r.model).tokenizer), 0);
  const d4Evidence = always.map((f) => ({ note: `loaded into every request: ${f.text.split(/\r?\n/).length} lines, ${group2(f.text.length)} characters`, file: f.path, line: 1 }));
  if (descriptions.length) d4Evidence.push({ note: `${descriptions.length} skill and agent descriptions loaded into every request`, file: descriptions[0].c.path, line: descriptions[0].d.line });
  const mcp = config.find((c) => c.path === ".mcp.json");
  const servers = mcp ? parseJson2(mcp.text)?.["mcpServers"] : void 0;
  if (mcp && servers && typeof servers === "object")
    d4Evidence.unshift({ note: `${Object.keys(servers).length} MCP servers: their tool lists are not in the records and are not counted`, file: ".mcp.json", line: lineOf(mcp.text, '"mcpServers"') });
  const d4Share = make("D4", "fixed context size", d4, `about ${group2(fixedOld)} tokens of always-loaded files and descriptions (characters \xF7 ${CHARS_PER_TOKEN} \xD7 the model's tokenizer factor) carried by each of ${group2(main2.length)} main requests`, d4Evidence);
  const dup = duplicateLines(config);
  const d5 = main2.reduce((a, x) => a + Math.min(inputSide(x.r), dup.redundantOldTokens * modelWeights(x.r.model).tokenizer), 0);
  const d5Share = make("D5", "duplicate and contradictory text", d5, `about ${group2(dup.redundantOldTokens)} redundant tokens in always-loaded files carried by each of ${group2(main2.length)} main requests`, hypEvidence("D5"));
  let d6 = 0;
  let large = 0;
  for (const s of sessions) {
    const reqs = s.fields.requests;
    for (const r of s.fields.toolResults) {
      if (!r.bash || r.chars <= LARGE_RESULT_CHARS) continue;
      large++;
      const later = r.later ? r.later.map((i) => reqs[i]).filter(Boolean) : reqs.filter((q) => q.t > r.t && (r.sidechain === void 0 || q.sidechain === r.sidechain));
      const ref = later[0] ?? [...reqs].reverse().find((q) => q.t <= r.t);
      const size = tokensFromChars(r.chars, ref?.model);
      const carriers = later.length ? later : ref ? [ref] : [];
      d6 += carriers.length ? carriers.reduce((a, q) => a + Math.min(inputSide(q), size), 0) : size;
    }
  }
  const hook = hasBashPreToolUseHook(config);
  const settings = config.find((c) => c.path === ".claude/settings.json");
  const d6Evidence = hook.found ? [{ note: "a PreToolUse hook on Bash is set", file: hook.file, line: hook.line }] : settings ? [{ note: "no PreToolUse hook on Bash in the settings", file: settings.path, line: 1 }] : [{ note: "no .claude/settings.json, so no PreToolUse hook on Bash" }];
  const d6Share = make("D6", "repeated Bash output", d6, `${large} Bash result${large === 1 ? "" : "s"} over ${group2(LARGE_RESULT_CHARS)} characters (characters \xF7 ${CHARS_PER_TOKEN} \xD7 tokenizer factor), counted once per later request on the same chain and at least once (re-sent context, mostly cache reads, counted in full as in the totals, at most each request's input side)`, d6Evidence);
  return [d1Share, d2Share, d3Share, d4Share, d5Share, d6Share];
}
var group2 = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
var formatPercent = (x) => x > 0 && x < 1e-3 ? "<0.1%" : `${(x * 100).toFixed(1)}%`;
function buildTokenUsage(input) {
  const days = input.days;
  const toMs = input.now.getTime();
  const fromMs = toMs - days * DAY_MS;
  let undated = 0;
  let outside = 0;
  const sessions = input.sessions.map((s) => {
    for (const r of s.fields.requests) {
      if (!Number.isFinite(r.t)) undated++;
      else if (r.t < fromMs) outside++;
    }
    return { ...s, fields: windowSession(s.fields, fromMs) };
  });
  const totals = emptyComponents();
  const models = /* @__PURE__ */ new Map();
  const dayMap = /* @__PURE__ */ new Map();
  const main2 = { ...emptyComponents(), requests: 0 };
  const subagents = { ...emptyComponents(), requests: 0 };
  const bySession = /* @__PURE__ */ new Map();
  const agentMap = /* @__PURE__ */ new Map();
  const skillMap = /* @__PURE__ */ new Map();
  const bump = (m, k, r) => {
    const c = m.get(k) ?? { ...emptyComponents(), requests: 0 };
    addRequest(c, r);
    c.requests++;
    m.set(k, c);
  };
  let requests = 0;
  for (const s of sessions)
    for (const r of s.fields.requests) {
      requests++;
      bump(agentMap, agentOf(s, r), r);
      if (r.skill) bump(skillMap, r.skill, r);
      addRequest(totals, r);
      const m = r.model ?? "unknown model";
      const mc = models.get(m) ?? { ...emptyComponents(), requests: 0 };
      addRequest(mc, r);
      mc.requests++;
      models.set(m, mc);
      const d = utcDay(r.t);
      const dc = dayMap.get(d) ?? { ...emptyComponents(), requests: 0 };
      addRequest(dc, r);
      dc.requests++;
      dayMap.set(d, dc);
      const role = isSubagent(s, r) ? subagents : main2;
      addRequest(role, r);
      role.requests++;
      const sc = bySession.get(s.id) ?? { requests: 0, tokens: 0, subagentTokens: 0 };
      sc.requests++;
      sc.tokens += requestTokens2(r);
      if (isSubagent(s, r)) sc.subagentTokens += requestTokens2(r);
      bySession.set(s.id, sc);
    }
  const total = totals.total;
  const hyp = buildHypotheses({ ...input, transcripts: { sessions: sessions.map((s) => s.fields), stats: input.stats } });
  const checks = checkShares(sessions, input.config, hyp, total);
  const shareOf = new Map(checks.map((c) => [c.id, c.share]));
  const improvements = hyp.hypotheses.map((h) => ({
    rank: h.rank,
    id: h.id,
    source: h.source,
    nativeRow: h.nativeRow,
    change: h.change,
    effect: h.effect,
    label: h.label,
    tokenShare: h.nativeRow ? null : shareOf.get(h.source) ?? null,
    note: h.note,
    evidence: h.evidence,
    patch: h.patch,
    compare: h.compare
  }));
  const topSessions = [...bySession.entries()].sort((a, b) => b[1].tokens - a[1].tokens || a[0].localeCompare(b[0])).slice(0, TOP_SESSIONS).map(([id, v]) => ({ id, requests: v.requests, tokens: v.tokens, share: total > 0 ? v.tokens / total : 0, subagentTokens: v.subagentTokens }));
  const sessionCount = bySession.size;
  const summary = requests ? `${group2(total)} tokens in the last ${days} day${days === 1 ? "" : "s"}: ${sessionCount} session${sessionCount === 1 ? "" : "s"}, ${group2(requests)} request${requests === 1 ? "" : "s"} (counted from your session records; the shares behind the checks and the fixes are ${ESTIMATED_NOT_MEASURED})` : `No requests in the last ${days} day${days === 1 ? "" : "s"} in the session records read (${outside} older, ${undated} undated); try a larger --days`;
  return {
    kind: TOKEN_USAGE_KIND,
    format: TOKEN_USAGE_FORMAT,
    summary,
    label: ESTIMATED_NOT_MEASURED,
    window: { days, from: new Date(fromMs).toISOString(), to: new Date(toMs).toISOString() },
    totals,
    byModel: [...models.entries()].sort((a, b) => b[1].total - a[1].total || a[0].localeCompare(b[0])).map(([model, c]) => ({ model, ...c })),
    byDay: [...dayMap.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([day, c]) => ({ day, ...c })),
    byRole: { main: main2, subagents },
    topSessions,
    byAgent: rows(agentMap).map(([agent, c]) => ({ agent, ...c })),
    bySkill: rows(skillMap).map(([skill, c]) => ({ skill, ...c })),
    checks,
    improvements,
    provenance: USAGE_PROVENANCE.map((p) => ({ ...p })),
    limits: input.rateLimits?.length ? reconcileLimits(input.rateLimits, input.sessions, input.now) : null,
    inputs: {
      source: input.source,
      sessionFiles: input.sessions.filter((s) => !s.subagent).length,
      subagentFiles: input.sessions.filter((s) => s.subagent).length,
      requests,
      requestsOutsideWindow: outside,
      undatedRequests: undated,
      unknownRecords: input.stats.unknownRecords,
      malformedLines: input.stats.malformedLines,
      configFiles: input.config.length,
      usageRows: input.usage?.rows.length ?? 0
    }
  };
}
var COMPONENT_ROWS = [
  ["input", "input (uncached)"],
  ["cacheWrite5m", "cache write, 5m TTL"],
  ["cacheWrite1h", "cache write, 1h TTL"],
  ["cacheRead", "cache read"],
  ["output", "output"]
];
var effectText2 = (e) => e.kind === "applies-to" ? `applies to ${formatPercent(e.share)} of recent usage (upper bound, not the effect)` : e.kind === "estimate" ? `about ${formatPercent(e.share)} of token cost` : "effect size unknown";
function formatTokenUsage(rep) {
  const total = rep.totals.total;
  const pctOf = (n) => formatPercent(total > 0 ? n / total : 0);
  const lines = [rep.summary, ""];
  const table = (rows2) => {
    const w = Math.max(...rows2.map((r) => r[0].length));
    const nw = Math.max(...rows2.map((r) => group2(r[1]).length));
    return rows2.map(([name, n, extra]) => `  ${name.padEnd(w)}  ${group2(n).padStart(nw)}  ${pctOf(n).padStart(6)}${extra ? `  ${extra}` : ""}`);
  };
  lines.push("Tokens by component:", ...table([...COMPONENT_ROWS.map(([k, name]) => [name, rep.totals[k]]), ["total", total]]), "");
  if (rep.byModel.length) lines.push("By model:", ...table(rep.byModel.map((m) => [m.model, m.total, `${group2(m.requests)} requests`])), "");
  if (rep.byDay.length) lines.push("By day (UTC):", ...table(rep.byDay.map((d) => [d.day, d.total, `${group2(d.requests)} requests`])), "");
  lines.push(
    "Main conversation vs subagents:",
    ...table([
      ["main conversation", rep.byRole.main.total, `${group2(rep.byRole.main.requests)} requests`],
      ["subagents", rep.byRole.subagents.total, `${group2(rep.byRole.subagents.requests)} requests`]
    ]),
    ""
  );
  if (rep.byAgent.length) lines.push("By agent (the agent Claude Code charged each request to; the rows add up to the total):", ...table(rep.byAgent.map((a) => [a.agent, a.total, `${group2(a.requests)} requests`])), "");
  if (rep.bySkill.length) {
    const skilled = rep.bySkill.reduce((n, s) => n + s.total, 0);
    lines.push(`By skill (requests Claude Code charged to a skill; ${pctOf(skilled).trim()} of the tokens, the rest ran with no skill):`, ...table(rep.bySkill.map((x) => [x.skill, x.total, `${group2(x.requests)} requests`])), "");
  }
  if (rep.topSessions.length) {
    lines.push("Top sessions (by tokens):");
    rep.topSessions.forEach((s, i2) => lines.push(`  ${i2 + 1}. ${s.id}  ${group2(s.tokens)} tokens (${formatPercent(s.share)}), ${group2(s.requests)} requests, ${group2(s.subagentTokens)} in subagents`));
    lines.push("");
  }
  lines.push(`Where the tokens go (non-native checks D1\u2013D6, ${ESTIMATED_NOT_MEASURED}; the checks overlap, so the shares do not add up):`);
  for (const c of rep.checks) {
    lines.push(`  ${c.id} ${c.name}: about ${group2(c.tokens)} tokens (${formatPercent(c.share)})`);
    lines.push(`     ${c.basis}`);
    for (const e of c.evidence) {
      const at = e.file ? `${e.file}:${e.line ?? 1}` : null;
      lines.push(`     evidence: ${e.note}${at && !e.note.includes(at) ? ` (${at})` : ""}`);
    }
  }
  lines.push("");
  if (rep.improvements.length) {
    lines.push("How to improve (ranked as in import-usage; every item is an estimate until compare measures it):");
    for (const h of rep.improvements) {
      lines.push(`  ${h.rank}. [${h.nativeRow ? "native /usage row" : `${h.source}, not native`}] ${h.change}`);
      lines.push(`     ${effectText2(h.effect)} \u2013 ${h.label}${h.tokenShare === null ? "" : `; the check behind it covers about ${formatPercent(h.tokenShare)} of your tokens`}`);
      for (const e of h.evidence) {
        const at = e.file ? `${e.file}:${e.line ?? 1}` : null;
        lines.push(`     evidence: ${e.note}${at && !e.note.includes(at) ? ` (${at})` : ""}`);
      }
      lines.push(`     patch: ${h.patch}`);
      lines.push(`     try: ${h.compare}`);
    }
  } else lines.push(`How to improve: the checks found no change to suggest (${ESTIMATED_NOT_MEASURED}).`);
  const i = rep.inputs;
  if (rep.limits) lines.push("", ...formatLimits(rep.limits).slice(0, -1));
  lines.push(
    "",
    `Read: ${i.source === "project-folder" ? "Claude Code's transcript folder of this workspace (~/.claude/projects/)" : "the folder given to --read-transcripts"} \u2013 ${i.sessionFiles} session files and ${i.subagentFiles} subagent files (usage fields only; ${i.requests} requests in the window, ${i.requestsOutsideWindow} older, ${i.undatedRequests} undated; ${i.unknownRecords} records of other types and ${i.malformedLines} malformed lines skipped); ${i.configFiles} config files; ${i.usageRows} pasted /usage rows.`,
    ...formatSources(rep.sources),
    "Token counts are sums of the usage fields in your records; the shares and fixes are estimates to test with compare. Nothing was stored.",
    ...formatProvenance(rep.limits !== null),
    MEASURING_QUALIFIER
  );
  return lines;
}
var count = { type: "integer", minimum: 0 };
var share = { type: "number", minimum: 0, maximum: 1 };
var tokens = { type: "number", minimum: 0 };
var componentProps = { input: tokens, cacheWrite5m: tokens, cacheWrite1h: tokens, cacheRead: tokens, output: tokens, total: tokens };
var componentKeys = Object.keys(componentProps);
var evidence = {
  type: "object",
  required: ["note"],
  additionalProperties: false,
  properties: { note: { type: "string", maxLength: 400 }, file: { type: "string", maxLength: 300 }, line: { type: "integer", minimum: 1 } }
};
var effect = {
  oneOf: [
    { type: "object", required: ["kind", "share"], additionalProperties: false, properties: { kind: { enum: ["applies-to", "estimate"] }, share } },
    { type: "object", required: ["kind"], additionalProperties: false, properties: { kind: { const: "unknown" } } }
  ]
};
var withComponents = (extra, keys) => ({
  type: "object",
  required: [...componentKeys, ...keys],
  additionalProperties: false,
  properties: { ...componentProps, ...extra }
});
var tokenUsageSchemaV1 = {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  $id: "https://crafthall.dev/schemas/optimize/token-usage-1.json",
  title: "crafthall-optimize usage --json (format 1)",
  type: "object",
  required: ["kind", "format", "summary", "label", "window", "totals", "byModel", "byDay", "byRole", "topSessions", "byAgent", "bySkill", "checks", "improvements", "provenance", "limits", "inputs"],
  additionalProperties: false,
  properties: {
    kind: { const: TOKEN_USAGE_KIND },
    format: { const: TOKEN_USAGE_FORMAT },
    sources: sourcesSchema,
    summary: { type: "string", minLength: 1 },
    label: { const: ESTIMATED_NOT_MEASURED },
    window: {
      type: "object",
      required: ["days", "from", "to"],
      additionalProperties: false,
      properties: { days: { type: "integer", minimum: 1, maximum: MAX_USAGE_DAYS }, from: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}T" }, to: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}T" } }
    },
    totals: withComponents({}, []),
    byModel: { type: "array", items: withComponents({ model: { type: "string", minLength: 1, maxLength: 100 }, requests: count }, ["model", "requests"]) },
    byDay: { type: "array", items: withComponents({ day: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$" }, requests: count }, ["day", "requests"]) },
    byRole: {
      type: "object",
      required: ["main", "subagents"],
      additionalProperties: false,
      properties: { main: withComponents({ requests: count }, ["requests"]), subagents: withComponents({ requests: count }, ["requests"]) }
    },
    topSessions: {
      type: "array",
      maxItems: TOP_SESSIONS,
      items: {
        type: "object",
        required: ["id", "requests", "tokens", "share", "subagentTokens"],
        additionalProperties: false,
        properties: { id: { type: "string", pattern: "^(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|session-\\d+)$" }, requests: count, tokens, share, subagentTokens: tokens }
      }
    },
    byAgent: { type: "array", items: withComponents({ agent: { type: "string", minLength: 1, maxLength: 100 }, requests: count }, ["agent", "requests"]) },
    bySkill: { type: "array", items: withComponents({ skill: { type: "string", minLength: 1, maxLength: 100 }, requests: count }, ["skill", "requests"]) },
    checks: {
      type: "array",
      minItems: 6,
      maxItems: 6,
      items: {
        type: "object",
        required: ["id", "name", "tokens", "share", "label", "basis", "evidence"],
        additionalProperties: false,
        properties: {
          id: { enum: ["D1", "D2", "D3", "D4", "D5", "D6"] },
          name: { type: "string" },
          tokens: count,
          share,
          label: { const: ESTIMATED_NOT_MEASURED },
          basis: { type: "string" },
          evidence: { type: "array", maxItems: MAX_EVIDENCE, items: evidence }
        }
      }
    },
    improvements: {
      type: "array",
      items: {
        type: "object",
        required: ["rank", "id", "source", "nativeRow", "change", "effect", "label", "tokenShare", "note", "evidence", "patch", "compare"],
        additionalProperties: false,
        properties: {
          rank: { type: "integer", minimum: 1 },
          id: { type: "string" },
          source: { enum: ["native", "D2", "D3", "D5", "D6"] },
          nativeRow: { type: "boolean" },
          change: { type: "string" },
          effect,
          label: { enum: ["estimated, not measured", "estimated, not measurable"] },
          tokenShare: { type: ["number", "null"], minimum: 0, maximum: 1 },
          note: { type: "string" },
          evidence: { type: "array", items: evidence },
          patch: { type: "string" },
          compare: { type: "string", pattern: " compare --change \\S+\\.patch --plan-only$" }
        }
      }
    },
    provenance: provenanceSchema,
    limits: limitsSchema,
    inputs: {
      type: "object",
      required: ["source", "sessionFiles", "subagentFiles", "requests", "requestsOutsideWindow", "undatedRequests", "unknownRecords", "malformedLines", "configFiles", "usageRows"],
      additionalProperties: false,
      properties: {
        source: { enum: ["project-folder", "read-transcripts"] },
        sessionFiles: count,
        subagentFiles: count,
        requests: count,
        requestsOutsideWindow: count,
        undatedRequests: count,
        unknownRecords: count,
        malformedLines: count,
        configFiles: count,
        usageRows: count
      }
    }
  }
};

// src/commands.ts
var COMMANDS = [
  { path: ["fixture", "add"], usage: 'fixture add <name> --prompt <file> --check "<cmd>" [--commit <sha>] [--timeout-min <n>] [--max-budget-usd <n>]', summary: "Freeze a fixture: repo at a commit, prompt file (hash only), success command, caps", plannedIn: null },
  { path: ["fixture", "list"], usage: "fixture list [--json]", summary: "List the fixtures of this repository", plannedIn: null },
  { path: ["fixture", "remove"], usage: "fixture remove <name> [--json]", summary: "Delete a fixture", plannedIn: null },
  { path: ["config", "set"], usage: "config set billing <api|subscription|credits>", summary: "Store the billing mode that drives the cost labels (asked once by every report when unset)", plannedIn: null },
  { path: ["import-usage"], usage: "import-usage [--usage-file <file>] [--read-transcripts <dir>] [--otel <file>] [--json]   (or paste the /usage rows on stdin)", summary: "Hypotheses from pasted /usage rows and the non-native checks D2, D3, D5, D6 (estimated, not measured); reads session records only with --read-transcripts; --otel is not built yet", plannedIn: null },
  { path: ["usage"], usage: "usage [--read-transcripts <dir> | --worktrees] [--days <n>] [--usage-file <file|->] [--rate-limits <file|->] [--json]", summary: "Tokens this repository's Claude Code sessions used (last 7 days by default), where they went (D1-D6, estimated) and ranked fixes; reads usage fields only", plannedIn: null },
  {
    path: ["compare"],
    usage: "compare --change <patch-file> [--fixtures <a,b,c>] [--runs-per-arm <n>] [--cv <x>] [--monthly-volume <usd>] [--max-budget-usd <n>] [--max-runs <n>] [--auth <api-key|subscription>] [--metric <tokens|cost>] [--trust-fixture-config] [--plan-only] [--confirm-plan <digest>] [--yes] [--force] [--json]",
    summary: "Paired before/after of one change (verdict on token use or cost); prints the plan first and asks before any run",
    plannedIn: null
  },
  { path: ["report"], usage: "report <record.json|id> [--redact] [--json]", summary: "Re-print a stored comparison record; --redact gives a share-safe copy", plannedIn: null }
];
function groupSubcommands(argv) {
  const [first, second] = argv;
  const subs = COMMANDS.filter((c) => c.path.length > 1 && c.path[0] === first).map((c) => c.path[1]);
  return subs.length && (second === void 0 || second.startsWith("-")) ? subs : void 0;
}
function matchCommand(argv) {
  return [...COMMANDS].sort((a, b) => b.path.length - a.path.length).find((c) => c.path.every((w, i) => argv[i] === w));
}

// ../../libs/crafthall-optimize-engine/src/brand.ts
var PRODUCT_NAME = "Crafthall Optimize";
var PLUGIN_ID = "crafthall-optimize";
var COMMAND_PREFIX = `/${PLUGIN_ID}:`;
var BIN_NAME = "crafthall-optimize";
var CLI_VERSION = "0.11.0";
var RELEASE_LABEL = "beta";
var DISPLAY_VERSION = RELEASE_LABEL ? `${CLI_VERSION} ${RELEASE_LABEL}` : CLI_VERSION;
var REPO_URL = "https://github.com/crafthall/optimize";
var SUPPORT_URL = `${REPO_URL}/issues`;
var RELEASE_ASSET = `${BIN_NAME}.mjs`;
var RELEASES_URL = `${REPO_URL}/releases`;
var RELEASE_ASSET_LATEST_URL = `${RELEASES_URL}/latest/download/${RELEASE_ASSET}`;
var MARKETPLACE = "crafthall";
var MARKETPLACE_SOURCE = "crafthall/plugins";
var INSTALL = {
  /** One command (Claude Code ONE_COMMAND_SINCE+): adds the marketplace when needed, then installs the plugin. */
  one: `claude plugin install ${PLUGIN_ID} --marketplace ${MARKETPLACE_SOURCE}`,
  /** Older Claude Code: the two README commands. */
  fallback: [`claude plugin marketplace add ${MARKETPLACE_SOURCE}`, `claude plugin install ${PLUGIN_ID}@${MARKETPLACE}`],
  /** Inside a running Claude Code session. */
  inSession: [`/plugin install ${PLUGIN_ID} --marketplace ${MARKETPLACE_SOURCE}`, "/reload-plugins"],
  /** Removes the plugin again (`claude plugin uninstall <plugin>@<marketplace>`, as Crafthall's uninstallCommand). */
  uninstall: `claude plugin uninstall ${PLUGIN_ID}@${MARKETPLACE}`,
  /** The first command to run in Claude Code after the install. */
  firstRun: `${COMMAND_PREFIX}usage`,
  /** Without the plugin: download the standalone CLI from the newest GitHub Release (release 1 has no npm package). */
  cliDownload: `curl -fsSLO ${RELEASE_ASSET_LATEST_URL}`,
  cliHelp: `node ${RELEASE_ASSET} --help`,
  cliUsage: `node ${RELEASE_ASSET} usage`,
  /** Optional: the downloaded file as the `crafthall-optimize` command (the quick start's spelling). */
  cliOnPath: [`chmod +x ${RELEASE_ASSET}`, `mv ${RELEASE_ASSET} ~/.local/bin/${BIN_NAME}`],
  /** The README quick start (about 5 minutes, nothing spent), with the binary name. */
  quickStart: [
    `${BIN_NAME} config set billing subscription`,
    `${BIN_NAME} usage`,
    `${BIN_NAME} fixture add fix-login --prompt tasks/fix-login.md --check "npm test"`,
    "git diff > trim-claude-md.patch",
    `${BIN_NAME} compare --change trim-claude-md.patch --plan-only`
  ]
};

// src/exit.ts
var EXIT = { ok: 0, internal: 1, usage: 2, refused: 3, environment: 4, runCap: 5 };

// src/fixture.ts
import { isAbsolute, resolve } from "node:path";
import { parseArgs } from "node:util";

// src/deps.ts
var EnvironmentError = class extends Error {
  constructor(message) {
    super(message);
    this.name = "EnvironmentError";
  }
};
var InterruptedError = class extends Error {
  constructor(signal) {
    super(`interrupted by ${signal}`);
    this.signal = signal;
    this.name = "InterruptedError";
  }
  signal;
};

// src/fixture.ts
var BIN = BIN_NAME;
var UsageError = class extends Error {
};
function parse(args, options2) {
  try {
    return parseArgs({ args: [...args], options: options2, allowPositionals: true, strict: true });
  } catch (e) {
    const msg = e instanceof Error ? e.message.replace(/\. To specify a positional argument.*$/s, "") : String(e);
    const unknown = /^Unknown option '([^']+)'/.exec(msg);
    throw new UsageError(unknown ? `unknown option "${unknown[1]}". Run \`${BIN} --help\`.` : msg);
  }
}
function guarded(io2, body) {
  try {
    return body();
  } catch (e) {
    return exitFor(io2, e);
  }
}
async function guardedAsync(io2, body) {
  try {
    return await body();
  } catch (e) {
    return exitFor(io2, e);
  }
}
function exitFor(io2, e) {
  if (e instanceof UsageError) {
    io2.err(`${BIN}: ${e.message}`);
    return EXIT.usage;
  }
  if (e instanceof EnvironmentError) {
    io2.err(`${BIN}: ${e.message}`);
    return EXIT.environment;
  }
  if (e instanceof InterruptedError) {
    io2.err(`${BIN}: interrupted (${e.signal}); nothing was stored`);
    return EXIT.runCap;
  }
  throw e;
}
var repoRootOf = (deps2) => {
  const root = deps2.findRepoRoot(deps2.cwd);
  if (!root) throw new UsageError("not inside a git repository; run this command in the repository the fixture belongs to");
  return root;
};
var oneName = (positionals, usage2) => {
  if (positionals.length !== 1) throw new UsageError(`expected one fixture name. Usage: ${BIN} ${usage2}`);
  const name = positionals[0];
  if (!isFixtureName(name)) throw new UsageError(`invalid fixture name "${name}": use lower-case letters, digits and dashes (max 63)`);
  return name;
};
var fixtureAdd = (args, io2, deps2) => guarded(io2, () => {
  const { values, positionals } = parse(args, {
    prompt: { type: "string" },
    check: { type: "string" },
    commit: { type: "string" },
    "timeout-min": { type: "string" },
    "max-budget-usd": { type: "string" }
  });
  const usage2 = 'fixture add <name> --prompt <file> --check "<cmd>" [--commit <sha>] [--timeout-min <n>] [--max-budget-usd <n>]';
  const name = oneName(positionals, usage2);
  if (!values.prompt) throw new UsageError(`--prompt <file> is required. Usage: ${BIN} ${usage2}`);
  const check = values.check?.trim();
  if (!check) throw new UsageError(`--check "<cmd>" is required: the success command whose exit code is the oracle`);
  if (check.length > 500) throw new UsageError("--check is longer than 500 characters; put the steps in a script in the repo and call it");
  const timeoutMin = values["timeout-min"] === void 0 ? FIXTURE_DEFAULTS.timeoutMin : parseCap(values["timeout-min"], "timeoutMin");
  if (timeoutMin === null) throw new UsageError("--timeout-min must be a number above 0 and at most 240");
  const maxBudgetUsd = values["max-budget-usd"] === void 0 ? FIXTURE_DEFAULTS.maxBudgetUsd : parseCap(values["max-budget-usd"], "maxBudgetUsd");
  if (maxBudgetUsd === null) throw new UsageError("--max-budget-usd must be a number above 0 and at most 100");
  const repoRoot = repoRootOf(deps2);
  const rev = values.commit ?? FIXTURE_DEFAULTS.commit;
  const commit = deps2.git.resolveCommit(repoRoot, rev);
  if (!commit) throw new UsageError(`unknown commit "${rev}": pin a commit that exists in this repository`);
  const head = deps2.git.resolveCommit(repoRoot, "HEAD");
  if (commit === head && deps2.git.isDirty(repoRoot)) {
    io2.err(`refused: the working tree has uncommitted changes to tracked files, so commit ${commit.slice(0, 12)} is not what you have now.`);
    io2.err("Commit or stash the changes, or pin an earlier commit with --commit <sha>.");
    return EXIT.refused;
  }
  const promptPath = isAbsolute(values.prompt) ? values.prompt : resolve(deps2.cwd, values.prompt);
  if (toRepoRelativePath(promptPath, repoRoot) === null) throw new UsageError("the prompt file must be inside the repository (the fixture stores its repo-relative path, never its text)");
  const promptText = deps2.readFile(promptPath);
  if (promptText === void 0) throw new UsageError(`prompt file not found: ${values.prompt}`);
  if (!promptText.trim()) throw new UsageError("the prompt file is empty");
  if (readFixture(deps2.fs, repoRoot, name).ok) throw new UsageError(`fixture "${name}" already exists; remove it first with \`${BIN} fixture remove ${name}\``);
  const identities = [...deps2.machineIdentities(), ...deps2.git.identities(repoRoot)];
  const oracleTools = oracleToolCandidates(check).flatMap((tool) => {
    const version = deps2.toolVersion(tool, repoRoot);
    return version ? [{ name: tool, version }] : [];
  });
  let fixture;
  try {
    const salt = ensureSalt(deps2.fs, repoRoot, deps2.randomHex);
    fixture = createFixture(
      { name, createdAt: deps2.now().toISOString(), commit, promptText, promptFile: promptPath, repoRoot, check, caps: { timeoutMin, maxBudgetUsd }, oracleTools, salt },
      { identities }
    );
    writeFixture(deps2.fs, repoRoot, fixture, { identities });
  } catch (e) {
    if (e instanceof RecordPrivacyError || e instanceof RecordSchemaError) throw new UsageError(`fixture not stored: ${e.message}`);
    throw e;
  }
  io2.out(`fixture "${name}" added: commit ${commit.slice(0, 12)}, prompt stored as a salted hash only`);
  io2.out(`  check:        ${fixture.check}`);
  io2.out(`  prompt file:  ${fixture.promptFile}`);
  io2.out(`  caps:         ${describeFixture(fixture).caps} per run`);
  io2.out(`  oracle tools: ${fixture.oracleTools.map((t) => `${t.name} ${t.version}`).join(", ") || "none detected"}`);
  io2.out(`  stored in:    ${STORE_DIR}/fixtures/${name}.json (local, git-ignored)`);
  const risks = findFixtureConfigRisks((rel) => deps2.readFile(`${repoRoot}/${rel}`));
  if (hasFixtureConfigRisks(risks)) for (const l of fixtureConfigWarning(risks, BIN)) io2.err(l);
  return EXIT.ok;
});
var fixtureList = (args, io2, deps2) => guarded(io2, () => {
  const { values, positionals } = parse(args, { json: { type: "boolean" } });
  if (positionals.length) throw new UsageError(`unexpected argument "${positionals[0]}". Usage: ${BIN} fixture list [--json]`);
  const repoRoot = repoRootOf(deps2);
  const fixtures = [];
  for (const name of listFixtures(deps2.fs, repoRoot)) {
    const r = readFixture(deps2.fs, repoRoot, name);
    if (r.ok) fixtures.push(r.record);
    else io2.err(`warning: skipped ${STORE_DIR}/fixtures/${name}.json: ${r.errors.map((x) => `${x.path || "/"} ${x.message}`).join("; ")}`);
  }
  if (values.json) {
    io2.out(JSON.stringify(fixtures, null, 2));
    return EXIT.ok;
  }
  if (!fixtures.length) {
    io2.out(`no fixtures yet \u2013 add one with \`${BIN} fixture add <name> --prompt <file> --check "<cmd>"\``);
    return EXIT.ok;
  }
  io2.out(`${fixtures.length} fixture${fixtures.length === 1 ? "" : "s"}`);
  const rows2 = fixtures.map(describeFixture).map((s) => [s.name, s.commit, s.caps, s.check]);
  const table = [["NAME", "COMMIT", "CAPS", "CHECK"], ...rows2];
  const widths = [0, 1, 2].map((i) => Math.max(...table.map((r) => r[i].length)));
  for (const r of table) io2.out(`  ${r.map((c, i) => i < 3 ? c.padEnd(widths[i]) : c).join("  ")}`);
  return EXIT.ok;
});
var fixtureRemove = (args, io2, deps2) => guarded(io2, () => {
  const { values, positionals } = parse(args, { json: { type: "boolean" } });
  const name = oneName(positionals, "fixture remove <name> [--json]");
  const repoRoot = repoRootOf(deps2);
  const existing = readFixture(deps2.fs, repoRoot, name);
  if (!existing.ok && !listFixtures(deps2.fs, repoRoot).includes(name)) throw new UsageError(`no fixture named "${name}"; see \`${BIN} fixture list\``);
  removeFixture(deps2.fs, repoRoot, name);
  if (values.json && existing.ok) io2.out(serializeRecord(existing.record).trimEnd());
  else io2.out(`fixture "${name}" removed`);
  return EXIT.ok;
});

// src/billing.ts
var BILLING_QUESTION = "How do you pay for Claude Code? api = per-token API billing, subscription = Pro, Max or Ultra plan, credits = usage credits [api/subscription/credits]: ";
var BILLING_HINT = `Billing mode not set: cost figures are labelled "API-equivalent estimate". Set it once with \`${BIN_NAME} config set billing <${BILLING_MODES.join("|")}>\`.`;
var MEANING = {
  api: 'cost figures are labelled "API billing"',
  subscription: 'cost figures are labelled "subscription capacity": a saving is plan capacity, not money',
  credits: 'cost figures are labelled "usage credits"'
};
var configSet = (args, io2, deps2) => guarded(io2, () => {
  const { positionals } = parse(args, {});
  const [key, value, ...extra] = positionals;
  if (key !== "billing" || extra.length) throw new UsageError(`expected: config set billing <${BILLING_MODES.join("|")}>`);
  if (!isBillingMode(value)) throw new UsageError(`billing must be one of ${BILLING_MODES.join(", ")}`);
  writeBilling(deps2.fs, repoRootOf(deps2), value);
  io2.out(`Billing mode set to ${value}: ${MEANING[value]}. Stored in ${STORE_DIR}/config.json (local, git-ignored).`);
  return EXIT.ok;
});
function resolveBilling(deps2, repoRoot, say) {
  const stored = readBilling(deps2.fs, repoRoot);
  if (stored) return stored;
  const answer = deps2.ask?.(BILLING_QUESTION)?.trim().toLowerCase() ?? null;
  if (isBillingMode(answer)) {
    writeBilling(deps2.fs, repoRoot, answer);
    say(`Billing mode set to ${answer}: ${MEANING[answer]}. Change it with \`${BIN_NAME} config set billing\`.`);
    return answer;
  }
  say(BILLING_HINT);
  return null;
}

// src/compare.ts
import { dirname, isAbsolute as isAbsolute2, join as join3, resolve as resolve2 } from "node:path";

// ../../libs/crafthall-consent/src/disclosure.ts
var InvalidDisclosure = class extends Error {
  constructor(message) {
    super(`invalid AI disclosure: ${message}`);
    this.name = "InvalidDisclosure";
  }
};
var EXECUTIONS = ["remote", "local-inference"];
var BILLINGS = ["api-charges", "subscription-allowance", "local", "unknown"];
var MAX_REQUESTS_PER_APPROVAL = 1e4;
var filled = (text) => text && text.trim() ? text.trim() : null;
function createAiDisclosure(input) {
  const action = filled(input.action);
  if (!action) throw new InvalidDisclosure("the action is empty");
  if (!EXECUTIONS.includes(input.execution)) throw new InvalidDisclosure(`unknown execution "${input.execution}"`);
  if (!BILLINGS.includes(input.billing)) throw new InvalidDisclosure(`unknown billing "${input.billing}"`);
  const dataCategories = input.dataCategories.map((c) => c.trim()).filter(Boolean);
  if (!dataCategories.length) throw new InvalidDisclosure("name at least one category of data that is sent");
  const count2 = input.requestCount;
  if (!Number.isInteger(count2) || count2 < 1 || count2 > MAX_REQUESTS_PER_APPROVAL) throw new InvalidDisclosure(`request count ${count2} is not a whole number from 1 to ${MAX_REQUESTS_PER_APPROVAL}`);
  return Object.freeze({
    action,
    provider: filled(input.provider),
    model: filled(input.model),
    execution: input.execution,
    billing: input.billing,
    dataCategories: Object.freeze(dataCategories),
    costEstimate: filled(input.costEstimate),
    requestCount: count2,
    agentMakesMoreCalls: input.agentMakesMoreCalls
  });
}

// ../../libs/crafthall-consent/src/copy.ts
var AI_CONSENT_COPY = {
  title: "Use AI for this action?",
  question: "This action uses an AI model and will consume tokens. Depending on your provider and plan, it may use your allowance or incur charges. Continue?",
  cancel: "Cancel",
  confirm: "Continue with AI",
  /** The fold in the web dialog that holds every fact except the action. */
  details: "Details",
  detailsMeta: "Provider, model, data sent, cost and billing",
  costUnknown: "Unknown before it runs: Crafthall cannot measure it in advance.",
  modelUnknown: "Chosen by your tool; Crafthall does not know it in advance.",
  providerUnknown: "Unknown",
  agentMakesMoreCalls: "The request goes to an AI agent that decides on its own how many model calls the work needs. Crafthall starts only the request you approve here, but cannot count or stop the agent\u2019s own calls.",
  /** What a CLI prints when it may not ask (no terminal): it never calls a model then. */
  noTerminal: "refused: this command calls an AI model and needs your confirmation in an interactive terminal; nothing was sent and nothing was spent."
};
var EXECUTION_LABEL = {
  remote: "Remote: the request is sent to the model provider over the internet",
  "local-inference": "Local: the model runs on this machine"
};
var BILLING_LABEL = {
  "api-charges": "Paid API usage, billed to your API key",
  "subscription-allowance": "Your plan\u2019s usage allowance",
  local: "No charge: local inference",
  unknown: "Depends on how your tool is signed in: your plan\u2019s allowance or paid API usage"
};
function disclosureFacts(d) {
  return [
    { label: "What the AI will do", value: d.action },
    { label: "Provider", value: d.provider ?? AI_CONSENT_COPY.providerUnknown },
    { label: "Model", value: d.model ?? AI_CONSENT_COPY.modelUnknown },
    { label: "Where it runs", value: EXECUTION_LABEL[d.execution] },
    { label: "Data sent", value: d.dataCategories.join("; ") },
    { label: "Requests Crafthall starts", value: String(d.requestCount) },
    { label: "Tokens and cost", value: d.costEstimate ?? AI_CONSENT_COPY.costUnknown },
    { label: "Billed as", value: BILLING_LABEL[d.billing] }
  ];
}

// ../../libs/crafthall-consent/src/ledger.ts
var CONSENT_TTL_MS = 2 * 6e4;
var REFUSAL_TEXT = {
  missing: "This request uses an AI model and was sent without your confirmation, so nothing was sent.",
  unknown: "The AI confirmation is not valid, so nothing was sent. Confirm again.",
  expired: "The AI confirmation expired before the request was sent, so nothing was sent. Confirm again.",
  replayed: "This AI confirmation was already used for one request, so nothing more was sent. Confirm again for a new request.",
  mismatch: "The AI confirmation was given for a different request, so nothing was sent. Confirm again."
};
var ConsentRefused = class extends Error {
  reason;
  // A plain field, not a parameter property: the source runs under Node's type stripping (Crafthall source runs).
  constructor(reason) {
    super(REFUSAL_TEXT[reason]);
    this.name = "ConsentRefused";
    this.reason = reason;
  }
};
function requestFingerprint(request) {
  return JSON.stringify(request, (_key, value) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) return value;
    return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0));
  });
}

// ../../libs/crafthall-consent/src/allowance.ts
function createConsentAllowance(approvedRequests) {
  if (!Number.isInteger(approvedRequests) || approvedRequests < 0 || approvedRequests > MAX_REQUESTS_PER_APPROVAL) {
    throw new RangeError(`approved requests must be a whole number from 0 to ${MAX_REQUESTS_PER_APPROVAL}`);
  }
  let left = approvedRequests;
  return {
    spend() {
      if (left <= 0) throw new ConsentRefused("replayed");
      left--;
    },
    remaining: () => left
  };
}

// src/plan-digest.ts
import { join as join2 } from "node:path";
var DIGEST_PREFIX = "plan-";
var DIGEST_HEX_LENGTH = 32;
var DIGEST_PATTERN = new RegExp(`^${DIGEST_PREFIX}[0-9a-f]{${DIGEST_HEX_LENGTH}}$`);
var APPROVALS_DIR = `${STORE_DIR}/approvals`;
function planDigest(plan, salt) {
  return DIGEST_PREFIX + sha256Hex(`${salt}\0${requestFingerprint(plan)}`).slice(0, DIGEST_HEX_LENGTH);
}
var spentRecordPath = (repoRoot, digest) => join2(repoRoot, APPROVALS_DIR, `${digest}.spent`);
var CONFIRM_PLAN_MISMATCH = (given, expected) => `refused: --confirm-plan ${given} does not match this plan (digest ${expected}). The fixtures, the change, the caps, the model or another input changed since that digest was printed, or it belongs to another plan. Check the plan above and approve it with its own digest. Nothing was run and nothing was spent.`;
var CONFIRM_PLAN_SPENT = (digest) => `refused: --confirm-plan ${digest} was already used; one digest approves its plan once. Run \`compare --plan-only\` again, check the plan and approve it again. Nothing was run and nothing was spent.`;
var CONFIRM_PLAN_MALFORMED = `--confirm-plan needs the plan digest printed by the plan block (${DIGEST_PREFIX} followed by ${DIGEST_HEX_LENGTH} hex characters)`;

// src/compare.ts
var AUTH_MODES = ["api-key", "subscription"];
var API_KEY_ENV = "ANTHROPIC_API_KEY";
var SUBSCRIPTION_NOTICE = "Runs count against your plan's limits; Anthropic's plan limits assume ordinary, individual use.";
var KEY_SET_IN_SUBSCRIPTION = `Warning: ${API_KEY_ENV} is set in your environment. A \`claude -p\` run always uses that key when it is set, so these runs would be billed to that key's API account, not counted against your Claude plan. Unset it for these runs to use your Claude login, or use --auth api-key.`;
var YES_REFUSED = `refused: --yes cannot approve AI model runs (each run is a \`claude -p\` request that consumes tokens). Run without --yes and answer the question in a terminal, approve the plan's digest with --confirm-plan <digest>, or confirm the plan in Claude Code with ${COMMAND_PREFIX}compare. Nothing was run and nothing was spent.`;
var NO_TERMINAL_REFUSED = `refused: no terminal to confirm the AI runs; run it in a terminal, approve the plan's digest with --confirm-plan <digest> (printed in the plan block), or confirm the plan in Claude Code with ${COMMAND_PREFIX}compare. Nothing was run and nothing was spent.`;
function compareDisclosure(o) {
  return createAiDisclosure({
    action: `Runs your fixtures with Claude Code (claude -p) before and after the change: ${o.runs} run${o.runs === 1 ? "" : "s"} in temporary worktrees`,
    provider: "Anthropic, through your Claude Code CLI",
    model: null,
    execution: "remote",
    billing: o.auth === "subscription" ? "subscription-allowance" : "api-charges",
    dataCategories: ["each fixture's prompt", "files in the temporary worktrees that Claude Code reads while it works"],
    costEstimate: `at most $${o.costCapUsd.toFixed(2)}: every run stops at its --max-budget-usd cap`,
    requestCount: o.runs,
    agentMakesMoreCalls: true
  });
}
function checkCommandLines(fixtures) {
  return [
    "Commands that run on this machine (each fixture's success command, through your shell, after every run):",
    ...fixtures.map((f) => `  ${f.name}: ${JSON.stringify(f.check)}`),
    "  Read them before you approve: they come from the fixture files of this repository and run with your permissions."
  ];
}
function aiUseLines(disclosure, digest) {
  return [
    'AI use (what "yes" approves):',
    ...disclosureFacts(disclosure).map((f) => `  ${f.label}: ${f.value}`),
    `  Note: ${AI_CONSENT_COPY.agentMakesMoreCalls}`,
    `  Plan digest: ${digest} (approves exactly this plan, once, without a terminal: --confirm-plan ${digest})`
  ];
}
function claimDigest(deps2, repoRoot, digest) {
  const path = spentRecordPath(repoRoot, digest);
  const text = `${JSON.stringify({ digest, spentAt: deps2.now().toISOString() })}
`;
  if (deps2.createOnce) return deps2.createOnce(path, text);
  if (deps2.fs.readText(path) !== void 0) return false;
  deps2.fs.mkdirp(dirname(path));
  deps2.fs.writeText(path, text);
  return true;
}
function refusalOfApproval(o) {
  if (o.confirmPlan !== void 0) {
    if (o.confirmPlan !== o.digest) return CONFIRM_PLAN_MISMATCH(o.confirmPlan, o.digest);
    return claimDigest(o.deps, o.repoRoot, o.digest) ? null : CONFIRM_PLAN_SPENT(o.digest);
  }
  const answer = o.deps.confirm(`${AI_CONSENT_COPY.question} (y/N) `);
  if (answer === null) return NO_TERMINAL_REFUSED;
  return answer ? null : "refused: you declined; nothing was run";
}
var KEY_SET_REFUSAL = `${KEY_SET_IN_SUBSCRIPTION} Refused: unset the key or use --auth api-key.`;
var API_KEY_RUNS_NOTE = (billing) => `Note: your billing mode is ${billing}, but these runs use --auth api-key (the default), so their cost is billed to your ${API_KEY_ENV} and labelled API billing. Add --auth subscription to run them on your own Claude login.`;
function claudeArgs(opts) {
  return [...opts.auth === "subscription" ? [] : ["--bare"], "-p", "--output-format", "json", "--max-budget-usd", String(opts.maxBudgetUsd)];
}
function assertAuth(auth, hasEnv) {
  if (auth === "api-key" && !hasEnv(API_KEY_ENV))
    throw new EnvironmentError(
      `--auth api-key (the default) needs your own ${API_KEY_ENV} in the environment; set it in your shell and retry, or choose your own Claude login explicitly with --auth subscription`
    );
}
function patchFiles(patch) {
  const out = /* @__PURE__ */ new Set();
  for (const m of patch.matchAll(/^(?:\+\+\+|---) (?:[ab]\/)?(.+?)\s*$/gm)) if (m[1] !== "/dev/null") out.add(m[1]);
  return [...out];
}
var num2 = (raw2, flag, ok, what) => {
  if (raw2 === void 0) return void 0;
  const n = Number(raw2);
  if (!raw2.trim() || !Number.isFinite(n) || !ok(n)) throw new UsageError(`${flag} must be ${what}`);
  return n;
};
var CONFIG_FILES = [".claude/settings.json", ".mcp.json"];
function configuredModel(deps2, dir) {
  try {
    const m = JSON.parse(deps2.readFile(join3(dir, ".claude/settings.json")) ?? "{}")?.model;
    return typeof m === "string" && /^[0-9A-Za-z.:@_[\]-]{1,128}$/.test(m) ? m : null;
  } catch {
    return null;
  }
}
var armModel = (set) => set.size === 1 && set.has(null) ? null : [...set].map((m) => m ?? "your Claude Code default").join(" / ") || null;
function configOf(deps2, dir) {
  const files = CONFIG_FILES.map((f) => `${f}
${deps2.readFile(join3(dir, f)) ?? ""}`);
  let plugins = "";
  try {
    plugins = JSON.stringify(JSON.parse(deps2.readFile(join3(dir, ".claude/settings.json")) ?? "{}")?.enabledPlugins ?? {});
  } catch {
    plugins = "";
  }
  return { config: files.join("\n"), pluginList: plugins };
}
var yieldToSignals = () => new Promise((done) => setImmediate(done));
var compare = (args, io2, deps2) => guardedAsync(io2, async () => {
  const { values, positionals } = parse(args, {
    change: { type: "string" },
    fixtures: { type: "string" },
    "runs-per-arm": { type: "string" },
    cv: { type: "string" },
    "monthly-volume": { type: "string" },
    "max-budget-usd": { type: "string" },
    "max-runs": { type: "string" },
    auth: { type: "string" },
    metric: { type: "string" },
    "plan-only": { type: "boolean" },
    yes: { type: "boolean" },
    "confirm-plan": { type: "string" },
    force: { type: "boolean" },
    json: { type: "boolean" },
    "trust-fixture-config": { type: "boolean" }
  });
  if (positionals.length) throw new UsageError(`unexpected argument "${positionals[0]}"; the change is given with --change <patch-file>`);
  if (!values.change) throw new UsageError("--change <patch-file> is required: one diff, the only difference between the two arms");
  const runsPerTask = num2(values["runs-per-arm"], "--runs-per-arm", (n) => Number.isInteger(n) && n >= 1 && n <= 1e3, "a whole number from 1 to 1000") ?? COMPARE_DEFAULTS.runsPerTask;
  const cv = num2(values.cv, "--cv", (n) => n > 0 && n <= 10, "a number above 0 and at most 10") ?? null;
  const monthlyVolume = num2(values["monthly-volume"], "--monthly-volume", (n) => n > 0, "a positive amount in USD per month") ?? null;
  const budgetFlag = num2(values["max-budget-usd"], "--max-budget-usd", (n) => n > 0 && n <= 100, "a number above 0 and at most 100");
  const maxRuns = num2(values["max-runs"], "--max-runs", (n) => Number.isInteger(n) && n >= 2 && n <= 1e4, "a whole number from 2 to 10000 (at least one run per arm)") ?? COMPARE_DEFAULTS.maxRuns;
  const auth = values.auth ?? "api-key";
  if (!AUTH_MODES.includes(auth)) throw new UsageError(`--auth must be one of ${AUTH_MODES.join(", ")} (default api-key)`);
  if (values.metric !== void 0 && !METRICS.includes(values.metric))
    throw new UsageError(`--metric must be one of ${METRICS.join(", ")} (default tokens for subscription or credits billing, cost for api billing or an unset mode)`);
  const confirmPlan = values["confirm-plan"];
  if (confirmPlan !== void 0 && !DIGEST_PATTERN.test(confirmPlan)) throw new UsageError(CONFIRM_PLAN_MALFORMED);
  if (confirmPlan !== void 0 && values["plan-only"]) throw new UsageError("--confirm-plan approves a spending run; drop --plan-only");
  const say = values.json ? io2.err : io2.out;
  const repoRoot = repoRootOf(deps2);
  const patchPath = isAbsolute2(values.change) ? values.change : resolve2(deps2.cwd, values.change);
  const patch = deps2.readFile(patchPath);
  if (patch === void 0) throw new UsageError(`patch file not found: ${values.change}`);
  const changedFiles = patchFiles(patch);
  if (!patch.trim() || !changedFiles.length) throw new UsageError("the patch file holds no diff (expected `git diff` output)");
  const names = values.fixtures ? values.fixtures.split(",").map((s) => s.trim()).filter(Boolean) : listFixtures(deps2.fs, repoRoot);
  if (!names.length) throw new UsageError(`no fixtures; add one with \`${BIN_NAME} fixture add <name> --prompt <file> --check "<cmd>"\``);
  const fixtures = names.map((name) => {
    if (!isFixtureName(name)) throw new UsageError(`invalid fixture name "${name}"`);
    const r = readFixture(deps2.fs, repoRoot, name);
    if (!r.ok) throw new UsageError(`no usable fixture "${name}" in ${STORE_DIR}/fixtures (${r.errors.map((e) => e.message).join("; ")})`);
    return r.record;
  });
  const budgetOf = (f) => budgetFlag ?? f.caps.maxBudgetUsd;
  const version = deps2.runner.claudeVersion();
  if (!version) throw new EnvironmentError("`claude` was not found on PATH; install Claude Code and retry");
  if (!values["plan-only"]) assertAuth(auth, (name) => deps2.hasEnv(name));
  if (!values["plan-only"] && auth === "subscription" && deps2.hasEnv(API_KEY_ENV)) {
    io2.err(KEY_SET_REFUSAL);
    return EXIT.refused;
  }
  const salt = ensureSalt(deps2.fs, repoRoot, deps2.randomHex);
  const prompts = /* @__PURE__ */ new Map();
  const risky = [];
  const configured = { baseline: /* @__PURE__ */ new Set(), changed: /* @__PURE__ */ new Set() };
  const configuredByFixture = /* @__PURE__ */ new Map();
  for (const f of fixtures) {
    const dir = deps2.worktrees.add(repoRoot, f.commit);
    try {
      const risks = findFixtureConfigRisks((rel) => deps2.readFile(join3(dir, rel)));
      if (hasFixtureConfigRisks(risks)) risky.push(`fixture "${f.name}": ${describeFixtureConfigRisks(risks).join("; ")}`);
      const text = f.promptFile ? deps2.readFile(join3(dir, f.promptFile)) : void 0;
      if (text === void 0 || contentHash(text, salt) !== f.promptHash) throw new UsageError(`fixture "${f.name}": the prompt file at commit ${f.commit.slice(0, 12)} no longer matches its stored hash; add the fixture again`);
      if (!deps2.worktrees.apply(dir, patch, true)) throw new UsageError(`the patch does not apply at fixture "${f.name}" (commit ${f.commit.slice(0, 12)})`);
      const own = { baseline: configuredModel(deps2, dir), changed: deps2.worktrees.apply(dir, patch) ? configuredModel(deps2, dir) : null };
      configured.baseline.add(own.baseline);
      configured.changed.add(own.changed);
      configuredByFixture.set(f.name, own);
      prompts.set(f.name, text);
    } finally {
      deps2.worktrees.remove(repoRoot, dir);
    }
  }
  if (risky.length) {
    const list = risky.map((r) => `  - ${r}`);
    if (auth === "api-key") io2.err(`Fixture config: hooks or MCP servers found; --auth api-key runs use --bare, which does not start them. --bare is not a sandbox: the fixture's check command still runs this repository's code, and its settings \`env\` block still applies.
${list.join("\n")}`);
    else if (values["trust-fixture-config"]) io2.err(`Fixture config: you passed --trust-fixture-config, so these hooks and MCP servers run in every run:
${list.join("\n")}`);
    else {
      const why = `this fixture repository configures hooks or MCP servers, and --auth subscription runs without --bare, so they would run with no trust dialog:
${list.join("\n")}
Use --auth api-key (runs with --bare), or pass --trust-fixture-config if you trust this code.`;
      if (!values["plan-only"]) {
        io2.err(`refused: ${why}`);
        return EXIT.refused;
      }
      io2.err(`Note: a spending run would be refused: ${why}`);
    }
  }
  const billing = resolveBilling(deps2, repoRoot, io2.err);
  const labels = costLabels(auth, billing);
  const metric = values.metric ?? defaultMetric(billing);
  const plan = planComparison({ fixtures: fixtures.map((f) => ({ name: f.name, maxBudgetUsd: budgetOf(f) })), runsPerTask, cv, maxRuns, monthlyVolume });
  const planOut = values["plan-only"] && !values.json ? io2.out : io2.err;
  if (auth === "subscription") {
    planOut(`Auth: your own Claude login (--auth subscription). ${SUBSCRIPTION_NOTICE}`);
    if (deps2.hasEnv(API_KEY_ENV)) planOut(KEY_SET_IN_SUBSCRIPTION);
  } else if (billing === "subscription" || billing === "credits") planOut(API_KEY_RUNS_NOTE(billing));
  const configuredModels = { baseline: armModel(configured.baseline), changed: armModel(configured.changed) };
  const disclosure = compareDisclosure({ runs: Math.min(plan.totalRuns, maxRuns), costCapUsd: plan.expectedCostUsd, auth });
  const approvedPlan = {
    runs: disclosure.requestCount,
    runsPerTask,
    maxRuns,
    fixtures: fixtures.map((f) => ({ name: f.name, commit: f.commit, promptHash: f.promptHash, check: f.check, maxBudgetUsd: budgetOf(f), timeoutMin: f.caps.timeoutMin })),
    changeHash: contentHash(patch, salt),
    costCapUsd: plan.expectedCostUsd,
    auth,
    metric,
    cv,
    monthlyVolume,
    trustFixtureConfig: values["trust-fixture-config"] === true,
    claudeCode: version,
    models: configuredModels,
    disclosure
  };
  const digest = planDigest(approvedPlan, salt);
  const planLines = formatPlan(plan, { fixtures: fixtures.length, runsPerTask, maxRuns, labels, configuredModels, metric });
  const closing = planLines.at(-1) === MEASURING_QUALIFIER ? planLines.splice(-1) : [];
  for (const l of [...planLines, ...checkCommandLines(fixtures), ...aiUseLines(disclosure, digest), ...closing]) planOut(l);
  if (values["plan-only"]) {
    if (values.json) io2.out(JSON.stringify({ kind: "crafthall-optimize/plan", format: 2, plan, digest }, null, 2));
    say("Plan only: nothing was run and nothing was spent.");
    return EXIT.ok;
  }
  if (plan.refusal && !values.force) {
    io2.err(`refused: ${plan.refusal}`);
    return EXIT.refused;
  }
  if (values.yes) {
    io2.err(YES_REFUSED);
    return EXIT.refused;
  }
  const refusal = refusalOfApproval({ deps: deps2, repoRoot, digest, confirmPlan });
  if (refusal) {
    io2.err(refusal);
    return EXIT.refused;
  }
  const approval = createConsentAllowance(disclosure.requestCount);
  const identities = [...deps2.machineIdentities(), ...deps2.git.identities(repoRoot)];
  const createdAt = deps2.now().toISOString().replace(/\.\d+Z$/, "Z");
  const schedule = runSchedule(fixtures.map((f) => f.name), runsPerTask);
  const byName = new Map(fixtures.map((f) => [f.name, f]));
  const runs = [];
  const exclusions = [];
  const armConfig = {};
  const pins = {};
  const modelByArm = {};
  const configuredOf = (arm, fixture) => configuredByFixture.get(fixture)?.[arm] ?? null;
  let stop = null;
  let interruptSignal = "";
  let failure = null;
  const release = deps2.trapInterrupts?.() ?? (() => void 0);
  const pendingInterrupt = async () => {
    await yieldToSignals();
    const signal = deps2.interrupted?.() ?? null;
    if (signal) throw new InterruptedError(signal);
  };
  try {
    for (const [seq, step] of schedule.entries()) {
      await pendingInterrupt();
      if (seq >= maxRuns) {
        stop = "run-cap";
        break;
      }
      if (seq > 0 && deps2.runner.claudeVersion() !== version) {
        stop = "claude-code-version";
        break;
      }
      const f = byName.get(step.fixture);
      const dir = deps2.worktrees.add(repoRoot, f.commit);
      let runError = null;
      try {
        await (async () => {
          if (step.arm === "changed" && !deps2.worktrees.apply(dir, patch)) throw new UsageError(`the patch did not apply in a fresh worktree of "${f.name}"`);
          armConfig[step.arm] ??= configOf(deps2, dir);
          const timeoutMs = f.caps.timeoutMin * 6e4;
          approval.spend();
          const r = await deps2.runner.claude(claudeArgs({ maxBudgetUsd: budgetOf(f), auth }), { cwd: dir, input: prompts.get(f.name), timeoutMs });
          if (r.notFound) throw new EnvironmentError("`claude` disappeared from PATH during the comparison");
          if (r.timedOut) {
            exclusions.push({ seq, reason: "timeout" });
            return;
          }
          const parsed = parseClaudeJson(r.stdout);
          if (!parsed) {
            exclusions.push({ seq, reason: "run-error" });
            return;
          }
          const budgetHit = parsed.subtype === "error_max_budget_usd";
          const oracleExitCode = parsed.isError ? null : await deps2.runner.check(f.check, { cwd: dir, timeoutMs });
          runs.push({ seq, fixture: f.name, arm: step.arm, oracleExitCode: budgetHit ? null : oracleExitCode, metrics: parsed.metrics });
          if (parsed.isError && !budgetHit) exclusions.push({ seq, reason: "run-error" });
          else if (isModelFallback(pins, modelPinKeyFor(step.arm, configuredOf(step.arm, f.name)), parsed.metrics.model, plannedModelMatcher(configuredOf(step.arm, f.name)))) exclusions.push({ seq, reason: "model-fallback" });
          else modelByArm[step.arm] ??= parsed.metrics.model;
        })();
      } catch (e) {
        runError = e;
      }
      try {
        deps2.worktrees.remove(repoRoot, dir);
      } catch (e) {
        runError ??= e;
      }
      if (runError !== null) throw runError;
    }
  } catch (e) {
    if (e instanceof InterruptedError) {
      stop = "interrupted";
      interruptSignal = e.signal;
    } else if (completedRuns(runs, exclusions) > 0) {
      stop = "error";
      failure = e;
    } else throw e;
  } finally {
    release();
  }
  const status = stop ? "incomplete" : "complete";
  const empty = { config: "", pluginList: "" };
  const base = armConfig.baseline ?? empty;
  const changedCfg = armConfig.changed ?? empty;
  const diffHash = contentHash(patch, salt);
  const analysis = analyzeRuns(runs, exclusions, { seed: seedFromHash(diffHash), status, ...stop ? { stop } : {}, metric });
  let record;
  try {
    record = createComparisonRecord(
      {
        createdAt,
        status,
        ...stop ? { stop } : {},
        metric,
        auth,
        // L6 (legal note §8.8): the plan block's labels plus the arms' resolved models – different models on plan or
        // credits billing store the saving as an API-equivalent estimate.
        labels: withModelChange(labels, modelByArm),
        versions: { optimize: CLI_VERSION, claudeCode: version.slice(0, 64), model: modelByArm.baseline ?? modelByArm.changed ?? "unknown", modelByArm },
        content: { config: base.config, diff: patch, pluginList: base.pluginList },
        changedFiles,
        repoRoot,
        salt,
        fixtures: fixtures.map((f) => ({ name: f.name, commit: f.commit, promptHash: f.promptHash })),
        arms: [
          { arm: "baseline", configHash: contentHash(base.config, salt) },
          { arm: "changed", configHash: contentHash(changedCfg.config, salt) }
        ],
        plan: { runsPerArm: plan.nPerArm, cv: plan.cv, mde: plan.mde, expectedCostUsd: plan.expectedCostUsd, paybackMonths: plan.paybackMonths, maxRuns, maxBudgetUsdPerRun: Math.max(...fixtures.map(budgetOf)) },
        runs,
        exclusions,
        ...analysis
      },
      { identities }
    );
    writeComparison(deps2.fs, repoRoot, record, { identities });
  } catch (e) {
    if (e instanceof RecordPrivacyError || e instanceof RecordSchemaError) {
      io2.err(`${BIN_NAME}: comparison record not stored: ${e.message}`);
      return EXIT.internal;
    }
    throw e;
  }
  if (values.json) io2.out(serializeRecord(record).trimEnd());
  else for (const l of formatReport(record)) io2.out(l);
  io2.err(`Record: ${STORE_DIR}/records/${record.id}.json (local, git-ignored)`);
  if (stop === "claude-code-version") {
    io2.err("stopped: Claude Code changed version during the comparison; the record is marked incomplete. Restart the comparison.");
    return EXIT.environment;
  }
  if (stop === "error") {
    const done = completedRuns(runs, exclusions);
    const cause = failure instanceof Error ? failure.message : String(failure);
    io2.err(`stopped: ${cause}; ${done} ${done === 1 ? "run" : "runs"} completed, recorded in ${STORE_DIR}/records/${record.id}.json (incomplete). Every run worktree was removed.`);
    if (failure instanceof UsageError) return EXIT.usage;
    if (failure instanceof EnvironmentError) return EXIT.environment;
    return EXIT.internal;
  }
  if (stop === "interrupted") {
    io2.err(`stopped: interrupted (${interruptSignal}); the runs done so far are stored as an incomplete record (verdict at most "likely saving") and every run worktree was removed.`);
    return EXIT.runCap;
  }
  if (stop === "run-cap") {
    io2.err(`stopped: the run cap (--max-runs ${maxRuns}) was reached before the plan completed; the record is marked incomplete.`);
    return EXIT.runCap;
  }
  return EXIT.ok;
});
var completedRuns = (runs, exclusions) => (/* @__PURE__ */ new Set([...runs.map((r) => r.seq), ...exclusions.map((x) => x.seq)])).size;
var report = (args, io2, deps2) => guarded(io2, () => {
  const { values, positionals } = parse(args, { json: { type: "boolean" }, redact: { type: "boolean" } });
  if (positionals.length !== 1) throw new UsageError("expected one record: report <record.json|id> [--redact] [--json]");
  const arg = positionals[0];
  let record;
  if (/^[0-9]{8}T[0-9]{6}Z-[0-9a-f]{8}$/.test(arg)) {
    const r = readComparison(deps2.fs, repoRootOf(deps2), arg);
    if (!r.ok) throw new UsageError(`no comparison record "${arg}" (${r.errors.map((e) => e.message).join("; ")})`);
    record = r.record;
  } else {
    const text = deps2.readFile(isAbsolute2(arg) ? arg : resolve2(deps2.cwd, arg));
    if (text === void 0) throw new UsageError(`record file not found: ${arg}`);
    const r = parseRecord(text);
    if (!r.ok) throw new UsageError(`not a valid record: ${r.errors.map((e) => `${e.path || "/"} ${e.message}`).join("; ")}`);
    if (r.record.kind !== "comparison") throw new UsageError("this is a fixture, not a comparison record");
    record = r.record;
  }
  let stored = record.labels;
  if (!stored) {
    const root = deps2.findRepoRoot(deps2.cwd);
    stored = costLabels(record.auth, root ? resolveBilling(deps2, root, io2.err) : null);
  }
  record = { ...record, labels: withModelChange(stored, record.versions.modelByArm) };
  if (values.redact) {
    const root = deps2.findRepoRoot(deps2.cwd);
    const identities = [...deps2.machineIdentities(), ...root ? deps2.git.identities(root) : []];
    try {
      record = redactRecord(record, { salt: deps2.randomHex(), identities });
    } catch (e) {
      if (e instanceof RecordPrivacyError || e instanceof RecordSchemaError) {
        io2.err(`${BIN_NAME}: no share-safe copy: ${e.message}`);
        return EXIT.internal;
      }
      throw e;
    }
    io2.err("Share-safe copy: hashes, commit ids, fixture names and file names other than Claude Code config files are replaced; nothing was stored.");
  }
  if (values.json) io2.out(serializeRecord(record).trimEnd());
  else for (const l of formatReport(record)) io2.out(l);
  return EXIT.ok;
});

// src/import-usage.ts
import { isAbsolute as isAbsolute3, resolve as resolve3 } from "node:path";
function collectConfig2(deps2, repoRoot) {
  return collectConfig({ readText: (p) => deps2.readFile(p), list: (p) => deps2.fs.list(p) }, repoRoot);
}
function readTranscriptFolder(deps2, dir) {
  const stats = emptyTranscriptStats();
  const sessions = [];
  const read = (p) => {
    const t = deps2.readFile(p);
    if (t !== void 0) sessions.push(readSessionFields(t, stats));
  };
  for (const name of deps2.fs.list(dir).sort()) {
    if (name.endsWith(".jsonl")) read(`${dir}/${name}`);
    else for (const sub of deps2.fs.list(`${dir}/${name}/subagents`).sort()) if (sub.endsWith(".jsonl")) read(`${dir}/${name}/subagents/${sub}`);
  }
  stats.sessions = sessions.length;
  return { sessions, stats };
}
var importUsage = (args, io2, deps2) => guarded(io2, () => {
  const { values, positionals } = parse(args, {
    "usage-file": { type: "string" },
    file: { type: "string" },
    "read-transcripts": { type: "string" },
    otel: { type: "string" },
    json: { type: "boolean" }
  });
  if (positionals.length) throw new UsageError(`unexpected argument "${positionals[0]}". Paste the /usage rows on stdin or pass --usage-file <file>`);
  if (values.otel !== void 0) throw new UsageError("--otel is not built yet (moved to release 1); paste the /usage rows or pass --read-transcripts <dir>");
  const repoRoot = repoRootOf(deps2);
  const abs = (p) => isAbsolute3(p) ? p : resolve3(deps2.cwd, p);
  const usageFile = values["usage-file"] ?? values.file;
  let usageText;
  if (usageFile !== void 0) {
    const t = deps2.readFile(abs(usageFile));
    if (t === void 0) throw new UsageError("the --usage-file was not found or is not a file");
    usageText = t;
  } else usageText = deps2.readStdin?.() ?? "";
  let usage2;
  try {
    usage2 = parseUsageText(usageText);
  } catch (e) {
    if (e instanceof UsageParseError) throw new UsageError(e.message);
    throw e;
  }
  let transcripts = null;
  if (values["read-transcripts"] !== void 0) {
    transcripts = readTranscriptFolder(deps2, abs(values["read-transcripts"]));
    if (!transcripts.sessions.length) throw new UsageError("no session records (*.jsonl) in the folder given to --read-transcripts; pass a folder under ~/.claude/projects/");
  }
  const identities = [...deps2.git.identities(repoRoot), ...deps2.machineIdentities()];
  const list = buildHypotheses({
    usage: usage2.recognized ? usage2 : null,
    config: collectConfig2(deps2, repoRoot),
    transcripts,
    identities,
    repoRoot,
    home: deps2.homeDir?.() ?? void 0,
    bin: BIN_NAME
  });
  const leaks = outputLeaks(list, identities);
  if (leaks.length) throw new Error(`privacy guard stopped the output (${leaks.map((l) => `${l.kind} at ${l.path}`).join(", ")})`);
  enforceClaims(formatHypotheses(ownWording(list)), { labels: costLabels(void 0, readBilling(deps2.fs, repoRoot)), report: false });
  if (values.json) io2.out(JSON.stringify(list, null, 2));
  else formatHypotheses(list).forEach((l) => io2.out(l));
  return EXIT.ok;
});

// src/usage.ts
import { isAbsolute as isAbsolute4, resolve as resolve4 } from "node:path";
var usageFs = (deps2) => ({ readText: (p) => deps2.readFile(p), list: (p) => deps2.fs.list(p) });
function parseDays(raw2) {
  if (raw2 === void 0) return DEFAULT_USAGE_DAYS;
  if (!/^\d+$/.test(raw2) || Number(raw2) < 1 || Number(raw2) > MAX_USAGE_DAYS) throw new UsageError(`--days must be a whole number from 1 to ${MAX_USAGE_DAYS}, got "${raw2}"`);
  return Number(raw2);
}
function usageReport(args, deps2) {
  const { values, positionals } = parse(args, {
    "read-transcripts": { type: "string" },
    days: { type: "string" },
    "usage-file": { type: "string" },
    "rate-limits": { type: "string" },
    worktrees: { type: "boolean" },
    json: { type: "boolean" }
  });
  if (positionals.length) throw new UsageError(`unexpected argument "${positionals[0]}"`);
  const days = parseDays(values.days);
  const repoRoot = repoRootOf(deps2);
  const abs = (p) => isAbsolute4(p) ? p : resolve4(deps2.cwd, p);
  let usageText = null;
  const usageFile = values["usage-file"];
  if (usageFile !== void 0) {
    const text = usageFile === "-" ? deps2.readStdin?.() ?? "" : deps2.readFile(abs(usageFile));
    if (text === void 0) throw new UsageError("the --usage-file was not found or is not a file");
    usageText = text;
  }
  let rateLimitsText = null;
  const rateFile = values["rate-limits"];
  if (rateFile !== void 0) {
    const text = rateFile === "-" ? deps2.readStdin?.() ?? "" : deps2.readFile(abs(rateFile));
    if (text === void 0) throw new UsageError("the --rate-limits file was not found or is not a file");
    rateLimitsText = text;
  }
  const given = values["read-transcripts"];
  const withWorktrees = values.worktrees === true;
  if (withWorktrees && given !== void 0) throw new UsageError("--worktrees and --read-transcripts cannot be used together");
  let dirs;
  let worktreeBranches = [];
  if (withWorktrees) {
    const home = deps2.homeDir?.() ?? null;
    if (!home) throw new UsageError("cannot find your home directory, so the worktrees' session folders cannot be found");
    const list = deps2.git.worktreeList?.(repoRoot) ?? "";
    const roots = parseWorktreeList(list);
    if (!roots.length) throw new UsageError("git could not list the worktrees of this repository");
    dirs = projectFolders(home, roots);
    worktreeBranches = parseWorktreeBranches(list).flatMap(branchIdentities);
  }
  let dir;
  if (given !== void 0) dir = abs(given);
  else {
    const home = deps2.homeDir?.() ?? null;
    if (!home) throw new UsageError("cannot find your home directory; pass --read-transcripts <dir> (a folder under ~/.claude/projects/)");
    dir = claudeProjectFolder(home, repoRoot);
  }
  try {
    const report2 = analyzeUsage({
      fs: usageFs(deps2),
      repoRoot,
      sessionsDir: dir,
      source: given !== void 0 ? "read-transcripts" : "project-folder",
      days,
      now: deps2.now(),
      usageText,
      identities: [...deps2.git.identities(repoRoot), ...worktreeBranches, ...deps2.machineIdentities()],
      home: deps2.homeDir?.() ?? void 0,
      bin: BIN_NAME,
      rateLimitsText,
      ...dirs ? { sessionsDirs: dirs } : {}
    });
    return { report: report2, json: values.json === true };
  } catch (e) {
    if (e instanceof UsageParseError || e instanceof RateLimitsError) throw new UsageError(e.message);
    if (e instanceof UsageSourceError)
      throw new UsageError(
        given !== void 0 ? "no session records (*.jsonl) in the folder given to --read-transcripts; pass a folder under ~/.claude/projects/" : "no session records for this repository in Claude Code's project folder (~/.claude/projects/); run Claude Code here first or pass --read-transcripts <dir>"
      );
    throw e;
  }
}
var usage = (args, io2, deps2) => guarded(io2, () => {
  const { report: report2, json } = usageReport(args, deps2);
  if (json) io2.out(JSON.stringify(report2, null, 2));
  else formatTokenUsage(report2).forEach((l) => io2.out(l));
  return EXIT.ok;
});

// src/cli.ts
var HANDLERS = {
  "fixture add": fixtureAdd,
  "fixture list": fixtureList,
  "fixture remove": fixtureRemove,
  "config set": configSet,
  "import-usage": importUsage,
  usage,
  compare,
  report
};
var EXIT_CODES = [
  [EXIT.ok, "done"],
  [EXIT.internal, "internal error"],
  [EXIT.usage, "usage error"],
  [EXIT.refused, "refused by a guard"],
  [EXIT.environment, "environment error"],
  [EXIT.runCap, "run cap reached or interrupted"]
];
var versionLine = () => `${BIN_NAME} ${DISPLAY_VERSION} (record schema ${SCHEMA_VERSION})`;
function helpText() {
  const width = Math.max(...COMMANDS.map((c) => c.path.join(" ").length));
  return [
    `${PRODUCT_NAME} \u2013 measure whether a change to your Claude Code setup saves cost while your fixtures still pass.`,
    "Runs on this machine. Makes no network call of its own; the only traffic is your own `claude -p` runs during `compare`.",
    "",
    `Usage: ${BIN_NAME} <command> [options]`,
    "",
    "Commands:",
    ...COMMANDS.map((c) => `  ${c.path.join(" ").padEnd(width)}  ${c.summary}${c.plannedIn ? ` (not built yet, #${c.plannedIn})` : ""}`),
    "",
    "Options:",
    "  -h, --help     Show this help (or `<command> --help`)",
    "  -v, --version  Show the version and the record schema version",
    "",
    `Exit codes: ${EXIT_CODES.map(([code, meaning]) => `${code} ${meaning}`).join(", ")}.`,
    "",
    "Data: fixtures and records are stored in <repo>/.crafthall/optimize/ (own .gitignore); never prompt text, file",
    "content, tool output, secrets, credentials, absolute paths, user or host names, git names or e-mails, or branch names.",
    "`report --redact` prints a share-safe copy of a record."
  ].join("\n");
}
function main(argv, io2, deps2) {
  if (argv[0] === PLUGIN_FLAG) return pluginMain(argv.slice(1), io2, deps2);
  const internal = (e) => {
    io2.err(`${BIN_NAME}: internal error: ${e instanceof Error ? e.message : String(e)}`);
    return EXIT.internal;
  };
  try {
    const code = run(argv, io2, deps2);
    return typeof code === "number" ? code : code.catch(internal);
  } catch (e) {
    return internal(e);
  }
}
function run(argv, io2, deps2) {
  const [first] = argv;
  if (first === void 0 || first === "-h" || first === "--help" || first === "help") {
    io2.out(helpText());
    return EXIT.ok;
  }
  if (first === "-v" || first === "--version" || first === "version") {
    io2.out(versionLine());
    return EXIT.ok;
  }
  const command = matchCommand(argv);
  const subs = command ? void 0 : groupSubcommands(argv);
  if (subs) {
    io2.err(`${BIN_NAME}: "${first}" needs a subcommand: ${subs.join(", ")}. Run \`${BIN_NAME} --help\`.`);
    return EXIT.usage;
  }
  if (!command) {
    io2.err(`${BIN_NAME}: unknown ${first.startsWith("-") ? "option" : "command"} "${first}". Run \`${BIN_NAME} --help\`.`);
    return EXIT.usage;
  }
  const rest = argv.slice(command.path.length);
  if (rest.includes("--help") || rest.includes("-h")) {
    io2.out(`Usage: ${BIN_NAME} ${command.usage}

${command.summary}.`);
    return EXIT.ok;
  }
  if (command.plannedIn !== null) {
    io2.err(`${BIN_NAME}: \`${command.path.join(" ")}\` is not built yet in ${CLI_VERSION} (#${command.plannedIn}).`);
    return EXIT.usage;
  }
  const handler = HANDLERS[command.path.join(" ")];
  if (!handler || !deps2) {
    io2.err(`${BIN_NAME}: \`${command.path.join(" ")}\` has no handler.`);
    return EXIT.internal;
  }
  return handler(rest, io2, deps2);
}
var PLUGIN_FLAG = "--plugin";
var CONFIRMED_FLAG = "--confirmed";
function pluginArgv(rest) {
  const confirmed = rest[0] === CONFIRMED_FLAG;
  const args = confirmed ? rest.slice(1) : [...rest];
  if (args.includes(CONFIRMED_FLAG)) return { error: `${CONFIRMED_FLAG} goes right after ${PLUGIN_FLAG}, once` };
  if (args[0] !== "compare") {
    if (confirmed) return { error: `${CONFIRMED_FLAG} applies to compare only` };
    return args;
  }
  if (args.some((a) => /^--confirm-plan(=.*)?$/.test(a))) return { error: `--confirm-plan is for scripted runs; in Claude Code, confirm the plan in the chat` };
  const own = (a) => /^--(yes|plan-only)(=.*)?$/.test(a);
  return ["compare", ...args.slice(1).filter((a) => !own(a)), ...confirmed ? [] : ["--plan-only"]];
}
function pluginMain(rest, io2, deps2) {
  const argv = pluginArgv(rest);
  if (!Array.isArray(argv)) {
    io2.err(`${BIN_NAME}: ${PLUGIN_FLAG}: ${argv.error}`);
    return EXIT.usage;
  }
  const held = [];
  const flush = (code2) => {
    for (const l of held) io2.err(l);
    return code2;
  };
  const confirmed = rest[0] === CONFIRMED_FLAG;
  const noTerminal = { confirm: () => confirmed ? true : null, ask: () => null, readStdin: () => null };
  const code = main(argv, { out: io2.out, err: (l) => held.push(l) }, deps2 && { ...deps2, ...noTerminal });
  return typeof code === "number" ? flush(code) : code.then(flush);
}

// src/node-deps.ts
import { spawn, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { closeSync, mkdirSync as mkdirSync2, mkdtempSync, openSync, readFileSync as readFileSync2, readSync, rmSync as rmSync2, statSync, writeFileSync as writeFileSync2 } from "node:fs";
import { homedir, hostname, tmpdir, userInfo } from "node:os";
import { dirname as dirname3, join as join5 } from "node:path";

// src/node-store.ts
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname as dirname2, join as join4, resolve as resolve5 } from "node:path";
var nodeStoreFs = {
  readText: (p) => existsSync(p) ? readFileSync(p, "utf8") : void 0,
  writeText: (p, text) => writeFileSync(p, text, { encoding: "utf8", mode: 384 }),
  mkdirp: (p) => void mkdirSync(p, { recursive: true, mode: 448 }),
  list: (p) => existsSync(p) ? readdirSync(p) : [],
  remove: (p) => {
    if (!existsSync(p)) return false;
    rmSync(p);
    return true;
  }
};
function findRepoRoot(start) {
  for (let dir = resolve5(start); ; dir = dirname2(dir)) {
    if (existsSync(join4(dir, ".git"))) return dir;
    if (dirname2(dir) === dir) return null;
  }
}

// src/node-deps.ts
var INTERRUPTS = /* @__PURE__ */ new Set(["SIGINT", "SIGTERM"]);
var errorCode = (r) => r.error?.code;
var throwIfInterrupted = (r) => {
  if (errorCode(r) === "ETIMEDOUT") return;
  if (r.signal && INTERRUPTS.has(r.signal)) throw new InterruptedError(r.signal);
};
var GIT_TIMEOUT_MS = 12e4;
var GitTimeoutError = class extends EnvironmentError {
  constructor(timeoutMs) {
    super(`git timed out after ${Math.max(1, Math.round(timeoutMs / 1e3))} s (machine busy?)`);
    this.name = "GitTimeoutError";
  }
};
var gitWith = (timeoutMs) => (cwd, args, input) => {
  const r = spawnSync("git", args, { cwd, input, encoding: "utf8", timeout: timeoutMs, env: { ...process.env, GIT_TERMINAL_PROMPT: "0" } });
  if (errorCode(r) === "ETIMEDOUT") throw new GitTimeoutError(timeoutMs);
  if (r.error) throw new EnvironmentError(`git could not run (${errorCode(r) ?? r.error.name}); install git and retry`);
  return { status: r.status, stdout: r.stdout, signal: r.signal };
};
var createNodeGit = (timeoutMs = GIT_TIMEOUT_MS) => {
  const git = gitWith(timeoutMs);
  return {
    resolveCommit: (repoRoot, rev) => {
      if (rev.startsWith("-")) return null;
      const r = git(repoRoot, ["rev-parse", "--verify", "--quiet", "--end-of-options", `${rev}^{commit}`]);
      const id = r.stdout.trim();
      return r.status === 0 && /^[0-9a-f]{40}([0-9a-f]{24})?$/.test(id) ? id : null;
    },
    isDirty: (repoRoot) => {
      const r = git(repoRoot, ["status", "--porcelain", "--untracked-files=no"]);
      if (r.status !== 0) throw new EnvironmentError("git status failed in this repository");
      return r.stdout.trim() !== "";
    },
    identities: (repoRoot) => {
      const value = (args) => {
        const r = git(repoRoot, args);
        return r.status === 0 ? r.stdout.trim() : "";
      };
      const branch = value(["rev-parse", "--abbrev-ref", "HEAD"]);
      return [value(["config", "user.name"]), value(["config", "user.email"]), ...branchIdentities(branch)].filter(Boolean);
    },
    worktreeList: (repoRoot) => {
      const r = git(repoRoot, ["worktree", "list", "--porcelain"]);
      return r.status === 0 ? r.stdout : "";
    }
  };
};
var nodeGit = createNodeGit();
var KILL_GRACE_MS = 5e3;
function createInterruptControl() {
  const control = {
    signal: null,
    children: /* @__PURE__ */ new Set(),
    trap: () => {
      const hold = (signal) => {
        control.signal ??= signal;
        for (const child of control.children) stopChild(child, signal);
      };
      process.on("SIGINT", hold);
      process.on("SIGTERM", hold);
      return () => {
        process.off("SIGINT", hold);
        process.off("SIGTERM", hold);
      };
    }
  };
  return control;
}
function stopChild(child, signal) {
  child.kill(signal);
  setTimeout(() => {
    if (child.exitCode === null && child.signalCode === null) child.kill("SIGKILL");
  }, KILL_GRACE_MS).unref();
}
function runChild(control, file, args, opts) {
  return new Promise((done) => {
    let child;
    try {
      child = spawn(file, [...args], { cwd: opts.cwd, shell: opts.shell ?? false, stdio: [opts.input === void 0 ? "ignore" : "pipe", "pipe", "ignore"] });
    } catch (e) {
      done({ status: null, signal: null, stdout: "", timedOut: false, errorCode: e.code ?? "EINVAL" });
      return;
    }
    control.children.add(child);
    const chunks = [];
    let size = 0;
    let timedOut = false;
    let errorCode2;
    let settled = false;
    let drain;
    const timer = setTimeout(() => {
      timedOut = true;
      stopChild(child, "SIGTERM");
    }, opts.timeoutMs);
    const finish = (status, signal) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      clearTimeout(drain);
      control.children.delete(child);
      done({ status, signal, stdout: Buffer.concat(chunks).toString("utf8"), timedOut, errorCode: errorCode2 });
    };
    if (control.signal) stopChild(child, control.signal);
    child.stdout.on("data", (b) => {
      size += b.length;
      if (opts.maxBuffer !== void 0 && size > opts.maxBuffer) {
        errorCode2 ??= "ENOBUFS";
        stopChild(child, "SIGTERM");
        return;
      }
      chunks.push(b);
    });
    if (child.stdin) {
      child.stdin.on("error", () => void 0);
      child.stdin.end(opts.input);
    }
    child.on("error", (e) => {
      errorCode2 ??= e.code ?? "EINVAL";
      finish(null, null);
    });
    child.on("close", (status, signal) => finish(status, signal));
    child.on("exit", (status, signal) => {
      drain = setTimeout(() => finish(status, signal), 1e3);
    });
  });
}
var throwIfChildInterrupted = (control, r) => {
  if (r.timedOut) return;
  if (control.signal) throw new InterruptedError(control.signal);
  if (r.signal && INTERRUPTS.has(r.signal)) throw new InterruptedError(r.signal);
};
var createNodeRunner = (control, options2 = {}) => {
  const bin = options2.claudeBin ?? "claude";
  return {
    claudeVersion: () => {
      const r = spawnSync(bin, ["--version"], { encoding: "utf8", timeout: 3e4 });
      throwIfInterrupted(r);
      if (r.error || r.status !== 0) return null;
      return r.stdout.split("\n")[0].trim() || null;
    },
    claude: async (args, { cwd, input, timeoutMs }) => {
      if (control.signal) throw new InterruptedError(control.signal);
      const r = await runChild(control, bin, args, { cwd, input, timeoutMs, maxBuffer: 64 * 1024 * 1024 });
      throwIfChildInterrupted(control, r);
      return { status: r.status, stdout: r.errorCode === "ENOBUFS" ? "" : r.stdout, timedOut: r.timedOut, notFound: r.errorCode === "ENOENT" };
    },
    check: async (command, { cwd, timeoutMs }) => {
      if (control.signal) throw new InterruptedError(control.signal);
      const r = await runChild(control, command, [], { cwd, timeoutMs, shell: true });
      throwIfChildInterrupted(control, r);
      return r.errorCode || r.timedOut || r.status === null ? null : r.status;
    }
  };
};
var pruneQuietly = (git, repoRoot) => {
  try {
    git(repoRoot, ["worktree", "prune"]);
  } catch {
  }
};
var createNodeWorktrees = (timeoutMs = GIT_TIMEOUT_MS) => {
  const git = gitWith(timeoutMs);
  const discard = (repoRoot, dir) => {
    rmSync2(dir, { recursive: true, force: true });
    pruneQuietly(git, repoRoot);
  };
  return {
    add: (repoRoot, commit) => {
      const dir = mkdtempSync(join5(tmpdir(), `${BIN_NAME}-run-`));
      let r;
      try {
        r = git(repoRoot, ["worktree", "add", "--detach", "--quiet", dir, commit]);
      } catch (e) {
        discard(repoRoot, dir);
        throw e;
      }
      if (r.signal && INTERRUPTS.has(r.signal)) {
        try {
          git(repoRoot, ["worktree", "remove", "--force", dir]);
        } catch {
        }
        discard(repoRoot, dir);
        throw new InterruptedError(r.signal);
      }
      if (r.status !== 0) {
        discard(repoRoot, dir);
        throw new EnvironmentError(`git worktree add failed for commit ${commit.slice(0, 12)}`);
      }
      return dir;
    },
    apply: (dir, patch, checkOnly = false) => {
      const r = git(dir, ["apply", ...checkOnly ? ["--check"] : [], "-"], patch);
      throwIfInterrupted(r);
      return r.status === 0;
    },
    remove: (repoRoot, dir) => {
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          git(repoRoot, ["worktree", "remove", "--force", dir]);
          break;
        } catch (e) {
          if (!(e instanceof GitTimeoutError)) break;
        }
      }
      discard(repoRoot, dir);
    }
  };
};
var nodeWorktrees = createNodeWorktrees();
function terminalConfirm(question) {
  const answer = terminalAsk(question);
  return answer === null ? null : /^\s*y(es)?\s*$/i.test(answer);
}
function terminalAsk(question) {
  if (!process.stdin.isTTY) return null;
  process.stderr.write(question);
  const buf = Buffer.alloc(256);
  let fd = null;
  try {
    fd = openSync("/dev/tty", "r");
    const n = readSync(fd, buf, 0, buf.length, null);
    return buf.subarray(0, n).toString("utf8").split("\n")[0] ?? "";
  } catch {
    return null;
  } finally {
    if (fd !== null) closeSync(fd);
  }
}
function createFileOnce(path, text) {
  mkdirSync2(dirname3(path), { recursive: true, mode: 448 });
  try {
    writeFileSync2(path, text, { encoding: "utf8", mode: 384, flag: "wx" });
    return true;
  } catch (e) {
    if (e.code === "EEXIST") return false;
    throw e;
  }
}
var nodeDeps = (cwd = process.cwd(), options2 = {}) => {
  const interrupts = createInterruptControl();
  return {
    cwd,
    fs: nodeStoreFs,
    git: options2.gitTimeoutMs === void 0 ? nodeGit : createNodeGit(options2.gitTimeoutMs),
    findRepoRoot,
    readFile: (p) => {
      try {
        return statSync(p).isFile() ? readFileSync2(p, "utf8") : void 0;
      } catch {
        return void 0;
      }
    },
    now: () => /* @__PURE__ */ new Date(),
    machineIdentities: () => {
      const host = hostname();
      let user = "";
      try {
        user = userInfo().username;
      } catch {
      }
      return [user, host, host.split(".")[0] ?? ""].filter(Boolean);
    },
    toolVersion: (tool, dir) => {
      const r = spawnSync(tool, ["--version"], { cwd: dir, encoding: "utf8", timeout: 1e4 });
      return r.error || r.status !== 0 ? null : parseToolVersion(`${r.stdout}
${r.stderr}`);
    },
    randomHex: () => randomBytes(32).toString("hex"),
    hasEnv: (name) => (process.env[name] ?? "") !== "",
    runner: createNodeRunner(interrupts),
    worktrees: options2.gitTimeoutMs === void 0 ? nodeWorktrees : createNodeWorktrees(options2.gitTimeoutMs),
    createOnce: createFileOnce,
    confirm: terminalConfirm,
    ask: terminalAsk,
    trapInterrupts: () => interrupts.trap(),
    interrupted: () => interrupts.signal,
    readStdin: () => {
      if (process.stdin.isTTY) return null;
      try {
        return readFileSync2(0, "utf8");
      } catch {
        return null;
      }
    },
    homeDir: () => {
      try {
        return homedir() || null;
      } catch {
        return null;
      }
    }
  };
};

// src/main.ts
var TEST_OPTIONS = /* @__PURE__ */ Symbol.for("crafthall-optimize.test.node-deps-options");
var raw = globalThis[TEST_OPTIONS];
var options = typeof raw?.gitTimeoutMs === "number" && raw.gitTimeoutMs > 0 ? { gitTimeoutMs: raw.gitTimeoutMs } : {};
var deps = nodeDeps(process.cwd(), options);
if (raw?.approveInTerminal === true) deps.confirm = () => true;
var io = { out: (l) => process.stdout.write(`${l}
`), err: (l) => process.stderr.write(`${l}
`) };
void Promise.resolve(main(process.argv.slice(2), io, deps)).then((code) => {
  process.exitCode = code;
});
