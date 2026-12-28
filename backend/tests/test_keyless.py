"""
What a visitor gets when keys are missing or a provider is down.

These run the real endpoints over the real corpus; only provider failures are faked.
"""
import json

import httpx
import pytest
from groq import APIConnectionError

import retrieval
from corpus import get_passage_text

EXPLORE = "/api/explore_lost_time"
QUESTION = {"en": "the taste of a madeleine dipped in tea", "fr": "le goût de la madeleine trempée dans le thé"}


def _events(resp) -> list[dict]:
    """Parse SSE the way the frontend does, joining split data: lines."""
    out = []
    for block in resp.text.split("\n\n"):
        data = "".join(line[6:] for line in block.split("\n") if line.startswith("data: "))
        if data:
            out.append(json.loads(data))
    return out


def _groq_down():
    return APIConnectionError(request=httpx.Request("POST", "https://groq.invalid"))


class _FakeModel:
    """Streams the given chunks; an exception among them is raised in place."""

    def __init__(self, *chunks):
        self.chunks = chunks

    def stream(self, _messages):
        for chunk in self.chunks:
            if isinstance(chunk, Exception):
                raise chunk
            yield type("Chunk", (), {"content": chunk})()


# ── Explore with no keys ──────────────────────────────────────────────────────

@pytest.mark.parametrize("lang", ["en", "fr"])
def test_explore_stream_returns_real_passages_and_says_nothing_was_written(keyless_client, lang):
    events = _events(keyless_client.post(f"{EXPLORE}/stream", json={"query": QUESTION[lang], "lang": lang}))
    assert [e["type"] for e in events] == ["metadata"] + ["sources"] * 5 + ["metadata", "token", "done"]

    field = "text_fr" if lang == "fr" else "text"
    for e in events[1:6]:
        shown = e["passages"][0]
        source = get_passage_text(shown["index"], lang="both")[field]
        assert source.startswith(shown[field].rstrip("\u2026"))

    assert events[6]["generated"] is False
    assert events[6]["retrieval"] == "lexical"
    assert events[7]["notice"] is True
    assert events[7]["token"] == retrieval._NO_ANSWER_NOTICE[lang]


@pytest.mark.parametrize("query", [QUESTION["en"], "Compare Swann and Charlus in love"])
def test_explore_non_streaming_matches(keyless_client, query):
    resp = keyless_client.post(EXPLORE, json={"query": query})
    data = resp.json()
    assert resp.status_code == 200
    assert len(data["passages"]) == 5
    assert data["generated"] is False
    assert data["retrieval"] == "lexical"
    assert data["reply"] == retrieval._NO_ANSWER_NOTICE["en"]


def test_explore_says_so_when_nothing_matches(keyless_client):
    data = keyless_client.post(EXPLORE, json={"query": "zzzxqwv"}).json()
    assert data["passages"] == []
    assert data["generated"] is False
    assert data["reply"] == retrieval._NO_PASSAGES_NOTICE["en"]


# ── Explore when one provider fails ───────────────────────────────────────────

def test_model_answers_from_local_passages_when_only_search_is_down(keyless_client, monkeypatch):
    monkeypatch.setattr(retrieval, "get_llm", lambda: _FakeModel("An ", "answer."))
    events = _events(keyless_client.post(f"{EXPLORE}/stream", json={"query": QUESTION["en"]}))
    assert [e["type"] for e in events] == ["metadata"] + ["sources"] * 5 + ["token", "token", "done"]
    assert events[0]["retrieval"] == "lexical"
    assert "generated" not in events[0]


def test_model_is_not_asked_when_there_are_no_passages(keyless_client, monkeypatch):
    monkeypatch.setattr(retrieval, "get_llm", lambda: pytest.fail("asked the model without passages"))
    events = _events(keyless_client.post(f"{EXPLORE}/stream", json={"query": "zzzxqwv"}))
    assert [e["type"] for e in events] == ["metadata", "token", "done"]


