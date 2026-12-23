// The page. Rules of play are in game.js, judging is in ../src/tells.js; this file draws and listens.
import { compile } from "../src/tells.js";
import { ROUNDS, SET_SIZE } from "./rounds.js";
import { PATTERNS } from "./patterns.js";
import { annotate, pieces } from "./lens.js";
import { shapeOf } from "./shape.js";
import { SET_COUNT, fooledBy, isDone, newGame, next, pick, results, roundOf, roundsIn, setFromQuery, shareText, shareUrl, withArticle } from "./game.js";

const $ = (selector, root = document) => root.querySelector(selector);
const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((c) => c != null));
  return node;
};
const kbd = (key) => el("kbd", { ariaHidden: "true", textContent: key });
const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

const engine = compile(await (await fetch(new URL("../rules/tells.json", import.meta.url))).json());
const notesFor = (round) => annotate(engine, round.raw, round.marks);

let game = newGame(setFromQuery(location.search));
let mode = "play";
const view = { play: "read", paste: "tells" };

// ---------- drawing a draft ----------

function prose(text, notes) {
  const root = el("div", { className: "prose" });
  let i = 0;
  for (const paragraph of pieces(text, notes)) {
    const p = el("p");
    let holder = p;
    let open = -1;
    for (const piece of paragraph) {
      if (piece.note !== open) {
        open = piece.note;
        holder = p;
        if (open >= 0) {
          holder = el("span", { className: `noted${notes[open].weak ? " weak" : ""}` });
          holder.dataset.note = open;
          p.append(holder);
        }
      }
      if (piece.space) holder.append(piece.text);
      else {
        const word = el("span", { className: piece.sentence % 2 ? "w odd" : "w", textContent: piece.text });
        word.style.setProperty("--i", Math.min(i++, 120));
        holder.append(word);
      }
    }
    root.append(p);
  }
  return root;
}

function shapeFold(text, notes) {
  const shape = shapeOf(text);
  const threes = notes.filter((n) => n.pattern === "three").length;
  const lengths = shape.paragraphs.flat();
  const tallest = Math.max(...lengths, 1);
  const beats = lengths.slice(0, 14).map((n) => {
    const bar = el("i");
    bar.style.setProperty("--h", Math.max(3, Math.round((n / tallest) * 40)));
    return el("li", {}, bar, String(n));
  });
  const fact = (value, label) => el("p", { style: "margin:0" }, el("b", { textContent: value }), ` ${label}`);
  return el("div", { className: "fold shape-fold" }, el("div", {}, el("div", { className: "shape" },
    el("div", {}, el("p", { textContent: "Words per sentence" }), el("ol", { className: "beat" }, ...beats)),
    el("div", { className: "facts" },
      fact(`${Math.round(shape.empty * 100)}%`, "empty space"),
      fact(shape.paragraphs.length, shape.paragraphs.length === 1 ? "paragraph" : "paragraphs"),
      threes ? fact(threes, threes === 1 ? "list of three" : "lists of three") : null))));
}

function drawNotes(root, notes, { showSource }) {
  root.replaceChildren(el("ul", {}, ...notes.map((note, i) => {
    const source = note.weak ? "Weak tell" : showSource ? (note.caught === true ? "The checker caught it" : note.caught ? "The checker saw part of it" : "The checker missed it") : null;
    const li = el("li", { className: note.weak ? "weak" : "" },
      el("h2", {}, PATTERNS[note.pattern].name, source && el("span", { textContent: source })),
      el("q", { textContent: note.text.trim().replace(/^[,.—–\s]+/, "").replace(/\s+/g, " ") }),
      el("p", { textContent: note.why }),
      el("p", { className: "fix" }, el("b", { textContent: "Instead: " }), note.instead));
    li.dataset.note = i;
    return li;
  })));
}

// ---------- the round ----------

const title = $("[data-title]");
const sub = $("[data-sub]");
const pair = $("[data-pair]");
const nextButton = $("[data-next]");
const notesFold = $("[data-notes-fold]");

