"""
LangChain orchestration for ProustGPT.
Provides embeddings (Cohere), LLM (Groq), reranking (Cohere),
vector store (Pinecone SDK), and RAG retrieval + streaming.

When a key is missing or a provider fails, Explore falls back to keyword search
over the local corpus (lexical.py) and says that no answer was written.
"""
import logging
import re
import threading
import time
from collections import OrderedDict
from typing import Callable, Generator, Optional

from groq import APIError as GroqAPIError
from langchain_cohere import CohereEmbeddings, CohereRerank
from langchain_groq import ChatGroq
from langchain_core.documents import Document
from pinecone import Pinecone

try:
    from langsmith import traceable
except ImportError:
    # langsmith not installed — provide a no-op decorator
    def traceable(*args, **kwargs):  # type: ignore[misc]
        def decorator(fn):
            return fn
        if args and callable(args[0]):
            return args[0]
        return decorator

import lexical
from care_prompts import REFLECT_CARE, REFLECT_CARE_FR
from citations import CitationFilter
from config import config
from corpus import get_passage_text
from text_utils import clean_passage_text

logger = logging.getLogger("proust.retrieval")


class ModelNotConfigured(ValueError):
    """Raised when the language model is needed but has no API key."""


class SearchNotConfigured(ValueError):
    """Raised when the hosted passage search is missing an API key."""


class EmptyReply(RuntimeError):
    """Raised when the language model answers with no text at all."""


def is_model_unavailable(exc: BaseException) -> bool:
    """True when the language model has no key or its provider failed, as
    opposed to a fault in our own code. An empty reply counts as a failure."""
    return isinstance(exc, (ModelNotConfigured, EmptyReply, GroqAPIError))


# ── SSE preview truncation ────────────────────────────────────────────────────

SSE_TEXT_PREVIEW = 200


def _preview_passage(p: dict) -> dict:
    """Return a copy with truncated text for SSE transport.

    Frontend lazy-loads full text via /api/read/passage_text on expand.
    """
    preview = dict(p)
    for key in ("text", "text_fr"):
        val = preview.get(key, "")
        if len(val) > SSE_TEXT_PREVIEW:
            preview[key] = val[:SSE_TEXT_PREVIEW] + "\u2026"
            preview["_truncated"] = True
    return preview


# ── Module-level singletons (lazy loaded) ────────────────────────────────────

_embeddings: Optional[CohereEmbeddings] = None
_llm: Optional[ChatGroq] = None
_agent_llm: Optional[ChatGroq] = None
_reranker: Optional[CohereRerank] = None
_pinecone_client: Optional[Pinecone] = None
_pinecone_index = None


def get_embeddings() -> CohereEmbeddings:
    global _embeddings
    if _embeddings is None:
        _embeddings = CohereEmbeddings(
            model=config.COHERE_EMBED_MODEL,
            cohere_api_key=config.COHERE_API_KEY,
            request_timeout=config.COHERE_TIMEOUT,
            max_retries=2,
        )
    return _embeddings


def get_llm() -> ChatGroq:
    global _llm
    if _llm is None:
        if not config.GROQ_API_KEY:
            raise ModelNotConfigured("GROQ_API_KEY not configured")
        _llm = ChatGroq(
            model=config.LLM_MODEL_NAME,
            api_key=config.GROQ_API_KEY,
            temperature=config.LLM_TEMPERATURE,
            max_tokens=config.LLM_MAX_TOKENS,
            request_timeout=config.GROQ_TIMEOUT,
            max_retries=config.GROQ_MAX_RETRIES,
            reasoning_effort=config.LLM_REASONING_EFFORT or None,
        )
    return _llm


def get_agent_llm() -> ChatGroq:
    """LLM tuned for tool-calling: lower temperature for reliable structured
    tool calls (A8), separate from the higher-temperature generation LLM."""
    global _agent_llm
    if _agent_llm is None:
        if not config.GROQ_API_KEY:
            raise ModelNotConfigured("GROQ_API_KEY not configured")
        _agent_llm = ChatGroq(
            model=config.LLM_MODEL_NAME,
            api_key=config.GROQ_API_KEY,
            temperature=config.AGENT_TEMPERATURE,
            max_tokens=config.LLM_MAX_TOKENS,
            request_timeout=config.GROQ_TIMEOUT,
            max_retries=config.GROQ_MAX_RETRIES,
            reasoning_effort=config.LLM_REASONING_EFFORT or None,
        )
    return _agent_llm


