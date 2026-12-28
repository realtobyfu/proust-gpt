"""What readers and /health are told when the model or the hosted search fails."""
import time
from types import SimpleNamespace

import agent as A
import corpus
import httpx
import pytest
import retrieval as R
from groq import APIStatusError


class _Model:
    def __init__(self, *chunks, error=None):
        self.chunks, self.error = chunks, error

    def stream(self, _messages):
        if self.error:
            raise self.error
        return (SimpleNamespace(content=c) for c in self.chunks)

    def invoke(self, _messages):
        return SimpleNamespace(content="".join(self.chunks))


def _groq_error():
    response = httpx.Response(401, request=httpx.Request("POST", "https://example.test"))
    return APIStatusError("no", response=response, body=None)


@pytest.fixture(autouse=True)
def _healthy():
    R.clear_model_failure()
    yield
    R.clear_model_failure()


def _tools(acc, lang="en"):
    return {t.name: t for t in A._build_tools(lang, acc)[0]}


def test_a_crafted_question_is_routed_quickly():
    text = ("swann " * 110 + "more " * 130 + "than " * 130)[:2000]
    started = time.monotonic()
    A.route_query(text)
    assert time.monotonic() - started < 1


@pytest.mark.parametrize("question, rule", [
    ("Is Charlus more tragic than Swann?", "comparison"),
    ("What is the relationship of Swann and Odette?", "bond"),
    ("Swann's friendship with Charlus", "bond"),
    ("Do Swann and Charlus get along?", "bond"),
    ("Is Charlus more than a snob?", "fast_default"),
])
def test_rules_with_two_characters(question, rule):
    assert A.route_query(question)[1] == rule


def test_search_shows_the_books_text_not_the_copy_in_the_index(monkeypatch):
    stored = {"index": 2133, "text": "old", "text_fr": "vieux", "book": "b", "chapter": "c"}
    index = SimpleNamespace(
        query=lambda **_: SimpleNamespace(matches=[SimpleNamespace(metadata=dict(stored))]),
        fetch=lambda **_: SimpleNamespace(vectors={"passage-2133": SimpleNamespace(metadata=dict(stored))}),
    )
    monkeypatch.setattr(R, "_cached_embed_query", lambda q: [0.0])
    monkeypatch.setattr(R, "get_pinecone_index", lambda: index)
    doc = R._pinecone_query("q", top_k=1, lang="fr")[0]
    assert doc.page_content == corpus.get_passage_text(2133, lang="fr")["text"]
    assert doc.metadata["_text_en"] == corpus.get_passage_text(2133)["text"]
    assert R._fetch_adjacent_passages({2133}, lang="fr")[2133] == doc.page_content


def test_an_empty_answer_ends_with_a_notice(monkeypatch):
    monkeypatch.setattr(R, "retrieve_with_fallback", lambda q, lang: (R.retrieve_passages_locally("madeleine tea"), "vector"))
    monkeypatch.setattr(R, "get_llm", lambda: _Model(""))
    result = R.query_rag("tea")
    assert result["passages"] and result["reply"] and result["generated"] is False


def test_an_empty_reflection_is_an_error(monkeypatch):
    monkeypatch.setattr(R, "get_llm", lambda: _Model(""))
    events = list(R.with_reflect_error(R.stream_reflect_response("hello")))
    assert [e["type"] for e in events] == ["error"]
    with pytest.raises(R.EmptyReply):
        R.query_reflect("hello")


def test_agent_reports_a_failed_model_and_a_recovered_one(monkeypatch):
    acc = A._PassageAccumulator()
    acc.add([{"index": 1, "text": "x"}])
    broken = SimpleNamespace(stream=lambda *a, **k: (_ for _ in ()).throw(_groq_error()))
    monkeypatch.setattr(A, "get_llm", lambda: _Model(error=_groq_error()))
    run = lambda agent: R.collect_explore(  # noqa: E731
        A._stream_agent(agent, A._build_messages("q", None), acc, preview=True, intro="", lang="en"))
    result = run(broken)
    assert result["generated"] is False and result["reply"]
    assert R.model_failed_recently()

    monkeypatch.setattr(A, "get_llm", lambda: _Model("An answer."))
    assert run(broken)["generated"] is True
    assert not R.model_failed_recently()


def test_agent_search_falls_back_to_keywords_in_the_chosen_volume(monkeypatch):
    def down(*_a, **_k):
        raise ConnectionError("down")
    monkeypatch.setattr(A, "_pinecone_query", down)
    acc = A._PassageAccumulator()
    _tools(acc)["search_passages"].invoke({"query": "Swann jealousy", "volume": 1})
    assert acc.used_keyword_search
    assert acc.passages and {p["volume"] for p in acc.passages} == {1}


def test_neighbours_skip_blank_rows():
    acc = A._PassageAccumulator()
    _tools(acc)["get_adjacent_passages"].invoke({"passage_index": 165})
    assert len(acc.passages) == 5
    assert all(p["text"] for p in acc.passages)
    assert [p["index"] for p in acc.passages] == sorted(p["index"] for p in acc.passages)
