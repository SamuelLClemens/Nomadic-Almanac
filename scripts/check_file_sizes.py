#!/usr/bin/env python3
"""File-size guard: no source file over 1,500 lines, except the listed debt, which may only shrink.

Run: python3 -I scripts/check_file_sizes.py
A file over the limit must appear in DEBT with a ceiling (its line count when it was listed). The guard
fails when an unlisted file is over the limit, when a listed file grows past its ceiling, and when a listed
file has fallen to the limit or below (remove the entry so the debt list stays honest). Lower a ceiling
whenever a file shrinks. Splitting these files is slice S2 of docs/PLAN.md.
"""
import os
import subprocess
import sys

LIMIT = 1500
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EXTENSIONS = (".js", ".css", ".html", ".py", ".yml")
SKIP_PREFIXES = ("lib/", "data/", ".claude/")

# Ceilings measured 2026-11-30 on origin/main 05ab0d2. Data tables are listed too: the global rule puts
# data in JSON loaded lazily per route, so they are debt as well.
DEBT = {
    "app.js": 12240,
    "style.css": 3137,
    "data.js": 4520,
    "data-cities.js": 5319,
    "data-detail.js": 24234,
    "data-admin2.js": 41144,
}


def tracked_files():
    out = subprocess.run(["git", "ls-files"], cwd=ROOT, capture_output=True, text=True, check=True).stdout
    return [p for p in out.splitlines() if p.endswith(EXTENSIONS) and not p.startswith(SKIP_PREFIXES)]


def line_count(path):
    with open(os.path.join(ROOT, path), "rb") as fh:
        return sum(1 for _ in fh)


def check(counts, debt=DEBT, limit=LIMIT):
    problems = []
    for path, n in sorted(counts.items()):
        if n > limit and path not in debt:
            problems.append("%s has %d lines (limit %d) and is not in DEBT" % (path, n, limit))
        elif path in debt and n > debt[path]:
            problems.append("%s grew to %d lines, above its ceiling %d" % (path, n, debt[path]))
        elif path in debt and n <= limit:
            problems.append("%s is down to %d lines: remove it from DEBT" % (path, n))
    for path in debt:
        if path not in counts:
            problems.append("%s is in DEBT but is not a tracked source file: remove it" % path)
    return problems


def main():
    counts = {p: line_count(p) for p in tracked_files()}
    problems = check(counts)
    for p in problems:
        print("FAIL " + p)
    if problems:
        return 1
    print("file size check: ok (%d files, %d listed as debt)" % (len(counts), len(DEBT)))
    return 0


if __name__ == "__main__":
    sys.exit(main())
