# Router eval

Before answering in Explore, `route_query` in `backend/agent.py` picks one of two
paths. **Fast** does one search and one answer. **Agent** may search several
times, read around a scene, or look at the table of contents; it is slower and
uses several model calls. This folder checks that choice. It needs no API keys.

## Labelling rule

Written before anything was measured. Ask what a careful reader would have to do
with the book open.

**agent**, if one search for the question as written would probably miss part of
the evidence:

1. It sets two or more people, places, volumes or ideas against each other, so
   each needs its own evidence.
2. It asks how a person, bond or theme changes over the novel, or asks to follow
   it, or asks about the bond between two characters as a whole.
3. It asks what comes before or after a scene.
4. It asks about the book's layout or coverage: which volume, where it first or
   last appears, every place it occurs.
5. It asks two or more separate questions.

**fast** otherwise: one scene, person, object, place, theme, quotation or
opinion, however long the wording. A single idea that happens to contain two
nouns ("the gap between who we imagine and who they are") is fast. So are
greetings and short follow-ups. Words such as "different", "journey" or "after"
do not make a query agent by themselves.

When unsure, choose fast: a plain answer that arrives soon can be followed up.

## Files

- `queries.json`: the labelled queries, with `lang`, `label` and `split`.
- `run.py`: prints accuracy and the misses. `python evals/run.py` is a different
  harness, for retrieval.

About 40% of each language and label group is held out as `test`, chosen by a hash
of the text rather than by hand.
