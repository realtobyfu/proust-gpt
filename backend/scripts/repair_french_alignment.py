#!/usr/bin/env python3
"""
Put displaced French back beside the English it translates. Offline, no API keys.

Why this exists
---------------
Hundreds of passages in parsed_clean_bilingual.json had English and an empty
text_fr. The French was never lost: concatenating text_fr over a volume gives
back the French source text. It had been attached to the wrong rows, mostly to
neighbouring rows whose English is empty. In volume 2 the cause is structural:
the English chapter "Madame Swann at Home" was aligned with the French
"Première partie", but the French edition breaks that part off about three
quarters of the way through the same chapter, so everything after drifted.

What it does
------------
Row order, "index" ids, chapter labels and English text are never touched, and
no French character is added, removed or reordered. Only the points at which
the French is cut into rows move, per volume:

1. Learn an English -> French word table from the corpus itself (IBM Model 1),
   leaving out the volume being repaired so it cannot confirm its own mistakes.
2. Cut the volume's French into sentence or clause units.
3. Find the best monotone assignment of units to rows by dynamic programming,
   scoring how well each row's English explains the French words, plus a
   length term.
4. Compare with the existing cuts. Stretches where the two agree are left
   exactly as they are. A stretch is rewritten only if it contains displaced
   French, if the new cuts fit clearly better, and if no row in it gets worse.

Usage:
    cd backend
    python scripts/repair_french_alignment.py               # report only
    python scripts/repair_french_alignment.py --apply       # write the corpus
    python scripts/repair_french_alignment.py --validate    # accuracy on known-good text
    python scripts/repair_french_alignment.py --samples 20  # print repaired rows to read
"""

import argparse
import json
import random
import re
import unicodedata
from collections import Counter
from pathlib import Path

import numpy as np

CORPUS_PATH = Path(__file__).parent.parent / "parsed_clean_bilingual.json"

EM_ITERATIONS = 5
MIN_T = 1e-3            # drop word-table entries below this probability
SMOOTHING = 0.15        # weight of the background word distribution
MIN_CLAUSE_CHARS = 20   # shortest clause that may be cut off a sentence
BAND_CHARS = 40_000     # how far from the volume diagonal a row may land
MAX_ROW_UNITS = 160     # most French units one row can take
LENGTH_SIGMA = 0.30     # tolerated spread of log(FR length / EN length)
LENGTH_WEIGHT = 3.0
MIDSENTENCE_PENALTY = 3.0  # cutting French mid-sentence where English is not

_WORD = re.compile(r"[^\W\d_]+|\d+")
_SENT_END = re.compile(r"[.!?…]['’”»\"\s)]*$")
_ABBREVIATION = re.compile(r"\b(M|MM|Mme|Mlle|Mr|Mrs|Dr|St|[A-Z])\.$")


def ends_sentence(text: str) -> bool:
    text = text[-12:].rstrip()
    return bool(_SENT_END.search(text)) and not _ABBREVIATION.search(text)


def tokens(text: str) -> list[str]:
    return _WORD.findall(text.lower().replace("’", " ").replace("'", " "))


def fold(word: str) -> str:
    """Strip accents, so that names shared by both languages match."""
    return "".join(c for c in unicodedata.normalize("NFD", word)
                   if not unicodedata.combining(c))


# ── Word table ───────────────────────────────────────────────────────────────

