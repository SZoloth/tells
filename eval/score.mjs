// Score the rules as they stand on the two local corpora, without changing them.
//
//   node eval/score.mjs            held-out (odd-numbered) messages, which no tier was tuned on
//   node eval/score.mjs --train    even-numbered messages, for tuning

import fs from "node:fs";
import { compile, scan } from "../src/tells.js";

const half = process.argv.includes("--train") ? 0 : 1;
const engine = compile(JSON.parse(fs.readFileSync(new URL("../rules/tells.json", import.meta.url), "utf8")));
function rate(name) {
  const file = new URL(`./corpus/${name}.jsonl`, import.meta.url);
  if (!fs.existsSync(file)) {
    console.error(`score: eval/corpus/${name}.jsonl is missing; it stays on the maintainer's machine (see eval/build_${name}.py)`);
    process.exit(3);
  }
  const rows = fs.readFileSync(file, "utf8").trim().split("\n").map((l) => JSON.parse(l)).filter((_, i) => i % 2 === half);
  const flagged = rows.filter((r) => scan(engine, r.text).matches.length).length;
  return `${(100 * flagged / rows.length).toFixed(1)}% (${flagged} of ${rows.length})`;
}
const label = half ? "held-out" : "train";
console.log(`${label} recall ${rate("ai")}`);
console.log(`${label} human false flags ${rate("ham")}`);
