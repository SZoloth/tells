import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const bin = fileURLToPath(new URL("../bin/tells.mjs", import.meta.url));
const run = (args, input = "") => spawnSync(process.execPath, [bin, ...args], { input, encoding: "utf8" });
const DIRTY = "Hi Dana,\n\nWe delve into it.";

test("--help prints to stdout and exits 0", () => {
  for (const flag of ["--help", "-h"]) {
    const r = run([flag]);
    assert.equal(r.status, 0);
    assert.match(r.stdout, /usage: tells/);
    assert.equal(r.stderr, "");
  }
});

test("a wrong call exits 2 and says how to fix it", () => {
  for (const args of [["--nope"], [], ["a.md", "b.md"], ["no-such-file.md"], ["-x"]]) {
    const r = run(args);
    assert.equal(r.status, 2, args.join(" "));
    assert.match(r.stderr, /usage: tells|--help/, args.join(" "));
    assert.doesNotMatch(r.stderr, /\n\s+at /, "no stack trace");
  }
});

test("clean input exits 0, findings exit 1", () => {
  const clean = run(["-"], "Running late. Order me the soup.");
  assert.equal(clean.status, 0);
  assert.equal(clean.stdout, "0 tells in 6 words\n");
  assert.equal(run(["-"], DIRTY).status, 1);
});

test("each finding prints as line:col, rule, matched words, advice", () => {
  const lines = run(["-"], DIRTY).stdout.trim().split("\n");
  assert.match(lines[0], /^3:4 \S+-\d{3} "delve" \S/);
  assert.equal(lines.at(-1), "1 tells in 6 words");
});

test("--json carries line and col and leaves out constant fields", () => {
  const r = run(["-", "--json"], DIRTY);
  assert.equal(r.status, 1);
  const out = JSON.parse(r.stdout);
  const m = out.matches[0];
  assert.deepEqual([m.line, m.col, m.text], [3, 4, "delve"]);
  assert.equal(DIRTY.slice(m.start, m.end), "delve");
  assert.ok(m.id && m.note);
  assert.ok(!("tier" in m) && !("category" in m));
  assert.equal(out.words, 6);
  const clean = run(["-", "--json"], "Order me the soup.");
  assert.equal(clean.status, 0);
  assert.deepEqual(JSON.parse(clean.stdout).matches, []);
});

test("--json --hints keeps the tier, since it then varies", () => {
  const out = JSON.parse(run(["-", "--json", "--hints"], "We might potentially win.").stdout);
  assert.equal(out.matches[0].tier, "hint");
});