function say(heading, line) {
  for (const [node, text] of [[title, heading], [sub, line]]) {
    node.textContent = text;
    node.classList.remove("say");
    void node.offsetWidth; // restart the entrance
    node.classList.add("say");
  }
}

function drawPips() {
  const marks = results(game);
  $(".pips").replaceChildren(...Array.from({ length: SET_SIZE }, (_, i) =>
    el("li", { className: i < marks.length ? (marks[i] ? "hit" : "miss") : i === game.index ? "on" : "" })));
}

function drawRound() {
  const round = roundOf(game);
  const notes = notesFor(round);
  say("Which one is raw AI?", `Two AI drafts of ${withArticle(round.kind)}. One was edited.`);
  pair.replaceChildren(...["A", "B"].map((side) => {
    const raw = side === round.rawSide;
    const text = raw ? round.raw : round.edited;
    const own = raw ? notes : annotate(engine, text);
    const card = el("article", { className: "card live", ariaLabel: `Draft ${side}` },
      el("div", { className: "who" }, side),
      el("div", { className: "sheet" }, prose(text, own), shapeFold(text, own)),
      el("button", { type: "button", className: "pick" }, `${side} is raw AI`, kbd(side)));
    card.dataset.side = side;
    return card;
  }));
  drawNotes($("[data-notes]"), notes, { showSource: true });
  notesFold.classList.remove("is-open");
  drawPips();
  drawView();
}

function reveal() {
  const round = roundOf(game);
  const mine = game.picks.at(-1);
  const hit = mine === round.rawSide;
  say(hit ? "Caught it" : "It fooled you", `${round.rawSide} is the raw draft.`);
  for (const card of pair.children) {
    const raw = card.dataset.side === round.rawSide;
    card.classList.remove("live");
    card.classList.add(raw ? "raw" : "edited");
    $(".who", card).append(
      el("span", { className: "tag", textContent: raw ? "Raw AI" : "Edited" }),
      ...(card.dataset.side === mine ? [el("span", { className: `you ${hit ? "hit" : "miss"}`, textContent: "Your pick" })] : []));
    $(".pick", card).replaceWith(el("div", { className: "foot" }, raw
      ? el("details", {}, el("summary", {}, `${round.model}, `, el("b", { textContent: "see the request" })), el("p", { textContent: round.request }))
      : "Same facts, rewritten"));
  }
  if (view.play === "read") view.play = "tells";
  notesFold.classList.add("is-open");
  drawPips();
  drawView();
  nextButton.focus({ preventScroll: true });
  if (matchMedia("(max-width: 760px)").matches) scrollTo({ top: 0, behavior: "smooth" });
}

function choose(side) {
  if (mode !== "play" || game.revealed || isDone(game)) return;
  game = pick(game, side);
  reveal();
}

function advance() {
  if (mode !== "play" || !game.revealed) return;
  game = next(game);
  if (view.play === "tells") view.play = "read";
  drawScreen();
  scrollTo({ top: 0 });
  (isDone(game) ? $(".score h1") : title).focus({ preventScroll: true });
}

function start(set) {
  game = newGame(set);
  history.replaceState(null, "", set ? `?set=${set + 1}` : location.pathname);
  drawScreen();
  scrollTo({ top: 0 });
  title.focus({ preventScroll: true });
}

// ---------- the score ----------

function miniature(text) {
  const root = el("div", { className: "mini", ariaHidden: "true" });
  text.trim().split(/\n\s*\n/).forEach((block, i) => {
    if (i) root.append(el("i", { className: "gap" }));
    for (const word of block.split(/\s+/)) {
      const bar = el("i");
      bar.style.width = `${Math.min(26, 2 + word.length * 1.7)}px`;
      root.append(bar);
    }
  });
  return root;
}

