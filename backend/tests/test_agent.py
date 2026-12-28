"""
Tests for the LangGraph agent layer (Workstream J1/J2).

These run without API keys: the router and passage-accumulation logic are pure,
and the streaming generator is exercised against a *fake* agent that mimics
LangGraph's ``stream_mode=["updates", "messages"]`` output. This covers the
correctness fixes A1 (concurrency), A2 (adjacency grounding), A3 (citation
integrity), A4 (graceful degrade) and A8 (tool-call leak suppression).
"""
import json
import re
import threading
import time
from pathlib import Path

import pytest
from langchain_core.language_models.chat_models import BaseChatModel, generate_from_stream
from langchain_core.messages import AIMessage, AIMessageChunk, HumanMessage
from langchain_core.outputs import ChatGenerationChunk
from langgraph.errors import GraphRecursionError

import agent as A


# ── J1.1 Router accuracy gold set ─────────────────────────────────────────────

# (query, should_route_to_agent). Includes French comparative queries (C3).
ROUTER_GOLD = [
    # Fast path — simple lookups
    ("what is a madeleine?", False),
    ("Tell me about Combray", False),
    ("Describe the narrator's bedroom", False),
    ("Who is Odette?", False),
    ("the taste of the tea", False),
    ("qu'est-ce qu'une madeleine ?", False),
    ("Parlez-moi de Combray", False),
    # Agent path — comparative / multi-hop / evolution
    ("compare Swann and Charlus", True),
    ("comparison of jealousy in Swann and the narrator", True),
    ("how does Albertine change over time", True),
    ("trace the arc of the narrator's love", True),
    ("the relationship between Swann and Odette", True),
    ("what happens next after the goodnight kiss", True),
    ("which volume treats jealousy more deeply", True),
    ("how does Swann's jealousy evolve", True),
    # French agent-path
    ("comparez Swann et Charlus", True),
    ("comparaison entre Swann et Odette", True),
    ("quel volume traite le plus de la jalousie", True),
    ("la relation entre Swann et Odette", True),
    ("comment la jalousie évolue-t-elle", True),
]


def test_router_accuracy_meets_threshold():
    correct = sum(1 for q, expected in ROUTER_GOLD if A.needs_agent(q) == expected)
    accuracy = correct / len(ROUTER_GOLD)
    assert accuracy >= 0.9, f"Router accuracy {accuracy:.0%} below threshold"


def _labelled_queries(split: str) -> list[dict]:
    path = Path(__file__).resolve().parents[2] / "evals" / "router" / "queries.json"
    rows = json.loads(path.read_text(encoding="utf-8"))
    return [r for r in rows if r["split"] == split]


@pytest.mark.parametrize("split", ["dev", "test"])
@pytest.mark.parametrize("lang", ["en", "fr"])
def test_router_agrees_with_labelled_queries(split, lang):
    """Regression guard; see evals/router/README.md for what it does not show."""
    rows = [r for r in _labelled_queries(split) if r["lang"] == lang]
    wrong = [r["query"] for r in rows if A.needs_agent(r["query"]) != (r["label"] == "agent")]
    assert len(wrong) / len(rows) <= 0.1, wrong


def test_router_reads_a_simile_as_one_scene():
    assert A.needs_agent("What does the narrator compare the steeples to?") is False


def test_route_query_returns_rule():
    chose, rule = A.route_query("compare Swann and Charlus")
    assert chose is True and rule == "comparison"
    chose, rule = A.route_query("what is a madeleine?")
    assert chose is False and rule == "fast_default"


def test_router_does_not_force_agent_on_long_history():
    """C2: a simple turn-3 query routes fast even with prior history."""
    history = [
        {"role": "user", "content": "hi"},
        {"role": "assistant", "content": "hello"},
        {"role": "user", "content": "tell me more"},
        {"role": "assistant", "content": "sure"},
    ]
    assert A.needs_agent("what is a madeleine?", history) is False


