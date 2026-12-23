# Scan from the command line

`tells` reads a file or stdin, prints one line per tell with its position and advice, and exits with a code a script can gate on.

## Sub-features

- `cli-findings`: tells are listed and the command exits 1.
- `cli-clean`: clean text exits 0.
- `cli-wrong-call`: a bad flag exits 2 and names the usage.
- `cli-json`: `--json` output parses.

## How to get to it (user POV)

- `node bin/tells.mjs FILE`, or `tells FILE` where it is installed.
- Text piped to `node bin/tells.mjs -`.

## Driving it with the shell

Preconditions: none.

- Find tells: `echo "We delve into it." | node bin/tells.mjs - | tee "$EV/cli.txt"; echo "${pipestatus[2]:-${PIPESTATUS[1]}}"` lists `delve` and prints 1.
- Pass clean text: `echo "Running late. Order me the soup." | node bin/tells.mjs -; echo $?` prints 0 last.
- Call it wrong: `node bin/tells.mjs --nope; echo $?` prints a usage line and 2.
- Read JSON: `echo "We delve into it." | node bin/tells.mjs - --json | python3 -m json.tool` prints a `matches` list.

## Gotchas

- A pipe hides the exit code. Read `pipestatus` (zsh) or `PIPESTATUS` (bash), as the first recipe does.
- Weaker rules stay silent without `--hints`, so "no tells" can be correct for text that looks machine-made.
