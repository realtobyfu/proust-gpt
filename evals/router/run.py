"""Score the Explore router against the labelled queries. No API keys needed.

    python evals/router/run.py               # dev: use this while changing rules
    python evals/router/run.py --split test  # held out: report, do not tune
"""
import argparse
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent.parent / "backend"))


def load_queries(split: str) -> list[dict]:
    rows = json.loads((HERE / "queries.json").read_text(encoding="utf-8"))
    return [r for r in rows if r["split"] == split]


def score(rows: list[dict], route) -> dict:
    """Count agreement with the labels. `route` is `agent.route_query`."""
    missed_agent, needless_agent = [], []
    for row in rows:
        chose_agent, _rule = route(row["query"])
        if row["label"] == "agent" and not chose_agent:
            missed_agent.append(row)
        elif row["label"] == "fast" and chose_agent:
            needless_agent.append(row)
    wrong = len(missed_agent) + len(needless_agent)
    return {
        "n": len(rows),
        "correct": len(rows) - wrong,
        "missed_agent": missed_agent,
        "needless_agent": needless_agent,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--split", choices=["dev", "test"], default="dev")
    args = parser.parse_args()

    from agent import route_query

    rows = load_queries(args.split)
    for lang in ("en", "fr", None):
        group = [r for r in rows if lang in (None, r["lang"])]
        result = score(group, route_query)
        agents = sum(r["label"] == "agent" for r in group)
        print(
            f"{args.split} {lang or 'all'}: {result['correct']}/{result['n']} correct; "
            f"missed agent {len(result['missed_agent'])}/{agents}, "
            f"needless agent {len(result['needless_agent'])}/{result['n'] - agents}"
        )
    # Only dev misses are listed, so held-out queries are not read while tuning.
    if args.split == "dev":
        for kind in ("missed_agent", "needless_agent"):
            for row in result[kind]:
                print(f"  {kind}: {row['query']}")


if __name__ == "__main__":
    main()
