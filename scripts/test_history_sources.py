#!/usr/bin/env python3
"""Every entry in data/history.json is either SOURCED (each statement has three independent sources a
reader can open) or ESTIMATED with a written reason. Run: python3 -I scripts/test_history_sources.py"""
import json
import os
import unittest
from urllib.parse import urlparse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FILE = os.path.join(ROOT, "data", "history.json")
NEEDED = 3


def publisher(url):
    """One publisher counts once, however many of its pages are listed. Wikipedia copies are Wikipedia."""
    host = (urlparse(url).hostname or "").lower()
    if host.endswith(("wikipedia.org", "newworldencyclopedia.org")):
        return "wikipedia"
    return ".".join(host.split(".")[-2:])


def problems_for(entry):
    """Pure check of one entry. Returns a list of problem texts, empty when the entry is sound."""
    out = []
    sources = entry.get("sources") or []
    for src in sources:
        if not str(src.get("name", "")).strip():
            out.append("a source has no name")
        if urlparse(str(src.get("url", ""))).scheme != "https":
            out.append("source url is not https: %r" % src.get("url"))
    if len({s.get("url") for s in sources}) != len(sources):
        out.append("the same url is listed twice")

    claims = entry.get("claims") or {}
    rows = [("origin", claims.get("origin")), ("identity", claims.get("identity")),
            ("complexity", claims.get("complexity"))]
    for key in ("timeline", "facts"):
        refs = claims.get(key)
        texts = entry.get(key) or []
        if refs is None:
            refs = [None] * len(texts)
        elif len(refs) != len(texts):
            out.append("claims.%s has %d rows for %d statements" % (key, len(refs), len(texts)))
        rows += [("%s[%d]" % (key, i), r) for i, r in enumerate(refs)]

    short = []
    for name, refs in rows:
        refs = refs or []
        if any(not isinstance(i, int) or not 0 <= i < len(sources) for i in refs):
            out.append("%s points at a source that is not listed" % name)
            continue
        if len({publisher(sources[i].get("url", "")) for i in refs}) < NEEDED:
            short.append(name)

    status = entry.get("status")
    if status == "SOURCED":
        if short:
            out.append("marked SOURCED but short of %d sources: %s" % (NEEDED, ", ".join(short)))
    elif status == "ESTIMATED":
        if not str(entry.get("why", "")).strip():
            out.append("ESTIMATED without a reason in `why`")
    else:
        out.append("status must be SOURCED or ESTIMATED, not %r" % status)
    return out


class RealFile(unittest.TestCase):
    def setUp(self):
        with open(FILE, encoding="utf-8") as fh:
            self.data = json.load(fh)["data"]

    def test_there_are_sixty_countries_or_more(self):
        self.assertGreaterEqual(len(self.data), 60)

    def test_every_entry_is_sourced_or_estimated_with_a_reason(self):
        bad = {iso: p for iso, p in ((i, problems_for(e)) for i, e in sorted(self.data.items())) if p}
        self.assertEqual(bad, {})


def sample(**changes):
    three = [{"name": "A", "url": "https://en.wikipedia.org/wiki/X"},
             {"name": "B", "url": "https://2009-2017.state.gov/r/pa/ei/bgn/1.htm"},
             {"name": "C", "url": "https://www.bbc.com/news/x"}]
    all3 = [0, 1, 2]
    entry = {"origin": "o", "timeline": [[1, "t"]], "facts": ["f"], "identity": "i", "complexity": "c",
             "sources": three, "status": "SOURCED",
             "claims": {"origin": all3, "timeline": [all3], "facts": [all3], "identity": all3, "complexity": all3}}
    entry.update(changes)
    return entry


class GuardLogic(unittest.TestCase):
    def test_full_entry_passes(self):
        self.assertEqual(problems_for(sample()), [])

    def test_neither_three_sources_nor_estimated_fails(self):
        self.assertTrue(problems_for(sample(sources=[], claims={})))
        self.assertTrue(problems_for(sample(status=None, sources=[], claims={})))

    def test_estimated_needs_a_reason(self):
        self.assertTrue(problems_for(sample(status="ESTIMATED", sources=[], claims={})))
        self.assertEqual(problems_for(sample(status="ESTIMATED", why="no page read", sources=[], claims={})), [])

    def test_one_short_statement_breaks_sourced(self):
        claims = dict(sample()["claims"], timeline=[[0, 1]])
        self.assertTrue(problems_for(sample(claims=claims)))

    def test_two_pages_of_one_publisher_count_once(self):
        sources = sample()["sources"]
        sources[2] = {"name": "C", "url": "https://de.wikipedia.org/wiki/X"}
        self.assertTrue(problems_for(sample(sources=sources)))

    def test_bad_link_and_bad_index_fail(self):
        sources = sample()["sources"]
        sources[0] = {"name": "A", "url": "javascript:alert(1)"}
        self.assertTrue(problems_for(sample(sources=sources)))
        claims = dict(sample()["claims"], origin=[0, 1, 9])
        self.assertTrue(problems_for(sample(claims=claims)))


if __name__ == "__main__":
    unittest.main()