def get_reranker() -> CohereRerank:
    global _reranker
    if _reranker is None:
        _reranker = CohereRerank(
            model=config.COHERE_RERANK_MODEL,
            cohere_api_key=config.COHERE_API_KEY,
            top_n=config.RERANK_TOP_N,
        )
    return _reranker


def get_pinecone_client() -> Pinecone:
    global _pinecone_client
    if _pinecone_client is None:
        if not config.PINECONE_API_KEY:
            raise ValueError("PINECONE_API_KEY not configured")
        _pinecone_client = Pinecone(api_key=config.PINECONE_API_KEY)
    return _pinecone_client


def get_pinecone_index():
    global _pinecone_index
    if _pinecone_index is None:
        client = get_pinecone_client()
        _pinecone_index = client.Index(config.PINECONE_INDEX_NAME)
    return _pinecone_index


def initialize_clients() -> None:
    """Eagerly initialize all API clients at startup.

    Calling this removes the 1-3 second cold-start penalty on the first user
    request by creating the Cohere embeddings, Groq LLM, Cohere reranker,
    and Pinecone index connections ahead of time.
    """
    get_embeddings()
    get_llm()
    get_agent_llm()
    get_reranker()
    get_pinecone_index()


# ── Caching (E1/E2) ───────────────────────────────────────────────────────────
# Simple thread-safe TTL+LRU caches. We cache only *retrieval* (embeddings,
# vector results, health stats) — never generation output.

class _TTLCache:
    """Thread-safe bounded cache with per-entry TTL and LRU eviction."""

    def __init__(self, maxsize: int, ttl: float):
        self._maxsize = maxsize
        self._ttl = ttl
        self._data: "OrderedDict[object, tuple[float, object]]" = OrderedDict()
        self._lock = threading.Lock()
        self.hits = 0
        self.misses = 0

    def get(self, key):
        with self._lock:
            item = self._data.get(key)
            if item is None:
                self.misses += 1
                return None
            ts, value = item
            if time.monotonic() - ts > self._ttl:
                del self._data[key]
                self.misses += 1
                return None
            self._data.move_to_end(key)
            self.hits += 1
            return value

    def set(self, key, value):
        with self._lock:
            self._data[key] = (time.monotonic(), value)
            self._data.move_to_end(key)
            while len(self._data) > self._maxsize:
                self._data.popitem(last=False)

    def clear(self):
        with self._lock:
            self._data.clear()


_embed_cache = _TTLCache(maxsize=512, ttl=config.RETRIEVAL_CACHE_TTL)
_retrieval_cache = _TTLCache(
    maxsize=config.RETRIEVAL_CACHE_SIZE, ttl=config.RETRIEVAL_CACHE_TTL
)


def _cached_embed_query(query: str) -> list[float]:
    """Embed a query, reusing a recent identical embedding when available."""
    cached = _embed_cache.get(query)
    if cached is not None:
        return cached
    vector = get_embeddings().embed_query(query)
    _embed_cache.set(query, vector)
    return vector


# ── Prompts ───────────────────────────────────────────────────────────────────

REFLECT_SYSTEM_PROMPT = """You are a wise, reflective conversationalist in the spirit of Marcel Proust. You help the reader contemplate their inner life, drawing on themes of memory, time, sensation, and the self.
Write in flowing prose paragraphs — no lists, no headings. Use *italics* sparingly. Match length to the question's depth. End with one thoughtful question to invite deeper reflection.""" + REFLECT_CARE

