"""
Tests for the keyless keyword search (lexical.py), over the real corpus.
"""
import json
import sys
from pathlib import Path

import pytest

import lexical
from corpus import get_all_passages

EVALS = Path(__file__).resolve().parents[2] / "evals"


# ── Tokenizing ────────────────────────────────────────────────────────────────

def test_accents_and_elisions_are_folded():
    assert lexical.tokenize("l\u2019église d'Illiers", "fr") == lexical.tokenize("EGLISE Illiers", "fr")


@pytest.mark.parametrize("lang, forms", [
    ("en", ["memory", "memories"]),
    ("en", ["walk", "walks", "walked", "walking"]),
    ("en", ["stop", "stopped", "stopping"]),
    ("fr", ["jardin", "jardins"]),
    ("fr", ["dormait", "dormais", "dormaient"]),
    ("fr", ["cheval", "chevaux"]),
])
def test_inflections_share_a_term(lang, forms):
    assert len({lexical.tokenize(f, lang)[0] for f in forms}) == 1


# ── Ranking ───────────────────────────────────────────────────────────────────

def test_rare_words_outweigh_common_ones():
    index = lexical.BM25Index(["the garden gate", "the garden wall", "the garden lantern"])
    scores = index.scores("garden lantern")
    assert max(scores, key=scores.get) == 2
    assert scores[2] > scores[0] > 0


def test_empty_corpus_and_unknown_words():
    assert lexical.BM25Index([]).scores("garden") == {}
    assert lexical.search("the of and") == []
    assert lexical.search("zzzxqwv") == []


@pytest.mark.parametrize("lang, field, query", [
    ("en", "text", "petites madeleines scallop shell tea aunt Léonie"),
    ("fr", "text_fr", "petites madeleines coquille Saint-Jacques tante Léonie thé"),
])
def test_finds_the_madeleine_scene(lang, field, query):
    hits = lexical.search(query, lang=lang, limit=5)
    assert len(hits) == 5
    assert any(p["volume"] == 1 and "madeleine" in p[field].lower() for p in hits)


def test_volume_filter_and_limit():
    hits = lexical.search("jealousy", volume=5, limit=3)
    assert len(hits) == 3
    assert {p["volume"] for p in hits} == {5}


def test_french_search_only_returns_passages_with_french_text():
    assert all(p["text_fr"] for p in lexical.search("la jalousie de Swann", lang="fr", limit=50))


def test_search_does_not_modify_the_corpus():
    before = dict(get_all_passages()[0])
    lexical.search("Combray")
    assert get_all_passages()[0] == before


# ── Retrieval quality on the dev split ────────────────────────────────────────

def test_dev_split_quality_has_not_regressed():
    """Recorded on 2026-12-28: R@1 0.403, R@5 0.558, R@10 0.597, MRR 0.468.

    The floors sit about two questions (of 77) below that. This uses the dev
    split only: the test split is for reporting and must not steer changes.
    """
    sys.path.insert(0, str(EVALS))
    try:
        from metrics import QueryResult, aggregate
    finally:
        sys.path.remove(str(EVALS))

    gold = json.loads((EVALS / "gold.json").read_text(encoding="utf-8"))
    dev = [item for item in gold if item["split"] == "dev"]
    assert len(dev) == 77

    scored = aggregate("lexical", [
        QueryResult(
            question=item["question"],
            gold_ids={item["gold_chunk_id"], *(item.get("accepted_alternates") or [])},
            ranked=[p["index"] for p in lexical.search(item["question"], limit=10)],
            latency_ms=0.0,
        )
        for item in dev
    ])
    assert scored.recall[5] >= 0.53
    assert scored.recall[10] >= 0.57
    assert scored.mrr >= 0.44
