"""The filter that keeps citation markers tied to passages the reader has."""
import pytest

from citations import CitationFilter


def run(pieces, sources):
    f = CitationFilter(lambda n: n in sources)
    return "".join([f.feed(p) for p in pieces] + [f.finish()])


@pytest.mark.parametrize("text, expected", [
    ("Swann [1] waits.", "Swann [1] waits."),
    ("Swann [7] waits.", "Swann waits."),
    ("Swann waits [7].", "Swann waits."),
    ("Both [1, 2].", "Both [1][2]."),
    ("Both [1, 7].", "Both [1]."),
    ("All [1-3].", "All [1][2][3]."),
    ("Tous [1 et 2].", "Tous [1][2]."),
    ("Odd 【2†source】.", "Odd [2]."),
    ("None [0].", "None."),
    ("Published in [1914] by Grasset [1].", "Published in [1914] by Grasset [1]."),
    ("He [the narrator] waits [1", "He [the narrator] waits [1"),
])
def test_markers_whole_and_split_into_characters(text, expected):
    assert run([text], {1, 2, 3}) == expected
    assert run(list(text), {1, 2, 3}) == expected


def test_ordinary_text_is_not_held_back():
    f = CitationFilter(lambda n: True)
    assert f.feed("Longtemps") == "Longtemps"
    assert f.feed(" je me suis [couché") == " je me suis [couché"
