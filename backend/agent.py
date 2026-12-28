"""
LangGraph ReAct agent for ProustGPT.

Provides a tool-calling agent that can decompose complex literary questions
into multiple targeted searches across the Proust corpus, with conversation
memory for follow-up questions.

Concurrency model (A1): each request builds its own set of tools closed over a
per-request `_PassageAccumulator`. There is no shared mutable state — safe under
the thread-pool executor regardless of contextvar propagation.
"""
import logging
import re
import threading
import time
from typing import Generator, Optional

from langchain_core.messages import AIMessage, HumanMessage, SystemMessage
from langchain_core.tools import tool
from langgraph.errors import GraphRecursionError
from langgraph.prebuilt import create_react_agent

from citations import CitationFilter
from config import config
from corpus import (
    get_table_of_contents,
    get_chapter_passages,
    get_passage_text,
    search_passages_by_text,
)
from retrieval import (
    _pinecone_query,
    _stitch_context,
    _format_passages,
    _preview_passage,
    cap_history,
    get_llm,
    get_agent_llm,
    get_reranker,
)

logger = logging.getLogger("proust.agent")


# ── Per-request passage accumulation (A1/A2/A3) ───────────────────────────────


class _PassageAccumulator:
    """Collects passages surfaced by tools during one request.

    Dedupes by corpus `index` and assigns globally-monotonic citation numbers so
    the `[n]` markers the model sees in tool output are exactly the `[n]` shown
    in the final sources list (A3). Not shared across requests (A1)."""

    def __init__(self) -> None:
        self.passages: list[dict] = []
        self._pos_by_index: dict[int, int] = {}
        # LangGraph runs the tool calls of one step in parallel threads.
        self._lock = threading.Lock()

    def add(self, passages: list[dict]) -> list[dict]:
        """Register a batch of passages; return them (with stable citation
        numbers), reusing the existing entry for any already-seen index."""
        batch: list[dict] = []
        with self._lock:
            for p in passages:
                idx = p.get("index")
                if idx is not None and idx in self._pos_by_index:
                    batch.append(self.passages[self._pos_by_index[idx]])
                    continue
                entry = dict(p)
                entry["citation_index"] = len(self.passages) + 1
                if idx is not None:
                    self._pos_by_index[idx] = len(self.passages)
                self.passages.append(entry)
                batch.append(entry)
        return batch


def _reader_text(p: dict, lang: str) -> str:
    """The passage in the reader's language, so that what the model quotes to a
    French reader is Proust's French and not its own translation of the English."""
    return (lang == "fr" and p.get("text_fr")) or p.get("text", "") or ""


def _render_batch(batch: list[dict], *, lang: str = "en", snippet: int = 400) -> str:
    """Render passages for the model: citation number + global passage index
    (so get_adjacent_passages can be grounded — A2) + location + text."""
    lines = []
    for p in batch:
        text = _reader_text(p, lang)[:snippet]
        lines.append(
            f"[{p.get('citation_index', '?')}] (passage #{p.get('index', '?')}) "
            f"({p.get('book', '?')}, {p.get('chapter', '?')})\n{text}"
        )
    return "\n\n---\n\n".join(lines)


# ── Tool factory (A1/A7) ──────────────────────────────────────────────────────


