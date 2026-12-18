import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { wilson, mcnemar, percentile } from "../eval/stats.mjs";

test("wilson matches the textbook interval", () => {
  const [lo, hi] = wilson(18, 300);
  assert.ok(Math.abs(lo - 3.83) < 0.05 && Math.abs(hi - 9.30) < 0.05, `${lo} ${hi}`);
  assert.deepEqual(wilson(0, 0), [0, 100]);
});

test("mcnemar is exact and two-sided", () => {
  assert.equal(mcnemar(0, 0), 1);
  assert.ok(Math.abs(mcnemar(0, 6) - 0.03125) < 1e-9);
  assert.ok(Math.abs(mcnemar(1, 5) - 0.21875) < 1e-9);
  assert.equal(mcnemar(3, 3), 1);
});

test("percentile uses nearest rank and skips missing values", () => {
  assert.equal(percentile([5, 1, 3, null, 2, 4], 0.5), 3);
  assert.equal(percentile([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 0.95), 10);
  assert.equal(percentile([], 0.5), null);
});

const script = fileURLToPath(new URL("../eval/compare_source.mjs", import.meta.url));
const DIRTY = "I hope this email finds you well. I wanted to reach out because I believe our platform could be a game-changer for your team, and I would love to delve into how it can streamline your workflow.";
const CLEAN = "Our team ships logistics software for mid-size freight brokers. We cut quote time from two days to four hours at three customers last year, and I can show you the numbers on a call next week.";

function run(rows) {
  const dir = mkdtempSync(join(tmpdir(), "tells-pair-"));
  const f = join(dir, "pair.jsonl");
  writeFileSync(f, rows.map((r) => JSON.stringify(r)).join("\n") + "\n");
  const r = spawnSync(process.execPath, [script, f, "--json"], { encoding: "utf8" });
  rmSync(dir, { recursive: true });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout);
}
const rowsFor = (model, textFor, secs) => Array.from({ length: 24 }, (_, i) =>
  ({ model, task: Math.floor(i / 3), n: (i % 3) + 1, text: textFor(i), ok: true, secs, cost_usd: 0.001 }));

test("compare_source calls parity with a faster candidate PROMOTE", () => {
  const out = run([...rowsFor("old", () => DIRTY, 10), ...rowsFor("new", () => DIRTY, 5)]);
  assert.equal(out.pairs, 24);
  assert.equal(out.paired.mcnemar_p, 1);
  assert.equal(out.verdict, "PROMOTE");
});

test("compare_source calls a shifted catch rate RECALIBRATE and parity without gains HOLD", () => {
  assert.equal(run([...rowsFor("old", () => DIRTY, 5), ...rowsFor("new", () => CLEAN, 5)]).verdict, "RECALIBRATE");
  assert.equal(run([...rowsFor("old", () => DIRTY, 5), ...rowsFor("new", () => DIRTY, 5)]).verdict, "HOLD");
});

test("compare_source refuses to judge fewer than 20 pairs", () => {
  const out = run([...rowsFor("old", () => DIRTY, 5).slice(0, 19), ...rowsFor("new", () => DIRTY, 5)]);
  assert.equal(out.verdict, "INCOMPLETE");
});
