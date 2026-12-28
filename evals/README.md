# ProustGPT retrieval eval

A gold-set harness for measuring retrieval quality on the Proust corpus. Every
question has a **known answering chunk**, so retrieval is scored mechanically —
no LLM judge, no "who judges the judge?" validity problem.

```
Recall@1 / @5 / @10   is the gold chunk in the top k?
MRR                   mean reciprocal rank of the gold chunk
Latency p50 / p95     end-to-end retrieval, across the whole set (not one query)
```

## Results (2026-07-13, reviewed gold set, n=111: 77 dev / 34 test)

Held-out **test** split (34 questions, includes the 11 hard hand-written cases):

| config | R@1 | R@5 | R@10 | MRR | p50ms | p95ms |
|--------|-----|-----|------|-----|-------|-------|
| **rerank (production)** | 0.588 | **0.824** | 0.853 | 0.685 | 551 | 950 |
| vector-only | 0.471 | 0.765 | 0.824 | 0.583 | 345 | 921 |
| rerank-pool50 | 0.588 | 0.794 | 0.824 | 0.681 | 616 | 907 |

**dev** split (77 synthetic, tuning):

| config | R@1 | R@5 | R@10 | MRR | p50ms |
|--------|-----|-----|------|-----|-------|
| rerank (production) | 0.805 | 0.896 | 0.896 | 0.840 | 520 |
| rerank-pool50 | 0.831 | **0.935** | 0.935 | 0.868 | 599 |
| vector-only | 0.623 | 0.792 | 0.818 | 0.684 | 306 |

Findings, honestly:
- **Reranking clearly earns its place** — R@1 jumps 0.47→0.59 (test), 0.62→0.81 (dev).
- **Test is harder than dev** (0.824 vs 0.896 R@5) because the hand-written questions
  paraphrase famous scenes; two of the five production misses are hand cases (the
  magic-lantern *Golo* projection, Swann's "not my type" — retrieval can't reach
  them from paraphrase alone).
- **`rerank-pool50` is a cautionary tale:** +3.9pt R@5 on dev but −3pt on test. The
  wider pool helped on the tuning set and did **not** generalize — exactly why you
  don't report the config you tuned on.

Reproduce: `python evals/run.py --split test` (and `--split dev`). Dated JSON in
`results/`.

Note: those runs reranked a pool of 30 candidates (recorded in the result files).
The current default in `backend/config.py` is `RETRIEVAL_CANDIDATES = 20`, so a
deployment that does not override it has not been measured by these numbers.

## Keyword search, no API keys (2026-12-28)

`backend/lexical.py` is a BM25 search over the local corpus. The app falls back
to it when the hosted index cannot be used. It runs with no keys:

```bash
python evals/run.py --lexical --split dev
```

| split | n | R@1 | R@5 | R@10 | MRR |
|-------|---|-----|-----|------|-----|
| dev (tuned on) | 77 | 0.403 | 0.558 | 0.597 | 0.468 |
| **test (held out, run once)** | 34 | 0.294 | **0.412** | 0.529 | 0.346 |

**It is much weaker than the hosted search.** On the held-out questions the right
passage is in the top five 41% of the time, against 76% recorded for vector-only
and 82% for vector plus rerank. It is a fallback, not a replacement.

- The hosted rows were recorded on 2026-07-13 and could not be rerun alongside
  this one. The questions and gold passages are the same; the hosted index is
  assumed, not checked, to hold the same text as the local corpus.
- The questions were written to avoid the wording of the passage, which is the
  hardest case for a search that matches words. A reader who remembers a name or
  a phrase should do better, but that has not been measured.
- Tuning covered term saturation, length normalisation, stemming on or off, and
  how much a passage borrows from its neighbours. Stemming helped at nearly every
  setting; the rest moved scores by a question or two, so the exact values
  mean little.
- Dev to test drops by 15 points at R@5, more than the hosted configs do.
- **French is unmeasured.** The gold questions are in English.
- No hybrid of keyword and vector search has been tried, so there is no claim
  here that one would help.
- Latency in the result files (about 2 ms) is local compute on one machine. It is
  not comparable with the hosted figures, which include network calls.
- The result files name the commit before the one that added this search, because
  they were written just before it was committed.

`backend/tests/test_lexical.py` keeps the dev scores from slipping in CI.

## Files

| File | What it is |
|------|-----------|
| `gold.json` | The reviewed gold set. **The credible artifact.** Committed. |
| `handwritten.json` | Hard reader-written questions (the honest cases). |
| `gold_candidates.json` | LLM-generated candidates, pre-review. Not the gold set. |
| `results/YYYY-MM-DD-*.json` | Dated results + the config that produced them. Committed. |
| `build_gold.py` | Sample chunks → generate anti-leakage questions → candidates. |
| `resolve_gold.py` | Find the gold chunk for a hand-written question. |
| `review_gold.py` | LLM triage (optional) + promote keepers → `gold.json`. |
| `run.py` | The harness: score configs, print the table, write results. |
| `metrics.py` / `retrieval_adapter.py` | Pure metrics; the seam to the live pipeline. |
| `test_metrics.py` | Unit tests for the metrics (no network). |

## Build the gold set (one time, ~half a day of review)

