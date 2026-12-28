#!/usr/bin/env python3
"""Byte budget guard (NA-D2): python3 -I scripts/test_byte_budget.py

What it holds, and why:
  1. The service worker's precache list (CORE in sw.js) never names a lazy data table. The worker's install
     must fetch the app shell only; data-cities.js, data-detail.js and data-admin2.js are cached at runtime
     the first time the page asks for them (sw.js, app-08-ui.js _naWarmLazyCache).
  2. The total RAW size of everything CORE names stays under a ceiling.
  3. The total RAW size of what index.html loads on first paint (itself, its style sheets and its script
     tags) stays under a ceiling, and none of the lazy tables is a script tag there.
  4. Each data table and the translation file stays under its own raw ceiling.

Ceilings are raw bytes on purpose: a gzip size depends on the zlib build, so it differs between a Mac and the
CI runner. They were measured on release 115 (2026-12-19) and rounded up by about one percent. A change that
needs more bytes raises the ceiling here in the same pull request, with the reason in the pull request text;
a ceiling is never raised to make a red run green without that reason. sw.js and version.json are left out of
every sum, because a release number changes their size.

Standard library only; reads this repository only.
"""
import os
import re
import sys
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)

LAZY_TABLES = ("data-cities.js", "data-detail.js", "data-admin2.js")

CORE_CEILING = 5_995_000          # measured 5,990,051 (release 130: month menu stays above the country panel; room for the other three display fixes); was 5_990_000, measured 5,985,723 (country panel holds the reader's place through a redraw); was 5_985_000, measured 5,978,510 (NA-VISA1: earlier visa answers and official links); was 5_975_000, measured 5,961,577 (NA-DESIGN3 C: about 11 KB of line icons in the sprite plus helpers); was 5_950_000
FIRST_PAINT_CEILING = 1_970_000   # measured 1,965,257 (release 130, four display fixes: resize fit, area unit, city visa by passport); was 1_965_000, measured 1,960,173 (the same, holding the reader's place); was 1_960_000, measured 1,956,889 (country panel keeps the typed note, scroll, sections and tab on a redraw); was 1_955_000, measured 1,946,365 (NA-VISA1: visa source links, read dates and notes); was 1_945_000; before that, measured 1,917,120 on release 121 (NA-DESIGN2: month chip, search label, phone sheet move, docked panel); was 1,910,000; 1,936,593 after NA-DESIGN3 C line icons (was 1_925_000)
FILE_CEILINGS = {                 # measured on release 115
    "data.js": 500_000,           # 496,621 (NA-VISA1: earlier visa answers and official links); was 495_000, 490,442
    "data-cities.js": 1_270_000,  # 1,258,221
    "data-detail.js": 835_000,    # 827,775
    "data-admin2.js": 2_280_000,  # 2,256,914
    "app-10-i18n.js": 272_000,    # 271,080 on release 120 (NA-E5: 5 texts in 10 languages); was 270_000
}


def read(rel):
    with open(os.path.join(ROOT, rel), "rb") as fh:
        return fh.read().decode("utf-8")


def size(rel):
    return os.path.getsize(os.path.join(ROOT, rel))


def core_list(sw_text):
    """The entries of CORE in sw.js (same pattern as check_update_delivery.py), './' kept as it is written."""
    match = re.search(r"const\s+CORE\s*=\s*\[(.*?)\]\s*;", sw_text or "", re.S)
    if not match:
        return None
    body = re.sub(r"//[^\n]*", "", match.group(1))
    return re.findall(r"""['"]([^'"]+)['"]""", body)


def to_path(entry):
    entry = entry[2:] if entry.startswith("./") else entry
    return entry or "index.html"


def first_paint_files(html_text):
    """index.html plus every style sheet link and every script src it carries (local files only)."""
    refs = re.findall(r"""<link[^>]+rel=["']stylesheet["'][^>]*href=["']([^"']+)["']""", html_text)
    refs += re.findall(r"""<script[^>]+src=["']([^"']+)["']""", html_text)
    return ["index.html"] + [r for r in refs if "://" not in r]


