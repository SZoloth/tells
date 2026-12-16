# The primitives contract

A primitive is a shared tool that agents call. This contract starts small and grows from what breaks. A rule blocks only after we've seen the failure it prevents. Every other rule is a trial rule: `primcheck` warns about it but still lets the tool ship.

The main user of these tools is an agent. Agents pay for every token they read, retry on every unclear error, and can't see a help page that went to the wrong stream.

## Rules that block

Each of these is here because something real went wrong without it.

1. **Exit codes mean one thing each.** (`clean`, `findings`)
   - 0: ran, found nothing. Help and guide output exit 0 too.
   - 1: ran, found problems (a checker) or the answer is "no".
   - 2: called wrong (bad flag, missing argument).
   - 3: a service or model it depends on failed.

   *Why:* on Dec 14, a scheduled job saved its work, then exited 1 because a calibration check missed. An audit read that exit 1 as a crash and proposed moving a working job to the cloud. A caller can only act on an exit code that means one thing.
2. **Wrong calls exit 2 and say how to fix them.** (`bad_usage`) stderr names the right flag, `--help` or a usage line.

   *Why:* in the week of Dec 8 to 15, wrong calls were 4.6% of all failed tool calls in our agents' tool-call log (`lead report tools`). When `beacon read-source --timeout 60` answered "timeout must be between 0 and 15 seconds" with exit 2, the agent fixed the call on its next try.
3. **A score holds its floor on a named, pinned test set.** (`eval`) A tool that makes judgments keeps an eval set (`data`) with its fingerprint (`data_sha256`) and a floor. Dropping below the floor fails. When the set changes, primcheck warns until someone re-measures.

   *Why:* an old detection score for `tells` came from a test set that mixed genre and era, so nobody could say what the number measured. We retired the claim on Dec 14.

## Trial rules (warn only)

These look useful, but no failure has earned them yet. `primcheck` reports a miss as `warn` with "trial rule:" in front. Run `primcheck --strict` to make them block for your own tool. `startup` is the exception: it always warns, without the prefix.

| Rule | Check | What would promote it |
| --- | --- | --- |
| `--help` prints to stdout and exits 0 | `help` | An agent missing help text because it went to stderr. |
| `--json` output parses | `json` | A caller breaking on output it had to scrape. |
| Default output stays under a token budget | `tokens` | A tool's output crowding out an agent's context in real sessions. |
| `TOOL guide` prints a short agent guide without the network or reading or writing state (a reviewer checks that part); an installed `SKILL.md` is only a pointer to it, at most 15 non-empty lines and 200 tokens | `guide` | Agents misusing a tool whose guide had drifted from the code. |
| A wrong call's stderr also names `--help` or `usage` | `bad_usage:hint` | An agent retrying a wrong call because the error didn't point to the usage text. |
| Failure edges end cleanly: reader closes stdout (SIGPIPE), stdin closed or `/dev/null`, invalid UTF-8 on stdin, run finishes inside a deadline, stdout under a byte ceiling | `chaos:sigpipe`, `chaos:closed_stdin`, `chaos:invalid_utf8`, `chaos:deadline`, `chaos:ceiling` | A scheduled job or agent pipeline hanging or dumping a traceback on one of these edges. |
| Startup stays fast | `startup` | Always a warning: this Mac's load swings too much for timing to block. |

The chaos probes run with no setup: with no `chaos` key, they borrow the first `clean`, `findings`, `tokens` or `json` case. A tool with none of those skips them. Each probe is one run with its own deadline (default 5000 ms, since a quiet Mac already takes 1 to 2 s on beacon and decide), so a tool adds about as much time as five ordinary runs. A probe fails on a traceback or panic on stderr (`Traceback`, `panicked at`; also `BrokenPipeError` or `EPIPE` for SIGPIPE) or on an exit code outside the allowed set: 0, 1 or 2 (SIGPIPE also allows 141 or death by the signal). The SIGPIPE probe closes the read end after the first chunk, so it only catches a tool that is still writing then; a tool that finishes writing first passes without proving it handles a closed pipe.

## Before a tool goes public

These apply only when a tool gets a public copy. A reviewer checks them.

- **No personal assumptions.** Paths, accounts, key names and voice rules come from config, not code.
- **One command to export.** One command brings the public copy level with the source.
- **Library first.** If a tool has more than one front end (CLI, extension, MCP server), the logic lives in one shared library.

## How the rules change

Rules come from evidence. Look at the tool-call log (`lead report tools`) about once a month, and also whenever one kind of failure shows up in two or more tools.

- **Add** a trial rule for a failure that keeps repeating.
- **Promote** a trial rule to blocking once it would have prevented a real failure. Write down which failure, as the rules above do.
- **Drop** a trial rule that hasn't earned its place after a few months.

Record every change below.

### Changes

- Dec 15, 2026: added trial rules for failure edges (`chaos`: SIGPIPE, closed stdin, invalid UTF-8, deadline, stdout ceiling) and for a wrong call's stderr naming `--help` or `usage` (`bad_usage:hint`). They warn until a failure earns them.
- Dec 15, 2026: Sam asked for rules that emerge from what works rather than starting strict. Only exit codes, wrong calls and pinned evals now block. Help, `--json`, token budgets and guides became trial rules. The three review-only rules now apply only before a tool goes public.

## How a repo opts in

Add `.primitive.json` at the repo root. Each check is optional; leave one out and `primcheck` reports it as skipped. The exception is `chaos`: with no `chaos` key, its probes still run on a borrowed case, as described above. A starter spec for a tool that makes no judgments, so it needs no `eval`. `{}` means "use the defaults". `help` is a trial rule, so a miss only warns:

```json
{
  "name": "mytool",
  "cmd": ["node", "bin/mytool.mjs"],
  "checks": {
    "bad_usage": {},
    "clean": {"stdin": "plain words"},
    "findings": {"stdin": "text with a problem"},
    "help": {}
  }
}
```

`cmd` is the command to run, as a list, from the repo root. `clean` and `findings` give it input that should exit 0 and exit 1. `eval` adds `cmd`, `metric` (a regex with one group), `min`, `data` and `data_sha256`. `chaos` takes `args`, `stdin`, `timeout_ms` (default 5000) and `max_stdout_bytes` (default 65536), and `args` defaults to a borrowed case as above. `tokens`, `json`, `guide` and `startup` take a `budget`, `args`, a `budget` and `skill`, and `warn_over_ms`.

Run `primcheck <repo>` (or `primcheck` inside the repo). It exits 0 when no blocking rule fails, 1 when one does, and 2 when the spec itself is wrong. A spec is parsed once, when it loads. A check declared as an empty list, a field of the wrong type, a key the check doesn't take, or no checks at all is exit 2 with the field named, never a pass. Asking for a check with `--only` that the spec doesn't declare is exit 2 too.