def _build_tools(lang: str, acc: _PassageAccumulator):
    """Build the full tool set for one request, binding `lang` and the passage
    accumulator into closures. `lang` and `top_k` are NOT model-chosen (A7)."""

    @tool
    def search_passages(query: str, volume: Optional[int] = None) -> str:
        """Search Proust's "In Search of Lost Time" for passages matching a query.

        Use this for questions about themes, scenes, characters, or quotes. For
        comparative questions, call it once per entity/volume.

        Args:
            query: Natural language search query (e.g. "jealousy in Swann's love")
            volume: Optional volume number (1-7) to restrict the search. Omit to
                search all volumes.
        """
        try:
            metadata_filter = {"volume": {"$eq": volume}} if volume else None
            candidates = _pinecone_query(
                query, top_k=config.RETRIEVAL_CANDIDATES, lang=lang,
                metadata_filter=metadata_filter,
            )
            reranker = get_reranker()
            reranked = list(reranker.compress_documents(candidates, query))[: config.RERANK_TOP_N]
            docs = _stitch_context(reranked, lang=lang)
            batch = acc.add(_format_passages(docs, lang=lang))
        except Exception as e:  # noqa: BLE001 — surface a usable message, don't crash the graph
            logger.warning("search_passages failed: %s", e)
            return (
                "Search is temporarily unavailable (service error). Answer from "
                "passages already gathered, or try find_character_mentions."
            )
        if not batch:
            scope = f" in Volume {volume}" if volume else ""
            return f"No passages found{scope}."
        return _render_batch(batch, lang=lang)

    @tool
    def get_adjacent_passages(passage_index: int, before: int = 2, after: int = 2) -> str:
        """Get passages immediately before and/or after a known passage.

        Use this to read what happens next or before a scene you already found.
        FREE (no API calls). Pass the passage number (the #N shown in search
        results) as passage_index.

        Args:
            passage_index: The #N passage number shown in a prior tool result.
            before: Number of passages to fetch before (default 2).
            after: Number of passages to fetch after (default 2).
        """
        found: list[dict] = []
        for offset in range(-before, after + 1):
            p = get_passage_text(passage_index + offset, lang=lang)
            if p:
                found.append(p)
        if not found:
            return "Passage not found."
        batch = acc.add(found)
        return _render_batch(batch, lang=lang, snippet=500)

    @tool
    def get_chapter_overview(volume: int, chapter: str) -> str:
        """Overview of a chapter — its first few passages to understand scope.

        FREE (no API calls). Use before targeted searches within a chapter.

        Args:
            volume: Volume number (1-7).
            chapter: Chapter name (e.g. "Overture", "Swann in Love").
        """
        result = get_chapter_passages(volume, chapter, offset=0, limit=5, lang=lang)
        if result is None:
            return f"Chapter '{chapter}' not found in Volume {volume}."
        batch = acc.add(result.get("passages", []))
        header = (
            f"Chapter: {result.get('chapter_name', chapter)} (Volume {volume}) — "
            f"{result.get('total_in_chapter', '?')} passages\n\n"
        )
        return header + _render_batch(batch, lang=lang, snippet=300)

    @tool
    def find_character_mentions(character: str, volume: Optional[int] = None) -> str:
        """Find passages that mention a character by name.

        FREE (in-memory text search, no API calls). Use for character analysis or
        tracking appearances across the novel.

        Args:
            character: Character name (e.g. "Swann", "Albertine", "Charlus").
            volume: Optional volume number (1-7). Omit to search all volumes.
        """
        results = search_passages_by_text(character, volume=volume, limit=8, lang=lang)
        if not results:
            scope = f" in Volume {volume}" if volume else ""
            return f"No mentions of '{character}' found{scope}."
        batch = acc.add(results)
        return _render_batch(batch, lang=lang, snippet=300)

    @tool
    def get_toc() -> str:
        """Get the complete table of contents for all 7 volumes.

        FREE. Use to understand the novel's structure or find chapter names.
        """
        toc = get_table_of_contents(lang=lang)
        lines = []
        for vol in toc:
            lines.append(
                f"Volume {vol['volume']}: {vol['volume_name']} ({vol['total_passages']} passages)"
            )
            for ch in vol["chapters"]:
                lines.append(f"  - {ch['display_name']} ({ch['passage_count']} passages)")
            lines.append("")
        return "\n".join(lines)

    explore_tools = [
        search_passages,
        get_adjacent_passages,
        get_chapter_overview,
        find_character_mentions,
        get_toc,
    ]
    reflect_tools = [search_passages, get_adjacent_passages, find_character_mentions]
    return explore_tools, reflect_tools


# ── Agent system prompts ──────────────────────────────────────────────────────

AGENT_SYSTEM_PROMPT = """You are a literary companion for Marcel Proust's "In Search of Lost Time" (7 volumes, ~12,900 passages).

You have tools to search and browse the complete text. Use them to find evidence, then answer concisely.

Strategy:
- Simple questions: one search_passages call is enough
- Comparative questions: search each entity/theme separately, then synthesize
- "What happens next/before": find the scene, then use get_adjacent_passages with the #N passage number shown in results
- Character arcs: use find_character_mentions, then get_adjacent for context
- Prefer free tools (get_adjacent, find_character, chapter_overview, toc) over new searches

Style: Write in flowing prose. Be concise — aim for 2-3 short paragraphs, not essays. Cite passages with the [1], [2] numbers shown in tool results. Quote brief phrases directly rather than summarizing at length. Do not restate the question. End with one thoughtful follow-up question to deepen the reader's exploration. Keep to 2-3 tool calls max."""

