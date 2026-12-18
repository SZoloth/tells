"""Paired sample for comparing two machine-corpus source models on the same prompts.

    python3 eval/build_pair.py openai:gpt-6-luna@low openai:gpt-6.3-astra@low

Sends the 24 prompts that build_ai.py uses (8 tasks x 3 variants) to each model through
`ask --json`, and writes eval/corpus/pair.jsonl (git-ignored) with the text, latency and
cost of each reply. Rows already present are kept, so a rerun only fills gaps.
Then run: node eval/compare_source.mjs
"""
import json
import os
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_ai import TASKS  # noqa: E402

OUT = Path(__file__).resolve().parent / "corpus" / "pair.jsonl"


def ask(args):
    model, ti, n = args
    prompt = TASKS[ti] + f" (Variant {n}.) Reply with the text only."
    env = dict(os.environ, ASK_CALLER="tells-eval")
    try:
        out = subprocess.run(["ask", "fast", "--via", model, "--json", prompt],
                             capture_output=True, text=True, timeout=300, env=env)
        res = json.loads(out.stdout)
    except subprocess.TimeoutExpired:
        res = {"answer": None, "error": "timed out after 300s"}
    except json.JSONDecodeError:
        res = {"answer": None, "error": out.stderr.strip()[-300:]}
    text = (res.get("answer") or "").strip()
    tokens = res.get("tokens") or {}
    return {"model": model, "task": ti, "n": n, "text": text, "ok": len(text.split()) > 30,
            "secs": res.get("secs"), "cost_usd": res.get("cost_usd"), "tokens": tokens,
            "served_model": res.get("served_model"), "error": res.get("error")}


def main():
    models = sys.argv[1:]
    if len(models) != 2:
        sys.exit(__doc__)
    OUT.parent.mkdir(exist_ok=True)
    old = [json.loads(l) for l in OUT.read_text().splitlines()] if OUT.exists() else []
    old = [r for r in old if r.get("ok")]
    have = {(r["model"], r["task"], r["n"]) for r in old}
    jobs = [(m, t, n) for m in models for t in range(len(TASKS)) for n in (1, 2, 3) if (m, t, n) not in have]
    with ThreadPoolExecutor(4) as pool:
        new = list(pool.map(ask, jobs))
    # compare_source.mjs reads the first model in the file as the current one.
    rows = sorted(old + new, key=lambda r: (models.index(r["model"]) if r["model"] in models else len(models)))
    OUT.write_text("".join(json.dumps(r) + "\n" for r in rows))
    for m in models:
        got = [r for r in rows if r["model"] == m]
        print(f"{m}: {sum(r['ok'] for r in got)} usable of {len(TASKS) * 3}")
    for r in new:
        if not r["ok"]:
            print(f"  failed {r['model']} task {r['task']} variant {r['n']}: {r['error']}", file=sys.stderr)


if __name__ == "__main__":
    main()