def test_router_multi_question_routes_to_agent():
    assert A.needs_agent("Who is Swann? How does he change?") is True


# ── J2 Passage accumulator (A1/A2/A3) ─────────────────────────────────────────

def test_accumulator_dedupes_and_numbers_monotonically():
    acc = A._PassageAccumulator()
    b1 = acc.add([{"index": 5, "text": "a"}, {"index": 9, "text": "b"}])
    assert [p["citation_index"] for p in b1] == [1, 2]
    # index 9 already seen -> reuse cite 2; index 12 -> new cite 3
    b2 = acc.add([{"index": 9, "text": "b"}, {"index": 12, "text": "c"}])
    assert [p["citation_index"] for p in b2] == [2, 3]
    assert len(acc.passages) == 3


def test_render_batch_exposes_global_index_for_adjacency():
    """A2: the model must see the corpus #index to call get_adjacent_passages."""
    acc = A._PassageAccumulator()
    batch = acc.add([{"index": 812, "text": "scene", "book": "B", "chapter": "C"}])
    rendered = A._render_batch(batch)
    assert "passage #812" in rendered
    assert "[1]" in rendered


# ── Fake agent harness for streaming tests ────────────────────────────────────

class _FakeAgent:
    """Mimics agent.stream(stream_mode=["updates","messages"])."""

    def __init__(self, acc, *, tool_batch=None, tokens=None, raise_recursion=False):
        self.acc = acc
        self.tool_batch = tool_batch or []
        self.tokens = tokens or []
        self.raise_recursion = raise_recursion

    def stream(self, inp, config=None, stream_mode=None):
        if self.tool_batch:
            tc = {"name": "search_passages", "args": {"query": "x"}, "id": "1"}
            yield ("updates", {"agent": {"messages": [AIMessage(content="", tool_calls=[tc])]}})
            self.acc.add(self.tool_batch)  # simulate the tool populating sources
        if self.raise_recursion:
            raise GraphRecursionError("recursion limit")
        for tok in self.tokens:
            yield ("messages", (AIMessageChunk(content=tok), {"langgraph_node": "agent"}))


def _run(agent, acc, lang="en"):
    return list(
        A._stream_agent(agent, [HumanMessage(content="q")], acc,
                        preview=True, intro="Thinking...", lang=lang)
    )


def test_stream_event_order_and_sources_before_tokens():
    acc = A._PassageAccumulator()
    fa = _FakeAgent(
        acc,
        tool_batch=[{"index": 5, "text": "t", "book": "B", "chapter": "C"}],
        tokens=["Answer ", "here [1]."],
    )
    events = _run(fa, acc)
    types = [e["type"] for e in events]
    assert types[0] == "status"
    assert "sources" in types and "token" in types
    assert types.index("sources") < types.index("token")  # sources first
    assert types[-1] == "done"
    assert "error" not in types


def test_citation_integrity_every_marker_has_a_source():
    """A3: each [n] in the reply maps to an emitted source n."""
    acc = A._PassageAccumulator()
    fa = _FakeAgent(
        acc,
        tool_batch=[
            {"index": 5, "text": "a", "book": "B", "chapter": "C"},
            {"index": 9, "text": "b", "book": "B", "chapter": "C"},
        ],
        tokens=["Swann [1] and Odette [2]."],
    )
    events = _run(fa, acc)
    reply = "".join(e["token"] for e in events if e["type"] == "token")
    source_cites = {e["passages"][0]["citation_index"] for e in events if e["type"] == "sources"}
    used = {int(n) for n in re.findall(r"\[(\d+)\]", reply)}
    assert used <= source_cites, f"orphan citations {used - source_cites}"


def test_preview_truncation_on_sources():
    acc = A._PassageAccumulator()
    long_text = "word " * 200  # >200 chars
    fa = _FakeAgent(acc, tool_batch=[{"index": 1, "text": long_text, "book": "B", "chapter": "C"}],
                    tokens=["ok [1]"])
    events = _run(fa, acc)
    src = next(e for e in events if e["type"] == "sources")
    assert len(src["passages"][0]["text"]) <= 205  # 200 + ellipsis