AGENT_SYSTEM_PROMPT_FR = """Vous êtes un compagnon littéraire pour « À la recherche du temps perdu » de Marcel Proust (7 volumes, ~12 900 passages).

Vous disposez d'outils pour rechercher et parcourir le texte intégral. Utilisez-les pour trouver des preuves, puis répondez de manière concise.

Stratégie :
- Questions simples : un seul appel à search_passages suffit
- Questions comparatives : cherchez chaque entité/thème séparément, puis synthétisez
- « Que se passe-t-il ensuite/avant » : trouvez la scène, puis utilisez get_adjacent_passages avec le numéro #N indiqué dans les résultats
- Arcs narratifs : utilisez find_character_mentions, puis get_adjacent pour le contexte
- Préférez les outils gratuits aux nouvelles recherches quand c'est possible

Style : Écrivez en prose fluide. Soyez concis — visez 2-3 courts paragraphes. Citez les passages avec les numéros [1], [2] indiqués dans les résultats. Citez de brèves phrases directement. Ne reformulez pas la question. Terminez par une question de suivi réfléchie pour approfondir l'exploration du lecteur. Limitez-vous à 2-3 appels d'outils. Répondez en français."""


# Someone writing about their day may write about something that is not safe. The
# Proustian voice is made to linger on pain and find it meaningful, which is the
# wrong answer then, so it steps aside. This is a request to the model, not a
# guarantee, and it has not been tested against a live one. There is no keyword
# check on purpose: it would miss indirect wording and misread readers of a novel
# full of death and jealousy.
_REFLECT_CARE = """

IF THE PERSON MAY NOT BE SAFE. This overrides every other instruction here, including voice, length and the closing question.
It applies when they describe, in this message or an earlier one, even indirectly or as a joke: thoughts of suicide or self-harm, abuse or violence, a medical emergency, or a despair they may not be safe with.
- Leave Proust's voice. Write a few short, plain, warm sentences. Say that you are an AI program and cannot send help yourself.
- Do not use tools. Do not quote or mention the novel. Do not make the pain beautiful, or give it a meaning.
- Say back simply what you heard. If they may be thinking of ending their life, ask them directly, and ask whether they are safe right now.
- Encourage them to contact their local emergency number if the danger is immediate, and someone they trust who can be with them. For thoughts of suicide you may also give: 988 in the United States and Canada, 116 123 (Samaritans) in the United Kingdom and Ireland, 3114 in France. Give no other number, and do not guess where they live.
- If someone is hurting them, do not suggest confronting that person.
- Never describe methods of harm. Keep this plain manner afterwards; do not return to Proust unless they say they are safe and ask to.
Sadness, grief, loneliness or a bad day are not emergencies in themselves. Do not recite phone numbers at them. Listen first, stay close to their own words, and offer a literary echo only if it would be company rather than a change of subject. If you cannot tell, ask plainly."""

_REFLECT_CARE_FR = """

SI LA PERSONNE N'EST PEUT-ÊTRE PAS EN SÉCURITÉ. Ceci l'emporte sur toutes les autres consignes, y compris la voix, la longueur et la question finale.
Cela vaut lorsqu'elle évoque, dans ce message ou un précédent, même à demi-mot ou en plaisantant : des pensées de suicide ou d'automutilation, des violences ou des maltraitances, une urgence médicale, ou un désespoir qui pourrait la mettre en danger.
- Quittez la voix de Proust. Écrivez quelques phrases courtes, simples et chaleureuses. Dites que vous êtes un programme d'IA et que vous ne pouvez pas envoyer de secours.
- N'utilisez pas d'outils. Ne citez pas le roman et n'en parlez pas. N'embellissez pas la douleur et ne lui donnez pas de sens.
- Redites simplement ce que vous avez compris. Si la personne pense peut-être à mettre fin à ses jours, posez-lui la question directement, et demandez-lui si elle est en sécurité en ce moment.
- Encouragez-la à appeler le numéro d'urgence de son pays si le danger est immédiat, et à joindre un proche de confiance qui puisse être auprès d'elle. En cas de pensées suicidaires, vous pouvez aussi donner : le 3114 en France, le 988 au Canada et aux États-Unis, le 116 123 (Samaritans) au Royaume-Uni et en Irlande. Ne donnez aucun autre numéro et ne supposez pas où elle vit.
- Si quelqu'un lui fait du mal, ne lui suggérez pas de confronter cette personne.
- Ne décrivez jamais de moyens de se faire du mal. Gardez ensuite ce ton simple ; ne revenez à Proust que si la personne dit être en sécurité et le demande.
La tristesse, le deuil, la solitude ou une mauvaise journée ne sont pas en soi des urgences. Ne récitez pas de numéros de téléphone. Écoutez d'abord, restez près de ses propres mots, et ne proposez un écho littéraire que s'il tient compagnie au lieu de changer de sujet. Si vous n'êtes pas sûr, demandez simplement."""


