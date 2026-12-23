# Tells: working in this repo

Tells is a dependency-free scanner (`src/tells.js` plus `rules/tells.json`) with three front ends: the CLI in `bin/`, the Chrome extension in `extension/` and the galley component in `web/`.

## Build and test

There is nothing to install and no build step for the scanner, the CLI or the web pieces. Use Node 22 or later and pnpm.

```sh
pnpm test                            # every test; run it before you call a change done
node --test test/cli.test.mjs        # one file
node build/build_extension.mjs       # writes extension/dist and the release zip (both git-ignored)
primcheck .                          # the primitives contract, where installed
```

`primcheck` fails its two `eval` checks in a fresh clone or worktree. Those need the private corpora in `eval/corpus/`, which stay on the maintainer's machine.

To see a change working where people use it, follow `.claude/skills/verify-tells/SKILL.md`.

## Rules for changes

- Keep judging in `src/tells.js`. Front ends call `scan` and show what it returns.
- `rules/tells.json` is generated. Change its sources in `build/build_rules.py`, then follow "Keeping it current" in the README. That needs the private corpora: `build_rules.py` alone drops every rule's tier, so never commit its output without the `ruleqa.mjs` pass.
- Add no runtime dependencies, network calls or analytics. The README promises that text never leaves the device.
- Exit codes follow `CONTRACT.md`: 0 found nothing, 1 found tells, 2 called wrong.
- Never commit anything from `eval/corpus/`. It holds private mail.
- A page on szoloth.com is published from another repo (`app-pages`). Nothing here deploys.
