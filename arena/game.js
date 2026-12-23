// The game's rules, with no page attached. State is a plain object; every move returns a new one.
import { ROUNDS, SET_SIZE } from "./rounds.js";
import { PATTERNS } from "./patterns.js";

export const SET_COUNT = ROUNDS.length / SET_SIZE;

/** state = { set, index, picks, revealed }; picks[i] is the side the player called raw in round i */
export const newGame = (set = 0) => ({ set, index: 0, picks: [], revealed: false });

export const roundsIn = (set) => ROUNDS.slice(set * SET_SIZE, (set + 1) * SET_SIZE);
export const roundOf = (state) => roundsIn(state.set)[state.index];
export const isDone = (state) => state.index >= SET_SIZE;

export function pick(state, side) {
  if (state.revealed || isDone(state)) return state; // a second press can't change an answer
  return { ...state, picks: [...state.picks, side], revealed: true };
}

export function next(state) {
  if (!state.revealed) return state;
  return { ...state, index: state.index + 1, revealed: false };
}

export const results = (state) => state.picks.map((side, i) => side === roundsIn(state.set)[i].rawSide);

/** The set in ?set=2, counted from 1. Anything else starts at the first set. */
export function setFromQuery(search) {
  const n = Number(new URLSearchParams(search).get("set"));
  return Number.isInteger(n) && n >= 1 && n <= SET_COUNT ? n - 1 : 0;
}

/**
 * What fooled the player most: of the patterns the missed rounds were chosen to show, the one with the
 * most notes across those drafts. `notesFor(round)` returns the notes on its raw draft.
 * Null when nothing was missed.
 */
export function fooledBy(state, notesFor) {
  const missed = roundsIn(state.set).filter((_, i) => results(state)[i] === false);
  if (!missed.length) return null;
  const notes = missed.flatMap(notesFor);
  const count = (pattern) => notes.filter((n) => n.pattern === pattern).length;
  const pattern = missed.map((r) => r.pattern).reduce((best, p) => (count(p) > count(best) ? p : best));
  const round = missed.find((r) => r.pattern === pattern);
  return { pattern, round, note: notesFor(round).filter((n) => n.pattern === pattern).sort((a, b) => b.text.length - a.text.length)[0] };
}

// "Cold email" in the middle of a sentence is "a cold email"; "LinkedIn" and "PR" keep their capitals.
export const withArticle = (kind) => `${/^[AEIO]/.test(kind) ? "an" : "a"} ${/^(LinkedIn|PR)/.test(kind) ? kind : kind.toLowerCase()}`;

/** Text for a post. It names the pattern but never quotes a draft, so it spoils nothing. */
export function shareText(state, fooled, url) {
  const marks = results(state);
  const caught = marks.filter(Boolean).length;
  return [
    `I caught ${caught} of ${SET_SIZE} unedited AI drafts.`,
    marks.map((ok) => (ok ? "🟩" : "⬛")).join(""),
    fooled ? `Fooled by ${PATTERNS[fooled.pattern].plural} in ${withArticle(fooled.round.kind)}.` : "Nothing got past me.",
    ...(url ? ["", `Same five drafts: ${url}`] : []),
  ].join("\n");
}

/** A link to this set, or null on a local preview, where a link would open nothing for anyone else. */
export function shareUrl(state, { hostname, origin, pathname }) {
  if (["localhost", "127.0.0.1", "[::1]", ""].includes(hostname)) return null;
  return `${origin}${pathname}?set=${state.set + 1}`;
}