def test_graceful_degrade_on_recursion_limit(monkeypatch):
    """A4: recursion limit -> answer from gathered evidence, no error event."""
    class _FakeLLM:
        def stream(self, prompt):
            for t in ["From ", "evidence [1]."]:
                yield AIMessageChunk(content=t)

    monkeypatch.setattr(A, "get_llm", lambda: _FakeLLM())
    acc = A._PassageAccumulator()
    fa = _FakeAgent(acc, tool_batch=[{"index": 3, "text": "ev", "book": "B", "chapter": "C"}],
                    raise_recursion=True)
    events = _run(fa, acc)
    types = [e["type"] for e in events]
    reply = "".join(e["token"] for e in events if e["type"] == "token")
    assert "error" not in types
    assert types[-1] == "done"
    assert "sources" in types
    assert "evidence" in reply


def test_tool_call_leak_is_suppressed(monkeypatch):
    """A8: tool-call JSON leaking as content is not streamed to the user."""
    class _FakeLLM:
        def stream(self, prompt):
            yield AIMessageChunk(content="fallback answer")

    monkeypatch.setattr(A, "get_llm", lambda: _FakeLLM())
    acc = A._PassageAccumulator()
    fa = _FakeAgent(
        acc,
        tool_batch=[{"index": 1, "text": "x", "book": "B", "chapter": "C"}],
        tokens=['{"name": "search_passages"', ', "arguments": {}}'],
    )
    events = _run(fa, acc)
    streamed = "".join(e["token"] for e in events if e["type"] == "token")
    assert '"name"' not in streamed  # raw tool-call JSON never reaches the user


# ── The real LangGraph loop, with a scripted model ────────────────────────────
# The fake agent above only yields what we imagined LangGraph yields. These run
# the actual graph and tools over the bundled corpus.

class _ScriptedModel(BaseChatModel):
    """Each turn is (text, character to look up or None). The last one repeats."""

    turns: list
    calls: int = 0

    @property
    def _llm_type(self):
        return "scripted"

    def bind_tools(self, tools, **kwargs):
        return self

    def _stream(self, messages, stop=None, run_manager=None, **kwargs):
        text, character = self.turns[min(self.calls, len(self.turns) - 1)]
        self.calls += 1
        parts = [AIMessageChunk(content=w) for w in re.findall(r"\S+\s*", text)]
        if character:
            parts.append(AIMessageChunk(content="", tool_call_chunks=[{
                "name": "find_character_mentions", "args": json.dumps({"character": character}),
                "id": f"call-{self.calls}", "index": 0, "type": "tool_call_chunk",
            }]))
        for message in parts:
            chunk = ChatGenerationChunk(message=message)
            if run_manager:
                run_manager.on_llm_new_token(message.content, chunk=chunk)
            yield chunk

    def _generate(self, messages, stop=None, run_manager=None, **kwargs):
        return generate_from_stream(self._stream(messages, stop, run_manager))


def _run_graph(monkeypatch, turns, *, lang="en", stream=A.stream_agent_response, fallback=()):
    """Return (events, reply, prompts given to the tool-free fallback model)."""
    prompts = []

    class _Fallback:
        def stream(self, prompt):
            prompts.append(prompt)
            if isinstance(fallback, Exception):
                raise fallback
            for t in fallback:
                yield AIMessageChunk(content=t)

    monkeypatch.setattr(A, "get_agent_llm", lambda: _ScriptedModel(turns=turns))
    monkeypatch.setattr(A, "get_llm", lambda: _Fallback())
    events = list(stream("q", lang=lang))
    assert events[-1]["type"] == "done"
    return events, "".join(e.get("token", "") for e in events), prompts