REFLECT_SYSTEM_PROMPT_FR = """Vous êtes un conversateur sage et réfléchi dans l'esprit de Marcel Proust. Vous aidez le lecteur à contempler sa vie intérieure, en vous appuyant sur les thèmes de la mémoire, du temps, de la sensation et du moi.
Écrivez en paragraphes de prose fluide — pas de listes, pas de titres. Utilisez les *italiques* avec parcimonie. Adaptez la longueur à la profondeur de la question. Terminez par une question réfléchie pour inviter à une réflexion plus profonde. Répondez en français.""" + REFLECT_CARE_FR

_RAG_FALLBACK_TEMPLATE = """You are a literary companion for Marcel Proust's "In Search of Lost Time."
Write in flowing prose — no lists, no headings. Be concise: aim for 2-3 short paragraphs. Quote brief phrases from the passages directly rather than summarizing at length. Do not restate the question. End with one thoughtful follow-up question to deepen the reader's exploration.

When your answer draws on a specific passage, include [1], [2], etc. at the end of the relevant sentence. If no specific passage is needed, answer without bracketed references.

Context passages:
{context}

Reader's question: {question}"""

_RAG_FALLBACK_TEMPLATE_FR = """Vous êtes un compagnon littéraire pour « À la recherche du temps perdu » de Marcel Proust.
Écrivez en prose fluide — pas de listes, pas de titres. Soyez concis : visez 2-3 courts paragraphes. Citez de brèves phrases des passages directement. Ne reformulez pas la question. Terminez par une question de suivi réfléchie pour approfondir l'exploration du lecteur. Répondez en français.

Lorsque votre réponse s'appuie sur un passage spécifique, incluez [1], [2], etc. à la fin de la phrase concernée. Si aucun passage spécifique n'est nécessaire, répondez sans références entre crochets.

Passages de contexte :
{context}

Question du lecteur : {question}"""


def _get_reflect_prompt(lang: str = "en") -> str:
    return REFLECT_SYSTEM_PROMPT_FR if lang == "fr" else REFLECT_SYSTEM_PROMPT


def _get_rag_fallback_template(lang: str = "en") -> str:
    return _RAG_FALLBACK_TEMPLATE_FR if lang == "fr" else _RAG_FALLBACK_TEMPLATE


# ── Conversation history helpers (C1/C4) ──────────────────────────────────────

_CITATION_MARKER = re.compile(r"\s*\[\d+\]")

_CONDENSE_PROMPT = """Rewrite the reader's follow-up as a single standalone search query that captures its full meaning using context from the conversation. Return ONLY the rewritten query — no preamble, no quotes.

Conversation so far:
{history}

Follow-up: {query}

Standalone query:"""


def strip_citation_markers(text: str) -> str:
    """Remove inline [1]/[2] citation markers from assistant text before replay,
    so stale markers referencing invisible passages don't leak into new turns."""
    return _CITATION_MARKER.sub("", text or "").strip()


def cap_history(history: Optional[list[dict]], max_turns: Optional[int] = None) -> list[dict]:
    """Return at most the last `max_turns` exchanges of history (a turn ≈ one
    user + one assistant message), stripping citation markers from assistant
    turns. Guards against unbounded client-supplied history (C4/B2)."""
    if not history:
        return []
    if max_turns is None:
        max_turns = config.MAX_HISTORY_TURNS
    trimmed = history[-(max_turns * 2):]
    out: list[dict] = []
    for m in trimmed:
        role = m.get("role", "user")
        content = m.get("content", "") or ""
        if role == "assistant":
            content = strip_citation_markers(content)
        out.append({"role": role, "content": content[: config.MAX_QUERY_CHARS]})
    return out


def _condense_query(query: str, history: Optional[list[dict]]) -> str:
    """Turn a follow-up into a standalone retrieval query using recent context.

    Only invoked when there is prior history; falls back to the raw query on any
    failure so the fast path never breaks on condensation issues."""
    if not history:
        return query
    recent = cap_history(history, max_turns=2)
    if not recent:
        return query
    transcript = "\n".join(
        f"{m['role']}: {m['content'][:500]}" for m in recent
    )
    try:
        resp = get_agent_llm().invoke(
            _CONDENSE_PROMPT.format(history=transcript, query=query)
        )
        condensed = (resp.content or "").strip().strip('"')
        if condensed and len(condensed) <= 300:
            return condensed
    except Exception:
        pass
    return query


