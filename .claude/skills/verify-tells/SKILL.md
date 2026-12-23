---
name: verify-tells
description: Prove a Tells change works where people use it - the `tells` command, the Chrome extension's checker page and the arena game. Use before calling a change to this repo done, or when asked to verify, run or demo tells.
---

# Verify Tells

Set these at the top of every shell call, because a fresh shell forgets them. Evidence goes in `${TMPDIR:-/tmp}/tells-verify/`. Cleanup never deletes it.

```bash
export EV="${TMPDIR:-/tmp}/tells-verify" AGENT_BROWSER_SESSION=tells-verify; mkdir -p "$EV"
```

## Launch

- **CLI:** nothing to build. Run `node bin/tells.mjs` from the repo root.
- **Extension checker page:** `node build/build_extension.mjs`, then serve `extension/dist`:

  ```bash
  python3 -m http.server 4398 --bind 127.0.0.1 --directory extension/dist & echo $! > "$EV/http.pid"
  ```

  Ready when `curl -fsS http://127.0.0.1:4398/check.html` prints the page and `lsof -tnP -iTCP:4398 -sTCP:LISTEN` prints the pid in `$EV/http.pid`. A different pid means an older server is answering.
- **Arena:** `node arena/serve.mjs 4397`. Ready when it prints its address.

## Doctor

Run this first when anything looks off. It only reads.

```bash
node --version                                    # 22 or later
echo "Order me the soup." | node bin/tells.mjs - && echo ok   # the rules file loads
lsof -nP -iTCP:4398 -sTCP:LISTEN                  # the owner should be the pid you started
```

Port already taken by something you did not start: use another port, and change it in the recipe's URLs too. Never stop someone else's process.

## Drive

Read the matching file in [features/](features/README.md) and run it as written. Use agent-browser (Chrome for Testing) with its own session, never the user's Chrome.

## Evidence

- CLI: the command, its output and its exit code. The exit code is part of the behavior.
- Browser: a screenshot after the action, plus the text that changed, read from the page.
- Go through the real path: type into the field or press the key. Don't call page functions to set state.
- `pnpm test` passing is needed, but it doesn't replace driving the feature.

## Cleanup

```bash
agent-browser close
[ -f "$EV/http.pid" ] && kill "$(cat "$EV/http.pid")"; rm -f "$EV/http.pid"
ls "$EV"                                          # the evidence is still there
```
