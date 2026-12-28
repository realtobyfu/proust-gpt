"""
Keep the `[n]` markers in a streamed answer tied to passages the reader can open.

A model sometimes cites a number it was never given. The reader sees `[7]`, looks
for a seventh passage and finds none. We cannot know which passage was meant, so
the marker is removed and the sentence stands uncited rather than falsely cited.
"""
import re
from typing import Callable

# [1], [1, 2], [1-3], [1 and 2], and the 【1†source】 form some models prefer. Four
# digits are left alone: "[1914]" is a date, not a citation.
_NUMBERS = r"\d{1,3}(?:\s*(?:,|;|-|–|&|and|et)\s*\d{1,3})*"
_MARKER = re.compile(rf"([ \t]*)[\[【]\s*({_NUMBERS})\s*(?:†[^\]】]*)?[\]】]")
# Text that could still turn into a marker once more tokens arrive.
_UNFINISHED = re.compile(r"[ \t]*(?:[\[【]\s*(?:\d[^\]】]{0,40})?)?$")


def _expand(numbers: str) -> list[int]:
    found: list[int] = []
    for part in re.split(r"\s*(?:,|;|&|and|et)\s*", numbers):
        ends = [int(n) for n in re.split(r"\s*[-–]\s*", part)]
        found.extend(range(ends[0], ends[-1] + 1))
    return found


class CitationFilter:
    """Pass streamed text through, holding back only what may be a marker.

    `is_source(n)` says whether passage n has been sent to the reader. Markers
    come out in the single form the frontend links: `[1][2]`."""

    def __init__(self, is_source: Callable[[int], bool]) -> None:
        self._is_source = is_source
        self._held = ""

    def _clean(self, text: str) -> str:
        def replace(match: re.Match) -> str:
            kept = [n for n in _expand(match.group(2)) if self._is_source(n)]
            return match.group(1) + "".join(f"[{n}]" for n in kept) if kept else ""

        return _MARKER.sub(replace, text)

    def feed(self, text: str) -> str:
        text = self._held + text
        cut = _UNFINISHED.search(text).start()
        self._held = text[cut:]
        return self._clean(text[:cut])

    def finish(self) -> str:
        """Release held text at the end of a model turn."""
        text, self._held = self._held, ""
        return self._clean(text)
