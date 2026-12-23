// Compare two Claude models on the prompts build_ai.py sends, before swapping one for the other.
//
//   node eval/compare_models.mjs claude-sonnet-5-5 claude-sonnet-5-6 [repeats=3]
//   node eval/compare_models.mjs --report eval/model-runs.local.json     re-score saved runs
//
// eval/model-cases.json holds 20 of build_ai.py's 24 prompts, word for word, with checks a
// program can make. Calls go through the claude CLI with the flags `ask` uses, at low effort.
// Raw text goes to eval/model-runs.local.json (git-ignored).

import fs from "node:fs";
import os from "node:os";
import { spawn } from "node:child_process";
import { compile, scan, countWords } from "../src/tells.js";

const here = (p) => new URL(p, import.meta.url);
const cases = JSON.parse(fs.readFileSync(here("./model-cases.json"), "utf8"));
const engine = compile(JSON.parse(fs.readFileSync(here("../rules/tells.json"), "utf8")));
const PRICE = { "claude-sonnet-5-5": { in: 2, out: 10 }, "claude-sonnet-5-6": { in: 2, out: 10 } }; // list $ per million tokens
const PROMPT_TOKENS = 60; // rough size of one build_ai prompt; the CLI's own overhead is left out

const args = process.argv.slice(2);
const RUNS = here("./model-runs.local.json");
let data;
if (args[0] === "--report") data = JSON.parse(fs.readFileSync(args[1], "utf8"));
else {
  if (args.length < 2) { console.error("usage: node eval/compare_models.mjs <current> <candidate> [repeats]"); process.exit(2); }
  const unpriced = args.slice(0, 2).filter((m) => !PRICE[m]);
  if (unpriced.length) { console.error(`compare_models: add a price for ${unpriced.join(", ")} to PRICE first`); process.exit(2); }
  data = await collect(args[0], args[1], Number(args[2] || 3));
  fs.writeFileSync(RUNS, JSON.stringify(data, null, 1));
}
report(data);

function call(model, prompt) {
  const argv = ["-p", "--model", model, "--output-format", "json", "--no-session-persistence", "--effort", "low", "--tools", "",
    "--strict-mcp-config", "--mcp-config", '{"mcpServers":{}}', "--disable-slash-commands", "--setting-sources", "",
    "--system-prompt", "You are a precise assistant. Follow the output format exactly."];
  const env = { ...process.env };
  delete env.CLAUDE_CONFIG_DIR;
  return new Promise((resolve) => {
    const p = spawn("claude", argv, { cwd: os.tmpdir(), env, timeout: 300000 });
    let out = "";
    p.stdout.on("data", (d) => (out += d));
    p.on("error", (e) => resolve({ error: String(e) }));
    p.on("close", () => {
      try {
        const r = JSON.parse(out);
        resolve({ text: (r.result || "").trim(), error: r.is_error ? r.result : null, served: Object.keys(r.modelUsage || {}),
          stop: r.stop_reason, api_ms: r.duration_api_ms, out_tokens: r.usage?.output_tokens });
      } catch { resolve({ error: `unreadable output: ${out.slice(0, 200)}` }); }
    });
    p.stdin.end(prompt);
  });
}

async function collect(current, candidate, repeats) {
  const jobs = [];
  for (let rep = 0; rep < repeats; rep++) for (const [i, c] of cases.entries()) jobs.push({ c, rep, swap: (i + rep) % 2 === 1 });
  const runs = [];
  // Each worker runs a pair back to back, alternating which model goes first, so load hits both alike.
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let j; (j = jobs.shift()); ) {
      for (const model of j.swap ? [candidate, current] : [current, candidate]) {
        runs.push({ model, id: j.c.id, rep: j.rep, ...(await call(model, j.c.prompt)) });
      }
      process.stderr.write(".");
    }
  }));
  process.stderr.write("\n");
  return { current, candidate, date: new Date().toISOString().slice(0, 10), runs };
}