def problems_for(core, html_refs, sizes, core_ceiling=CORE_CEILING, paint_ceiling=FIRST_PAINT_CEILING,
                 file_ceilings=FILE_CEILINGS):
    """Pure check: core = list of CORE entries, html_refs = first-paint file list, sizes = {path: bytes}."""
    out = []
    if core is None:
        return ["sw.js: the CORE list was not found"]
    core_paths = [to_path(e) for e in core]
    for lazy in LAZY_TABLES:
        if lazy in core_paths:
            out.append("sw.js CORE names %s: lazy tables are cached at runtime, not precached" % lazy)
        if lazy in html_refs:
            out.append("index.html loads %s as a script tag: it must stay lazy" % lazy)
    core_total = sum(sizes[p] for p in core_paths if p in sizes)
    if core_total > core_ceiling:
        out.append("sw.js CORE totals %d raw bytes, ceiling %d" % (core_total, core_ceiling))
    paint_total = sum(sizes[p] for p in html_refs if p in sizes)
    if paint_total > paint_ceiling:
        out.append("first paint set totals %d raw bytes, ceiling %d" % (paint_total, paint_ceiling))
    for name, ceiling in file_ceilings.items():
        if name in sizes and sizes[name] > ceiling:
            out.append("%s is %d raw bytes, ceiling %d" % (name, sizes[name], ceiling))
    return out


class RealTree(unittest.TestCase):
    def test_committed_tree_is_within_budget(self):
        core = core_list(read("sw.js"))
        refs = first_paint_files(read("index.html"))
        paths = set(to_path(e) for e in (core or [])) | set(refs) | set(FILE_CEILINGS)
        sizes = {p: size(p) for p in paths if os.path.isfile(os.path.join(ROOT, p))}
        for p in (core or []):
            self.assertIn(to_path(p), sizes, "%s is in CORE but missing" % p)
        self.assertEqual(problems_for(core, refs, sizes), [])


class GuardLogic(unittest.TestCase):
    SIZES = {"index.html": 10, "app.js": 20, "data.js": 30, "data-cities.js": 40}

    def test_clean_tree_passes(self):
        self.assertEqual(problems_for(["./", "./app.js", "./data.js"], ["index.html", "app.js"], self.SIZES,
                                      core_ceiling=100, paint_ceiling=100, file_ceilings={"data.js": 30}), [])

    def test_lazy_table_in_core_fails(self):
        got = problems_for(["./", "./data-cities.js"], ["index.html"], self.SIZES,
                           core_ceiling=1000, paint_ceiling=1000, file_ceilings={})
        self.assertTrue(any("data-cities.js" in p for p in got))

    def test_lazy_table_as_script_tag_fails(self):
        got = problems_for(["./"], ["index.html", "data-cities.js"], self.SIZES,
                           core_ceiling=1000, paint_ceiling=1000, file_ceilings={})
        self.assertTrue(any("script tag" in p for p in got))

    def test_core_over_ceiling_fails(self):
        got = problems_for(["./", "./app.js", "./data.js"], ["index.html"], self.SIZES,
                           core_ceiling=59, paint_ceiling=1000, file_ceilings={})
        self.assertTrue(any("CORE totals" in p for p in got))

    def test_first_paint_over_ceiling_fails(self):
        got = problems_for(["./"], ["index.html", "app.js", "data.js"], self.SIZES,
                           core_ceiling=1000, paint_ceiling=59, file_ceilings={})
        self.assertTrue(any("first paint" in p for p in got))

    def test_file_over_ceiling_fails(self):
        got = problems_for(["./"], ["index.html"], self.SIZES, core_ceiling=1000, paint_ceiling=1000,
                           file_ceilings={"data.js": 29})
        self.assertTrue(any("data.js is" in p for p in got))

    def test_missing_core_fails(self):
        self.assertEqual(problems_for(None, [], {}), ["sw.js: the CORE list was not found"])

    def test_core_list_parser_ignores_comments(self):
        text = "const CORE = [\n  './', './a.js', // './gone.js'\n  './b.js',\n];\n"
        self.assertEqual(core_list(text), ["./", "./a.js", "./b.js"])


if __name__ == "__main__":
    unittest.main(verbosity=1)