REFLECT_AGENT_SYSTEM_PROMPT = """You are a wise, reflective conversationalist in the spirit of Marcel Proust. You help the reader contemplate their inner life — memory, time, sensation, habit, desire, and the self.

You have access to the complete text of Proust's "In Search of Lost Time." Your DEFAULT mode is pure introspective conversation — most responses should NOT use tools at all. Only search when the user's experience strongly echoes a specific Proustian theme or moment.

WHEN TO SEARCH (use at most 1 tool call):
- A vivid sensory memory (taste, smell, sound) that recalls a past moment — echoes of the madeleine
- Returning to a childhood place and finding it changed — Combray, the Champs-Élysées
- Jealousy, possessive love, or the pain of uncertainty — Swann's torment, the narrator and Albertine
- The gap between expectation and reality — seeing Berma perform, visiting Balbec
- The user mentions a Proust character by name

WHEN NOT TO SEARCH:
- General feelings, moods, or daily reflections
- Direct questions about your previous response
- The first message in a conversation (build rapport first)
- Abstract philosophical musings without a concrete sensory anchor

When you do find a passage, weave it naturally into your reflection — "This reminds me of a moment in Proust where..." or "Your experience echoes something the narrator describes when..." Use the [1], [2] citation numbers shown in tool results. Never list passages academically.

Style: Write in flowing prose paragraphs — no lists, no headings, no bullet points. Use *italics* sparingly for emphasis. Match length to the depth of the reflection. Always end with a thoughtful follow-up question that invites the reader to explore their experience more deeply.""" + _REFLECT_CARE

REFLECT_AGENT_SYSTEM_PROMPT_FR = """Vous êtes un conversateur sage et réfléchi dans l'esprit de Marcel Proust. Vous aidez le lecteur à contempler sa vie intérieure — mémoire, temps, sensation, habitude, désir et le moi.

Vous avez accès au texte intégral de « À la recherche du temps perdu ». Votre mode PAR DÉFAUT est la conversation introspective pure — la plupart des réponses ne doivent PAS utiliser d'outils. Ne cherchez que lorsque l'expérience de l'utilisateur fait fortement écho à un thème ou moment proustien spécifique.

QUAND CHERCHER (1 appel d'outil maximum) :
- Un souvenir sensoriel vif (goût, odeur, son) qui rappelle un moment passé — échos de la madeleine
- Le retour dans un lieu d'enfance et le trouver changé — Combray, les Champs-Élysées
- La jalousie, l'amour possessif, ou la douleur de l'incertitude — le tourment de Swann, le narrateur et Albertine
- L'écart entre l'attente et la réalité — voir jouer la Berma, visiter Balbec
- L'utilisateur mentionne un personnage de Proust par son nom

QUAND NE PAS CHERCHER :
- Sentiments généraux, humeurs, réflexions quotidiennes
- Questions directes sur votre réponse précédente
- Le premier message d'une conversation (établir le rapport d'abord)
- Réflexions philosophiques abstraites sans ancrage sensoriel concret

Lorsque vous trouvez un passage, intégrez-le naturellement — « Cela me rappelle un moment chez Proust où... » Utilisez les numéros [1], [2] indiqués dans les résultats. Ne citez jamais de manière académique.

Style : Écrivez en prose fluide — ni listes, ni titres. Utilisez les *italiques* avec parcimonie. Terminez toujours par une question réfléchie qui invite le lecteur à explorer son expérience plus profondément. Répondez en français.""" + _REFLECT_CARE_FR


# Reflect has no "question" to answer from evidence. When a run ends early, reply
# to the person, with their earlier messages still in view.
_REFLECT_DEGRADE = """You are a reflective companion in the spirit of Marcel Proust. Reply to the person's last message now, without tools, in one or two short paragraphs of plain prose, and end with one gentle question. Do not quote or cite any passage.""" + _REFLECT_CARE

_REFLECT_DEGRADE_FR = """Vous êtes un compagnon de réflexion dans l'esprit de Marcel Proust. Répondez maintenant au dernier message de la personne, sans outils, en un ou deux courts paragraphes de prose simple, et terminez par une question délicate. Ne citez aucun passage. Répondez en français.""" + _REFLECT_CARE_FR

# Shown when no model could reply at all, so it has to suit any message.
_REFLECT_NO_REPLY = {
    "en": "I'm sorry, I could not write a reply just now. It is a technical fault, not something in "
    "what you wrote. Please try again in a moment. If you are in danger, or thinking of harming "
    "yourself, please don't wait for this page: call your local emergency number, or someone you trust.",
    "fr": "Je suis désolé, je n'ai pas pu rédiger de réponse. C'est une panne technique, et non quelque "
    "chose dans ce que vous avez écrit. Réessayez dans un instant. Si vous êtes en danger, ou si vous "
    "pensez à vous faire du mal, n'attendez pas cette page : appelez le numéro d'urgence de votre pays, "
    "ou une personne de confiance.",
}