```bash
# from repo root, with the backend venv active:
source backend/venv/bin/activate

# 1. Generate ~120 candidates, stratified across the 7 volumes.
python evals/build_gold.py            # -> evals/gold_candidates.json

# 2. (optional) LLM triage to pre-flag weak questions — an AID, not the review.
python evals/review_gold.py --triage

# 3. HAND-REVIEW gold_candidates.json. This pass is the actual work and the
#    actual credibility. For each question set "review_status": "keep" or
#    "reject". Delete/reject anything unanswerable, ambiguous, or answerable
#    by many passages. Expect to keep ~80–100.
#      - Flagged "leakage" (question reuses passage wording) → reject or reword.
#      - To hold out a test set, set "split": "test" on ~30 you won't tune on.

# 4. Give the hand-written questions a gold chunk.
python evals/resolve_gold.py          # prints top hits; fill in gold_chunk_id
#   (or --apply-top to prefill the #1 hit, then VERIFY each — it marks them
#    review_status="needs_check" on purpose.)

# 5. Assemble the gold set from the keepers.
python evals/review_gold.py --promote # -> evals/gold.json
```

## Run the harness

```bash
python evals/run.py                 # full variant grid, all questions
python evals/run.py --single        # deployed baseline config only
python evals/run.py --lexical       # keyword search only, no API keys
python evals/run.py --split test    # held-out set — the number you report
python evals/run.py --split dev     # tuning set — iterate here
python evals/run.py -v              # per-question hit rank / MISS
```

Output is a comparison table and a dated JSON in `results/` recording the
metrics, the per-config miss list, and a config snapshot (index, embedding
model, rerank model, candidate pool).

### The variant grid

The default grid runs with **no re-ingest**:

- `lexical (bm25)` — keyword search over the local corpus, no keys
- `vector-only` — pure Pinecone vector search
- `rerank (baseline)` — vector pool → Cohere `rerank-v3.5` (mirrors production)
- `rerank-pool50` — same, wider candidate pool

### Custom variants (`--variants`) — alternate index / embedding model

Pass a JSON grid to compare configs beyond the defaults. Each variant may set
`index_name` and `embed_model` to point at a *different* Pinecone index and
embed queries with a different Cohere model. See `variants.example.json`.

```bash
python evals/run.py --variants evals/variants.example.json
```

A variant that references a missing index fails on its own (clear 404) without
killing the rest of the grid.

**Embedding-model swap — gold-compatible.** Same chunks, new vectors. Build the
alternate index once, then point a variant at it:

```bash
# re-ingest the SAME chunks with a different embedding model into a new index
cd backend
COHERE_EMBED_MODEL=embed-english-v3.0 python scripts/ingest_pinecone.py \
    --index proust-index-v3-en3        # dimension must match the new model
```

Your `gold_chunk_id`s stay valid because the chunk `index` ids are unchanged.

**Chunk-size swap — needs gold re-mapping.** A different chunk size produces new
boundaries → new `index` ids → your v3 `gold_chunk_id` points at nothing
meaningful. To evaluate it honestly you must re-map the gold set to the new
chunks: for each gold question, find the new chunk whose text contains the old
gold chunk's answer span (highest text overlap) and use *that* id. Score
against the remapped gold. The adapter can point at the re-chunked index, but
the numbers are meaningless against un-remapped v3 gold — don't trust them.

Also future work: an LLM-judge pass for graded multi-passage relevance (when
several passages are partially relevant rather than one being *the* answer).

## gold.json schema

```json
{
  "question": "What pastry, dipped in tea, unlocks the narrator's memory of Combray?",
  "gold_chunk_id": 196,
  "accepted_alternates": [188],        // optional: near-duplicate chunks that also answer
  "volume": 1,
  "book": "Swann's Way",
  "chapter": "Overture",
  "source": "synthetic",               // or "hand"
  "split": "dev"                       // or "test" (held out)
}
```

`gold_chunk_id` is a passage's `index` field (Pinecone id `passage-{index}`).
Near-duplicate passages are common in Proust — when two chunks both contain the
answer, list the extras in `accepted_alternates` so either counts as a hit.

## Keeping the numbers honest

- **Don't tune and report on the same questions.** Iterate on `--split dev`;
  report `--split test`, which you only run at the end.
- **Report the number you get.** "Started at 61%, found chunking split scenes
  mid-sentence, got to 78%" is a better story than a flat 92% — it shows the
  loop. Negative findings included.
- **Near-duplicates:** use `accepted_alternates` so a correct-but-different
  chunk isn't scored as a miss.
- **Leakage:** if a question reuses the passage's distinctive wording, vector
  search finds it trivially and the score is fake-high. `build_gold.py` flags
  4+ word overlaps; reject or reword them in review.

## Note: app generation model

The eval harness scores **retrieval only** and does not call the app's LLM.

Separately: the app was configured for `moonshotai/kimi-k2-instruct`, which
Groq has since **retired (404)**, then for `llama-3.3-70b-versatile`, which Groq
retired for free and developer keys on 2026-08-16. The default is now
`openai/gpt-oss-120b`; it has not yet been run end to end with a live key. Gold generation uses the same
model (override with `--model`).
