// The Tells lens: what the scanner matched in a text, joined with what an editor marked by hand.
import { scan } from "../src/tells.js";
import { PATTERNS, patternOf } from "./patterns.js";

/**
 * Notes on a text, in reading order and never overlapping:
 *   { start, end, text, pattern, why, instead, caught, weak }
 * caught  true when a Tells rule saw the same pattern, "part" when a rule matched here for another
 *         reason, false when only the editor saw it
 * weak    only the scanner's weaker "hint" rules matched, and no editor backed them up
 */
export function annotate(engine, text, marks = []) {
  const { matches } = scan(engine, text, { tiers: ["flag", "hint"], limit: Number.MAX_SAFE_INTEGER });
  const byHand = marks.map((mark) => {
    const start = text.indexOf(mark.text);
    if (start < 0) throw new Error(`mark not found in the text: ${mark.text}`);
    return { ...mark, start, end: start + mark.text.length, caught: false, weak: false };
  });
  const byRule = [];
  for (const m of matches) {
    const mark = byHand.find((h) => m.start < h.end && h.start < m.end);
    if (mark) {
      if (patternOf(m.category) === mark.pattern) mark.caught = true;
      else mark.caught ||= "part";
      continue;
    }
    const pattern = patternOf(m.category) ?? "stock";
    const { why, instead } = PATTERNS[pattern];
    byRule.push({
      start: m.start, end: m.end, text: m.text, pattern, why,
      instead: m.fix ? sentence(m.fix) : instead,
      caught: true, weak: m.tier !== "flag",
    });
  }
  return [...byHand, ...byRule].sort((a, b) => a.start - b.start);
}

const sentence = (s) => s.charAt(0).toUpperCase() + s.slice(1) + (/[.!?]$/.test(s) ? "" : ".");

const sentenceSegmenter = new Intl.Segmenter("en", { granularity: "sentence" });

/**
 * Cut a text into the pieces the page draws: paragraphs of { text, space, note, sentence }.
 * `note` is an index into `notes` or -1. Joining a paragraph's pieces gives back its text, trimmed.
 */
export function pieces(text, notes = []) {
  const out = [];
  let sentenceIndex = 0;
  let at = 0;
  let ahead = 0; // the first note that ends past the cut; notes are in order, so it only moves forward
  for (const block of text.split(/(\n\s*\n)/)) {
    const body = block.trim();
    const base = at + block.indexOf(body);
    at += block.length;
    if (!body) continue;
    const paragraph = [];
    for (const { segment, index } of sentenceSegmenter.segment(body)) {
      for (const run of segment.matchAll(/\s+|\S+/g)) {
        // A note can start inside a word ("1—seriously"), so cut there too.
        let from = base + index + run.index;
        const stop = from + run[0].length;
        while (from < stop) {
          while (ahead < notes.length && notes[ahead].end <= from) ahead++;
          const inside = ahead < notes.length && notes[ahead].start <= from;
          const note = inside ? ahead : -1;
          const to = Math.min(stop, inside ? notes[ahead].end : notes[ahead]?.start ?? stop);
          paragraph.push({ text: text.slice(from, to), space: !run[0].trim(), note, sentence: sentenceIndex });
          from = to;
        }
      }
      if (segment.trim()) sentenceIndex++;
    }
    out.push(paragraph);
  }
  return out;
}
