#!/usr/bin/env node
// Command line for Tells. All the judging is in src/tells.js; this file reads input and prints.
import fs from "node:fs";
import { compile, scan } from "../src/tells.js";

const USAGE = "usage: tells FILE|- [--hints] [--json]";
const HELP = `${USAGE}

Prints one line per tell: line:col rule "matched words" advice
At most 500 are listed; the last line then says "500 of N tells shown".
  -         read standard input
  tells guide   print the agent guide (scan a file named guide as ./guide)
  --hints   also the weaker rules
  --json    JSON with start/end offsets and line/col (col counts UTF-16 units)

Exit status: 0 nothing found, 1 tells found, 2 called wrong.`;

function fail(why) {
  console.error(`tells: ${why}\n${USAGE} (--help for more)`);
  process.exit(2);
}

const args = process.argv.slice(2);
if (args.includes("--help") || args.includes("-h")) {
  console.log(HELP);
  process.exit(0);
}
if (args.length === 1 && args[0] === "guide") {
  // A script gating on a file called "guide" must not pass it unscanned.
  if (fs.statSync("guide", { throwIfNoEntry: false })?.isFile()) fail('"guide" is also a file here; scan it as ./guide, or run this from another folder');
  const guide = fs.readFileSync(new URL("../GUIDE.md", import.meta.url), "utf8");
  // Exit only once the pipe has taken it all.
  await new Promise((done) => process.stdout.write(guide, done));
  process.exit(0);
}
const unknown = args.find((a) => a.startsWith("-") && !["-", "--hints", "--json"].includes(a));
if (unknown) fail(`unknown flag ${unknown}`);
const files = args.filter((a) => a === "-" || !a.startsWith("-"));
if (files.length !== 1) fail(files.length ? "one file at a time" : "no input file");

let text;
try {
  text = fs.readFileSync(files[0] === "-" ? 0 : files[0], "utf8");
} catch (error) {
  fail(`cannot read ${files[0]}: ${error.code || error.message}`);
}

const hints = args.includes("--hints");
const rules = JSON.parse(fs.readFileSync(new URL("../rules/tells.json", import.meta.url), "utf8"));
const result = scan(compile(rules), text, { tiers: hints ? ["flag", "hint"] : ["flag"] });

// Matches come sorted by start, so lines are counted in one pass.
let line = 1;
let lineStart = 0;
const matches = result.matches.map((m) => {
  for (let at = text.indexOf("\n", lineStart); at >= 0 && at < m.start; at = text.indexOf("\n", lineStart)) {
    line++;
    lineStart = at + 1;
  }
  return { ...m, line, col: m.start - lineStart + 1 };
});

if (args.includes("--json")) {
  // category repeats the id, and tier only varies when hints are on.
  const slim = matches.map(({ line, col, start, end, id, text, note, fix, tier }) => ({
    line, col, start, end, id, text, note, ...(fix && { fix }), ...(hints && { tier }),
  }));
  console.log(JSON.stringify({ ...result, matches: slim }));
} else {
  for (const m of matches) {
    const words = m.text.replace(/\s+/g, " ");
    console.log(`${m.line}:${m.col} ${m.id} "${words.length > 40 ? words.slice(0, 39) + "…" : words}" ${m.fix || m.note}`);
  }
  console.log(`${result.truncated ? `${matches.length} of ${result.total} tells shown` : `${result.total} tells`} in ${result.words} words`);
}
// Not process.exit(): that can cut off output still waiting in a pipe.
process.exitCode = result.total ? 1 : 0;