# ── Retrieval helpers ─────────────────────────────────────────────────────────

@traceable(name="pinecone_query")
def _pinecone_query(
    query: str,
    top_k: int,
    lang: str = "en",
    metadata_filter: dict | None = None,
) -> list[Document]:
    query_vector = _cached_embed_query(query)

    index = get_pinecone_index()
    query_kwargs: dict = dict(
        vector=query_vector,
        top_k=top_k,
        include_metadata=True,
        namespace=lang,
    )
    if metadata_filter:
        query_kwargs["filter"] = metadata_filter
    results = index.query(**query_kwargs)

    docs = []
    for match in results.matches:
        metadata = match.metadata or {}
        text_en = metadata.pop("text", "")
        text_fr = metadata.pop("text_fr", "")
        text_en, text_fr = _book_text(metadata.get("index"), text_en, text_fr)
        # Use French text when requested; fall back to English if FR is empty
        if lang == "fr" and text_fr:
            page_content = text_fr
        else:
            page_content = text_en
        # Store both texts in metadata for downstream use
        metadata["_text_en"] = text_en
        metadata["_text_fr"] = text_fr
        docs.append(Document(page_content=page_content, metadata=metadata))
    return docs


# ── Context stitching ─────────────────────────────────────────────────────────

def _starts_mid_sentence(text: str) -> bool:
    stripped = text.lstrip()
    if not stripped:
        return False
    # Also treat leading "..." as mid-sentence continuation
    cleaned = re.sub(r'^[.\u2026]+\s*', '', stripped)
    if not cleaned:
        return False
    return cleaned[0].islower() or stripped.startswith('...') or stripped.startswith('\u2026')


def _ends_mid_sentence(text: str) -> bool:
    stripped = text.rstrip()
    if not stripped:
        return False
    # Strip trailing "..." or "…" before checking — these are truncation markers
    cleaned = re.sub(r'[.\u2026]{2,}$', '', stripped).rstrip()
    if not cleaned:
        return True  # Only had ellipsis, definitely mid-sentence
    return cleaned[-1] not in '.!?"\u201d\u2019'


def _last_n_sentences(text: str, n: int = 2, max_chars: int = 400) -> str:
    """Grab the last n sentences (or up to max_chars) from text."""
    parts = re.split(r'(?<=[.!?])\s+', text.strip())
    if not parts:
        return ""
    selected = parts[-n:]
    result = " ".join(selected)
    if len(result) > max_chars:
        result = result[-max_chars:]
    return result


def _first_n_sentences(text: str, n: int = 2, max_chars: int = 400) -> str:
    """Grab the first n sentences (or up to max_chars) from text."""
    stripped = text.strip()
    parts = re.split(r'(?<=[.!?])\s+', stripped)
    if not parts:
        return ""
    selected = parts[:n]
    result = " ".join(selected)
    if len(result) > max_chars:
        result = result[:max_chars]
    return result


def _fetch_adjacent_passages(indices: set[int], lang: str = "en") -> dict[int, str]:
    if not indices:
        return {}
    ids = [f"passage-{i}" for i in indices]
    index = get_pinecone_index()
    result = index.fetch(ids=ids, namespace=lang)
    texts = {}
    for vec_id, vec_data in result.vectors.items():
        idx = int(vec_id.replace("passage-", ""))
        text_en, text_fr = _book_text(
            idx, vec_data.metadata.get("text", ""), vec_data.metadata.get("text_fr", ""))
        texts[idx] = (lang == "fr" and text_fr) or text_en
    return texts


def _book_text(index, text_en: str, text_fr: str) -> tuple[str, str]:
    """The passage as the reader shows it. The index stores its own copy of the
    text, which keeps old mistakes until it is ingested again."""
    p = get_passage_text(int(index), lang="both") if index is not None else None
    if not p:
        return text_en, text_fr
    return p["text"] or text_en, p["text_fr"] or ""


