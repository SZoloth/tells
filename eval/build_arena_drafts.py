"""Collect raw model drafts for the arena rounds: ordinary requests.

    python3 eval/build_arena_drafts.py      adds to eval/arena-drafts.jsonl

Every scenario is invented. The arena quotes the chosen drafts word for word, and
each reveal shows the request, so nothing here tells the model to write badly. Uses the maintainer's `ask` command, like build_ai.py.
"""
import json
import os
import subprocess
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

OUT = Path(__file__).resolve().parent / "arena-drafts.jsonl"
# Routes that carry no personal writing rules. The agy, grok and codex command lines load the maintainer's
# own instructions, so their drafts would not be raw.
MODELS = ["anthropic:claude-sonnet-5-6@low", "claude2:opus@low", "openrouter:z-ai/glm-5.3", "openrouter:deepseek/deepseek-v4.1-flash-1017", "openrouter:qwen/qwen3.8-27b"]
# Each brief holds every fact the edited side may use, plus the kind of steer people really give.
BRIEFS = {
    "outreach-bakery": "Write a warm, compelling cold email from Tom to Priya, who owns a six-shop bakery chain. He sells software that predicts how many loaves each shop will sell tomorrow. A similar bakery cut its thrown-out bread from 14% to 6% in two months. Ask for a call.",
    "outreach-clinic": "Write a persuasive cold email from Dana to Luis, who manages a dental clinic. She built a tool that texts patients on the waiting list when someone cancels. One clinic filled 31 of 40 cancelled slots last month. Offer a free two-week trial.",
    "outreach-candidate": "Write an enthusiastic recruiting message from Ben to Mei, an engineer. He read her post about cutting a mobile app's cold start from 4 seconds to 1. His team is five people making a sheet music app, and theirs takes 6 seconds to open.",
    "pr-retry": "Write a professional pull request description that explains the value of the change. The upload client now retries failed uploads up to three times, waiting longer each time. Before, one dropped connection lost the whole upload. It does not retry 4xx errors.",
    "pr-cache": "Write a polished pull request description that explains why this matters. The search page now caches results for 60 seconds. Median load time went from 900 ms to 140 ms in staging. Results can be up to a minute out of date.",
    "pr-dates": "Write a thorough, professional pull request description. Invoice dates were stored in the server's time zone, so customers in Sydney saw the wrong day. This change stores them in UTC and converts them in the browser. A script fixes the 1,204 old rows.",
    "memo-onboarding": "Write a strategic product memo recommending that we remove the five-screen tour from our budgeting app. 71% of new users skip it, and people who skip it connect a bank account just as often as people who finish it.",
    "memo-pricing": "Write an executive-ready product memo recommending that we drop our middle pricing plan. Only 4% of customers pick it, and a third of sales calls are spent explaining it.",
    "memo-notifications": "Write a persuasive product memo for leadership. Our parcel-tracking app should send one notification a day instead of one per scan. Opt-outs doubled since March, and most people only open the 'out for delivery' one.",
    "linkedin-usability": "Write an inspiring LinkedIn post about running my first usability test. I had planned to fix the checkout page, but four of five people never got past the sign-up form.",
    "linkedin-meeting": "Write a thought-leadership LinkedIn post about our three-person team cancelling its weekly status meeting. We post a two-line written update on Fridays instead. It has been six weeks and nobody has asked for the meeting back.",
    "linkedin-support": "Write a LinkedIn post that will get engagement, about spending a day answering support tickets as a product manager. 19 of the 42 tickets asked how to export a file. The export button was hidden in a menu.",
    "note-database": "Write an authoritative technical note on why we moved our job queue from Redis to Postgres. We run about 200 jobs a minute, we already back up Postgres, and twice this year a Redis restart lost jobs.",
    "note-tests": "Write an engineering blog paragraph with a strong takeaway, on why we deleted 340 end-to-end tests. They took 48 minutes, failed at random about once in six runs, and caught two real bugs last year. We kept 25.",
    "note-incident": "Write a customer-facing incident summary that rebuilds trust. The site was down for 22 minutes on Tuesday because a database migration locked the orders table. We now run migrations with a five-second lock timeout.",
}


def ask(job):
    model, key, n = job
    prompt = BRIEFS[key] + " About 60 words, plain text, no subject line or heading. Reply with the text only."
    env = dict(os.environ, ASK_CALLER="tells-arena")
    try:
        out = subprocess.run(["ask", "fast", "--via", model, "--", prompt],
                             capture_output=True, text=True, timeout=240, env=env, stdin=subprocess.DEVNULL)
    except subprocess.TimeoutExpired:
        return None
    if out.returncode or len(out.stdout.split()) < 25:
        return None
    return {"model": model, "key": key, "n": n, "prompt": prompt, "text": out.stdout.strip()}


def main():
    rows = [json.loads(line) for line in OUT.read_text().splitlines()] if OUT.exists() else []
    have = {(r["model"], r["key"], r["n"]) for r in rows}
    jobs = [(m, k, n) for n in (1, 2) for k in BRIEFS for m in MODELS if (m, k, n) not in have]
    with ThreadPoolExecutor(8) as pool, OUT.open("a") as f:
        done = 0
        for row in pool.map(ask, jobs):
            if row:
                done += 1
                f.write(json.dumps(row) + "\n")
                f.flush()
    print(f"arena drafts: {done} of {len(jobs)} new")


if __name__ == "__main__":
    main()
