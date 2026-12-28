"""
ProustGPT FastAPI Backend

Provides both streaming (SSE) and non-streaming endpoints for:
- RAG-based passage retrieval from Proust's "In Search of Lost Time"
- Proustian-style reflection conversations
"""
import asyncio
import json
import logging
import os
import time
import uuid
from concurrent.futures import ThreadPoolExecutor
from contextlib import asynccontextmanager
from typing import AsyncGenerator, Literal, Optional

import uvicorn
from fastapi import FastAPI, Query, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from slowapi import Limiter
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address

from config import config
import lexical
from corpus import (
    get_table_of_contents,
    get_chapter_passages,
    get_passage_text,
    get_total_passages,
    locate_passage,
)
from retrieval import (
    query_rag,
    query_reflect,
    stream_rag_response,
    stream_reflect_response,
    check_pinecone_connection,
    retrieve_passages,
    initialize_clients,
    collect_explore,
    is_model_unavailable,
    model_failed_recently,
    note_model_failure,
    reflect_unavailable_message,
    stream_passages_only,
    with_passage_fallback,
    with_reflect_error,
)
from text_utils import clean_passage_text
from agent import stream_agent_response, query_agent, needs_agent, route_query, stream_reflect_agent_response, query_reflect_agent


# =============================================================================
# Pydantic request/response models
# =============================================================================


class HistoryMessage(BaseModel):
    role: str
    content: str = Field(default="", max_length=config.MAX_QUERY_CHARS)


class QueryRequest(BaseModel):
    # B2: bound user-supplied text; B3: validate lang.
    query: Optional[str] = Field(default=None, max_length=config.MAX_QUERY_CHARS)
    message: Optional[str] = Field(default=None, max_length=config.MAX_QUERY_CHARS)
    lang: Literal["en", "fr"] = "en"
    history: Optional[list[HistoryMessage]] = None


class PassageItem(BaseModel):
    book: str
    chapter: str
    text: str
    text_fr: Optional[str] = None
    volume: Optional[int] = None
    index: Optional[int] = None
    citation_index: Optional[int] = None
    relevance_summary: Optional[str] = None


class ExploreResponse(BaseModel):
    passages: list[PassageItem] = []
    reply: str = ""
    error: Optional[str] = None
    # False when no model wrote `reply`; it then holds a plain notice.
    generated: bool = True
    # "vector" for the hosted search, "lexical" for local keyword search.
    retrieval: Literal["vector", "lexical"] = "vector"


class ReflectResponse(BaseModel):
    reply: str
    passages: list[PassageItem] = []


class SearchResponse(BaseModel):
    query: str
    lang: str
    passages: list[PassageItem] = []


class HealthResponse(BaseModel):
    # "healthy" when every feature should work, otherwise "degraded".
    status: str
    features: dict[str, str]
    corpus_passages: int
    pinecone: dict
    llm_configured: bool
    llm_failed_recently: bool
    config_valid: bool
    missing_config: list[str]


# =============================================================================
# App setup
# =============================================================================


