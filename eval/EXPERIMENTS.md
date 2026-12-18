# Experiments

## 2026-12-18: should gpt-6.3-astra replace gpt-6-luna in the machine corpus?

**Status:** method built, run pending on the maintainer's machine (this needs the OpenAI key and `ask`).

`build_ai.py` uses gpt-6-luna as a test subject: it writes some of the machine text that tells is graded against. It doesn't do any of the work. So a better or worse model doesn't settle this question. What matters is whether swapping it changes what tells reports for OpenAI (12 held-out Luna replies, 2 caught in `report.json`).

**Fixture:** the 24 prompts `build_ai.py` already sends (8 tasks x 3 variants), sent to both models through `ask --json` by `eval/build_pair.py`. Replies are paired by prompt.

**Measures** (`eval/compare_source.mjs`): share of replies with at least one tell, with a Wilson 95% interval; tells per 100 words; an exact McNemar test on the paired catches; p50/p95 latency and cost per 1,000 replies from `ask`.

**Decision rules, fixed before the run:** fewer than 20 usable pairs is INCOMPLETE. If Astra gives fewer usable replies than Luna, HOLD. If the catch rates differ (McNemar p < 0.05), RECALIBRATE: add Astra to the corpus and rerun `ruleqa.mjs` before you change `build_ai.py` or the published figures. Parity with Astra at least 20% faster (p50) or cheaper is PROMOTE. Parity without that gain is HOLD. With 24 pairs, only a large shift in catch rate will reach p < 0.05, so parity here means no large shift.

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
