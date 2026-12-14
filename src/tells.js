// Tells: find phrases and sentence shapes that make prose read machine-made.
// One dependency-free module for the browser, Node and Margin.
//
//   import { compile, scan } from "./tells.js";
//   const engine = compile(rulesJson);          // rules/tells.json
//   const result = scan(engine, text);          // { matches, total, truncated, words, perHundredWords }
//
// A match is a candidate for the reader to judge. It is not proof that a model wrote the text.

const DEFAULT_TIERS = ["flag"];

/** Compile the rule file once. Rules that fail to compile in JavaScript are skipped and listed. */
export function compile(doc) {
  const compiled = [];
  const skipped = [];
  for (const rule of doc.rules) {
    try {
      const flags = Array.from(new Set((rule.flags || "gi").replace(/[^gimsuy]/g, "") + "g")).join("");
      compiled.push({ rule, regex: new RegExp(rule.pattern, flags) });
    } catch (error) {
      skipped.push({ id: rule.id, error: String(error.message || error) });
    }
  }
  return { compiled, skipped, version: doc.version };
}

/** Blank out text a writer is quoting (blockquotes, code), keeping offsets stable. */
export function maskQuoted(text) {
  const blank = (s) => s.replace(/[^\n]/g, " ");
  return text
    .replace(/```[\s\S]*?```/g, blank)
    .replace(/`[^`\n]+`/g, blank)
    .replace(/^[ \t]*>.*$/gm, blank);
}

export function countWords(text) {
  const m = text.match(/[\p{L}\p{N}'’-]+/gu);
  return m ? m.length : 0;
}

const TIER_ORDER = ["flag", "hint"];
const tierRank = (hit) => {
  const i = TIER_ORDER.indexOf(hit.rule.tier || "flag");
  return i < 0 ? TIER_ORDER.length : i;
};

// Where two spans share any character. Touching spans do not overlap.
function overlaps(spans, start, end) {
  let lo = 0;
  let hi = spans.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (spans[mid].end <= start) lo = mid + 1;
    else hi = mid;
  }
  return lo < spans.length && spans[lo].start < end;
}

/**
 * Scan text. Options:
 *   tiers: which rule tiers to report (default ["flag"]; add "hint" for weaker rules)
 *   limit: maximum matches listed, a whole number from 0 up (default 500); a cut keeps flags before hints. Only the list is capped: `total` and
 *          `perHundredWords` count every match, and `truncated` is true when the list was cut.
 *   overlap: keep every rule's match even where spans overlap (used by rule QA)
 *
 * Returns { matches, total, truncated, words, perHundredWords }.
 */
export function scan(engine, text, { tiers = DEFAULT_TIERS, limit = 500, overlap = false } = {}) {
  if (!Number.isInteger(limit) || limit < 0) throw new RangeError(`limit must be a whole number from 0 up, got ${limit}`);
  const source = maskQuoted(text);
  const raw = [];
  for (const { rule, regex } of engine.compiled) {
    if (!tiers.includes(rule.tier || "flag")) continue;
    regex.lastIndex = 0;
    let m;
    while ((m = regex.exec(source)) !== null) {
      if (m[0].length === 0) {
        regex.lastIndex++;
        continue;
      }
      const lead = m[0].length - m[0].trimStart().length;
      const start = m.index + lead;
      const end = m.index + m[0].trimEnd().length;
      if (end > start) raw.push({ start, end, rule });
    }
  }
  // When rules overlap, keep the longer match, then a rule that offers a fix, then the earlier rule.
  raw.sort((a, b) => a.start - b.start || b.end - b.start - (a.end - a.start) || !!b.rule.fix - !!a.rule.fix);
  let kept = raw;
  if (!overlap) {
    // One mark per span, settled a tier at a time. A weaker rule never displaces a stronger one,
    // so asking for hints only adds marks and every flag match stays.
    kept = [];
    for (const r of [...new Set(raw.map(tierRank))].sort((a, b) => a - b)) {
      const mine = [];
      let lastEnd = -1;
      for (const hit of raw) {
        if (tierRank(hit) !== r || hit.start < lastEnd || overlaps(kept, hit.start, hit.end)) continue;
        mine.push(hit);
        lastEnd = hit.end;
      }
      kept = kept.concat(mine).sort((a, b) => a.start - b.start);
    }
  }
  // A cut keeps the strongest tier first, so asking for hints never costs a flag its place in the list.
  const listed = kept.length > limit
    ? kept.map((hit, i) => ({ hit, i, rank: tierRank(hit) })).sort((a, b) => a.rank - b.rank || a.i - b.i).slice(0, limit).sort((a, b) => a.i - b.i).map((x) => x.hit)
    : kept;
  const matches = listed.map((hit) => ({
    start: hit.start,
    end: hit.end,
    text: text.slice(hit.start, hit.end),
    id: hit.rule.id,
    category: hit.rule.category,
    note: hit.rule.note,
    fix: hit.rule.fix || null,
    tier: hit.rule.tier || "flag",
  }));
  const words = countWords(text);
  return {
    matches,
    total: kept.length,
    truncated: kept.length > matches.length,
    words,
    perHundredWords: words ? Math.round((kept.length / words) * 1000) / 10 : 0,
  };
}