def _assert_every_marker_opens(events):
    """Each [n] must follow the source it points to."""
    seen, text = set(), ""
    for e in events:
        if e["type"] == "sources":
            seen |= {p["citation_index"] for p in e["passages"]}
        elif e["type"] == "token":
            text += e["token"]
            assert {int(n) for n in re.findall(r"\[(\d+)\]", text)} <= seen


def test_graph_never_shows_tool_output_as_the_answer(monkeypatch):
    events, reply, _ = _run_graph(monkeypatch, [("", "Swann"), ("Swann waits [1].", None)])
    assert reply == "Swann waits [1]."
    _assert_every_marker_opens(events)


def test_graph_drops_a_citation_with_no_passage(monkeypatch):
    events, reply, _ = _run_graph(
        monkeypatch, [("", "Swann"), ("Swann waits [1]. Odette is late [42].", None)])
    assert reply == "Swann waits [1]. Odette is late."


def test_graph_sends_sources_found_after_a_preamble(monkeypatch):
    events, reply, _ = _run_graph(
        monkeypatch, [("Let me look.", "Swann"), ("Swann waits [1].", None)])
    assert reply == "Let me look.\n\nSwann waits [1]."
    assert any(e["type"] == "sources" for e in events)
    _assert_every_marker_opens(events)


def test_graph_answers_from_evidence_when_steps_run_out(monkeypatch):
    events, reply, prompts = _run_graph(
        monkeypatch, [("Still looking.", "Swann")], fallback=["Swann waits [1][", "99]."])
    assert len(prompts) == 1
    assert reply.endswith("Swann waits [1].")
    assert "need more steps" not in reply
    _assert_every_marker_opens(events)


def test_graph_says_so_when_no_answer_can_be_written(monkeypatch):
    _, reply, _ = _run_graph(monkeypatch, [("", "Swann")], fallback=RuntimeError("down"))
    assert reply == A._NO_ANSWER["en"]


def test_failed_search_leaves_no_citation_behind(monkeypatch):
    """Nothing is found either way, and the model cites a passage regardless."""
    def fail(*args, **kwargs):
        raise RuntimeError("search is down")

    monkeypatch.setattr(A, "_pinecone_query", fail)
    acc = A._PassageAccumulator()
    explore_tools, _ = A._build_tools("en", acc)
    result = explore_tools[0].invoke({"query": "zzyzx"})
    assert "No passages found" in result and acc.passages == []
    events = _run(_FakeAgent(acc, tokens=["The tea returns [", "1]."]), acc)
    assert "".join(e.get("token", "") for e in events) == "The tea returns."


def test_model_error_after_search_still_answers(monkeypatch):
    class _Breaks(_FakeAgent):
        def stream(self, *args, **kwargs):
            yield from super().stream(*args, **kwargs)
            raise RuntimeError("model error")

    class _LLM:
        def stream(self, prompt):
            yield AIMessageChunk(content="From evidence [1].")

    monkeypatch.setattr(A, "get_llm", lambda: _LLM())
    acc = A._PassageAccumulator()
    events = _run(_Breaks(acc, tool_batch=[{"index": 1, "text": "x"}]), acc)
    assert "".join(e.get("token", "") for e in events) == "From evidence [1]."

    acc = A._PassageAccumulator()
    with pytest.raises(RuntimeError):  # nothing found: the server reports the error
        _run(_Breaks(acc), acc)


def test_split_tool_call_leak_is_suppressed(monkeypatch):
    class _LLM:
        def stream(self, prompt):
            yield AIMessageChunk(content="A real answer.")

    monkeypatch.setattr(A, "get_llm", lambda: _LLM())
    acc = A._PassageAccumulator()
    fa = _FakeAgent(acc, tool_batch=[{"index": 1, "text": "x"}],
                    tokens=['{"', 'name', '": "search_passages"}'])
    assert "".join(e.get("token", "") for e in _run(fa, acc)) == "A real answer."