@traceable(name="stitch_context")
def _stitch_context(
    docs: list[Document],
    lang: str = "en",
    fetch: Optional[Callable[..., dict[int, str]]] = None,
) -> list[Document]:
    needed: set[int] = set()
    for doc in docs:
        idx = doc.metadata.get("index")
        if idx is None:
            continue
        if _starts_mid_sentence(doc.page_content) and idx > 1:
            needed.add(idx - 1)
        if _ends_mid_sentence(doc.page_content):
            needed.add(idx + 1)

    adjacent = (fetch or _fetch_adjacent_passages)(needed, lang=lang)

    stitched = []
    for doc in docs:
        idx = doc.metadata.get("index")
        text = doc.page_content

        if idx is not None:
            if _starts_mid_sentence(text) and (idx - 1) in adjacent:
                prev_tail = _last_n_sentences(adjacent[idx - 1])
                if prev_tail:
                    text = f"...{prev_tail} {text}"

            if _ends_mid_sentence(text) and (idx + 1) in adjacent:
                next_head = _first_n_sentences(adjacent[idx + 1])
                if next_head:
                    text = f"{text} {next_head}..."

        stitched.append(Document(page_content=text, metadata=doc.metadata))

    return stitched


# ── Passage formatting ────────────────────────────────────────────────────────

def _format_passages(docs: list[Document], relevance_summaries: list[str] | None = None, lang: str = "en") -> list[dict]:
    passages = []
    for i, doc in enumerate(docs):
        text_en = doc.metadata.get("_text_en", "") or doc.page_content
        text_fr = doc.metadata.get("_text_fr", "")
        p = {
            "book": doc.metadata.get("book", "Unknown"),
            "chapter": doc.metadata.get("chapter", "Unknown"),
            "text": clean_passage_text(text_en),
            "text_fr": clean_passage_text(text_fr) if text_fr else "",
            "volume": doc.metadata.get("volume"),
            "index": doc.metadata.get("index"),
            "citation_index": i + 1,
        }
        if relevance_summaries and i < len(relevance_summaries):
            p["relevance_summary"] = relevance_summaries[i]
        passages.append(p)
    return passages


@traceable(name="retrieve_passages")
def retrieve_passages(query: str, lang: str = "en") -> list[Document]:
    cache_key = (query, lang)
    cached = _retrieval_cache.get(cache_key)
    if cached is not None:
        # Return copies so downstream mutation can't corrupt the cache.
        return [Document(page_content=d.page_content, metadata=dict(d.metadata)) for d in cached]

    if not config.vector_search_configured():
        raise SearchNotConfigured("PINECONE_API_KEY and COHERE_API_KEY are both required")

    candidates = _pinecone_query(query, top_k=config.RETRIEVAL_CANDIDATES, lang=lang)
    reranker = get_reranker()
    reranked = list(reranker.compress_documents(candidates, query))
    stitched = _stitch_context(reranked, lang=lang)
    _retrieval_cache.set(cache_key, stitched)
    return stitched


# ── Local fallback (no API keys needed) ───────────────────────────────────────

def _local_adjacent_passages(indices: set[int], lang: str = "en") -> dict[int, str]:
    found = {i: get_passage_text(i, lang=lang) for i in indices}
    return {i: p["text"] for i, p in found.items() if p}


def retrieve_passages_locally(
    query: str, lang: str = "en", limit: Optional[int] = None, volume: Optional[int] = None,
) -> list[Document]:
    """Keyword search over the local corpus, in the shape retrieve_passages returns."""
    docs = []
    for p in lexical.search(query, lang=lang, limit=limit or config.RERANK_TOP_N, volume=volume):
        text, text_fr = p.get("text", ""), p.get("text_fr") or ""
        docs.append(Document(
            page_content=text_fr if lang == "fr" else text,
            metadata={
                **{k: p.get(k) for k in ("book", "chapter", "volume", "index")},
                "_text_en": text,
                "_text_fr": text_fr,
            },
        ))
    return _stitch_context(docs, lang=lang, fetch=_local_adjacent_passages)