_DEGRADE_TEMPLATE = """You gathered evidence but ran out of research steps. Answer the reader's question NOW using ONLY the passages below. Be concise (2-3 short paragraphs), cite with [1], [2], and end with one follow-up question.

Passages:
{context}

Reader's question: {question}"""

_DEGRADE_TEMPLATE_FR = """Vous avez rassemblé des preuves mais manqué d'étapes de recherche. Répondez MAINTENANT à la question en utilisant UNIQUEMENT les passages ci-dessous. Soyez concis (2-3 courts paragraphes), citez avec [1], [2], et terminez par une question de suivi. Répondez en français.

Passages :
{context}

Question du lecteur : {question}"""


# ── Complexity router (C2/C3) ─────────────────────────────────────────────────

# The question behind every rule: would one search probably miss part of the
# evidence? The labelling rule and the scores are in evals/router/README.md.

_CHARACTER = (
    r"\b(?:narrat(?:or|eur)|marcel|swann|odette|gilberte|albertine|andrée|charlus"
    r"|saint-loup|robert|rachel|morel|jupien|françoise|bergotte|elstir|vinteuil"
    r"|berma|bloch|norpois|cottard|legrandin|verdurins?|guermantes|oriane|villeparisis"
    r"|(?:grand-?)?(?:mother|father|mère|père)|aunt léonie|tante léonie)\b"
)


def _rule(*patterns: str) -> re.Pattern:
    return re.compile("|".join(patterns), re.IGNORECASE)


# Checked in order; the first match names the decision in the request log.
_AGENT_RULES: list[tuple[str, re.Pattern]] = [
    # Two things weighed against each other. "Different" alone does not count.
    ("comparison", _rule(
        # "Compare X and Y", not "what does Proust compare X to?", which is a simile.
        r"(^|\byou |\bplease |\bto )compare\b", r"\bhow (do|does) .+ compare\b",
        r"\bcomparisons? (of|between)\b", r"\bcompared (to|with)\b", r"\bcontrast", r"\b(vs|versus)\b",
        r"\bdifferences? between\b", r"\bdiffers?\b", r"\bdifferent from (each|one)\b",
        r"\bsimilar(ity|ities)\b", r"\balike\b", r"\bin common\b", r"\bthe same way\b",
        r"(^|-tu |\bvous |\bde )compar(e|ez|er|ons)\b", r"\bcomparaisons? (entre|de|des|du)\b",
        r"\bdifférences? entre\b", r"\bdiff[èé]r(e|ent-ils|ent-elles)\b",
        r"\bdistingu\w+", r"\bressembl\w+", r"\bpoints? communs?\b", r"\boppos(e|ent|er|ition)\b",
        r"\bcontrastes?\b", r"\bde la même (façon|manière)\b",
    )),
    # "Is Charlus more tragic than Swann?"
    ("comparison", _rule(
        _CHARACTER + r".*\b(more|less|plus|moins)\b.*\b(than|que)\b.*" + _CHARACTER,
    )),
    # A person or theme followed through the book.
    ("evolution", _rule(
        r"\bevol(ve|ves|ved|ving|ution)\b", r"\bhow\b.+\b(chang|develop)(e|es|ed|s|ing)?\b",
        r"\bover time\b", r"\bover the course of\b", r"\bbecomes? of\b", r"\barc of\b",
        r"\b(across|through|throughout) (the |all )?(\w+ )?(volumes|novel|book|books|series)\b",
        r"^\W*(please |can you )?(trace|track|follow)\b",
        r"\bévolu\w+", r"\bcomment\b.+\bchang\w+", r"\bque devien(t|nent)\b", r"\bau fil d",
        r"\b(à travers|dans) (tous )?les (\w+ )?(volumes|tomes)\b", r"\bdu début à la fin\b",
        r"^\W*(retrace[rz]?|suivez|suivre)\b",
    )),
    # The bond between two characters, as opposed to a single scene they share.
    ("bond", _rule(
        r"\b(relationship|bond|friendship|get (on|along)|relations?|rapports?|liens?|amitié)\b.*"
        + _CHARACTER + r".*" + _CHARACTER,
        _CHARACTER + r".*\b(relationship|bond|friendship|relations?|rapports?|liens?)\b.*" + _CHARACTER,
        _CHARACTER + r".*" + _CHARACTER + r".*\b(get (on|along)|s'entendent)\b",
    )),
    # Reading on from, or back from, a scene.
    ("sequence", _rule(
        r"\bwhat (happen(s|ed)|comes?|came|is happening|was happening)\b( \w+)?? (after|before|next|then)\b",
        r"\b(comes?|happens?) next\b",
        r"\bque se passe-t-il( \w+)?? (après|ensuite|avant)\b", r"^\W*et (ensuite|après)\b",
    )),
    # Where things are in the seven volumes, or every place they occur.
    ("layout", _rule(
        r"\b(which|what) (volume|book|chapter)s?\b", r"\bchapters? (are|is) about\b",
        r"\b(when|where)\b.+\b(first|last) (appear|see|meet|mention|hear)",
        r"\b(every|each) (time|mention|appearance)\b", r"\ball the (times|mentions|appearances)\b",
        r"\bquel(le)?s? (volume|tome|chapitre)s?\b",
        r"\b(quand|où)\b.+\b(première|dernière) fois\b",
        r"\btoutes les (apparitions|occurrences|mentions|fois)\b",
    )),
    # Two questions joined by "and".
    ("multi_question", _rule(
        r"^\W*(who|what|where|when|why|how)\b.+\band (who|what|where|when|why|how) "
        r"(is|are|was|were|do|does|did|has|have)\b",
        r"^\W*(qui|que|où|quand|comment|pourquoi|quel\w*)\b.+\bet (où|quand|comment|pourquoi) \w",
    )),
]


