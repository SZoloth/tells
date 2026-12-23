# Check a draft in the galley

The checker page shows a draft on paper. Each tell gets a pencil loop and a numbered note as you type.

## Sub-features

- `galley-notes`: typing a tell adds a note.
- `galley-clean`: removing it clears the notes.

## How to get to it (user POV)

- Right-click selected text on any page and choose "Check with Tells" (needs the extension loaded).
- The same component, `web/galley.js`, runs on szoloth.com/tells.

## Driving it with agent-browser

Preconditions: `extension/dist` built and served on 4398.

- Open it: `agent-browser --init-script .claude/skills/verify-tells/chrome-stub.js open http://127.0.0.1:4398/check.html`
- Type a tell: `agent-browser fill ".g-input" "We delve into it."`, then `agent-browser get text ".g-notes"` shows a note quoting `delve`.
- Keep proof: `agent-browser screenshot "$EV/galley.png"` shows the pencil loop and its note.
- Clear it: `agent-browser fill ".g-input" "Order me the soup."`, then `agent-browser get count ".g-notes li"` prints 0.

## Gotchas

- `chrome-stub.js` replaces the `chrome.*` calls, because agent-browser blocks `chrome-extension://` pages. Text handed over from the right-click menu, saved settings and underlines on Gmail are not covered. Load `extension/dist` unpacked in Chrome to check those.
- Close an earlier `tells-verify` session first. The init script only registers when the browser launches.
