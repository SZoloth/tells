import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { compile, scan, countWords } from "../src/tells.js";
import { ROUNDS, SET_SIZE } from "../arena/rounds.js";
import { PATTERNS, patternOf } from "../arena/patterns.js";
import { annotate, pieces } from "../arena/lens.js";
import { emptySpace, shapeOf } from "../arena/shape.js";
import { SET_COUNT, fooledBy, isDone, newGame, next, pick, results, roundsIn, setFromQuery, shareText, shareUrl } from "../arena/game.js";

const read = (path) => fs.readFileSync(new URL(path, import.meta.url), "utf8");
const doc = JSON.parse(read("../rules/tells.json"));
const engine = compile(doc);
const drafts = read("../eval/arena-drafts.jsonl").trim().split("\n").map((line) => JSON.parse(line));
const notesFor = (round) => annotate(engine, round.raw, round.marks);
const play = (set, isRight) => roundsIn(set).reduce((g, r, i) => next(pick(g, isRight(i) ? r.rawSide : r.rawSide === "A" ? "B" : "A")), newGame(set));

// ---------- the pairs ----------

test("every raw draft is a model's reply, word for word", () => {
  for (const r of ROUNDS) assert.ok(drafts.some((d) => d.key === r.id && d.text === r.raw && d.prompt.startsWith(r.request) && d.model.toLowerCase().replace(/[^a-z0-9]/g, "").includes(r.model.toLowerCase().replace(/[^a-z0-9]/g, ""))), r.id);
});

test("an edit keeps to the request: no number appears that the request didn't give", () => {
  const spelled = { "four": 4, "five": 5, "three": 3, "two": 2, "six": 6 };
  const numbers = (text) => new Set([...text.matchAll(/\d[\d,]*/g)].map((m) => Number(m[0].replace(/,/g, ""))));
  for (const r of ROUNDS) {
    const given = numbers(r.request);
    for (const [word, n] of Object.entries(spelled)) if (new RegExp(`\\b${word}\\b`, "i").test(r.request)) given.add(n);
    for (const n of numbers(r.edited)) assert.ok(given.has(n), `${r.id}: ${n}`);
  }
});

test("the edits pass the checker's default rules", () => {
  for (const r of ROUNDS) assert.deepEqual(scan(engine, r.edited).matches.map((m) => m.text), [], r.id);
});

test("layout and length don't give the answer away", () => {
  for (const r of ROUNDS) {
    const ratio = countWords(r.edited) / countWords(r.raw);
    assert.ok(ratio > 0.75 && ratio < 1.25, `${r.id}: the edit is ${ratio.toFixed(2)} times as long`);
    assert.equal(/[’“]/.test(r.edited), /[’“]/.test(r.raw), `${r.id}: one side has curly quotes`);
    if (!r.raw.includes("\n")) assert.ok(!r.edited.includes("\n"), `${r.id}: only the edit has paragraphs`);
  }
  const dashed = (side) => ROUNDS.filter((r) => r[side].includes("—")).length;
  assert.ok(dashed("edited") >= 2 && dashed("raw") < ROUNDS.length / 2, "a dash must not always mean raw");
  for (let set = 0; set < SET_COUNT; set++) assert.doesNotMatch(roundsIn(set).map((r) => r.rawSide).join(""), /^(ABABA|BABAB)$/);
  const shorter = ROUNDS.filter((r) => countWords(r.edited) < countWords(r.raw)).length;
  assert.ok(shorter < ROUNDS.length - 2, "the shorter draft must not always be the edit");
});

test("each set shows all five patterns, and the raw side varies", () => {
  assert.equal(ROUNDS.length, 15);
  for (let set = 0; set < SET_COUNT; set++) {
    const rounds = roundsIn(set);
    assert.deepEqual(rounds.map((r) => r.pattern).sort(), ["contrast", "drama", "nouns", "stock", "tail"]);
    assert.equal(new Set(rounds.map((r) => r.kind.replace("Recruiting message", "Cold email").replace("Incident summary", "Technical note"))).size, SET_SIZE);
    assert.equal(new Set(rounds.map((r) => r.rawSide)).size, 2);
  }
});

// ---------- the lens ----------

test("every rule category has a plain-English pattern", () => {
  assert.deepEqual([...new Set(doc.rules.map((r) => r.category))].filter((c) => !PATTERNS[patternOf(c)]), []);
});

test("every raw draft shows the pattern it was chosen for", () => {
  for (const r of ROUNDS) assert.ok(notesFor(r).some((n) => n.pattern === r.pattern), r.id);
});

test("notes quote the text, stay in order and never overlap", () => {
  for (const r of ROUNDS) {
    let end = 0;
    for (const n of notesFor(r)) {
      assert.equal(r.raw.slice(n.start, n.end), n.text, r.id);
      assert.ok(n.start >= end, `${r.id}: ${n.text}`);
      end = n.end;
    }
  }
});

