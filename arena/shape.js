// The shape of a draft: what is left when you can't read the words.

const COLUMN = 60; // characters per line when measuring empty space

const sentenceSegmenter = new Intl.Segmenter("en", { granularity: "sentence" });
const WORD = /[\p{L}\p{N}][\p{L}\p{N}'’%.,:-]*/gu;
const wordCount = (text) => (text.match(WORD) || []).length;

/** Paragraphs, each a list of sentence lengths in words. */
export function sentenceLengths(text) {
  return text
    .split(/\n\s*\n/)
    .map((block) => [...sentenceSegmenter.segment(block)].map((s) => wordCount(s.segment)).filter(Boolean))
    .filter((lengths) => lengths.length);
}

/** Share of a 60-character column left blank by short lines and gaps between paragraphs. */
export function emptySpace(text) {
  const lines = [];
  for (const line of text.trim().split("\n")) {
    let used = 0;
    for (const word of line.split(/\s+/).filter(Boolean)) {
      const next = used ? used + 1 + word.length : word.length;
      if (used && next > COLUMN) {
        lines.push(used);
        used = word.length;
      } else used = next;
    }
    lines.push(used);
  }
  if (lines.length < 2) return 0; // one line has no shape to measure
  const filled = lines.reduce((sum, used) => sum + Math.min(used, COLUMN), 0);
  return 1 - filled / (lines.length * COLUMN);
}

export function shapeOf(text) {
  const paragraphs = sentenceLengths(text);
  const lengths = paragraphs.flat();
  return {
    paragraphs,
    sentences: lengths.length,
    shortest: lengths.length ? Math.min(...lengths) : 0,
    longest: lengths.length ? Math.max(...lengths) : 0,
    empty: emptySpace(text),
  };
}
