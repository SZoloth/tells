# Play the arena

The arena shows two drafts of one message. The player picks the raw AI draft, sees what gives it away, and gets a score to copy after five rounds. A second mode checks a pasted draft.

## Sub-features

- `arena-pick`: a click or key picks a draft and shows which one was raw.
- `arena-xray`: X turns every word into a bar, before or after the pick.
- `arena-lens`: T marks the tells, only after the pick.
- `arena-score`: five rounds end on a score with a result to copy.
- `arena-paste`: "Your draft" checks text as it is typed.

## How to get to it (user POV)

- Open `/arena/`. `?set=2` or `?set=3` opens another five rounds.
- From the score, "Next five" and "Check your own draft".

## Driving it with agent-browser

Preconditions: `node arena/serve.mjs 4397` is running and prints its address. If the port is taken, check who owns it, then pass another port.

- Run every path at once: `node --test test/arena-browser.test.mjs` plays a set by keys, checks the X-ray, clicks, pastes and measures a phone width. It starts its own server and browser.
- Open it: `agent-browser open http://127.0.0.1:4397/arena/`
- Use the X-ray: `agent-browser press x`, then `agent-browser screenshot "$EV/arena-xray.png"` shows bars and "Words per sentence".
- Pick: `agent-browser press a`, then `agent-browser get text "[data-title]"` prints "Caught it" or "It fooled you".
- Move on: `agent-browser press Enter`. After five rounds, `agent-browser get text ".score h1"` prints the score.
- Look at both sizes: `agent-browser set viewport 1440 900`, then `390 844`, with a screenshot of each.

## Gotchas

- The lens stays locked until a pick, so `t` doing nothing before that is correct.
- A local preview copies a result with no link, because nobody else could open it.
- "Copy result" needs clipboard permission. When the browser refuses, the button says so and the text stays on the page to select.