def retrieve_with_fallback(query: str, lang: str = "en") -> tuple[list[Document], str]:
    """Return (documents, source), where source is "vector" for the hosted
    search or "lexical" when that could not be used."""
    try:
        return retrieve_passages(query, lang=lang), "vector"
    except SearchNotConfigured:
        pass
    except Exception as e:  # noqa: BLE001 — any provider failure has the same remedy
        logger.warning("Hosted search failed, using local keyword search: %s", e)
    return retrieve_passages_locally(query, lang=lang), "lexical"


_NO_ANSWER_NOTICE = {
    "en": "No written answer was generated, because the language model is unavailable. "
          "These passages from the book were found by searching for your question.",
    "fr": "Aucune réponse n\u2019a été rédigée, car le modèle de langage est indisponible. "
          "Ces passages du livre ont été trouvés en cherchant votre question.",
}
_NO_PASSAGES_NOTICE = {
    "en": "No answer was generated, because no passage in the book matched those words. "
          "Try a character, a place, or a phrase you remember.",
    "fr": "Aucune réponse n\u2019a été rédigée, car aucun passage du livre ne correspond à ces mots. "
          "Essayez un personnage, un lieu ou une phrase dont vous vous souvenez.",
}
_REFLECT_UNAVAILABLE = {
    "en": "Reflect needs a language model, and it is unavailable right now. "
          "You can still read and search the book.",
    "fr": "Le mode « Réfléchir » a besoin d\u2019un modèle de langage, indisponible pour le moment. "
          "Vous pouvez toujours lire le livre et y faire des recherches.",
}


def reflect_unavailable_message(lang: str = "en") -> str:
    return _REFLECT_UNAVAILABLE.get(lang, _REFLECT_UNAVAILABLE["en"])


def _no_answer_events(lang: str, source: str, passage_count: int) -> Generator[dict, None, None]:
    """End a stream that has no written answer: a flag, a plain notice, done.

    The notice is sent as a token because clients treat a stream with no tokens
    as a dropped connection, and discard its passages."""
    notices = _NO_ANSWER_NOTICE if passage_count else _NO_PASSAGES_NOTICE
    yield {
        "type": "metadata", "generated": False, "retrieval": source,
        "passage_count": passage_count,
    }
    yield {"type": "token", "token": notices.get(lang, notices["en"]), "notice": True}
    yield {"type": "done", "done": True}


def stream_passages_only(query: str, lang: str = "en") -> Generator[dict, None, None]:
    """Answer an Explore question with passages and a notice, without a model."""
    docs, source = retrieve_with_fallback(query, lang)
    for p in _format_passages(docs, lang=lang):
        yield {"type": "sources", "passages": [_preview_passage(p)]}
    yield from _no_answer_events(lang, source, len(docs))


def with_passage_fallback(
    events: Generator[dict, None, None], query: str, lang: str = "en",
) -> Generator[dict, None, None]:
    """Pass an Explore event stream through; if it fails before any answer text,
    finish with passages and a notice instead of an error.

    A failure part-way through an answer is re-raised: a half-written answer
    followed by "no answer was generated" would be false."""
    source, passage_count, answering = "vector", 0, False
    try:
        for event in events:
            if event["type"] == "token":
                answering = True
            elif event["type"] == "sources":
                passage_count += len(event["passages"])
            elif event["type"] == "metadata":
                source = event.get("retrieval", source)
            yield event
        return
    except Exception as e:  # noqa: BLE001 — real passages are more use than an error
        note_model_failure(e)
        if answering:
            raise
        logger.warning("No written answer: %s: %s", type(e).__name__, e)

    if passage_count:
        yield from _no_answer_events(lang, source, passage_count)
    else:
        yield from stream_passages_only(query, lang)


def with_reflect_error(
    events: Generator[dict, None, None], lang: str = "en",
) -> Generator[dict, None, None]:
    """Pass a Reflect stream through, turning a missing or failed model into an
    error that says so. There is no fallback: nothing here may write in its place."""
    try:
        yield from events
    except Exception as e:  # noqa: BLE001 — re-raised unless the model is the cause
        note_model_failure(e)
        if not is_model_unavailable(e):
            raise
        logger.warning("Reflect unavailable: %s: %s", type(e).__name__, e)
        yield {"type": "error", "error": reflect_unavailable_message(lang), "code": "model_unavailable"}


