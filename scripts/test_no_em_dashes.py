#!/usr/bin/env python3
"""Guard against em dashes: python3 -I scripts/test_no_em_dashes.py

Owner rule of 2026-12-02: no em dash (U+2014) anywhere in the repository. The guard reads every tracked
text file and fails on the character, on its three HTML spellings, and on the JSON escape. The vendored
libraries in lib/ are left alone: they are third-party code, not our text. The character is built from
its code point here, so this file and its tests stay clean. guards.yml runs every scripts/test_*.py.
"""
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DASH = chr(0x2014)
FORMS = (DASH, "&" + "mdash;", "&#" + "8212;", "&#x" + "2014;", "\\" + "u2014")
PATTERN = re.compile("|".join(re.escape(f) for f in FORMS), re.I)
SKIP_PREFIXES = ("lib/",)
SKIP_EXT = (".png", ".jpg", ".jpeg", ".gif", ".webp", ".ico", ".woff", ".woff2", ".pdf", ".zip")


def tracked_files():
    out = subprocess.run(["git", "ls-files"], cwd=ROOT, capture_output=True, text=True, check=True).stdout
    return [p for p in out.splitlines() if not p.startswith(SKIP_PREFIXES) and not p.lower().endswith(SKIP_EXT)]


def find(files, read):
    """One problem per file that holds an em dash, with the line number of the first one."""
    problems = []
    for path in files:
        try:
            text = read(path)
        except OSError:
            continue
        match = PATTERN.search(text)
        if match:
            line = text.count("\n", 0, match.start()) + 1
            problems.append("%s:%d holds an em dash; use a comma, a colon, a period or ' - '" % (path, line))
    return problems


def read_file(path):
    with open(os.path.join(ROOT, path), encoding="utf-8", errors="replace") as fh:
        return fh.read()


def test_flags_every_form_with_a_line_number():
    texts = {"a.md": "one\ntwo " + DASH, "b.html": "x &" + "mdash; y", "c.js": "s = '\\" + "u2014'"}
    problems = find(texts, texts.__getitem__)
    assert len(problems) == 3 and problems[0].startswith("a.md:2 ")


def test_clean_text_passes():
    texts = {"a.md": "one - two, three: four."}
    assert find(texts, texts.__getitem__) == []


def test_the_repository_holds_no_em_dash():
    problems = find(tracked_files(), read_file)
    for problem in problems:
        print("FAIL " + problem)
    assert problems == []


def main():
    failed = 0
    for name, test in sorted(globals().items()):
        if name.startswith("test_") and callable(test):
            try:
                test()
                print("ok   " + name)
            except AssertionError:
                print("FAIL " + name)
                failed += 1
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
