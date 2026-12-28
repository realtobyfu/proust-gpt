# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

ProustGPT is a full-stack web application combining RAG (Retrieval-Augmented Generation) with introspective AI conversation for exploring Marcel Proust's *In Search of Lost Time*.

**Modes:**
1. **Explore Lost Time** - RAG-based passage retrieval from Proust's text
2. **Reflect on My Day** - Introspective conversation in Proust's style
3. **Read** - The full text, EN, FR or side by side. Works without API keys

## Commands

### Frontend (from project root)
```bash
npm install          # Install dependencies
npm run dev          # Start Vite dev server (localhost:5173)
npm run build        # TypeScript compile + Vite build
npm test             # Browser demo: search, data, and that demo/ is up to date
npm run build:demo   # Rebuild demo/, the browser version GitHub Pages serves; commit the result
npm run preview      # Preview production build
```

### Backend (from backend/ directory)
```bash
python3 -m venv venv && source venv/bin/activate  # Create/activate venv
pip install -r requirements-dev.txt                # Pinned; requirements.txt is the server-only subset
cp .env.example .env                               # Create env file
# Edit .env with your PINECONE_API_KEY, GROQ_API_KEY, and COHERE_API_KEY (reading works without them)
python server.py                                    # Start server (localhost:5000)
# or: uvicorn server:app --host 127.0.0.1 --port 5000
```

### Corpus
`backend/parsed_clean_bilingual.json` is committed. Its `index` ids and English text are frozen: `evals/gold.json` and the hosted index refer to them, and `tests/test_alignment.py` checks a hash. **Do not run `align_sentences.py` or `refine_alignment.py --apply` casually: both overwrite the file and renumber passages.**
```bash
cd backend
python scripts/repair_french_alignment.py          # Report displaced French (offline)
python scripts/repair_french_alignment.py --apply  # Move it back; ids and English unchanged
python scripts/verify_alignment.py                 # Quality checks

# Rebuilding from scratch (needs a new gold set and index afterwards):
python scripts/download_english_corpus.py  # EN from Standard Ebooks + PG Australia
python scripts/download_french_corpus.py   # FR from Wikisource
python scripts/align_sentences.py          # Offline, anchored on shared names
python scripts/refine_alignment.py --apply # Needs Cohere
python scripts/repair_french_alignment.py --apply
python scripts/ingest_pinecone.py --index proust-index-v3  # Namespaces "en" and "fr"; again after any text change
```

### Testing
```bash
# Health check
curl http://127.0.0.1:5000/health

# Test streaming RAG
curl -N -X POST http://127.0.0.1:5000/api/explore_lost_time/stream \
  -H "Content-Type: application/json" \
  -d '{"query": "madeleine memory"}'

# Test non-streaming (backward compat)
curl -X POST http://127.0.0.1:5000/api/explore_lost_time \
  -H "Content-Type: application/json" \
  -d '{"query": "madeleine memory"}'

# Backend unit/integration tests
cd backend && pytest                    # Full suite (external services mocked)
pytest tests/test_agent.py              # Agent router/streaming/citation tests

# Retrieval evaluation (gold-set Recall@k / MRR / latency — the single eval system)
python evals/run.py --split dev         # Needs keys. See evals/README.md
```

## Architecture

