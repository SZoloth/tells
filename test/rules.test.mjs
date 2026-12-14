import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { compile, scan } from "../src/tells.js";

const doc = JSON.parse(fs.readFileSync(new URL("../rules/tells.json", import.meta.url), "utf8"));
const engine = compile(doc);
const flagged = (text) => scan(engine, text).matches;

// Negative parallelism: the denied half and the replacement are both on the page, which is the
// shape every AI-writing guide names first. The default tier missed all four.
for (const text of [
  "It is not just a tool, it is a second pair of eyes.",
  "The hard part isn't speed — it's trust.",
  "This isn't about features. It's about trust.",
  "We don't just store notes, we connect them.",
]) {
  test(`negative parallelism is flagged by default: ${text}`, () => {
    assert.ok(flagged(text).some((m) => /—|not|n't|isn't|don't/.test(m.text) && m.fix), JSON.stringify(flagged(text)));
  });
}

test("plain negations are left alone", () => {
  for (const text of [
    "The problem isn't on our side. I checked the logs and they look fine.",
    "I don't just want the soup. Get the bread too.",
    "This isn't about last week. See you Friday.",
    "Not only is the store closed, but the road is too.",
    "It is just a drill; we are safe.",
    "Did you get the result? Please send it.",
    "Have you heard about the catch? Call me.",
  ]) assert.deepEqual(flagged(text).map((m) => m.id), [], text);
});

test("a staged question and answer is flagged", () => {
  assert.equal(flagged("We shipped it. The result? Faster teams.").length, 1);
});

// Tried and dropped: flagging lists of three, participle tails and dash clauses when two sit together.
// It flagged more held-out human mail than before, so each stays a hint.
test("weak sentence shapes stay hints, alone or together", () => {
  assert.deepEqual(flagged("We plan, build, and ship.\n\nWe tested it, reducing friction for everyone."), []);
});

test("heading rules stay hints: the human corpus is email, so it can't clear them", () => {
  assert.ok(!doc.rules.some((r) => r.category === "header" && r.tier === "flag"));
  const ids = scan(engine, "## Fast, cheap and good\n", { tiers: ["hint"] }).matches.map((m) => m.id);
  assert.ok(ids.some((id) => id.startsWith("header-")), ids.join());
});

test("patterns ported from the other checkers match as hints at least", () => {
  for (const text of [
    "To be sure, there are costs.",
    "Admittedly, this is new.",
    "I think maybe so.",
    "Not only is it fast, but it is also cheap.",
    "It's not just speed.",
    "This constitutes a risk.",
    "The real challenge is trust.",
    "The takeaway? Ship it.",
  ]) assert.ok(scan(engine, text, { tiers: ["flag", "hint"] }).matches.length, text);
});