function failures(c, r) {
  if (r.error) return ["error"];
  const t = r.text;
  const bad = [];
  if (r.stop !== "end_turn") bad.push(`stop:${r.stop}`);
  if (t.split(/\s+/).length <= 30) bad.push("too short for build_ai"); // build_ai.py drops these
  const blocks = t.split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
  const last = blocks.at(-1) || "";
  if (/^(here(['’]s| is| are)\b[^\n]*:|sure\b|certainly\b|of course\b)/i.test(t)) bad.push("preamble");
  if (/^[*_(]*(want me to|would you like me to|i can (also|adjust|tweak)|note:)/i.test(last)) bad.push("closing comment");
  if (/^```/.test(t)) bad.push("code fence");
  for (const m of c.must || []) if (!new RegExp(m, "i").test(t)) bad.push(`missing ${m}`);
  if (c.paragraphs) {
    const n = blocks.filter((b) => !/^(#|\*\*[^*]+\*\*$)/.test(b)).length;
    if (n !== c.paragraphs) bad.push(`${n} paragraphs, wanted ${c.paragraphs}`);
  }
  return bad;
}

function report({ current, candidate, date, runs }) {
  const byId = new Map(cases.map((c) => [c.id, c]));
  const rows = runs.map((r) => {
    const fails = failures(byId.get(r.id), r);
    const hits = r.error ? [] : scan(engine, r.text).matches;
    return { ...r, fails, pass: fails.length ? 0 : 1, flagged: hits.length ? 1 : 0, hits: hits.map((h) => h.id), words: r.error ? 0 : countWords(r.text),
      cost: r.error ? 0 : (PROMPT_TOKENS * PRICE[r.model].in + r.out_tokens * PRICE[r.model].out) / 1000 };
  });
  const of = (m) => rows.filter((r) => r.model === m);
  const summary = {};
  for (const m of [current, candidate]) {
    const rs = of(m);
    const ok = rs.filter((r) => !r.error);
    const note = ok.filter((r) => r.id.startsWith("t2-"));
    summary[m] = {
      runs: rs.length, errors: rs.length - ok.length,
      wrong_model_served: ok.filter((r) => r.served.length !== 1 || r.served[0] !== m).length,
      accuracy: rateOf(rs, "pass"),
      tells_flagged: rateOf(ok, "flagged"),
      linkedin_notes_within_300_chars: `${note.filter((r) => r.text.length <= 300).length} of ${note.length}`,
      api_ms_p50: q(ok.map((r) => r.api_ms), 0.5), api_ms_p95: q(ok.map((r) => r.api_ms), 0.95),
      mean_output_tokens: Math.round(mean(ok.map((r) => r.out_tokens))), mean_words: Math.round(mean(ok.map((r) => r.words))),
      usd_per_1000: +mean(ok.map((r) => r.cost)).toFixed(2),
      failures: rs.filter((r) => r.fails.length).map((r) => `${r.id}#${r.rep}: ${r.fails.join("; ")}`),
    };
  }
  // Differences are candidate minus current; ratios are candidate over current. Repeats of a prompt aren't
  // independent, so the bootstrap resamples prompts.
  const diff = (key) => boot((ids) => mean(ids.flatMap((id) => vals(candidate, id, key))) - mean(ids.flatMap((id) => vals(current, id, key))));
  const ratio = (key) => boot((ids) => q(ids.flatMap((id) => vals(candidate, id, key)), 0.5) / q(ids.flatMap((id) => vals(current, id, key)), 0.5));
  const meanRatio = (key) => boot((ids) => mean(ids.flatMap((id) => vals(candidate, id, key))) / mean(ids.flatMap((id) => vals(current, id, key))));
  const vals = (m, id, key) => rows.filter((r) => r.model === m && r.id === id && !(r.error && key !== "pass")).map((r) => r[key]);
  const paired = { accuracy_diff: diff("pass"), tells_flagged_diff: diff("flagged"), latency_p50_ratio: ratio("api_ms"), cost_ratio: meanRatio("cost") };
  const misrouted = summary[current].wrong_model_served + summary[candidate].wrong_model_served;
  const verdict = misrouted ? `INVALID: another model served ${misrouted} runs` : decide(paired);
  console.log(JSON.stringify({ date, current, candidate, cases: cases.length, summary, paired, verdict }, null, 1));
}

// Fixed before the first comparison ran. "Clearly lower" means the whole 95% interval sits under 0.9.
function decide({ accuracy_diff: a, tells_flagged_diff: t, latency_p50_ratio: l, cost_ratio: c }) {
  if (a.hi < 0 || a.est <= -0.05) return "HOLD: accuracy regressed";
  if (l.lo > 1.1 || c.lo > 1.1) return "HOLD: slower or dearer";
  if (!(a.lo > 0 || l.hi < 0.9 || c.hi < 0.9)) return "HOLD: no clear win on accuracy, latency or cost";
  if (t.lo > 0 || t.hi < 0) return "RECALIBRATE: the share of samples the rules flag moved, so rule tiers must be reset";
  return "PROMOTE";
}

function rateOf(rs, key) {
  const n = rs.length, k = rs.filter((r) => r[key]).length, z = 1.96, p = k / n;
  const mid = (p + z * z / (2 * n)) / (1 + z * z / n), half = (z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))) / (1 + z * z / n);
  return `${(100 * p).toFixed(1)}% (${k} of ${n}; 95% CI ${(100 * (mid - half)).toFixed(1)} to ${(100 * (mid + half)).toFixed(1)})`;
}
function mean(a) { return a.reduce((s, x) => s + x, 0) / a.length; }
function q(a, p) { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.ceil(p * s.length) - 1)]; }
function boot(f) {
  let seed = 42;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  const ids = cases.map((c) => c.id);
  const xs = Array.from({ length: 4000 }, () => f(ids.map(() => ids[Math.floor(rnd() * ids.length)]))).sort((x, y) => x - y);
  const r = (x) => +x.toFixed(3);
  return { est: r(f(ids)), lo: r(xs[100]), hi: r(xs[3899]) };
}
