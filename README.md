Initial Screen:
![screenshot](screenshot-1.png)


# ProustGPT

A full-stack web application combining RAG (Retrieval-Augmented Generation) with agentic multi-step reasoning and introspective AI conversation for exploring Marcel Proust's *In Search of Lost Time* (*A la recherche du temps perdu*) — in both English and French.

**Three ways in:**
1. **Explore Lost Time** — An agentic RAG system that retrieves passages, traces character arcs across volumes, and builds multi-step literary analysis — with bilingual support
2. **Reflect on My Day** — Introspective conversation in Proust's style, with optional corpus access when your experience echoes Proust's themes
3. **Read** — The full text of all seven volumes, in English, French, or side by side. This needs no API keys

## Try it without keys

**[Read and search the novel in your browser](https://realtobyfu.github.io/proust-gpt/demo/)**, in English and French. It is a static page: no server, no account, and no language model. The last volume is in French only there, because its 1931 English translation is still under US copyright until the end of 2026.

A local run without keys can also read, and answers a question with the passages that share its words. It says that no answer was written. Meaning-based search needs Cohere and Pinecone keys; written answers need a Groq key.

## Technology Stack

### Frontend
- **React** + **TypeScript** (Vite)
- **Styled Components** with transient props
- **React Router** with split-view layout
- **i18next** for bilingual interface (EN/FR)
- Server-Sent Events (SSE) for streaming responses

### Backend
- **FastAPI** with streaming SSE endpoints
- **LangGraph** for agentic tool orchestration (ReAct agent)
- **Groq API** with `openai/gpt-oss-120b` (set by `LLM_MODEL_NAME`)
- **Cohere** embed-v4.0 (1536-dim multilingual embeddings) + rerank-v3.5
- **Pinecone** serverless vector database
- **Docker** support for containerized deployment

## Agentic RAG Architecture

[Interactive architecture deep dive](https://realtobyfu.github.io/proust-gpt/architecture.html)

Every query flows through a **complexity router** that decides whether to use fast single-step RAG or a multi-step LangGraph ReAct agent. Simple questions get fast answers; complex queries — comparisons across volumes, character arc tracing — get multi-step reasoning with tool use.

```mermaid
flowchart TB
    Q["User Query<br/>(EN or FR)"] --> R{"Complexity<br/>Router"}

    R -->|"Simple query"| RAG["Fast RAG Pipeline"]
    R -->|"Complex query<br/>(comparisons,<br/>cross-volume analysis)"| Agent["LangGraph ReAct Agent"]

    RAG --> Embed["Cohere embed-v4.0"]
    Embed --> Pinecone["Pinecone (k=20)"]
    Pinecone --> Rerank["Cohere rerank-v3.5 (top 5)"]
    Rerank --> LLM["Groq LLM"]

    Agent -->|"Think → Act → Observe"| Tools

    subgraph Tools ["Agent Tools"]
        direction LR
        API["search_passages<br/>(optional volume filter)"]
        Free["get_adjacent_passages<br/>get_chapter_overview<br/>find_character_mentions<br/>get_toc"]
    end

    Tools -->|"Loop (step limit)"| Agent
    Agent --> LLM

    LLM --> SSE["SSE Stream<br/>status → sources → tokens → done"]
```

### Complexity Routing

The router looks at the wording of the query to decide the path:

- **Fast RAG** — Single-step retrieval for straightforward questions (faster, cheaper)
- **Agent** — Multi-step reasoning for queries involving comparisons (`compare`, `contrast`, `how does X change`), cross-volume analysis (`across volumes`, `evolution`), or several questions at once

A follow-up question does not by itself call the agent: the fast path rewrites it into a standalone question using the conversation so far.

### Agent Tools

The Explore agent has access to 5 tools — 4 of which are **free** (no API calls, pure in-memory operations):

| Tool | API Calls | Description |
|------|-----------|-------------|
| `search_passages` | Yes | Semantic search, across the corpus or within one volume |
| `get_adjacent_passages` | Free | Read surrounding passages for context |
| `get_chapter_overview` | Free | First passages of a chapter |
| `find_character_mentions` | Free | In-memory text search for character names |
| `get_toc` | Free | Full table of contents |

### Two Agent Modes

```mermaid
flowchart LR
    subgraph Explore ["Explore Mode — 5 tools"]
        direction TB
        E1["search_passages"]
        E2["get_adjacent_passages"]
        E3["get_chapter_overview"]
        E4["find_character_mentions"]
        E5["get_toc"]
    end

    subgraph Reflect ["Reflect Mode — 3 tools"]
        direction TB
        R1["search_passages"]
        R2["get_adjacent_passages"]
        R3["find_character_mentions"]
    end

    Explore ~~~ Reflect
```

- **Explore agent** — All 5 tools, optimized for literary analysis. Will search, cross-reference, and build multi-passage arguments.
- **Reflect agent** — 3 tools, used sparingly. The default mode is pure conversation — the agent only reaches into the corpus when the user's experience genuinely echoes a Proustian theme.

### Streaming Status Events

The frontend shows which tool the agent is using in real-time — e.g., *"Searching for passages about jealousy..."* or *"Reading surrounding passages near #4521..."* — so the user understands what's happening during multi-step reasoning.

### RAG Pipeline Detail

For both fast RAG and agent tool calls, retrieval follows the same core pipeline:

1. **Query** — User asks a question (English or French)
2. **Embed** — Cohere embed-v4.0 (multilingual, 1536-dim)
3. **Retrieve** — Pinecone vector search (k=20 candidates)
4. **Rerank** — Cohere rerank-v3.5 (top 5)
5. **Generate** — Groq API, streaming

The index has two namespaces over the same passage ids: `en`, embedded from the English, and `fr`, embedded from the French. The interface language chooses which one is searched. Both store the English and the French text in metadata.

## Bilingual Alignment Pipeline

The app serves Proust's text in both English and French. Aligning two translations passage-by-passage is non-trivial because the English and French texts have different paragraph structures — the English comes from Standard Ebooks (Moncrieff translation, vols 1-6) and Project Gutenberg Australia (Hudson translation, vol 7), while the French comes from Wikisource (original Proust text). Translators often split, merge, or restructure paragraphs differently.

### The Problem

A naive approach — aligning paragraphs by their position (paragraph 5 in EN = paragraph 5 in FR) — breaks down when paragraph counts differ. For example, Volume 3 Chapter 1 has 872 EN paragraphs but only 417 FR paragraphs. Proportional position mapping produces systematic drift: by the end of a long chapter, the French text can be pages off from the English. This means users reading the corpus would see French text that doesn't correspond to the English passage beside it.

### How the committed corpus was made

`backend/parsed_clean_bilingual.json` was produced in three steps:

1. **Anchor** (`align_sentences.py`, offline) — Names spelled the same in both languages (Swann, Combray, Balbec) are matched in order. Between two matched names, paragraphs are paired by position. An error cannot spread past the next name.
2. **Refine** (`refine_alignment.py`, Cohere embeddings) — Passages that came out too long, or with very uneven English and French, were split into sentences and matched again by meaning.
3. **Repair** (`repair_french_alignment.py`, offline) — See below.

### What was wrong, and what the repair did

An earlier version of this page claimed 99.98% French coverage. That was not true of the committed file. 406 of the 12,153 passages with English had no French beside them (283 in volume 2), and counting blanks understated the problem: many other passages sat beside French from a different page. In volume 2 the English chapter "Madame Swann at Home" had been matched with a French part that ends well before the chapter does, so the text after it drifted.

The French itself was in the file, on the wrong rows. The repair learns a word table from the corpus, finds the best in-order match between the French and the English, and moves the boundaries. It does not change English text, passage ids, or the order of the French.

| | Before | After |
|---|---|---|
| English passages with no French | 406 | 6 |
| Rewritten rows: names in the English that also appear in the French beside it | 68.1% | 96.6% |

The second figure comes from `--validate`, which hides 23 shared names from the aligner and then uses them as the check. Rows the repair left alone score 94.9% on the same check. It is not a hand-checked accuracy figure. Boundaries can still be a clause off, and very short passages are the least reliable. Where the two editions put sentences in a different order, the script leaves the old pairing, so a few stretches (for example passages 4430 to 4442) are still partly wrong.

The corpus has 12,544 rows. 377 of them hold no text in either language, left over from the original chunking. They are kept because the gold set and the search index refer to passages by number.

### Pipeline Scripts

Run from the `backend/` directory:

```bash
# 1. Download English corpus (Standard Ebooks vols 1-6, PG Australia vol 7)
python scripts/download_english_corpus.py

# 2. Download French corpus (Wikisource)
python scripts/download_french_corpus.py

# 3. Align. This OVERWRITES parsed_clean_bilingual.json with new passage ids,
#    which invalidates evals/gold.json and the hosted index
python scripts/align_sentences.py

# 4. Refine uneven passages (requires COHERE_API_KEY; also renumbers passages)
python scripts/refine_alignment.py --apply

# 5. Move displaced French back (offline, a few minutes; ids are kept)
python scripts/repair_french_alignment.py              # report only
python scripts/repair_french_alignment.py --validate   # the check described above
python scripts/repair_french_alignment.py --apply

# 6. Verify alignment quality
python scripts/verify_alignment.py

# 7. Ingest into Pinecone. Needed after any change to the text: searches rank
#    passages by what was last ingested (the text shown is always the local one).
python scripts/ingest_pinecone.py --index proust-index-v3
```

To work on the French text only, start at step 5.

## Frontend Features

- **Split-view layout** — Chat panel alongside a ReaderPanel with draggable divider
- **PassageCard** — Carousel display with bilingual toggle, bookmarks, and volume/chapter metadata
- **Citation linking** — `[1]`, `[2]` references in the AI response highlight the corresponding passage in the ReaderPanel
- **Conversation sessions** — Persistent chat history in localStorage with session management
- **Full-text reading** — Browse all 7 volumes with table of contents, paginated chapters, and reading progress tracking
- **i18n** — Full English and French interface via i18next (separate from the bilingual corpus text)

## Setup

### Prerequisites
- **Node.js** (version 18+)
- **Python 3.11+**
- API keys for Pinecone, Groq, and Cohere, to ask questions. Reading works without them

### Frontend

```bash
npm install
npm run dev          # Start dev server at localhost:5173
npm run build        # Production build
```

### Backend

```bash
cd backend
python3 -m venv venv && source venv/bin/activate
pip install -r requirements-dev.txt   # or requirements.txt to run the server only
cp .env.example .env
# Edit .env with your PINECONE_API_KEY, GROQ_API_KEY, COHERE_API_KEY
python server.py     # Start server at localhost:5000
```

### Docker

```bash
cp backend/.env.example backend/.env   # docker-compose reads this file
docker-compose up --build              # Frontend and backend together on localhost:8000
```

### Dependencies

`backend/requirements.txt` pins every package, direct and indirect, for Python 3.11, so two builds of the image install the same versions. Edit `requirements.in` or `requirements-dev.in` and recompile with the command at the top of `requirements.in`.

### Environment Variables

The server starts without any of these. The first three are needed for meaning-based search and written answers.

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `PINECONE_API_KEY` | Yes | — | Pinecone vector database |
| `GROQ_API_KEY` | Yes | — | Groq LLM API |
| `COHERE_API_KEY` | Yes | — | Cohere embeddings and reranking |
| `PINECONE_INDEX_NAME` | No | `proust-index-v3` | Pinecone index name |
| `LLM_MODEL_NAME` | No | `openai/gpt-oss-120b` | LLM model |
| `LLM_REASONING_EFFORT` | No | `low` | Set it to empty for a model without this setting |
| `AGENT_ENABLED` | No | `True` | Enable agentic orchestration for Explore mode |
| `REFLECT_AGENT_ENABLED` | No | `True` | Enable corpus access for Reflect mode |
| `AGENT_MAX_STEPS` | No | `4` | Max tool calls per agent query |

## API Endpoints

**Streaming (SSE):**
- `POST /api/explore_lost_time/stream` — Streaming RAG with agentic orchestration
- `POST /api/reflect/stream` — Streaming reflection conversation

**Non-Streaming:**
- `POST /api/explore_lost_time` — RAG retrieval, returns `{passages, reply}`
- `POST /api/reflect` — Introspective response, returns `{reply}`

**Reading (no keys needed):**
- `GET /api/read/toc` — Volumes and chapters
- `GET /api/read/chapter` — A page of passages (`volume`, `chapter`, `offset`, `limit`, `lang=en|fr|both`)
- `GET /api/read/search` — Keyword search over the text
- `GET /api/read/passage_text` — One passage by `index`
- `GET /api/read/locate` — Where a passage sits in the reading view
- `GET /api/read/paths` — Guided reading paths

**Health:**
- `GET /health` — Health check: Pinecone and LLM status, and which features work now

### SSE Event Format

```json
{"type": "status", "status": "Searching for passages about jealousy..."}
{"type": "sources", "passages": [...]}
{"type": "token", "token": "..."}
{"type": "done", "done": true}
{"type": "error", "error": "..."}
```

## Project Structure

```
src/                          # React frontend (Vite + TypeScript)
├── App.tsx                   # Routes: / → Landing, /chat → Chat, /read → Read, /about → About
├── ChatPage.tsx              # Main chat interface with streaming
├── ReadPage.tsx              # Full-text reading with TOC and pagination
├── LandingPage.tsx
├── AboutPage.tsx
├── components/
│   ├── ReaderPanel.tsx       # Split-view reading panel
│   ├── PassageCard.tsx       # Passage display with carousel and bilingual toggle
│   ├── MarkdownMessage.tsx   # Markdown renderer for chat messages
│   ├── ReadingView.tsx       # Paginated chapter reading
│   ├── TableOfContents.tsx   # Volume/chapter navigation
│   ├── BookmarkDropdown.tsx  # Bookmark management
│   ├── LanguageSwitcher.tsx  # UI language toggle (EN/FR)
│   └── TextLanguageSwitcher.tsx  # Passage text language toggle
├── hooks/
│   ├── useStreamingQuery.ts  # SSE streaming with status events
│   ├── useChatSessions.ts    # Conversation session management
│   ├── useReadingProgress.ts # Reading position tracking
│   └── useLocalStorage.ts    # Persistent storage
├── contexts/
│   └── LanguageContext.tsx    # Global language state
└── i18n/
    ├── index.ts              # i18next initialization
    └── locales/
        ├── en.json           # English translations
        └── fr.json           # French translations

backend/                      # FastAPI + Python
├── server.py                 # API endpoints (streaming + non-streaming)
├── agent.py                  # LangGraph ReAct agent with tool orchestration
├── retrieval.py              # RAG pipeline (Groq, Cohere, Pinecone)
├── config.py                 # Configuration (Pydantic BaseSettings)
├── corpus.py                 # Local corpus loading (bilingual)
├── reading_paths.json        # Guided reading paths
├── text_utils.py             # Text cleaning (OCR artifact fixes)
├── scripts/
│   ├── download_english_corpus.py   # EN from Standard Ebooks + PG Australia
│   ├── download_french_corpus.py    # FR from Wikisource
│   ├── align_sentences.py          # Alignment by shared names
│   ├── refine_alignment.py         # Re-match uneven passages (Cohere)
│   ├── repair_french_alignment.py  # Move displaced French back (offline)
│   ├── verify_alignment.py         # Alignment quality checks
│   └── ingest_pinecone.py          # Pinecone ingestion
├── tests/
│   ├── conftest.py
│   ├── test_agent.py
│   ├── test_alignment.py
│   ├── test_retrieval_logic.py
│   ├── test_server.py
│   └── test_text_utils.py
├── requirements.in / .txt    # Server dependencies, and their pinned versions
├── requirements-dev.in / .txt      # The same plus tests and corpus scripts
└── parsed_clean_bilingual.json     # The bilingual corpus (12,544 rows)

evals/                        # Retrieval evaluation: gold set, harness, dated results

Dockerfile                    # Containerized deployment
docker-compose.yml
```

## Work in Progress

- [ ] Complete the Combray gallery page

## License

This project is licensed under the [Apache 2.0 License](LICENSE).

## Acknowledgments

- **Marcel Proust** — for writing the greatest novel of the 20th century
- **C.K. Scott Moncrieff** — English translation (Standard Ebooks edition)
- **Wikisource** — French public domain text
- **Cohere** — multilingual embeddings for cross-language alignment
- **Groq** — fast LLM inference
- **LangGraph** — agentic orchestration framework