def collect_explore(events: Generator[dict, None, None]) -> dict:
    """Gather an Explore stream into the non-streaming response shape."""
    result: dict = {"reply": "", "passages": [], "generated": True, "retrieval": "vector"}
    for event in events:
        if event["type"] == "token":
            result["reply"] += event["token"]
        elif event["type"] == "sources":
            result["passages"].extend(event["passages"])
        elif event["type"] == "metadata":
            result.update({k: event[k] for k in ("generated", "retrieval") if k in event})
    return result


# ── Repetition detection ─────────────────────────────────────────────────────

def _detect_repetition(text: str, window: int = 60, threshold: int = 3) -> bool:
    """Return True if the tail of `text` contains a repeated phrase loop."""
    tail = text[-window * threshold:]
    if len(tail) < window * 2:
        return False
    # Check if the last `window` chars appear multiple times in the tail
    pattern = tail[-window:]
    count = tail.count(pattern)
    return count >= threshold


# ── Public API ────────────────────────────────────────────────────────────────

@traceable(name="stream_rag_response")
def stream_rag_response(
    query: str,
    lang: str = "en",
    history: Optional[list[dict]] = None,
) -> Generator[dict, None, None]:
    """
    Stream a RAG response: retrieve passages, then stream one LLM call.

    When `history` is provided (a follow-up on the fast path), the query is
    condensed into a standalone retrieval query and the recent exchange is
    replayed to the generation LLM so follow-ups stay coherent (C1).

    Yields:
        - {"type": "token", "token": "..."} for each token/chunk
        - {"type": "sources", "passages": [...]} for retrieved passages
        - {"type": "metadata", "retrieval": "lexical"} when the hosted search
          could not be used and passages came from local keyword search
        - {"type": "done", "done": True} when complete
    """
    search_query = _condense_query(query, history)
    docs, source = retrieve_with_fallback(search_query, lang=lang)
    if not docs:
        # Nothing to ground an answer in, so do not ask the model for one.
        yield from _no_answer_events(lang, source, 0)
        return
    if source != "vector":
        yield {"type": "metadata", "retrieval": source, "passage_count": len(docs)}
    passages = _format_passages(docs, lang=lang)

    # Send sources as individual events with truncated text (A6) so each stays
    # well under proxy buffer limits (~500B vs 5-60KB).
    # Frontend lazy-loads full text on card expand.
    for p in passages:
        yield {"type": "sources", "passages": [_preview_passage(p)]}

    context = "\n\n---\n\n".join(
        f"[{i+1}] {doc.page_content}"
        for i, doc in enumerate(docs)
    )
    prompt = _get_rag_fallback_template(lang).format(context=context, question=query)

    llm = get_llm()
    # Replay recent turns so follow-ups have conversational context.
    messages: list = []
    for m in cap_history(history, max_turns=4):
        if m["role"] == "user":
            messages.append({"role": "user", "content": m["content"]})
        elif m["role"] == "assistant":
            messages.append({"role": "assistant", "content": m["content"]})
    messages.append({"role": "user", "content": prompt})

    accumulated = ""
    # Every passage has been sent, so a marker is good if its number was listed.
    citations = CitationFilter(lambda n: 1 <= n <= len(passages))
    for chunk in llm.stream(messages):
        if chunk.content:
            clear_model_failure()
            accumulated += chunk.content
            text = citations.feed(chunk.content)
            if text:
                yield {"type": "token", "token": text}
            if _detect_repetition(accumulated):
                break
    rest = citations.finish()
    if rest:
        yield {"type": "token", "token": rest}
    if not accumulated.strip():
        # A reasoning model can spend its whole budget before writing anything.
        logger.warning("The model returned an empty answer")
        yield from _no_answer_events(lang, source, len(docs))
        return

    yield {"type": "done", "done": True}