def test_french_reader_is_quoted_french():
    acc = A._PassageAccumulator()
    batch = acc.add([{"index": 1, "text": "For a long time", "text_fr": "Longtemps"}])
    assert "Longtemps" in A._render_batch(batch, lang="fr")
    assert "For a long time" in A._render_batch(batch, lang="en")


def test_parallel_tools_never_share_a_citation_number():
    class _SlowIndex(int):
        def __hash__(self):  # widens the gap between numbering and storing
            time.sleep(0.005)
            return int.__hash__(self)

    acc = A._PassageAccumulator()
    threads = [
        threading.Thread(target=acc.add, args=([{"index": _SlowIndex(n + i)} for i in range(5)],))
        for n in (0, 100, 200)
    ]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    assert [p["citation_index"] for p in acc.passages] == list(range(1, 16))


# ── Reflect: someone writing about their own life ─────────────────────────────
# These check what we send and what happens on failure. Whether a live model
# follows the instructions is not tested anywhere.

@pytest.mark.parametrize("prompt, care", [
    (A.REFLECT_AGENT_SYSTEM_PROMPT, A.REFLECT_CARE),
    (A.REFLECT_AGENT_SYSTEM_PROMPT_FR, A.REFLECT_CARE_FR),
    (A._REFLECT_DEGRADE, A.REFLECT_CARE),
    (A._REFLECT_DEGRADE_FR, A.REFLECT_CARE_FR),
])
def test_every_reflect_prompt_ends_with_the_care_instructions(prompt, care):
    assert prompt.endswith(care)


def test_reflect_fallback_replies_to_the_person(monkeypatch):
    """Not with the Explore template, which answers a question from passages."""
    _, reply, prompts = _run_graph(
        monkeypatch, [("", "Swann")], stream=A.stream_reflect_agent_response,
        fallback=["I am ", "listening."])
    assert reply == "I am listening."
    system, *conversation = prompts[0]
    assert system.content == A._REFLECT_DEGRADE
    assert conversation[-1].content == "q"


@pytest.mark.parametrize("lang", ["en", "fr"])
def test_reflect_failure_never_asks_the_person_to_rephrase(monkeypatch, lang):
    _, reply, _ = _run_graph(
        monkeypatch, [("", None)], lang=lang, stream=A.stream_reflect_agent_response,
        fallback=RuntimeError("down"))
    assert reply == A._REFLECT_NO_REPLY[lang]


def test_reflect_replies_even_when_the_model_errors(monkeypatch):
    class _Down(_FakeAgent):
        def stream(self, *args, **kwargs):
            raise RuntimeError("model error")
            yield

    def no_llm():
        raise RuntimeError("down")

    monkeypatch.setattr(A, "get_llm", no_llm)
    acc = A._PassageAccumulator()
    events = list(A._stream_agent(
        _Down(acc), [HumanMessage(content="q")], acc,
        preview=True, intro="Reflecting...", lang="en", reflect=True))
    assert "".join(e.get("token", "") for e in events) == A._REFLECT_NO_REPLY["en"]


def test_two_interleaved_streams_do_not_leak_passages():
    """A1 regression: concurrent requests must not share passage state."""
    results = {}

    def worker(name, index, text):
        acc = A._PassageAccumulator()
        fa = _FakeAgent(acc, tool_batch=[{"index": index, "text": text, "book": "B", "chapter": "C"}],
                        tokens=[f"answer {name} [1]"])
        events = _run(fa, acc)
        srcs = [e["passages"][0] for e in events if e["type"] == "sources"]
        results[name] = [s["index"] for s in srcs]

    t1 = threading.Thread(target=worker, args=("A", 100, "alpha"))
    t2 = threading.Thread(target=worker, args=("B", 200, "beta"))
    t1.start(); t2.start(); t1.join(); t2.join()

    # Each stream sees ONLY its own passage — no cross-request contamination.
    assert results["A"] == [100]
    assert results["B"] == [200]