class WordTable:
    """Sparse P(french word | english word) learned with IBM Model 1."""

    def __init__(self, train: list[dict], all_rows: list[dict]):
        self.en = {}
        self.fr = {}
        for p in all_rows:
            for w in tokens(p["text"]):
                self.en.setdefault(w, len(self.en))
            for w in tokens(p["text_fr"]):
                self.fr.setdefault(w, len(self.fr))
        n_en, n_fr = len(self.en), len(self.fr)

        counts = np.ones(n_fr)
        for p in all_rows:
            np.add.at(counts, [self.fr[w] for w in tokens(p["text_fr"])], 1)
        self.background = counts / counts.sum()

        self._learn(train, n_en, n_fr)

        # Names and numbers spelled alike are strong evidence on their own.
        by_fold = {}
        for w, i in self.fr.items():
            by_fold.setdefault(fold(w), []).append(i)
        self.same = {
            i: np.array(by_fold[fold(w)]) for w, i in self.en.items()
            if len(w) > 3 and fold(w) in by_fold
        }

    def _learn(self, train, n_en, n_fr):
        # One entry per distinct (row, en word, fr word); word counts are 0/1.
        e_ids, f_ids, slots, slot = [], [], [], 0
        for p in train:
            e = np.array(sorted({self.en[w] for w in tokens(p["text"])}))
            f = np.array(sorted({self.fr[w] for w in tokens(p["text_fr"])}))
            if not len(e) or not len(f):
                continue
            e_ids.append(np.repeat(e, len(f)))
            f_ids.append(np.tile(f, len(e)))
            slots.append(np.tile(np.arange(slot, slot + len(f)), len(e)))
            slot += len(f)
        keys = np.concatenate(e_ids).astype(np.int64) * n_fr + np.concatenate(f_ids)
        slots = np.concatenate(slots).astype(np.int32)
        pairs, inverse = np.unique(keys, return_inverse=True)
        inverse = inverse.astype(np.int32)
        del keys
        e_of = (pairs // n_fr).astype(np.int32)
        f_of = (pairs % n_fr).astype(np.int32)
        t = np.ones(len(pairs))
        for _ in range(EM_ITERATIONS):
            weight = t[inverse]
            weight /= np.bincount(slots, weight, minlength=slot)[slots]
            expected = np.bincount(inverse, weight, minlength=len(pairs))
            t = expected / np.bincount(e_of, expected, minlength=n_en)[e_of]
        keep = t > MIN_T
        self.t, self.f_of = t[keep], f_of[keep]
        self.start = np.searchsorted(e_of[keep], np.arange(n_en + 1))

    def gains(self, english: str) -> np.ndarray | None:
        """Per French word: log-likelihood gain over chance, given this English."""
        ids = [self.en[w] for w in tokens(english)]
        if not ids:
            return None
        p = np.zeros(len(self.background))
        for e in ids:
            a, b = self.start[e], self.start[e + 1]
            p[self.f_of[a:b]] += self.t[a:b]
            if e in self.same:
                p[self.same[e]] += 0.5
        p /= len(ids)
        return np.log(((1 - SMOOTHING) * p + SMOOTHING * self.background)
                      / self.background)


# ── Units and dynamic programming ────────────────────────────────────────────

def cut_points(text: str, existing: list[int]) -> tuple[np.ndarray, np.ndarray]:
    """Offsets at which the French may be cut, and whether each ends a sentence.

    The existing cuts are always candidates, so agreeing with them is possible.
    """
    points = {0: True, len(text): True}
    last = 0
    for m in re.finditer(r"\s+", text):
        before, after = text[max(0, m.start() - 12):m.start()], text[m.end():m.end() + 1]
        if not after or after in "»?!;:":
            continue
        if ends_sentence(before) and not after.islower():
            points[m.end()] = True
            last = m.end()
        elif re.search(r"[,;:!?»—]$", before) and m.end() - last >= MIN_CLAUSE_CHARS:
            points[m.end()] = False
            last = m.end()
    for cut in existing:
        points.setdefault(cut, ends_sentence(text[max(0, cut - 12):cut]))
    order = sorted(points)
    return np.array(order), np.array([points[c] for c in order])


def align_volume(rows: list[dict], table: WordTable) -> tuple[str, list[int], list[int]]:
    """Return (french stream, existing cuts, best cuts)."""
    stream, old = "", [0]
    for r in rows:
        stream += r["text_fr"] + (" " if r["text_fr"] else "")
        old.append(len(stream))

    points, sentence = cut_points(stream, old)
    n = len(points) - 1
    unit_tokens = [[table.fr[w] for w in tokens(stream[a:b])]
                   for a, b in zip(points[:-1], points[1:])]
    flat = np.array([w for u in unit_tokens for w in u], dtype=np.int64)
    offs = np.concatenate([[0], np.cumsum([len(u) for u in unit_tokens])])

    en_cum = np.concatenate([[0], np.cumsum([len(r["text"]) for r in rows])])
    ratio = len(stream) / en_cum[-1]

    best = np.full(n + 1, -np.inf)
    best[0] = 0.0
    back = []
    steps = np.arange(MAX_ROW_UNITS + 1)
    for i, r in enumerate(rows):
        lo, hi = np.searchsorted(
            points, [en_cum[i + 1] * ratio - BAND_CHARS,
                     en_cum[i + 1] * ratio + BAND_CHARS])
        lo, hi = max(0, lo), min(n, hi)
        ends = np.arange(lo, hi + 1)
        begins = ends[:, None] - steps[None, :]
        ok = begins >= 0
        begins = np.maximum(begins, 0)
        lengths = points[ends][:, None] - points[begins]

        gains = table.gains(r["text"])
        if gains is None:
            # No English: French may stay here at no gain and no cost.
            score = np.zeros(begins.shape)
        else:
            cum = np.zeros(n + 1)
            a, b = max(0, lo - MAX_ROW_UNITS), hi
            word = np.concatenate([[0], np.cumsum(gains[flat[offs[a]:offs[b]]])])
            cum[a:b + 1] = word[offs[a:b + 1] - offs[a]]
            cum[b + 1:] = cum[b]
            score = cum[ends][:, None] - cum[begins]
            want = len(r["text"]) * ratio + 20
            score = score - LENGTH_WEIGHT * (
                np.log((lengths + 20) / want) / LENGTH_SIGMA) ** 2 / 2
            if ends_sentence(r["text"]):
                score = score - MIDSENTENCE_PENALTY * ~sentence[ends][:, None]
        total = np.where(ok, best[begins] + score, -np.inf)
        pick = total.argmax(axis=1)
        new = np.full(n + 1, -np.inf)
        new[lo:hi + 1] = total[np.arange(len(ends)), pick]
        back.append((lo, pick))
        best = new

    cuts, j = [n], n
    for lo, pick in reversed(back):
        j -= int(pick[j - lo])
        cuts.append(j)
    return stream, old, [int(points[c]) for c in reversed(cuts)]


def fit(english: str, french: str, table: WordTable) -> float:
    """Mean per-word evidence that this French translates this English."""
    gains, ids = table.gains(english), [table.fr[w] for w in tokens(french) if w in table.fr]
    if gains is None or not ids:
        return float("nan")
    return float(gains[ids].mean())


# ── Deciding what to rewrite ─────────────────────────────────────────────────

MIN_STRETCH_FIT = 0.20   # a rewritten stretch must explain its French this well
MIN_FIT_GAIN = 0.05      # and beat the existing cuts by at least this much
# Do no harm: leave the stretch alone if any row in it falls this far, to this level.
# It happens where the two editions put sentences in a different order.
MAX_ROW_DROP, POOR_ROW_FIT = 0.30, 0.20


def total_fit(rows, texts, table) -> float:
    """Mean per-word fit over several rows. French beside no English scores 0."""
    gain = words = 0
    for r, french in zip(rows, texts):
        ids = [table.fr[w] for w in tokens(french) if w in table.fr]
        gains = table.gains(r["text"])
        words += len(ids)
        if gains is not None and ids:
            gain += gains[ids].sum()
    return gain / words if words else 0.0


def is_displaced(row, old_span, new_span) -> bool:
    """True if this row holds no French, or mostly French that belongs elsewhere."""
    (a, b), (c, d) = old_span, new_span
    if not row["text"].strip():
        return b > a and c == d
    return max(0, min(b, d) - max(a, c)) < 0.5 * (b - a) or (a == b and c < d)


def repair_volume(rows, table) -> tuple[list[str], list[dict]]:
    """Return the new text_fr of every row, and one record per disputed stretch."""
    stream, old, new = align_volume(rows, table)
    result = [r["text_fr"] for r in rows]
    stretches = []
    agree = [k for k in range(len(old)) if old[k] == new[k]]
    for a, b in zip(agree, agree[1:]):
        if b - a == 1:
            continue
        part = rows[a:b]
        displaced = [
            is_displaced(part[k], (old[a + k], old[a + k + 1]), (new[a + k], new[a + k + 1]))
            for k in range(b - a)]
        if not any(displaced):
            continue
        texts = [stream[new[k]:new[k + 1]].strip() for k in range(a, b)]
        before = total_fit(part, [r["text_fr"] for r in part], table)
        after = total_fit(part, texts, table)
        harmed = any(
            fit(r["text"], r["text_fr"], table) - fit(r["text"], t, table) >= MAX_ROW_DROP
            and fit(r["text"], t, table) < POOR_ROW_FIT
            for r, t in zip(part, texts) if t and r["text_fr"])
        accepted = (after >= MIN_STRETCH_FIT and after - before >= MIN_FIT_GAIN
                    and not harmed)
        stretches.append({
            "first": part[0]["index"], "last": part[-1]["index"],
            "before": before, "after": after,
            "displaced": sum(displaced), "accepted": accepted,
        })
        if accepted:
            result[a:b] = texts
    return result, stretches


def summarise(passages, label):
    english = [p for p in passages if p["text"].strip()]
    empty = Counter(p["volume"] for p in english if not p["text_fr"].strip())
    print(f"{label}: {len(english)} passages with English, "
          f"{sum(empty.values())} of them without French {dict(sorted(empty.items()))}; "
          f"{sum(1 for p in passages if p['text_fr'].strip() and not p['text'].strip())} "
          f"with French only; "
          f"{sum(1 for p in passages if not (p['text'] + p['text_fr']).strip())} blank")


# ── Validation ───────────────────────────────────────────────────────────────

# Spelled the same in both languages; hidden from the aligner while validating.
CHECK_NAMES = ["Swann", "Guermantes", "Charlus", "Albertine", "Odette", "Gilberte",
               "Cottard", "Verdurin", "Norpois", "Elstir", "Bergotte", "Bloch",
               "Jupien", "Morel", "Villeparisis", "Brichot", "Combray", "Balbec",
               "Françoise", "Andrée", "Rachel", "Legrandin", "Vinteuil"]


def hide_names(passages):
    names = re.compile(r"\b(" + "|".join(CHECK_NAMES) + r")\b")
    return [{**p, "text": names.sub("Xxx", p["text"]),
             "text_fr": names.sub("Yyy", p["text_fr"])} for p in passages]


def name_agreement(rows, french):
    """Share of names in the English rows that also occur in the French beside them."""
    found = total = 0
    for r, text in zip(rows, french):
        for name in CHECK_NAMES:
            if re.search(rf"\b{name}\b", r["text"]):
                total += 1
                found += bool(re.search(rf"\b{name}\b", text))
    return found, total


# ── Main ─────────────────────────────────────────────────────────────────────

def main():
    parser = argparse.ArgumentParser(description="Repair displaced French, offline")
    parser.add_argument("--apply", action="store_true", help="write the corpus")
    parser.add_argument("--validate", action="store_true",
                        help="check with names the aligner was not shown")
    parser.add_argument("--samples", type=int, default=0,
                        help="print this many repaired rows")
    parser.add_argument("--volume", type=int, help="only this volume")
    args = parser.parse_args()

    with open(CORPUS_PATH, encoding="utf-8") as f:
        source = f.read()
    passages = json.loads(source)
    summarise(passages, "Before")
    working = hide_names(passages) if args.validate else passages

    changed, weak, total_found = [], [], np.zeros(6, dtype=int)
    for volume in sorted({p["volume"] for p in passages}):
        if args.volume and volume != args.volume:
            continue
        table = WordTable(
            [p for p in working if p["volume"] != volume], working)
        rows = [p for p in working if p["volume"] == volume]
        french, stretches = repair_volume(rows, table)

        squash = lambda parts: re.sub(r"\s+", "", "".join(parts))  # noqa: E731
        assert squash(french) == squash(r["text_fr"] for r in rows), "French text changed"

        accepted = [s for s in stretches if s["accepted"]]
        print(f"  Volume {volume}: {len(accepted)} stretches rewritten, "
              f"{len(stretches) - len(accepted)} left alone for lack of evidence, "
              f"{sum(s['displaced'] for s in accepted)} displaced rows repaired")
        for s in stretches:
            if not s["accepted"]:
                print(f"    left: {s['first']}-{s['last']} "
                      f"fit {s['before']:.2f} -> {s['after']:.2f}")

        if args.validate:
            real = [p for p in passages if p["volume"] == volume]
            # Put the names back by cutting the original stream at the same places.
            names = iter(re.findall(r"\b(?:" + "|".join(CHECK_NAMES) + r")\b",
                                    " ".join(p["text_fr"] for p in real)))
            restored = [re.sub(r"\bYyy\b", lambda _: next(names), t) for t in french]
            touched = [k for k, (r, t) in enumerate(zip(rows, french)) if r["text_fr"] != t]
            total_found += [
                *name_agreement([real[k] for k in touched],
                                [real[k]["text_fr"] for k in touched]),
                *name_agreement([real[k] for k in touched], [restored[k] for k in touched]),
                *name_agreement([p for k, p in enumerate(real) if k not in set(touched)],
                                [t for k, t in enumerate(restored) if k not in set(touched)])]
            continue

        for p, text in zip(rows, french):
            if p["text_fr"] == text:
                continue
            old, p["text_fr"] = p["text_fr"], text
            changed.append((p, old))
            if p["text"].strip() and text and fit(p["text"], text, table) < 0:
                weak.append(p["index"])

    if args.validate:
        a, n, b, _, c, m = total_found
        print(f"Names in the English also present in the French beside it, "
              f"rewritten rows only: before {a}/{n} ({a / n:.1%}), after {b}/{n} ({b / n:.1%}); "
              f"rows left alone {c}/{m} ({c / m:.1%})")
        return

    summarise(passages, "After")
    print(f"{len(changed)} rows changed; {len(weak)} of them score below chance "
          f"on their own and deserve a human look: {weak}")
    for p, old in sorted(random.Random(0).sample(
            [c for c in changed if c[0]["text"].strip()],
            min(args.samples, len(changed))), key=lambda c: c[0]["index"]):
        print(f"\n#{p['index']} (vol {p['volume']})\n  EN  {p['text'][:200]}"
              f"\n  was {old[:120] or '(empty)'}\n  now {p['text_fr'][:200]}")

    if args.apply:
        with open(CORPUS_PATH, "w", encoding="utf-8") as f:
            f.write(json.dumps(passages, ensure_ascii=False, indent=2)
                    + ("\n" if source.endswith("\n") else ""))
        print(f"\nWrote {CORPUS_PATH}")


if __name__ == "__main__":
    main()
