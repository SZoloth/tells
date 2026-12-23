# Experiments

## 2026-12-23: Claude Sonnet 5.6 in place of Sonnet 5.5

**Question:** should `build_ai.py` sample `claude-sonnet-5-6` instead of `claude-sonnet-5-5`?

**Answer: RECALIBRATE.** Sonnet 5.6 follows the prompts as well as 5.5 and is faster and cheaper per item. But the rules flag far fewer of its samples, so swapping it in without resetting the rule tiers would leave them tuned to the older model. Nothing in `build_ai.py`, `ruleqa.mjs` or `rules/tells.json` has changed.

`node eval/compare_models.mjs claude-sonnet-5-5 claude-sonnet-5-6` sent 20 of `build_ai.py`'s 24 prompts to each model three times (60 runs each, no errors, and the CLI confirmed the served model every time). The repo has no logged inputs beyond those prompts.

| | Sonnet 5.5 | Sonnet 5.6 | Difference, 95% interval |
| --- | --- | --- | --- |
| Followed the prompt | 60 of 60 (94.0% to 100%) | 60 of 60 (94.0% to 100%) | none seen |
| Flagged by at least one rule | 18 of 60 (30.0%) | 7 of 60 (11.7%) | -18.3 points (-30.0 to -6.7) |
| Latency, p50 / p95 | 3.5 s / 6.5 s | 2.3 s / 4.2 s | p50 ratio 0.66 (0.55 to 0.72) |
| Cost per 1,000 items | $3.77 | $3.06 | ratio 0.81 (0.74 to 0.90) |

Both models cost $2 / $10 per million tokens, so the saving comes only from shorter replies (294 output tokens against 365).

### What this doesn't show

- "Followed the prompt" means checks a program can make: long enough to keep, no preamble or closing comment, the right topic, the right number of paragraphs. Both models hit the ceiling, so it can't rank them.
- One check was wrong at first. It wanted the word "logistics" and failed four emails (one from 5.5, three from 5.6) that pitched freight or shipping software. We widened it after reading them and re-scored the same runs. The verdict was RECALIBRATE before and after.
- Calls went through the `claude` CLI, because the cloud session had no API key. `build_ai.py` uses the API route. Some emails mentioned the holidays, so the CLI seems to tell the model the date. Cost leaves out the CLI's own prompt.
- The corpus samples what people's models write, so a lower flag rate is a fact about Sonnet 5.6 and no reason to prefer it as a sample.

### Before swapping

1. Change the model in `MODELS` in `build_ai.py` and add its label to `MODEL_NAMES` in `ruleqa.mjs`, which calls no model itself.
2. Decide what to do with the old rows. `build_ai.py` keeps every row already in `ai.jsonl`, so changing `MODELS` alone leaves the 24 Sonnet 5.5 samples in and makes Sonnet two fifths of the corpus.
3. Run `build_ai.py`, `ruleqa.mjs` and `score.mjs` where the human corpus is. Expect recall to fall from 43.8%, and check which rules change tier before publishing.

## 2026-12-14: a learned second stage for recall

**Question:** can a cheap model catch much more machine prose than the rules, while flagging no more than 6.4% of human prose?

**Answer:** on the original split, TF-IDF alone reached 100% recall at 6.0% false flags. The other models alone (7.0%) and every rules-plus-model pair (7.3% to 12.0%) went slightly over the limit on the test half. No model met it on the outside human samples, so we didn't build a `--deep` option.

### On the eval corpus

Same split as `score.mjs`: train on even rows, test on odd rows (48 machine, 300 human). Each threshold came from 5-fold cross-validation on the train half. Each model is a logistic regression. Latency is per document on one Mac, with embeddings on CPU.

| Method | Held-out recall | Held-out false flags | Latency |
| --- | --- | --- | --- |
| Rules | 43.8% | 6.3% | 0.14 ms |
| TF-IDF, char and word n-grams | 100% | 6.0% | 1.2 ms |
| Static embeddings (potion-multilingual-128M) | 100% | 7.0% | 0.5 ms |
| embeddinggemma 300M (Q8) | 100% | 7.0% | 398 ms |
| Rules or TF-IDF | 100% | 7.3% | 1.3 ms |
| Rules or potion | 100% | 10.7% | 0.6 ms |
| Rules or embeddinggemma | 100% | 12.0% | 398 ms |

Cross-validated recall was 100% in all five folds for each model. One threshold per method was picked on the pooled out-of-fold train scores to keep false flags at or under 6.4%, so the train-half figure of 6.3% is a tuning result rather than a test. On the train half, false flags were 6.3%, and their standard deviation across the five folds ran from 1.9 to 3.7 points, depending on the model. We then removed URLs, bracketed placeholders, markdown and quote style, refit each model and chose its threshold again on the train half. Recall stayed at 100%, with held-out false flags of 4.7% for TF-IDF, 5.3% for potion and 6.7% for embeddinggemma.

### Genre may explain the 100%

The machine half is replies to eight writing prompts (sales mail, a blog post, a pull request description and so on). The human half is personal mail. A model could score 100% just by telling those kinds of writing apart, though this split can't show that it did. So we scored writing outside both halves, which changes genre, source and writing model together:

| Method | Human blog paragraphs flagged (n=55) | Python docstrings flagged (n=190) | Casual email from an unseen model caught (n=30) |
| --- | --- | --- | --- |
| Rules | 20.0% | 4.7% | 6.7% |
| TF-IDF | 85.5% | 76.3% | 100% |
| potion | 69.1% | 90.5% | 60.0% |
| embeddinggemma | 85.5% | 91.1% | 86.7% |

The blog paragraphs come from web articles with a 2014–2021 year in the URL. The URL year doesn't prove when the text was written or last edited, so treat the blog rates as provisional. The casual email came from gemma4 E2B.

Adding human blog text from 56 articles to training helped but did not fix it. Each article supplied one excerpt, so the 55 test articles were new to the model. Recall and false flags below use the same odd rows as the first table (48 machine, 300 human). Each threshold was chosen again from train data, capping false flags on the train mail only:

| Method | Held-out recall / false flags | Other blog paragraphs flagged | Docstrings flagged | Casual email caught |
| --- | --- | --- | --- | --- |
| TF-IDF | 100% / 4.0% | 23.6% | 45.8% | 100% |
| potion | 100% / 6.0% | 25.5% | 70.0% | 86.7% |
| embeddinggemma | 100% / 4.7% | 20.0% | 51.6% | 86.7% |

### Decision

`tells` runs on any prose, so a model that flags half or more of human technical writing would mislead. The default path stays as it is. Also, a TF-IDF model trained on this corpus stores fragments of private mail in its vocabulary. Never commit its fitted vocabulary, vectorizer, weights or any file that bundles them.

### Next test: matched genres

1. Collect human and machine pairs in the same genres: mail, blog posts, docs, pull requests, cover letters. The human text should date from before 2022-11-30.
2. Report two tests: new prompts and source documents within trained genres, and each whole genre left out in turn. Freeze each threshold on training data, then check the 6.4% limit on the test data.
3. Report counts and 95% intervals beside each rate. 18 of 300 (6.0%) has an interval of about 3.8% to 9.3%, so that result doesn't show the true rate is under 6.4%. Decide before the run whether the limit applies to the sample or to the upper bound, and size the sample to match. Count prompts and source documents, since samples that share one aren't independent.
4. Rerun the three cheap models. Try a fine-tuned encoder only if they fail that test.

The rules also flagged 20% of the blog paragraphs, above their 6.3% on mail. The published false-flag rate describes mail only.
