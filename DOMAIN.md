# anti-slop-arena

- **2026-12-22** Built the arena in `arena/`: 15 blind pairs in three sets of five, the X-ray, the Tells lens, a pasted-draft mode and a score to copy. Preview: `node arena/serve.mjs`, then http://127.0.0.1:4397/arena/. Not deployed.
  - Raw drafts are real model replies (`eval/arena-drafts.jsonl`). The edits were written by an AI, and the page says so. If Sam rewrites them himself, change that line.
  - A run is five rounds, not 15, so it stays short. `?set=2` opens the same five for a friend.
  - Unknown until real people play: how hard it is, and whether shape alone separates these pairs.
  - Before a launch: pick the address, then add an `og:image`, which needs an absolute URL.
  - Rule gap found: Tells misses "X isn't in A. It's in B." and "X wasn't A. It was B." across two sentences. Any new rule has to go through `eval/ruleqa.mjs`.