def test_passages_are_kept_when_the_model_fails(keyless_client, monkeypatch):
    monkeypatch.setattr(retrieval, "get_llm", lambda: _FakeModel(_groq_down()))
    events = _events(keyless_client.post(f"{EXPLORE}/stream", json={"query": QUESTION["en"]}))
    assert [e["type"] for e in events] == ["metadata"] + ["sources"] * 5 + ["metadata", "token", "done"]
    assert events[6]["generated"] is False
    assert events[6]["passage_count"] == 5


def test_half_an_answer_is_an_error_not_a_notice(keyless_client, monkeypatch):
    monkeypatch.setattr(retrieval, "get_llm", lambda: _FakeModel("Half ", _groq_down()))
    events = _events(keyless_client.post(f"{EXPLORE}/stream", json={"query": QUESTION["en"]}))
    assert [e["type"] for e in events][-2:] == ["token", "error"]
    assert not any(e.get("generated") is False for e in events)


def test_hosted_search_failure_falls_back(keyless_client, monkeypatch):
    def fail(*_args, **_kwargs):
        raise ConnectionError("index unreachable")

    monkeypatch.setattr(retrieval, "retrieve_passages", fail)
    docs, source = retrieval.retrieve_with_fallback("jealousy")
    assert source == "lexical"
    assert len(docs) == 5


# ── Reflect ───────────────────────────────────────────────────────────────────

@pytest.mark.parametrize("lang", ["en", "fr"])
def test_reflect_reports_that_it_cannot_answer(keyless_client, lang):
    body = {"message": "I walked by the sea today.", "lang": lang}
    message = retrieval.reflect_unavailable_message(lang)

    events = _events(keyless_client.post("/api/reflect/stream", json=body))
    assert not any(e["type"] == "token" for e in events)
    assert events[-1] == {"type": "error", "error": message, "code": "model_unavailable"}

    resp = keyless_client.post("/api/reflect", json=body)
    assert resp.status_code == 503
    assert resp.json() == {"reply": message, "error": message, "code": "model_unavailable"}


# ── Health ────────────────────────────────────────────────────────────────────

def test_health_states_what_works_without_keys(keyless_client):
    resp = keyless_client.get("/health")
    data = resp.json()
    assert resp.status_code == 200
    assert data["status"] == "degraded"
    assert data["features"] == {
        "read": "available", "explore": "passages_only", "search": "lexical", "reflect": "unavailable",
    }
    assert data["corpus_passages"] > 12_000


def test_health_notices_a_failing_model_despite_its_key(keyless_client, monkeypatch):
    from config import config

    monkeypatch.setattr(config, "GROQ_API_KEY", "set-but-useless")
    assert keyless_client.get("/health").json()["features"]["reflect"] == "available"

    monkeypatch.setattr(retrieval, "get_llm", lambda: _FakeModel(_groq_down()))
    monkeypatch.setattr(retrieval, "_condense_query", lambda query, _history: query)
    keyless_client.post(EXPLORE, json={"query": QUESTION["en"]})
    data = keyless_client.get("/health").json()
    assert data["llm_configured"] is True
    assert data["llm_failed_recently"] is True
    assert data["features"]["explore"] == "passages_only"


# ── Passage search ────────────────────────────────────────────────────────────

def test_read_search(keyless_client):
    resp = keyless_client.get("/api/read/search", params={"q": "aubépines", "lang": "fr", "volume": 1, "limit": 3})
    assert resp.status_code == 200
    passages = resp.json()["passages"]
    assert len(passages) == 3
    for p in passages:
        assert p["volume"] == 1
        assert "aubépine" in p["text_fr"].lower()
        assert p["text"]


@pytest.mark.parametrize("params", [{}, {"q": ""}, {"q": "tea", "lang": "de"}, {"q": "tea", "limit": 500}])
def test_read_search_rejects_bad_input(keyless_client, params):
    assert keyless_client.get("/api/read/search", params=params).status_code == 422
