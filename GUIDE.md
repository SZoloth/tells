# tells: agent guide

`tells` finds phrases and sentence shapes that make prose read machine-made, and says what to write instead. Use it to edit drafts before someone reads them.

```sh
node bin/tells.mjs draft.md            # or: tells draft.md, where installed
node bin/tells.mjs - < draft.txt       # read stdin
node bin/tells.mjs draft.md --hints    # add the weaker rules
node bin/tells.mjs draft.md --json
```

Each finding is one line: `line:col rule "matched words" advice`. The last line is `N tells in M words`; past 500 findings it lists the first 500 and says `500 of N tells shown`.

`--json` prints `{"matches":[{line,col,start,end,id,text,note,fix?}],"total":N,"truncated":bool,"words":N,"perHundredWords":N}` (`total` and the rate count every tell, even when `matches` is cut at 500), plus `tier` with `--hints`. `start`, `end` and `col` count UTF-16 units.

Exit 0: nothing found. Exit 1: tells found. Exit 2: wrong call.

How to read the results:
- A finding is a candidate. Judge each one in context and keep it if the sentence is right as written.
- A clean result proves nothing: held-out samples had at least one tell in 44% of machine messages and 6% of human ones.
- Don't use it to say who wrote a text, or to hide or reject messages.
- Rewrite the sentence; swapping one flagged word for a synonym usually keeps the shape.

From code: `import { compile, scan } from "./src/tells.js"`, then `scan(compile(rules), text)` with `rules/tells.json`. It runs offline.
