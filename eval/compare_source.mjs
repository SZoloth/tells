// Compare two machine-corpus source models on the paired sample from build_pair.py.
//
//   node eval/compare_source.mjs [eval/corpus/pair.jsonl] [--json]
//
// The models in build_ai.py are test subjects, not workers: they write the machine text that
// tells is graded against. So "accuracy" here is how often the current rules catch each
// model's replies to the same 24 prompts. A higher or lower catch rate is not a win for
// either model; it says whether swapping changes what tells reports for OpenAI.
//
// Decision rules, fixed before any run:
//   INCOMPLETE   fewer than 20 prompts where both models gave a usable reply
//   HOLD         the new model gave fewer usable replies than the current one
//   RECALIBRATE  catch rates differ (exact McNemar on the pairs, p < 0.05): add the new model to
//                the corpus and rerun ruleqa before changing build_ai.py or the published figures
//   PROMOTE      catch rates at parity and the new model is at least 20% faster (p50) or cheaper
//   HOLD         parity with no clear latency or cost gain: no reason to move the corpus

import fs from "node:fs";
import { compile, scan, countWords } from "../src/tells.js";
import { wilson, mcnemar, percentile } from "./stats.mjs";

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith("--")) || new URL("./corpus/pair.jsonl", import.meta.url);
if (!fs.existsSync(file)) {
  console.error("compare_source: eval/corpus/pair.jsonl is missing; build it with eval/build_pair.py on the maintainer's machine");
  process.exit(3);
}
const rows = fs.readFileSync(file, "utf8").trim().split("\n").map((l) => JSON.parse(l));
const engine = compile(JSON.parse(fs.readFileSync(new URL("../rules/tells.json", import.meta.url), "utf8")));

function compare(rows, engine) {
  const models = [...new Set(rows.map((r) => r.model))];
  if (models.length !== 2) throw new Error(`expected 2 models, found ${models.length}`);
  const [A, B] = models; // A is the model listed first to build_pair.py: the current one
  const key = (r) => `${r.task}:${r.n}`;
  const byModel = { [A]: new Map(), [B]: new Map() };
  for (const r of rows) {
    const hits = r.ok ? scan(engine, r.text).matches.length : null;
    byModel[r.model].set(key(r), { ...r, hits });
  }
  const per = {};
  for (const m of models) {
    const ok = [...byModel[m].values()].filter((r) => r.ok);
    const caught = ok.filter((r) => r.hits >= 1).length;
    const words = ok.reduce((s, r) => s + countWords(r.text), 0);
    const hits = ok.reduce((s, r) => s + r.hits, 0);
    const costs = ok.map((r) => r.cost_usd).filter(Number.isFinite);
    per[m] = {
      usable: ok.length,
      caught,
      caught_pct: ok.length ? +(100 * caught / ok.length).toFixed(1) : null,
      caught_ci95: wilson(caught, ok.length).map((x) => +x.toFixed(1)),
      tells_per_100_words: words ? +(100 * hits / words).toFixed(2) : null,
      p50_secs: percentile(ok.map((r) => r.secs), 0.5),
      p95_secs: percentile(ok.map((r) => r.secs), 0.95),
      usd_per_1000: costs.length ? +(1000 * costs.reduce((s, x) => s + x, 0) / costs.length).toFixed(3) : null,
    };
  }
  const pairs = [...byModel[A].keys()].filter((k) => byModel[A].get(k).ok && byModel[B].get(k)?.ok);
  let onlyA = 0, onlyB = 0, both = 0, neither = 0;
  for (const k of pairs) {
    const a = byModel[A].get(k).hits >= 1, b = byModel[B].get(k).hits >= 1;
    if (a && b) both++; else if (a) onlyA++; else if (b) onlyB++; else neither++;
  }
  const p = mcnemar(onlyA, onlyB);
  const faster = (x, y) => x != null && y != null && x <= 0.8 * y;
  let verdict;
  if (pairs.length < 20) verdict = "INCOMPLETE";
  else if (per[B].usable < per[A].usable) verdict = "HOLD";
  else if (p < 0.05) verdict = "RECALIBRATE";
  else if (faster(per[B].p50_secs, per[A].p50_secs) || faster(per[B].usd_per_1000, per[A].usd_per_1000)) verdict = "PROMOTE";
  else verdict = "HOLD";
  return { current: A, candidate: B, per_model: per, pairs: pairs.length,
    paired: { both, only_current: onlyA, only_candidate: onlyB, neither, mcnemar_p: +p.toFixed(4) }, verdict };
}

const out = compare(rows, engine);
if (args.includes("--json")) {
  console.log(JSON.stringify(out, null, 1));
} else {
  for (const [m, s] of Object.entries(out.per_model)) {
    console.log(`${m}: caught ${s.caught}/${s.usable} (${s.caught_pct}%, 95% CI ${s.caught_ci95.join("-")}%), ` +
      `${s.tells_per_100_words} tells/100 words, p50 ${s.p50_secs}s, p95 ${s.p95_secs}s, $${s.usd_per_1000}/1000`);
  }
  const d = out.paired;
  console.log(`${out.pairs} pairs: both ${d.both}, only current ${d.only_current}, only candidate ${d.only_candidate}, neither ${d.neither}; McNemar p=${d.mcnemar_p}`);
  console.log(`VERDICT: ${out.verdict}`);
}