function drawScore() {
  const marks = results(game);
  const caught = marks.filter(Boolean).length;
  const fooled = fooledBy(game, notesFor);
  const url = shareUrl(game, location);
  const post = shareText(game, fooled, url);
  const upNext = (game.set + 1) % SET_COUNT;

  const copy = el("button", { type: "button", className: "main", textContent: "Copy result" });
  copy.addEventListener("click", async () => {
    copy.textContent = (await copyText(post)) ? "Copied" : "Select the text below to copy it";
    setTimeout(() => (copy.textContent = "Copy result"), 1800);
  });
  const again = el("button", { type: "button", className: "quiet", textContent: "Next five" });
  again.addEventListener("click", () => start(upNext));
  const own = el("button", { type: "button", className: "quiet", textContent: "Check your own draft" });
  own.addEventListener("click", () => setMode("paste"));

  $(".score").replaceChildren(
    el("div", { className: "panel" },
      el("div", { className: "sheet" },
        el("h1", { tabIndex: -1 }, el("b", { textContent: `${caught}/${SET_SIZE}` }), caught === SET_SIZE ? "Nothing got past you" : caught === 0 ? "All five got past you" : `${count(SET_SIZE - caught, "raw draft")} got past you`),
        el("ol", { className: "tiles" }, ...roundsIn(game.set).map((round, i) => el("li", { className: marks[i] ? "hit" : "miss" },
          miniature(round.raw), el("div", {}, el("span", { textContent: marks[i] ? "Caught" : "Missed" }), el("div", { className: "kind", textContent: round.kind }))))),
        fooled && el("div", { className: "fooled" },
          el("h2", { textContent: `What got past you: ${PATTERNS[fooled.pattern].name.toLowerCase()}` }),
          fooled.note && el("q", { textContent: fooled.note.text.trim().replace(/^[,.—–\s]+/, "") }),
          el("p", { textContent: PATTERNS[fooled.pattern].why }))),
      el("div", { className: "acts" }, copy, again, own)),
    el("p", { className: "post", ariaLabel: "The text that gets copied", textContent: post }));
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

// ---------- your draft ----------

const draft = $("#draft");
const pasteCard = $("[data-paste-card]");
let announce = 0;

function drawPaste() {
  const text = draft.value;
  // The sample replaces what is in the field, so it is offered only when nothing of the writer's would be lost.
  $("[data-sample]").hidden = text !== "" && !ROUNDS.some((r) => r.raw === text);
  const notes = text.trim() ? annotate(engine, text) : [];
  const { sentences } = shapeOf(text);
  const words = (text.match(/[\p{L}\p{N}'’-]+/gu) || []).length;
  const strong = notes.filter((n) => !n.weak).length;
  const weak = notes.length - strong;
  const summary = !words ? "Nothing to check yet."
    : strong ? `${count(strong, "tell")}${weak ? ` and ${count(weak, "weak one")}` : ""} in ${count(words, "word")}`
    : `${weak ? `Only ${count(weak, "weak tell")}` : "No tells"} in ${count(words, "word")}. That doesn’t prove a person wrote it.`;
  const card = el("div", { className: "card open" }, el("div", { className: "who" }, "What the checker sees"),
    el("div", { className: "sheet" }, prose(text, notes), sentences ? shapeFold(text, notes) : null),
    el("div", { className: "foot" }, summary));
  clearTimeout(announce); // screen readers hear the result after a pause, not on every key
  announce = setTimeout(() => ($("[data-paste-live]").textContent = summary), 900);
  card.style.animation = "none"; // it redraws on every keystroke
  pasteCard.replaceChildren(card);
  drawNotes($("[data-paste-notes]"), notes, { showSource: false });
  $("[data-paste-fold]").classList.toggle("is-open", notes.length > 0);
  drawView();
}

let pause = 0;
draft.addEventListener("input", () => {
  clearTimeout(pause);
  // A long essay waits for a pause in typing, so the field never stutters.
  if (draft.value.length > 6000) pause = setTimeout(drawPaste, 200);
  else drawPaste();
});
$("[data-sample]").addEventListener("click", () => {
  draft.value = ROUNDS[(ROUNDS.findIndex((r) => r.raw === draft.value) + 1) % ROUNDS.length].raw;
  drawPaste();
});

// ---------- view, mode and keys ----------

function press(segment, value) {
  const buttons = [...segment.querySelectorAll("button")].filter((b) => !b.hidden);
  buttons.forEach((b, i) => {
    const on = (b.dataset.view ?? b.dataset.mode) === value;
    b.setAttribute("aria-pressed", on);
    if (on) segment.style.setProperty("--at", i);
  });
  segment.style.setProperty("--n", buttons.length);
}

function drawView() {
  const current = view[mode];
  const seg = $("[data-seg=view]");
  $("[data-view=read]", seg).hidden = mode === "paste";
  $("button[data-view=tells]", seg).disabled = mode === "play" && !game.revealed;
  press(seg, current);
  const cards = mode === "paste" ? pasteCard.children : pair.children;
  for (const card of cards) {
    card.dataset.view = current;
    card.classList.toggle("open", mode === "paste" || game.revealed);
    $(".shape-fold", card)?.classList.toggle("is-open", current === "xray");
  }
  nextButton.hidden = mode !== "play" || !game.revealed;
  nextButton.firstChild.textContent = game.index === SET_SIZE - 1 ? "See your score " : "Next ";
}

function setView(name) {
  if (name === "tells" && mode === "play" && !game.revealed) return;
  view[mode] = name;
  drawView();
}

function setMode(name) {
  mode = name;
  drawScreen();
  if (name === "paste") draft.focus();
}

function drawScreen() {
  const screen = mode === "paste" ? "paste" : isDone(game) ? "score" : "play";
  for (const s of document.querySelectorAll("[data-screen]")) s.hidden = s.dataset.screen !== screen;
  $("[data-dock]").hidden = screen === "score";
  press($("[data-seg=mode]"), mode);
  if (screen === "paste") drawPaste();
  if (screen === "score") drawScore();
  // Coming back from "Your draft" mid-round keeps the answer that was given.
  if (screen === "play") {
    if (!game.revealed) drawRound();
    else drawView();
  }
}

document.querySelector("[data-seg=view]").addEventListener("click", (e) => {
  const button = e.target.closest("button");
  if (button) setView(button.dataset.view);
});
document.querySelector("[data-seg=mode]").addEventListener("click", (e) => {
  const button = e.target.closest("button");
  if (button && button.dataset.mode !== mode) setMode(button.dataset.mode);
});
nextButton.addEventListener("click", advance);
pair.addEventListener("click", (e) => {
  const card = e.target.closest(".card.live");
  if (card && (e.target.closest(".pick") || !getSelection().toString())) choose(card.dataset.side);
});

// Pointing at a note lights its words, and the other way round.
for (const root of document.querySelectorAll("[data-screen=play],[data-screen=paste]")) {
  root.addEventListener("pointerover", (e) => {
    const at = e.target.closest("[data-note]")?.dataset.note;
    const raw = mode === "paste" ? pasteCard : $(".card.raw", root);
    root.querySelectorAll(".lit").forEach((n) => n.classList.remove("lit"));
    const inNotes = e.target.closest(".notes");
    if (at != null && raw && (inNotes || raw.contains(e.target))) raw.querySelectorAll(`.noted[data-note="${at}"]`).forEach((n) => n.classList.add("lit"));
  });
}

document.addEventListener("keydown", (e) => {
  // A held Enter picks a draft, then would press Next as soon as it takes focus, skipping the answer.
  if (e.repeat && e.key === "Enter" && e.target.closest("button")) e.preventDefault();
  if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || e.target.closest("textarea,input")) return;
  const key = e.key.toLowerCase();
  if (key === "a" || key === "arrowleft") choose("A");
  else if (key === "b" || key === "arrowright") choose("B");
  else if (key === "x") setView(view[mode] === "xray" ? (mode === "paste" || game.revealed ? "tells" : "read") : "xray");
  else if (key === "t") setView(view[mode] === "tells" && mode === "play" ? "read" : "tells");
  else if (key === "enter" && !e.target.closest("button,a,summary")) advance();
  else return;
  if (key.startsWith("arrow")) e.preventDefault();
});

drawScreen();
document.documentElement.dataset.ready = "";