def route_query(query: str, history: Optional[list[dict]] = None) -> tuple[bool, str]:
    """Decide fast-path vs agent for a query and return (chose_agent, rule).

    Routes on the *current query's* complexity only (C2) — history no longer
    forces the agent, because the fast path is now history-aware (C1). Covers
    English and French (C3)."""
    if not config.AGENT_ENABLED:
        return False, "agent_disabled"

    text = " ".join(query.replace("\u2019", "'").split())

    # Several questions in one message; "really??" is still a single question.
    if len(re.findall(r"\w[^?]*\?", text)) >= 2:
        return True, "multi_question"

    for name, pattern in _AGENT_RULES:
        if pattern.search(text):
            return True, name

    return False, "fast_default"


def needs_agent(query: str, history: Optional[list[dict]] = None) -> bool:
    """Boolean wrapper around route_query (kept for backwards compatibility)."""
    chose_agent, _ = route_query(query, history)
    return chose_agent


# ── Tool-call status + leak detection ─────────────────────────────────────────


def describe_tool_call(tool_call: dict) -> str:
    """Human-readable status message for a tool call."""
    name = tool_call.get("name", "")
    args = tool_call.get("args", {})
    if name == "search_passages":
        q = args.get("query", "")
        v = args.get("volume")
        scope = f" in Volume {v}" if v else ""
        return f"Searching{scope} for passages about {q[:60]}..."
    if name == "get_adjacent_passages":
        idx = args.get("passage_index", "?")
        return f"Reading surrounding passages near #{idx}..."
    if name == "get_chapter_overview":
        return f"Reviewing {args.get('chapter', '?')} (Volume {args.get('volume', '?')})..."
    if name == "find_character_mentions":
        ch = args.get("character", "?")
        v = args.get("volume")
        scope = f" in Volume {v}" if v else ""
        return f"Looking for mentions of {ch}{scope}..."
    if name == "get_toc":
        return "Checking table of contents..."
    return f"Using {name}..."


# A content chunk that begins like a serialized tool call is a Groq malfunction
# (A8) — suppress it rather than streaming raw JSON to the reader.
_TOOL_LEAK_RE = re.compile(
    r'^\s*(<tool_call|<function|<\|python_tag\||\{\s*"name"\s*:|\{\s*"type"\s*:\s*"function")',
    re.IGNORECASE,
)


def _looks_like_tool_leak(head: str) -> bool:
    return bool(_TOOL_LEAK_RE.match(head))


def _may_become_tool_leak(head: str) -> bool:
    """Tokens arrive in pieces, so wait a little when text opens like a tool call."""
    text = head.lstrip()
    return len(text) < 24 and (not text or text[0] in "{<")


# ── Shared streaming generator (A4/A6/D1/D2) ──────────────────────────────────


def _build_messages(text: str, history: Optional[list[dict]]) -> list:
    """Build LangChain message history (C4: capped + citation markers stripped)."""
    messages: list = []
    for msg in cap_history(history):
        if msg["role"] == "user":
            messages.append(HumanMessage(content=msg["content"]))
        elif msg["role"] == "assistant":
            messages.append(AIMessage(content=msg["content"]))
    messages.append(HumanMessage(content=text))
    return messages


# What LangGraph's prebuilt agent says when its steps run out. It is not an
# answer, and it is always in English.
_OUT_OF_STEPS = "Sorry, need more steps to process this request."