```
src/                    # React frontend (Vite + TypeScript)
├── App.tsx             # Routes: / , /chat, /read, /about
├── ChatPage.tsx        # Chat page; pieces in components/chat/
├── ReadPage.tsx        # Reading page: contents + ReadingView
├── components/         # ReaderPanel, PassageCard, ReadingView, TableOfContents, ReadingPaths, ...
├── hooks/              # useStreamingQuery (SSE), useChatSessions, usePassageText, useReadingProgress, ...
├── contexts/LanguageContext.tsx
├── i18n/locales/       # en.json and fr.json; every UI string goes in both
└── styles/theme.ts     # Centralized theme (browns/creams palette)

backend/                # FastAPI + Python
├── server.py           # API: chat (SSE + plain), reading, health
├── agent.py            # Router + LangGraph ReAct agent (5 Explore tools, 3 Reflect tools)
├── retrieval.py        # Pinecone search, Cohere rerank, Groq answers
├── corpus.py           # In-memory corpus for reading and free agent tools
├── config.py           # Pydantic BaseSettings; the source of truth for defaults
├── text_utils.py       # Shared text cleaning (OCR artifact fixes)
├── metadata.py, connection_mapper.py, test_metadata.py  # Old experiments, not used by the
│                       #   server or tests; they need packages that are not installed
├── scripts/            # Corpus pipeline (see Corpus above)
├── tests/              # pytest, external services mocked
├── requirements.in     # Direct dependencies; requirements.txt is compiled from it
├── parsed_clean_bilingual.json  # 12,544 rows, 12,153 with English
├── parsed_clean.json   # EN-only corpus (12,764 passages, legacy)
└── reading_paths.json  # Guided reading paths

evals/                  # Retrieval evaluation (gold set, harness, dated results)
```

## Key Technical Details

### RAG Pipeline (LangChain + Groq + Cohere + Pinecone)

The RAG system uses LangChain for orchestration with API-based services:
1. **Retrieval** - Pinecone vector search (k=20 candidates)
2. **Reranking** - Cohere `rerank-v3.5` (narrows to top 5)
3. **Embedding** - Cohere `embed-v4.0` (1536 dimensions)
4. **Generation** - Groq API (`openai/gpt-oss-120b`)

Queries that look like comparisons or several questions go to the agent instead (`route_query` in `agent.py`).

### Models
- **Embedding:** Cohere `embed-v4.0` (1536-dim, via langchain-cohere CohereEmbeddings)
- **LLM:** `openai/gpt-oss-120b` on Groq, via langchain-groq ChatGroq
- **Reranker:** Cohere `rerank-v3.5` (two-stage retrieval for better relevance)
- **Vector DB:** Pinecone (serverless, cosine similarity, 1536-dim index), index `proust-index-v3`, namespaces `en` and `fr`

### API Endpoints

**Streaming (SSE):**
- `POST /api/explore_lost_time/stream` - Streaming RAG with token-by-token response
- `POST /api/reflect/stream` - Streaming reflection conversation

**Non-Streaming (backward compatible):**
- `POST /api/explore_lost_time` - RAG retrieval, returns `{passages: [...], reply: "..."}`
- `POST /api/reflect` - Introspective response, returns `{reply: "..."}`

**Reading (no keys):** `GET /api/read/toc`, `/chapter`, `/search`, `/passage_text`, `/locate`, `/paths`

**Health:**
- `GET /health` - Health check with Pinecone/LLM status

### SSE Event Format
```json
{"type": "status", "status": "..."}    // What the agent is doing
{"type": "sources", "passages": [...]} // Source passages, sent before the tokens
{"type": "token", "token": "..."}      // Individual tokens
{"type": "done", "done": true}         // Stream complete
{"type": "error", "error": "..."}      // Error message
```

### Configuration

Environment variables (see `backend/.env.example`):
```
PINECONE_API_KEY      # For search and answers - Pinecone API key
GROQ_API_KEY          # For search and answers - Groq API key (https://console.groq.com/)
COHERE_API_KEY        # For search and answers - Cohere API key (https://dashboard.cohere.com/)
PINECONE_INDEX_NAME   # Default: "proust-index-v3"
LLM_MODEL_NAME        # Default: "openai/gpt-oss-120b"
RETRIEVAL_K           # Default: 5 (final passages returned)
RETRIEVAL_CANDIDATES  # Default: 20 (candidates fetched before reranking)
```

## Styling Conventions

- **Styled-components** with transient props (`$propName`)
- **Theme colors:** `#8b4513` (saddle brown), `#f7f4f0` (cream), `#333` (text)
- **Fonts:** Belgrano (headings), Georgia (body), IBM Plex Sans (sans-serif)

## Work in Progress

- Combray gallery page