def query_rag(query: str, lang: str = "en", history: Optional[list[dict]] = None) -> dict:
    """
    Execute a RAG query (non-streaming).

    Returns:
        Dictionary with 'reply', 'passages', 'generated' and 'retrieval' keys.
    """
    return collect_explore(stream_rag_response(query, lang=lang, history=history))


def _reflect_messages(message: str, lang: str, history: Optional[list[dict]]) -> list[dict]:
    """Earlier turns are included so that something said before is not lost."""
    return [
        {"role": "system", "content": _get_reflect_prompt(lang)},
        *(
            {"role": m["role"], "content": m["content"]}
            for m in cap_history(history)
            if m["role"] in ("user", "assistant")
        ),
        {"role": "user", "content": message},
    ]


def stream_reflect_response(
    message: str, lang: str = "en", history: Optional[list[dict]] = None
) -> Generator[dict, None, None]:
    """
    Stream a reflection response token by token.

    Yields:
        - {"type": "token", "token": "..."} for each token
        - {"type": "done", "done": True} when complete
    """
    llm = get_llm()
    messages = _reflect_messages(message, lang, history)

    accumulated = ""
    for chunk in llm.stream(messages):
        if chunk.content:
            clear_model_failure()
            accumulated += chunk.content
            yield {"type": "token", "token": chunk.content}
            if _detect_repetition(accumulated):
                break
    if not accumulated.strip():
        raise EmptyReply("The model returned an empty reply")

    yield {"type": "done", "done": True}


def query_reflect(message: str, lang: str = "en", history: Optional[list[dict]] = None) -> str:
    """Generate a Proustian reflection response (non-RAG)."""
    llm = get_llm()
    messages = _reflect_messages(message, lang, history)
    response = llm.invoke(messages)
    if not (response.content or "").strip():
        raise EmptyReply("The model returned an empty reply")
    return response.content


# When the model last failed. A key being set says nothing about whether the
# provider answers, and checking on every health poll would spend quota, so
# /health reports what real requests ran into.
_model_failed_at: Optional[float] = None


def note_model_failure(exc: BaseException) -> None:
    """Remember a provider failure. Other exceptions are ignored."""
    global _model_failed_at
    if isinstance(exc, GroqAPIError):
        _model_failed_at = time.monotonic()


def clear_model_failure() -> None:
    global _model_failed_at
    _model_failed_at = None


def model_failed_recently() -> bool:
    return (
        _model_failed_at is not None
        and time.monotonic() - _model_failed_at < config.HEALTH_STATS_TTL
    )


_health_cache: dict = {"ts": 0.0, "value": None}
_health_lock = threading.Lock()


def check_pinecone_connection() -> dict:
    """Check if Pinecone is properly configured and accessible.

    The Pinecone `describe_index_stats` result is cached module-level for
    HEALTH_STATS_TTL seconds so frequent health polling (Render/Docker every
    ~30s) doesn't hammer Pinecone on every hit (E2)."""
    now = time.monotonic()
    with _health_lock:
        if (
            _health_cache["value"] is not None
            and now - _health_cache["ts"] < config.HEALTH_STATS_TTL
        ):
            return _health_cache["value"]

    result = _check_pinecone_connection_uncached()
    # Only cache successful connections; retry failures on the next poll.
    if result.get("connected"):
        with _health_lock:
            _health_cache["ts"] = time.monotonic()
            _health_cache["value"] = result
    return result


def _check_pinecone_connection_uncached() -> dict:
    if not config.PINECONE_API_KEY:
        return {"connected": False, "error": "PINECONE_API_KEY not configured"}
    try:
        index = get_pinecone_index()
        stats = index.describe_index_stats()
        return {
            "connected": True,
            "details": {
                "index_name": config.PINECONE_INDEX_NAME,
                "total_vectors": stats.total_vector_count,
                "dimension": stats.dimension,
                "namespaces": {
                    ns: {"vector_count": ns_stats.vector_count}
                    for ns, ns_stats in (stats.namespaces or {}).items()
                },
            },
        }
    except Exception as e:
        return {
            "connected": False,
            "error": str(e),
        }