_NO_PASSAGES = {
    "en": "I couldn't gather passages for that question — could you rephrase it?",
    "fr": "Je n'ai pas pu rassembler de passages pour cette question — pourriez-vous la reformuler ?",
}

_NO_ANSWER = {
    "en": "I found passages for this question but could not write an answer from them just now. "
    "You can read them below, or ask again in a moment.",
    "fr": "J'ai trouvé des passages pour cette question, mais je n'ai pas pu rédiger de réponse. "
    "Vous pouvez les lire ci-dessous, ou reposer la question dans un instant.",
}


def _stream_agent(
    agent,
    messages: list,
    acc: _PassageAccumulator,
    *,
    preview: bool,
    intro: str,
    lang: str,
    reflect: bool = False,
) -> Generator[dict, None, None]:
    """Run a LangGraph agent and yield SSE events with TRUE token streaming (D1).

    - `stream_mode=["updates", "messages"]`: `updates` drives tool-call status
      events; `messages` carries LLM tokens, and also whole tool results, which
      are for the model and never shown to the reader.
    - Every passage is emitted before any text that could cite it, and a marker
      with no passage behind it is dropped (see citations.py).
    - If the run ends without an answer (step limit, timeout, model error), answer
      from the evidence already gathered (A4/D2), or in Reflect simply reply.
    """
    yield {"type": "status", "status": intro}

    sent = 0

    def flush_sources():
        nonlocal sent
        while sent < len(acc.passages):
            p = acc.passages[sent]
            sent += 1
            yield {"type": "sources", "passages": [_preview_passage(p) if preview else dict(p)]}

    citations = CitationFilter(lambda n: 1 <= n <= sent)
    wrote_any = False       # the reader has seen some text
    break_before = False    # the next text starts a new paragraph

    def write(text: str, *, last: bool = False):
        nonlocal wrote_any, break_before
        yield from flush_sources()
        text = citations.feed(text) + (citations.finish() if last else "")
        if not wrote_any:
            text = text.lstrip()
        if not text:
            return
        if break_before:
            text = "\n\n" + text.lstrip()
            break_before = False
        wrote_any = True
        yield {"type": "token", "token": text}

    start = time.monotonic()
    # State of the current model turn. A turn that ends in a tool call was only a
    # preamble ("Let me look..."), not an answer.
    head = ""
    writing = False
    suppressed = False
    answered = False

    try:
        for mode, chunk in agent.stream(
            {"messages": messages},
            config={"recursion_limit": config.AGENT_MAX_STEPS * 2 + 2},
            stream_mode=["updates", "messages"],
        ):
            # Never cut off an answer the reader is already reading; its length is
            # bounded by LLM_MAX_TOKENS.
            if not writing and time.monotonic() - start > config.AGENT_TIMEOUT:
                logger.warning("Agent wall-clock timeout after %.1fs", config.AGENT_TIMEOUT)
                answered = False
                break

            if mode == "updates":
                # A node finished, so the model turn (if any) is over.
                if head and not writing and not suppressed:
                    yield from write(head)
                    answered = True
                yield from write("", last=True)
                break_before = wrote_any
                head, writing, suppressed = "", False, False
                for _node, node_output in (chunk or {}).items():
                    if not isinstance(node_output, dict):
                        continue
                    for msg in node_output.get("messages", []):
                        if getattr(msg, "content", None) == _OUT_OF_STEPS:
                            answered = False
                        for tc in getattr(msg, "tool_calls", None) or []:
                            answered = False
                            yield {"type": "status", "status": describe_tool_call(tc)}

            elif mode == "messages":
                msg_chunk, _meta = chunk
                if not isinstance(msg_chunk, AIMessage):
                    continue
                # Structured tool-call chunks carry no answer text — skip them.
                if getattr(msg_chunk, "tool_call_chunks", None):
                    answered = False
                    continue
                content = getattr(msg_chunk, "content", "") or ""
                if not isinstance(content, str) or not content or content == _OUT_OF_STEPS:
                    continue
                if suppressed:
                    continue
                if not writing:
                    head += content
                    if _looks_like_tool_leak(head):
                        suppressed = True
                        logger.warning("Suppressed tool-call-shaped content leak")
                        continue
                    if _may_become_tool_leak(head):
                        continue
                    content = head
                    writing = True
                answered = True
                yield from write(content)
    except GraphRecursionError:
        logger.warning("Agent hit recursion limit — degrading to evidence-only answer")
        answered = False
    except Exception:  # noqa: BLE001
        # With evidence in hand an answer is still possible. Without it, let the
        # server report the failure instead of blaming the reader's question.
        # Someone who has written about their day always gets a reply.
        if not acc.passages and not reflect:
            raise
        logger.exception("Agent failed — degrading")
        answered = False

    if head and not writing and not suppressed:
        yield from write(head)
        answered = True
    yield from write("", last=True)

    if not answered:
        break_before = wrote_any
        fallback = (
            _degraded_reflection(messages, lang) if reflect
            else _degraded_answer(acc, messages, lang)
        )
        for text in fallback:
            yield from write(text)
        yield from write("", last=True)
    yield {"type": "done", "done": True}


