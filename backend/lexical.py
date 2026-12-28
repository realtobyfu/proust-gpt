"""
Keyword search over the local corpus. No API keys, no network, no dependencies.

This is Okapi BM25 over parsed_clean_bilingual.json, one index per language.
It matches words, not meanings: "jealousy" finds "jealous", but not a passage
that describes jealousy without naming it. The server uses it when the hosted
vector index or the reranker cannot be reached. evals/README.md has measured
numbers for English; there is no French gold set, so French is unmeasured.
"""
import heapq
import math
import re
import threading
import unicodedata
from array import array
from collections import Counter, defaultdict
from typing import Optional

from corpus import get_all_passages
from text_utils import clean_passage_text

# Function words carry no signal here. Contractions leave "s", "t", "ll" etc.
# behind once split on the apostrophe, so those are listed too.
_STOPWORDS = {
    "en": frozenset("""
        a about after again all also am an and any are as at be because been before
        being but by can could did do does doing during each else for from further
        had has have having he her here hers herself him himself his how i if in into
        is it its itself just me might more most my myself no nor not of off on once
        only or other our ours out over own same she should so some such than that the
        their theirs them themselves then there these they this those through to too
        under until up upon us very was we were what when where which while who whom
        whose why will with would you your yours yourself d ll m re s t ve
    """.split()),
    "fr": frozenset("""
        a afin ai ainsi alors au aucun aura aussi autre autres aux avait avant avec
        avoir avons ayant bien c ce ceci cela celle celles celui ces cet cette ceux
        chaque chez comme comment d dans de des donc dont du elle elles en encore
        entre est et etaient etait etant ete etre eu eux fait il ils j je jusqu l la
        laquelle le lequel les lesquels leur leurs lui m ma mais me meme memes mes moi
        mon n ne ni nos notre nous on ont ou par parce pas peu peut plus pour pourquoi
        puis qu quand que quel quelle quelles quels qui quoi s sa sans se sera ses si
        son sont sous sur t ta tandis te tes toi ton tous tout toute toutes tres tu un
        une vers voir vos votre vous y
    """.split()),
}

# Tuned on the dev split only (see evals/README.md). Neighbouring settings score
# within a question or two of these, so do not read much into the exact values.
K1 = 1.2
B = 0.5
# Share of the score of the passages just before and after that is added to a
# passage. Scenes run across passage breaks, so the name a reader asks about is
# often one passage away from the sentence that answers.
NEIGHBOUR_WEIGHT = 0.15

_WORD_RE = re.compile(r"[a-z0-9]+")
_VOWEL_RE = re.compile(r"[aeiouy]")


def _fold(text: str) -> str:
    """Lowercase and drop accents, so "Leonie" finds "Léonie"."""
    text = text.lower().replace("œ", "oe").replace("æ", "ae")
    decomposed = unicodedata.normalize("NFKD", text)
    return "".join(c for c in decomposed if not unicodedata.combining(c))


def _stem_en(word: str) -> str:
    """Strip common English inflections. Deliberately light: a wrong merge
    costs more here than a missed one."""
    if len(word) <= 3:
        return word
    if word.endswith("ies"):
        word = word[:-3] + "y"
    elif word.endswith(("sses", "shes", "ches", "xes")):
        word = word[:-2]
    elif word.endswith("s") and not word.endswith(("ss", "us", "is")):
        word = word[:-1]
    for suffix in ("ing", "ed", "ly"):
        stem = word[: -len(suffix)]
        if word.endswith(suffix) and len(stem) >= 3 and _VOWEL_RE.search(stem):
            word = stem
            if suffix != "ly" and word[-1] == word[-2] and word[-1] not in "lsz":
                word = word[:-1]
            break
    if word.endswith("y") and len(word) > 3:
        word = word[:-1] + "i"
    return word[:-1] if word.endswith("e") and len(word) > 3 else word


# Tried in order, after a final s or x has been dropped.
_FR_SUFFIXES = (
    "issaient", "eraient", "erait", "aient", "erent", "issant", "assent", "eront",
    "erai", "ait", "ant", "ent", "era", "ai", "ee", "er", "ez", "e",
)


