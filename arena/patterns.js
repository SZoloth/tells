// Plain-English names for what Tells finds. Its rules carry editors' shorthand ("participle tail"); a
// player needs to know what the shape is, why it reads as machine-made and what to do instead.

export const PATTERNS = {
  contrast: {
    name: "False contrast",
    plural: "false contrasts",
    why: "It denies something nobody said, then swoops in with the answer.",
    instead: "Say the second half on its own.",
  },
  tail: {
    name: "Tacked-on significance",
    plural: "tacked-on significance",
    why: "The fact was finished. This tells you how to feel about it.",
    instead: "End the sentence at the fact, or give the evidence.",
  },
  drama: {
    name: "Fake drama",
    plural: "fake drama",
    why: "The rhythm promises a payoff the words don’t have.",
    instead: "Join it to the sentence before, or cut it.",
  },
  nouns: {
    name: "Noun stack",
    plural: "noun stacks",
    why: "Abstract nouns pile up and nobody does anything.",
    instead: "Name who does what.",
  },
  stock: {
    name: "Stock phrase",
    plural: "stock phrases",
    why: "It would fit a thousand other messages unchanged.",
    instead: "Cut it, or say the specific thing.",
  },
  stiff: {
    name: "Stiff wording",
    plural: "stiff wording",
    why: "Nobody would say it this way out loud.",
    instead: "Say it the way you’d tell a colleague.",
  },
  outline: {
    name: "Outline showing",
    plural: "outlines showing through",
    why: "A heading or a bold label is standing in for a sentence.",
    instead: "Name the content plainly, or write the sentence.",
  },
  three: {
    name: "Rule of three",
    plural: "lists of three",
    why: "Models often pad or trim a list until it has three items.",
    instead: "Keep the items that matter.",
  },
  inflated: {
    name: "Inflated claim",
    plural: "inflated claims",
    why: "It sounds sure and gives you nothing to check.",
    instead: "Give the number or the source, or say less.",
  },
  invented: {
    name: "Made-up detail",
    plural: "made-up details",
    why: "It wasn’t in the request. The model filled a gap.",
    instead: "Leave it out, or go and find out.",
  },
};

// Every rule category in rules/tells.json belongs to one pattern. A test fails when a new one is missing.
const CATEGORIES = {
  contrast: ["negation-first", "paired-contrast", "reversal"],
  tail: ["significance", "participle", "conclusion-tag", "self-grading", "retroactive"],
  drama: ["staging", "aphorism", "em-dash", "rhetorical-q", "subjectless", "announce", "deferred-noun", "obituary", "candour", "rtfm", "throat-clearing", "humility"],
  nouns: ["agency"],
  stiff: ["spec-ese", "juridical", "verification", "privative", "copula", "hyphenation", "locator", "diff-anchored"],
  outline: ["header", "list-shape"],
  stock: ["slop", "chatbot", "filler", "kill-word", "stock-phrase", "transition", "filler-intensifier", "margin-ai-slop", "margin-kill-word", "opener", "closer", "dev-cliche", "concession"],
  three: ["triad"],
  inflated: ["vague-attribution", "gap-fill", "editorializing", "time-inflation", "false-range", "flat-certainty", "exhaustive", "totalizing"],
};

const PATTERN_OF = Object.fromEntries(Object.entries(CATEGORIES).flatMap(([id, list]) => list.map((category) => [category, id])));

/** The pattern id for a rule category, or undefined when the category is unknown. */
export const patternOf = (category) => PATTERN_OF[category];
