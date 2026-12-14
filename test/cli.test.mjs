import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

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

test("guide prints the agent guide on stdout from any folder", () => {
  const r = spawnSync(process.execPath, [bin, "guide"], { cwd: "/", encoding: "utf8" });
  assert.equal(r.status, 0);
  assert.equal(r.stderr, "");
  assert.equal(r.stdout, readFileSync(new URL("../GUIDE.md", import.meta.url), "utf8"));
  assert.match(run(["--help"]).stdout, /tells guide/);
  const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  assert.ok(pkg.files.includes("GUIDE.md"), "the guide ships in the package");
});

test("a file called guide is never passed unscanned", () => {
  const dir = mkdtempSync(join(tmpdir(), "tells-"));
  try {
    writeFileSync(join(dir, "guide"), DIRTY);
    const at = (arg) => spawnSync(process.execPath, [bin, arg], { cwd: dir, encoding: "utf8" });
    assert.equal(at("guide").status, 2);
    assert.match(at("guide").stderr, /\.\/guide/);
    assert.equal(at("./guide").status, 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a capped list says so in the summary line and in the JSON, and the rate counts every tell", () => {
  const input = "We delve into it.\n".repeat(2000);
  const text = run(["-"], input);
  assert.equal(text.stdout.trim().split("\n").at(-1), "500 of 2000 tells shown in 8000 words");
  assert.equal(text.status, 1);
  const out = JSON.parse(run(["-", "--json"], input).stdout);
  assert.deepEqual([out.matches.length, out.total, out.truncated, out.perHundredWords], [500, 2000, true, 25]);
  const small = JSON.parse(run(["-", "--json"], DIRTY).stdout);
  assert.equal(small.total, 1);
  assert.ok(!small.truncated);
});

test("--hints keeps every finding the default run reports", () => {
  const input = "It was genuinely good.";
  const flags = JSON.parse(run(["-", "--json"], input).stdout).matches.map((m) => m.id);
  const hinted = JSON.parse(run(["-", "--json", "--hints"], input).stdout).matches.map((m) => m.id);
  assert.ok(flags.length);
  for (const id of flags) assert.ok(hinted.includes(id), id);
});