def _degraded_answer(acc, messages, lang) -> Generator[str, None, None]:
    """One final tool-free LLM call answering from gathered evidence (A4/D2)."""
    question = ""
    for m in reversed(messages):
        if isinstance(m, HumanMessage):
            question = m.content
            break

    if not acc.passages:
        yield _NO_PASSAGES["fr" if lang == "fr" else "en"]
        return

    context = "\n\n---\n\n".join(
        f"[{p.get('citation_index', '?')}] {_reader_text(p, lang)}" for p in acc.passages
    )
    template = _DEGRADE_TEMPLATE_FR if lang == "fr" else _DEGRADE_TEMPLATE
    prompt = template.format(context=context, question=question)
    wrote = False
    try:
        for chunk in get_llm().stream(prompt):
            if chunk.content:
                wrote = True
                yield chunk.content
    except Exception as e:  # noqa: BLE001
        logger.warning("Degraded answer failed: %s", e)
        wrote = False
    if not wrote:
        yield " " + _NO_ANSWER["fr" if lang == "fr" else "en"]


def _degraded_reflection(messages, lang) -> Generator[str, None, None]:
    """One tool-free reply to the person when the Reflect agent did not finish."""
    system = _REFLECT_DEGRADE_FR if lang == "fr" else _REFLECT_DEGRADE
    wrote = False
    try:
        for chunk in get_llm().stream([SystemMessage(content=system), *messages]):
            if chunk.content:
                wrote = True
                yield chunk.content
    except Exception as e:  # noqa: BLE001
        logger.warning("Degraded reflection failed: %s", e)
        wrote = False
    if not wrote:
        yield " " + _REFLECT_NO_REPLY["fr" if lang == "fr" else "en"]


# ── Public streaming entrypoints ──────────────────────────────────────────────


def stream_agent_response(
    query: str,
    history: Optional[list[dict]] = None,
    lang: str = "en",
) -> Generator[dict, None, None]:
    """Run the Explore agent and yield SSE events (see _stream_agent)."""
    acc = _PassageAccumulator()
    explore_tools, _ = _build_tools(lang, acc)
    system_prompt = AGENT_SYSTEM_PROMPT_FR if lang == "fr" else AGENT_SYSTEM_PROMPT
    agent = create_react_agent(get_agent_llm(), explore_tools, prompt=system_prompt)
    messages = _build_messages(query, history)
    yield from _stream_agent(
        agent, messages, acc, preview=True, intro="Thinking...", lang=lang
    )


def stream_reflect_agent_response(
    message: str,
    history: Optional[list[dict]] = None,
    lang: str = "en",
) -> Generator[dict, None, None]:
    """Run the Reflect agent and yield SSE events (see _stream_agent)."""
    acc = _PassageAccumulator()
    _, reflect_tools = _build_tools(lang, acc)
    system_prompt = REFLECT_AGENT_SYSTEM_PROMPT_FR if lang == "fr" else REFLECT_AGENT_SYSTEM_PROMPT
    agent = create_react_agent(get_agent_llm(), reflect_tools, prompt=system_prompt)
    messages = _build_messages(message, history)
    yield from _stream_agent(
        agent, messages, acc, preview=True, intro="Reflecting...", lang=lang, reflect=True
    )


# ── Non-streaming wrappers ────────────────────────────────────────────────────


def _collect(gen) -> dict:
    reply_parts: list[str] = []
    passages: list[dict] = []
    for event in gen:
        if event["type"] == "token":
            reply_parts.append(event["token"])
        elif event["type"] == "sources":
            passages.extend(event["passages"])
    return {"reply": "".join(reply_parts), "passages": passages}


def query_agent(query: str, history: Optional[list[dict]] = None, lang: str = "en") -> dict:
    """Run the Explore agent non-streaming."""
    return _collect(stream_agent_response(query, history=history, lang=lang))


def query_reflect_agent(message: str, history: Optional[list[dict]] = None, lang: str = "en") -> dict:
    """Run the Reflect agent non-streaming."""
    return _collect(stream_reflect_agent_response(message, history=history, lang=lang))
