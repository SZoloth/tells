// Plays the arena in a real browser, with keys and clicks. Needs agent-browser; skipped where it isn't installed.
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { roundsIn } from "../arena/game.js";

const skip = spawnSync("agent-browser", ["--version"]).status !== 0 && "agent-browser is not installed";
const session = `arena-test-${process.pid}`;
const ab = (...args) => execFileSync("agent-browser", ["--session", session, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
const page = (expression) => JSON.parse(JSON.parse(ab("eval", `JSON.stringify(${expression})`).split("\n").pop()));
const press = (...keys) => keys.forEach((key) => ab("press", key));
const settle = () => ab("wait", "600");
let server;
let base;

before(async () => {
  if (skip) return;
  server = spawn(process.execPath, [fileURLToPath(new URL("../arena/serve.mjs", import.meta.url)), "0"]);
  base = await new Promise((ok) => server.stdout.once("data", (line) => ok(String(line).match(/http\S+/)[0])));
  ab("set", "viewport", "1280", "900");
});
after(() => {
  if (skip) return;
  ab("close");
  server.kill();
});

const open = (query = "") => {
  ab("open", base + query);
  ab("wait", "[data-ready]");
};

test("keys play a full set and end on the score", { skip }, () => {
  open("?set=2");
  const rounds = roundsIn(1);
  assert.equal(page(`document.querySelector("[data-view=tells]").disabled`), true, "the lens is locked before a pick");
  press("t", "Enter");
  assert.equal(page(`document.querySelectorAll(".card.live").length`), 2, "neither key does anything yet");
  rounds.forEach((round, i) => {
    const wrong = i === 0;
    const side = wrong === (round.rawSide === "A") ? "B" : "A";
    press(side === "A" ? (i % 2 ? "a" : "ArrowLeft") : i % 2 ? "b" : "ArrowRight");
    assert.equal(page(`document.querySelector("[data-title]").textContent`), wrong ? "It fooled you" : "Caught it", round.id);
    assert.equal(page(`document.querySelector(".card.raw").dataset.side`), round.rawSide);
    assert.ok(page(`document.querySelectorAll(".card.raw .noted").length`) > 0);
    press("Enter");
  });
  assert.equal(page(`document.querySelector(".score h1 b").textContent`), "4/5");
  assert.match(page(`document.querySelector(".fooled h2").textContent`), /false contrast/);
  assert.match(page(`document.querySelector(".post").textContent`), /^I caught 4 of 5 unedited AI drafts\.\n⬛🟩🟩🟩🟩/);
});

test("the X-ray hides every word without moving the layout, before and after a pick", { skip }, () => {
  open();
  const height = `document.querySelector(".prose").getBoundingClientRect().height`;
  const read = page(height);
  press("x");
  settle();
  const word = `[...document.querySelectorAll(".w")]`;
  assert.ok(page(`${word}.every((w) => getComputedStyle(w).color === "rgba(0, 0, 0, 0)" && getComputedStyle(w, "::before").opacity === "1")`));
  assert.equal(page(height), read);
  const bar = `getComputedStyle(document.querySelector(".raw .noted .w, .card[data-side=${roundsIn(0)[0].rawSide}] .noted .w"), "::before").backgroundColor`;
  const before = page(bar);
  press(roundsIn(0)[0].rawSide.toLowerCase());
  settle();
  assert.notEqual(page(bar), before, "tells light up inside the X-ray only after the pick");
  assert.equal(page(`document.querySelector(".card").dataset.view`), "xray", "the pick keeps the view");
});

test("a click on a card picks it, and a second click changes nothing", { skip }, () => {
  open();
  ab("click", ".card[data-side=A] .pick");
  const title = page(`document.querySelector("[data-title]").textContent`);
  ab("click", ".card[data-side=B] .prose");
  assert.equal(page(`document.querySelector("[data-title]").textContent`), title);
  assert.equal(page(`document.querySelectorAll(".you").length`), 1);
});

test("holding Enter on a pick stops at the answer", { skip }, () => {
  open();
  ab("focus", ".card[data-side=A] .pick");
  press("Enter");
  assert.equal(page(`document.activeElement.matches("[data-next]")`), true);
  assert.equal(page(`document.activeElement.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", repeat: true, bubbles: true, cancelable: true }))`), false, "the repeat is cancelled");
  assert.equal(page(`document.querySelectorAll(".card.raw").length`), 1);
});

test("your own draft is checked as you type, as text and never as markup", { skip }, () => {
  open();
  ab("click", "[data-mode=paste]");
  ab("fill", "#draft", "We delve into it. <img src=x onerror=alert(1)>");
  assert.equal(page(`document.querySelector("[data-paste-card] .noted").textContent`), "delve");
  assert.equal(page(`document.querySelectorAll("[data-paste-card] img").length`), 0);
  press("x");
  assert.match(page(`document.querySelector("#draft").value`), /x$/, "letters typed in the field stay in the field");
  assert.equal(page(`document.querySelector("[data-paste-card] .card").dataset.view`), "tells");
  assert.equal(page(`document.querySelector("[data-sample]").hidden`), true, "a sample can't replace your own text");
  ab("fill", "#draft", "Running late. Order me the soup.");
  assert.match(page(`document.querySelector("[data-paste-card] .foot").textContent`), /^No tells in 6 words\. That doesn’t prove/);
});

test("nothing leaves the page and nothing overflows a phone", { skip }, () => {
  ab("set", "viewport", "390", "844");
  open();
  assert.deepEqual(page(`performance.getEntriesByType("resource").map((r) => new URL(r.name).origin).filter((o) => o !== location.origin)`), []);
  press("b");
  settle();
  assert.ok(page(`document.documentElement.scrollWidth <= innerWidth`));
});
