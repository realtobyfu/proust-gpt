"""Citations on the one-search path, memory in plain Reflect, and blank rows."""
from types import SimpleNamespace

import corpus
import retrieval as R
from care_prompts import REFLECT_CARE, REFLECT_CARE_FR
from langchain_core.documents import Document


class _Model:
    def __init__(self, *chunks):
        self.chunks, self.seen = chunks, None

    def stream(self, messages):
        self.seen = messages
        return (SimpleNamespace(content=c) for c in self.chunks)


def test_fast_answer_drops_a_citation_to_a_passage_it_was_not_given(monkeypatch):
    docs = [Document(page_content=t, metadata={"index": i, "book": "b", "chapter": "c"}) for i, t in enumerate("ab", 1)]
    monkeypatch.setattr(R, "retrieve_with_fallback", lambda q, lang: (docs, "vector"))
    monkeypatch.setattr(R, "get_llm", lambda: _Model("Tea [1", "] and time [7]", ", both [1, 2]."))
    events = list(R.stream_rag_response("tea"))
    text = "".join(e["token"] for e in events if e["type"] == "token")
    assert text == "Tea [1] and time, both [1][2]."
    assert events[-1]["type"] == "done"


def test_plain_reflect_sees_earlier_messages_and_the_care_instructions(monkeypatch):
    model = _Model("I am here.")
    monkeypatch.setattr(R, "get_llm", lambda: model)
    history = [{"role": "user", "content": "earlier"}, {"role": "assistant", "content": "yes"}]
    list(R.stream_reflect_response("now", history=history))
    assert [m["content"] for m in model.seen[1:]] == ["earlier", "yes", "now"]
    assert REFLECT_CARE in model.seen[0]["content"]
    assert REFLECT_CARE_FR in R._get_reflect_prompt("fr")


def test_blank_rows_are_not_shown_but_can_still_be_located():
    blank = next(p for p in corpus.get_all_passages() if not p.get("text") and not p.get("text_fr"))
    place = corpus.locate_passage(blank["index"])
    page = corpus.get_chapter_passages(place["volume"], place["chapter"], place["page"] * 20, 20, lang="both")
    assert page["passages"]
    assert all(p["text"] or p["text_fr"] for p in page["passages"])