logging.basicConfig(
    level=logging.DEBUG if config.DEBUG else logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s %(message)s",
)
logger = logging.getLogger("proust.sse")
req_logger = logging.getLogger("proust.request")


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Validate configuration and initialize API clients on startup."""
    missing = config.validate()
    if missing:
        req_logger.warning("Missing required configuration: %s", missing)
        req_logger.warning("Some features may not work. See .env.example for setup.")
    else:
        try:
            await asyncio.to_thread(initialize_clients)
            req_logger.info("API clients initialized successfully")
        except Exception as e:  # noqa: BLE001
            req_logger.warning("Failed to initialize API clients: %s", e)
            req_logger.warning("Clients will be initialized lazily on first request.")
    yield
    # NB: the module-level _SSE_EXECUTOR is intentionally NOT shut down here — it
    # lives for the process lifetime and is shared across the app's lifespan(s).


# Rate limiting (B1) — per-IP. Disabled automatically under tests via config.
limiter = Limiter(
    key_func=get_remote_address,
    enabled=config.RATE_LIMIT_ENABLED,
    default_limits=[],
)

app = FastAPI(title="ProustGPT", lifespan=lifespan)
app.state.limiter = limiter


async def _rate_limit_handler(request: Request, exc: RateLimitExceeded):
    return JSONResponse(status_code=429, content={"error": "Rate limit exceeded. Please slow down."})


app.add_exception_handler(RateLimitExceeded, _rate_limit_handler)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in config.CORS_ORIGINS.split(",") if o.strip()],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# =============================================================================
# SSE helpers
# =============================================================================


SSE_LINE_MAX = 512
SSE_DEBUG = os.getenv("PROUST_STREAM_DEBUG", "").lower() in {"1", "true", "yes", "on"}

if SSE_DEBUG:
    logger.setLevel(logging.INFO)

# Dedicated bounded executor for SSE generators (E4) so long streams can't
# starve the default thread pool (health checks, read endpoints).
_SSE_EXECUTOR = ThreadPoolExecutor(
    max_workers=config.SSE_MAX_WORKERS, thread_name_prefix="sse"
)


def _new_request_id() -> str:
    return uuid.uuid4().hex[:12]


def _sse_debug(message: str, *args) -> None:
    """Emit SSE diagnostics only when explicit stream debugging is enabled."""
    if SSE_DEBUG:
        logger.info(message, *args)


def _callable_name(fn) -> str:
    """Best-effort name for functions, partials, and test doubles."""
    return (
        getattr(fn, "__name__", None)
        or getattr(fn, "_mock_name", None)
        or fn.__class__.__name__
    )


def _next_sse_event(sync_gen) -> tuple[bool, Optional[dict]]:
    """Pull one event from a sync generator without leaking StopIteration."""
    try:
        return True, next(sync_gen)
    except StopIteration:
        return False, None


def sse_format(data: dict) -> str:
    """Format data as SSE event, splitting across multiple data: lines if needed.

    The SSE spec allows multiple `data:` lines per event — the client concatenates
    them.  Splitting large JSON payloads keeps each line under proxy line-size
    limits (e.g. Render's reverse proxy), preventing mid-JSON truncation.
    """
    payload = json.dumps(data)
    event_type = data.get("type", "?")
    size = len(payload.encode("utf-8"))
    _sse_debug("SSE event type=%s payload=%dB", event_type, size)

    if size <= SSE_LINE_MAX:
        return f"data: {payload}\n\n"

    # Split across multiple data: lines for proxy safety
    lines = []
    for i in range(0, len(payload), SSE_LINE_MAX):
        lines.append(f"data: {payload[i:i + SSE_LINE_MAX]}\n")
    lines.append("\n")  # blank line = event boundary
    _sse_debug("SSE event type=%s split into %d data lines", event_type, len(lines) - 1)
    return "".join(lines)


KEEPALIVE_INTERVAL = 15  # seconds between SSE keepalive comments


async def async_sse_generator(sync_gen_func, *args, summary: Optional[dict] = None) -> AsyncGenerator[str, None]:
    """
    Wrap a synchronous generator (from retrieval.py) into an async generator
    that yields SSE-formatted strings. Runs each next() call in a thread
    so the event loop stays unblocked.

    Sends SSE comment keepalives (`: keepalive\\n\\n`) every KEEPALIVE_INTERVAL
    seconds while waiting for the sync generator. This prevents reverse proxies
    (e.g. Render) from dropping idle connections during long blocking operations
    like Pinecone queries or Cohere reranking.

    If `summary` is provided, one structured JSON log line is emitted when the
    stream closes (K1), with token/source counts, error status, and latency.
    """
    loop = asyncio.get_running_loop()
    sync_gen = sync_gen_func(*args)
    fn_name = _callable_name(sync_gen_func)
    stream_id = f"{fn_name}:{id(sync_gen):x}"
    _sse_debug("SSE stream start id=%s fn=%s", stream_id, fn_name)
    tokens = sources = statuses = 0
    errored = False
    started = time.monotonic()
    try:
        while True:
            # Schedule next(sync_gen) on the dedicated SSE executor (E4) —
            # don't cancel it on timeout.
            future = loop.run_in_executor(_SSE_EXECUTOR, _next_sse_event, sync_gen)
            task = asyncio.ensure_future(future)

            while True:
                done, _ = await asyncio.wait({task}, timeout=KEEPALIVE_INTERVAL)
                if done:
                    break
                # Still waiting — send keepalive comment to prevent proxy timeout
                logger.debug("SSE keepalive sent")
                yield ": keepalive\n\n"

            has_event, event = task.result()
            if not has_event:
                _sse_debug("SSE stream exhausted id=%s", stream_id)
                break
            event_type = event.get("type", "?") if isinstance(event, dict) else "?"
            if event_type == "token":
                tokens += 1
            elif event_type == "sources":
                sources += 1
            elif event_type == "status":
                statuses += 1
            elif event_type == "error":
                errored = True
            _sse_debug("SSE stream id=%s yielded event=%s", stream_id, event_type)
            yield sse_format(event)
    except Exception as e:  # noqa: BLE001 — surface a generic in-band error (B4)
        errored = True
        req_logger.exception("SSE stream failure id=%s", stream_id)
        yield sse_format({"type": "error", "error": "The stream failed unexpectedly. Please try again."})
    finally:
        _sse_debug("SSE stream close id=%s", stream_id)
        if summary is not None:
            summary.update(
                tokens=tokens, sources=sources, statuses=statuses,
                errored=errored, total_ms=round((time.monotonic() - started) * 1000),
            )
            req_logger.info("request %s", json.dumps(summary))


# =============================================================================
# Health Check
# =============================================================================


@app.get("/health", response_model=HealthResponse)
async def health_check():
    """What works right now. Always 200 while the server can serve the book.

    `features` is the part to read:
      - read:    "available" whenever the corpus is loaded
      - explore: "answers", or "passages_only" when no answer can be written
      - search:  "vector", or "lexical" when the hosted index cannot be used
      - reflect: "available" or "unavailable"

    The index is contacted. The language model is not, because that costs quota:
    its state comes from whether a key is set and whether a request failed in
    the last few minutes. Cohere is judged by its key alone.
    """
    pinecone_status = await asyncio.to_thread(check_pinecone_connection)
    llm_ok = bool(config.GROQ_API_KEY) and not model_failed_recently()
    vector_ok = config.vector_search_configured() and bool(pinecone_status.get("connected"))

    return {
        "status": "healthy" if llm_ok and vector_ok else "degraded",
        "features": {
            "read": "available",
            "explore": "answers" if llm_ok else "passages_only",
            "search": "vector" if vector_ok else "lexical",
            "reflect": "available" if llm_ok else "unavailable",
        },
        "corpus_passages": get_total_passages(),
        "pinecone": pinecone_status,
        "llm_configured": bool(config.GROQ_API_KEY),
        "llm_failed_recently": model_failed_recently(),
        "config_valid": config.is_valid(),
        "missing_config": config.validate(),
    }


# =============================================================================
# Streaming Endpoints (SSE)
# =============================================================================


def _route_explore(query: str, history: Optional[list[dict]]) -> tuple[bool, str]:
    """Pick the agent or the fast path. The agent's passage search needs the
    hosted index; the fast path can fall back to keyword search, so without the
    index it is the better choice."""
    if not config.vector_search_configured():
        return False, "no_vector_search"
    return route_query(query, history)


_SSE_HEADERS = {"Cache-Control": "no-cache", "X-Accel-Buffering": "no"}


@app.post("/api/explore_lost_time/stream")
@limiter.limit(config.CHAT_RATE_LIMIT)
async def explore_lost_time_stream(request: Request, body: QueryRequest):
    """
    Streaming RAG endpoint using Server-Sent Events.

    Routes complex/follow-up queries through the LangGraph agent,
    simple queries through the fast single-shot pipeline.

    SSE events:
        {"type": "status", "status": "..."}   - Agent status updates
        {"type": "token", "token": "..."}     - Individual tokens
        {"type": "sources", "passages": [...]} - Source passages
        {"type": "metadata", ...}              - Only when something is degraded:
            "retrieval": "lexical"  passages came from local keyword search
            "generated": false      no model wrote an answer
        {"type": "done", "done": true}         - Stream complete

    When "generated" is false, one token follows it carrying a plain notice and
    "notice": true. It is a token so that clients which treat a stream without
    tokens as a dropped connection still show the passages.
    """
    query = body.query or body.message or ""

    if not query:
        return StreamingResponse(
            iter([sse_format({"type": "error", "error": "No query provided"})]),
            media_type="text/event-stream",
        )

    lang = body.lang
    history = [m.model_dump() for m in body.history] if body.history else None
    chose_agent, matched_rule = _route_explore(query, history)
    summary = {
        "request_id": _new_request_id(),
        "route": "explore",
        "chose_agent": chose_agent,
        "matched_rule": matched_rule,
        "lang": lang,
        "query_len": len(query),
    }

    def explore_events():
        if chose_agent:
            answer = stream_agent_response(query, history, lang)
        else:
            answer = stream_rag_response(query, lang, history)
        return with_passage_fallback(answer, query, lang)

    gen = async_sse_generator(explore_events, summary=summary)

    return StreamingResponse(gen, media_type="text/event-stream", headers=_SSE_HEADERS)


@app.post("/api/reflect/stream")
@limiter.limit(config.CHAT_RATE_LIMIT)
async def reflect_stream(request: Request, body: QueryRequest):
    """
    Streaming reflection endpoint using Server-Sent Events.

    Routes through the reflect agent (with optional corpus search) when
    enabled, falls back to pure LLM streaming otherwise.

    SSE events:
        {"type": "status", "status": "..."}   - Agent status updates
        {"type": "token", "token": "..."}      - Individual tokens
        {"type": "sources", "passages": [...]} - Source passages (when agent finds relevant text)
        {"type": "done", "done": true}         - Stream complete
        {"type": "error", "error": "...", "code": "model_unavailable"}
                                               - No language model; nothing is written
    """
    message = body.message or ""

    if not message:
        return StreamingResponse(
            iter([sse_format({"type": "error", "error": "No message provided"})]),
            media_type="text/event-stream",
        )

    lang = body.lang
    history = [m.model_dump() for m in body.history] if body.history else None
    summary = {
        "request_id": _new_request_id(),
        "route": "reflect",
        "chose_agent": config.REFLECT_AGENT_ENABLED,
        "lang": lang,
        "query_len": len(message),
    }

    def reflect_events():
        if config.REFLECT_AGENT_ENABLED:
            reflection = stream_reflect_agent_response(message, history, lang)
        else:
            reflection = stream_reflect_response(message, lang, history)
        return with_reflect_error(reflection, lang)

    gen = async_sse_generator(reflect_events, summary=summary)

    return StreamingResponse(gen, media_type="text/event-stream", headers=_SSE_HEADERS)


# =============================================================================
# Non-Streaming Endpoints (Backward Compatible)
# =============================================================================


@app.post("/api/explore_lost_time", response_model=ExploreResponse)
@limiter.limit(config.CHAT_RATE_LIMIT)
async def explore_lost_time(request: Request, body: QueryRequest):
    """Non-streaming RAG endpoint for passage retrieval.

    If no answer can be written, returns passages with "generated": false and a
    plain notice in "reply"."""
    query = body.query or body.message or ""

    if not query:
        return {"passages": []}

    lang = body.lang
    history = [m.model_dump() for m in body.history] if body.history else None
    request_id = _new_request_id()
    chose_agent, matched_rule = _route_explore(query, history)
    started = time.monotonic()

    try:
        if chose_agent:
            result = await asyncio.to_thread(query_agent, query, history, lang)
        else:
            result = await asyncio.to_thread(query_rag, query, lang, history)
    except Exception as e:  # noqa: BLE001 — real passages are more use than an error
        req_logger.warning("no written answer request_id=%s: %s: %s", request_id, type(e).__name__, e)
        note_model_failure(e)
        result = None

    try:
        if result is None:
            result = await asyncio.to_thread(
                lambda: collect_explore(stream_passages_only(query, lang))
            )
        generated = result.get("generated", True)
        retrieval = result.get("retrieval", "vector")
        req_logger.info("request %s", json.dumps({
            "request_id": request_id, "route": "explore", "streaming": False,
            "chose_agent": chose_agent, "matched_rule": matched_rule, "lang": lang,
            "total_ms": round((time.monotonic() - started) * 1000),
            "reply_len": len(result.get("reply", "")),
            "generated": generated, "retrieval": retrieval,
        }))
        return {
            "passages": result["passages"], "reply": result.get("reply", ""),
            "generated": generated, "retrieval": retrieval,
        }
    except Exception:  # noqa: BLE001 — log details, return generic 5xx (B4/B6)
        req_logger.exception("explore failed request_id=%s", request_id)
        return JSONResponse(
            status_code=500,
            content={"passages": [], "reply": "",
                     "error": f"Internal error (ref {request_id})."},
        )


@app.post("/api/reflect")
@limiter.limit(config.CHAT_RATE_LIMIT)
async def reflect_on_day(request: Request, body: QueryRequest):
    """Non-streaming reflection endpoint. 503 when no language model is available.

    If the model fails while the agent is working, the person still gets a short
    fixed reply (200, "generated": false), since they may have written about
    something hard."""
    message = body.message or ""

    if not message:
        return {"reply": "No message received."}

    lang = body.lang
    history = [m.model_dump() for m in body.history] if body.history else None
    request_id = _new_request_id()

    try:
        if config.REFLECT_AGENT_ENABLED:
            result = await asyncio.to_thread(query_reflect_agent, message, history, lang)
            return {"reply": result["reply"], "passages": result.get("passages", []),
                    "generated": result.get("generated", True)}
        reply = await asyncio.to_thread(query_reflect, message, lang, history)
        return {"reply": reply}
    except Exception as e:  # noqa: BLE001 — log details, return generic 5xx (B4/B6)
        note_model_failure(e)
        if is_model_unavailable(e):
            req_logger.warning("reflect unavailable request_id=%s: %s", request_id, type(e).__name__)
            # Also in "reply": existing clients show that field and ignore the status.
            notice = reflect_unavailable_message(lang)
            return JSONResponse(
                status_code=503,
                content={"reply": notice, "error": notice, "code": "model_unavailable"},
            )
        req_logger.exception("reflect failed request_id=%s", request_id)
        return JSONResponse(
            status_code=500,
            content={"reply": f"I encountered an error (ref {request_id}). Please try again."},
        )


# =============================================================================
# Read Proust Endpoints (no API keys needed)
# =============================================================================


# Read endpoints serve immutable corpus data — allow long-lived caching (E5).
_READ_CACHE_CONTROL = "public, max-age=86400"
ReadLang = Literal["en", "fr", "both"]

_READING_PATHS_FILE = os.path.join(os.path.dirname(__file__), "reading_paths.json")
_reading_paths_cache: Optional[dict] = None


def _load_reading_paths() -> dict:
    """Load and cache the guided reading-paths data (H4)."""
    global _reading_paths_cache
    if _reading_paths_cache is None:
        try:
            with open(_READING_PATHS_FILE, encoding="utf-8") as f:
                _reading_paths_cache = json.load(f)
        except (OSError, json.JSONDecodeError) as e:
            req_logger.warning("Failed to load reading_paths.json: %s", e)
            _reading_paths_cache = {"paths": {}}
    return _reading_paths_cache


@app.get("/api/read/paths")
async def read_paths(response: Response):
    """Return the guided reading paths (New-to-Proust journeys)."""
    response.headers["Cache-Control"] = _READ_CACHE_CONTROL
    return _load_reading_paths()


@app.get("/api/read/toc")
async def read_toc(
    response: Response,
    lang: ReadLang = Query("en", description="Language for names: en or fr"),
):
    """Return the full table of contents for browsing."""
    response.headers["Cache-Control"] = _READ_CACHE_CONTROL
    return get_table_of_contents(lang=lang)


@app.get("/api/read/locate")
async def read_locate(
    response: Response,
    index: int = Query(..., ge=1, description="Passage index to locate"),
):
    """Resolve a passage index to its reading page location."""
    result = locate_passage(index)
    if result is None:
        return {"error": "Passage not found"}
    response.headers["Cache-Control"] = _READ_CACHE_CONTROL
    return result


@app.get("/api/read/chapter")
async def read_chapter(
    response: Response,
    volume: int = Query(..., description="Volume number (1-7)"),
    chapter: str = Query(..., max_length=200, description="Chapter name"),
    offset: int = Query(0, ge=0, description="Passage offset"),
    limit: int = Query(20, ge=1, le=100, description="Number of passages"),
    lang: ReadLang = Query("en", description="Text language: en, fr, or both"),
):
    """Return paginated passages for a chapter."""
    result = get_chapter_passages(volume, chapter, offset, limit, lang=lang)
    if result is None:
        return {"error": "Chapter not found", "passages": []}
    response.headers["Cache-Control"] = _READ_CACHE_CONTROL
    return result


@app.get("/api/read/passage_text")
async def read_passage_text(
    response: Response,
    index: int = Query(..., ge=1, description="Passage index"),
    lang: ReadLang = Query("en", description="Text language: en, fr, or both"),
):
    """Return text for a single passage, optionally in French."""
    result = get_passage_text(index, lang=lang)
    if result is None:
        return {"error": "Passage not found"}
    response.headers["Cache-Control"] = _READ_CACHE_CONTROL
    return result


@app.get("/api/read/search", response_model=SearchResponse)
@limiter.limit(config.READ_RATE_LIMIT)
def read_search(
    request: Request,
    response: Response,
    q: str = Query(..., min_length=1, max_length=config.MAX_QUERY_CHARS,
                   description="Words to look for, in the language given by lang"),
    lang: Literal["en", "fr"] = Query("en", description="Text to search: en or fr"),
    volume: Optional[int] = Query(None, ge=1, le=7, description="Only this volume"),
    limit: int = Query(10, ge=1, le=50, description="Number of passages"),
):
    """Find passages by the words in them, best match first. Needs no API keys.

    This matches words, not meanings, and ignores accents and most word endings.
    Each passage has its English and French text; open it in the reader with
    /api/read/locate?index=...
    """
    passages = [
        {
            **{k: p.get(k) for k in ("book", "chapter", "volume", "index")},
            "text": clean_passage_text(p.get("text", "")),
            "text_fr": p.get("text_fr") or "",
        }
        for p in lexical.search(q, lang=lang, limit=limit, volume=volume)
    ]
    response.headers["Cache-Control"] = _READ_CACHE_CONTROL
    return {"query": q, "lang": lang, "passages": passages}


# =============================================================================
# Static file serving (production: Docker serves frontend + backend together)
# =============================================================================

if config.SERVE_STATIC and os.path.isdir(config.STATIC_DIR):
    app.mount("/assets", StaticFiles(directory=os.path.join(config.STATIC_DIR, "assets")), name="static-assets")

    @app.get("/{full_path:path}")
    async def spa_catch_all(request: Request, full_path: str):
        """Serve static files if they exist, otherwise index.html for SPA routing."""
        if full_path:
            file_path = os.path.join(config.STATIC_DIR, full_path)
            # Prevent path traversal
            if os.path.realpath(file_path).startswith(os.path.realpath(config.STATIC_DIR)) \
               and os.path.isfile(file_path):
                return FileResponse(file_path)
        return FileResponse(os.path.join(config.STATIC_DIR, "index.html"))


# =============================================================================
# Main
# =============================================================================


if __name__ == "__main__":
    uvicorn.run("server:app", host="0.0.0.0", port=config.PORT, reload=config.DEBUG)