test("a rule match under an editor's mark is one note, marked as caught", () => {
  const text = "It works. We delve into it.";
  const mark = { text: "We delve into it.", pattern: "stock", why: "w", instead: "i" };
  assert.deepEqual(annotate(engine, text, [mark]).map((n) => [n.text, n.caught, n.weak]), [["We delve into it.", true, false]]);
  assert.equal(annotate(engine, text, [{ ...mark, pattern: "invented" }])[0].caught, "part", "a rule for another pattern doesn't get the credit");
  assert.deepEqual(annotate(engine, text, [{ ...mark, text: "It works." }]).map((n) => [n.text, n.caught]), [["It works.", false], ["delve", true]]);
  assert.throws(() => annotate(engine, text, [{ ...mark, text: "not here" }]), /not found/);
});

test("the pieces drawn on the page add up to the text", () => {
  for (const text of [...ROUNDS.flatMap((r) => [r.raw, r.edited]), "One.\n\n\n  Two <b>&amp;</b> three.\n", "a\nb"]) {
    const notes = annotate(engine, text);
    const drawn = pieces(text, notes);
    assert.deepEqual(drawn.map((p) => p.map((x) => x.text).join("")), text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean));
    notes.forEach((n, i) => assert.equal(drawn.flat().filter((x) => x.note === i).map((x) => x.text).join(""), n.text.replace(/\n\s*\n/g, "")));
  }
  assert.deepEqual(pieces("  \n\n "), []);
  assert.equal(annotate(engine, "We delve in. ".repeat(600)).length, 600, "a long draft is marked to the end");
});

// ---------- the shape ----------

test("shape counts sentences, words and blank space", () => {
  const shape = shapeOf("One two three. Four five.\n\nSix.");
  assert.deepEqual(shape.paragraphs, [[3, 2], [1]]);
  assert.equal(shape.sentences, 3);
  assert.equal(shapeOf("").sentences, 0);
  assert.equal(emptySpace("short"), 0);
  assert.equal(emptySpace(`${"x".repeat(60)}\n\n${"x".repeat(60)}`).toFixed(3), "0.333");
});

// ---------- the game ----------

test("a pick counts once, and next waits for a pick", () => {
  const start = newGame(0);
  assert.equal(next(start), start);
  const right = roundsIn(0)[0].rawSide;
  const picked = pick(start, right);
  assert.equal(pick(picked, "A"), picked);
  assert.deepEqual(results(picked), [true]);
  assert.equal(next(picked).index, 1);
  const over = play(0, () => true);
  assert.ok(isDone(over));
  assert.equal(pick(over, "A"), over);
});

test("the pattern that fooled you most comes from the rounds you missed", () => {
  assert.equal(fooledBy(play(0, () => true), notesFor), null);
  for (let set = 0; set < SET_COUNT; set++) {
    roundsIn(set).forEach((round, i) => {
      const fooled = fooledBy(play(set, (k) => k !== i), notesFor);
      assert.equal(fooled.pattern, round.pattern);
      assert.equal(fooled.note.pattern, round.pattern);
    });
  }
  // Missing everything: across set 1's drafts there are three stock phrases, and no other pattern has more than two notes.
  assert.equal(fooledBy(play(0, () => false), notesFor).pattern, "stock");
});

test("the copied result gives the score and the pattern, and quotes no draft", () => {
  const game = play(1, (i) => i !== 3);
  const fooled = fooledBy(game, notesFor);
  const text = shareText(game, fooled, "https://example.test/?set=2");
  assert.equal(text, "I caught 4 of 5 unedited AI drafts.\n🟩🟩🟩⬛🟩\nFooled by noun stacks in a product memo.\n\nSame five drafts: https://example.test/?set=2");
  assert.ok(!text.includes(fooled.note.text));
  assert.match(shareText(play(0, () => true), null, null), /Nothing got past me\.$/);
});

test("a local preview offers no link; a hosted page links to the set that was played", () => {
  const game = newGame(2);
  assert.equal(shareUrl(game, { hostname: "127.0.0.1", origin: "http://127.0.0.1:4397", pathname: "/arena/" }), null);
  const url = shareUrl(game, { hostname: "example.test", origin: "https://example.test", pathname: "/arena" });
  assert.equal(url, "https://example.test/arena?set=3");
  assert.equal(setFromQuery(new URL(url).search), 2);
  for (const bad of ["", "?set=0", "?set=4", "?set=x", "?set=1.5"]) assert.equal(setFromQuery(bad), 0);
});

test("the page loads nothing from another origin", () => {
  for (const file of ["index.html", "arena.css", "arena.js", "lens.js", "game.js", "shape.js", "patterns.js"]) {
    const src = read(`../arena/${file}`).replace(/<a href="https:[^"]*"/g, "").replace(/xmlns='[^']*'/g, "");
    assert.doesNotMatch(src, /https?:\/\/|@import/, file);
  }
});
