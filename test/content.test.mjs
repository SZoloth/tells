import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const src = fs.readFileSync(new URL("../extension/src/content.js", import.meta.url), "utf8");
const fn = src.match(/function scrollMoves\([\s\S]*?\n  }\n/);

test("underlines redraw only for scrolls that move the annotated field", () => {
  assert.ok(fn, "content.js defines scrollMoves");
  const scrollMoves = new Function(`${fn[0]}; return scrollMoves;`)();
  const node = (parent, host) => ({ parentNode: parent, host, contains(o) { for (; o; o = o.parentNode) if (o === this) return true; return false; } });
  const page = node(null);
  const pane = node(page);
  const field = node(pane);
  const sidebar = node(page);
  assert.ok(scrollMoves(page, field), "the page");
  assert.ok(scrollMoves(pane, field), "a pane around the field");
  assert.ok(scrollMoves(field, field), "the field itself");
  assert.ok(scrollMoves(node(field), field), "a box inside the field");
  assert.ok(!scrollMoves(sidebar, field), "an unrelated pane");
  const hostEl = node(pane);
  const shadowRoot = node(null, hostEl);
  assert.ok(scrollMoves(pane, node(shadowRoot)), "a pane around a shadow host");
  assert.ok(!scrollMoves(sidebar, null), "no field");
});