def _stem_fr(word: str) -> str:
    """Strip common French inflections (accents are already folded)."""
    if len(word) <= 3:
        return word
    if word.endswith("aux") and len(word) > 4:
        word = word[:-3] + "al"
    elif word[-1] in "sx":
        word = word[:-1]
    for suffix in _FR_SUFFIXES:
        if word.endswith(suffix) and len(word) - len(suffix) >= 3:
            return word[: -len(suffix)]
    return word


_STEMMERS = {"en": _stem_en, "fr": _stem_fr}


def tokenize(text: str, lang: str = "en", _cache: Optional[dict] = None) -> list[str]:
    """Split text into index terms: folded, stopwords removed, lightly stemmed."""
    stop, stem = _STOPWORDS[lang], _STEMMERS[lang]
    cache = {} if _cache is None else _cache
    terms = []
    for word in _WORD_RE.findall(_fold(text)):
        if word in stop:
            continue
        term = cache.get(word)
        if term is None:
            term = cache[word] = stem(word)
        terms.append(term)
    return terms


class BM25Index:
    """An immutable BM25 index over a list of texts, addressed by position."""

    def __init__(self, texts: list[str], lang: str = "en", k1: float = K1, b: float = B):
        self.lang = lang
        cache: dict[str, str] = {}
        lengths = array("I")
        freqs: dict[str, tuple[array, array]] = defaultdict(lambda: (array("I"), array("f")))
        for pos, text in enumerate(texts):
            terms = tokenize(text, lang, cache)
            lengths.append(len(terms))
            for term, tf in Counter(terms).items():
                docs, weights = freqs[term]
                docs.append(pos)
                weights.append(tf)

        # Replace raw counts with final BM25 weights: a query is then a sum.
        self.size = n = len(texts)
        avg = (sum(lengths) / n if n else 0) or 1.0
        norm = [k1 * (1 - b + b * length / avg) for length in lengths]
        for docs, weights in freqs.values():
            idf = math.log(1 + (n - len(docs) + 0.5) / (len(docs) + 0.5))
            for i, pos in enumerate(docs):
                tf = weights[i]
                weights[i] = idf * tf * (k1 + 1) / (tf + norm[pos])
        self._postings = dict(freqs)

    def scores(self, query: str) -> dict[int, float]:
        """Return {position: score} for every text sharing a term with the query."""
        out: dict[int, float] = defaultdict(float)
        for term in set(tokenize(query, self.lang)):
            for pos, weight in zip(*self._postings.get(term, ((), ()))):
                out[pos] += weight
        return out


# ── Corpus search ─────────────────────────────────────────────────────────────

_indexes: dict[str, BM25Index] = {}
_index_lock = threading.Lock()


def _get_index(lang: str) -> BM25Index:
    """Build the index for a language on first use (about a second), then keep it."""
    index = _indexes.get(lang)
    if index is None:
        with _index_lock:
            index = _indexes.get(lang)
            if index is None:
                field = "text_fr" if lang == "fr" else "text"
                texts = [clean_passage_text(p.get(field) or "") for p in get_all_passages()]
                index = _indexes[lang] = BM25Index(texts, lang)
    return index


def search(
    query: str,
    lang: str = "en",
    limit: int = 5,
    volume: Optional[int] = None,
) -> list[dict]:
    """Return the best-matching corpus passages, best first.

    Passages are the corpus dicts themselves; treat them as read-only. The
    query must be in the same language as `lang`. Returns [] when no word in
    the query, beyond common function words, occurs in the book.
    """
    passages = get_all_passages()
    scores = _get_index(lang).scores(query)

    def place(pos: int) -> tuple:
        return passages[pos].get("volume"), passages[pos].get("chapter")

    ranked = []
    for pos, score in scores.items():
        here = place(pos)
        if volume is not None and here[0] != volume:
            continue
        for other in (pos - 1, pos + 1):
            if other in scores and place(other) == here:
                score += NEIGHBOUR_WEIGHT * scores[other]
        ranked.append((-score, pos))
    # Ties go to the earlier passage, so results are the same on every run.
    return [passages[pos] for _, pos in heapq.nsmallest(limit, ranked)]
