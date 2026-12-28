#!/usr/bin/env python3
"""Malaria levels have one source, and a country certified malaria-free never carries a risk (NA-T1b).

Run: python3 -I scripts/test_malaria_levels.py [ROOT]
ROOT is another checkout to test (used to prove that the guard fails on old data).
Checks: data.js equals the table built from docs/malaria-sources.json; every WHO certified country is level 0,
apart from the exceptions named with a reason; no second table of malaria words; no advice text from the old version.
"""
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import build_malaria as bm  # noqa: E402

ROOT = sys.argv[1] if len(sys.argv) > 1 else bm.ROOT
MUST_BE_ZERO = "LK CN AR EG AZ TJ BZ CV GE SR SV UZ".split()  # wrong on release 106
MUST_HAVE_RISK = "BJ CD GH MW MZ NG TG UG ZM IN PG HT GF".split()  # a blanket zero must fail too
ALLOWED_EXCEPTIONS = {"BN", "OM"}


def read(name):
    with open(os.path.join(ROOT, name), encoding="utf-8") as fh:
        return fh.read()


def problems():
    bad = []
    src = bm.load()
    derived = bm.derive(src)
    data = read("data.js")
    found = re.findall(r"^const CD_MALARIA = \{([^}]*)\};", data, re.M)
    if len(found) != 1:
        return ["data.js must define CD_MALARIA exactly once"]
    pairs = re.findall(r"([A-Z]{2}):(\d)", found[0])
    shipped = {k: int(v) for k, v in pairs}
    if len(pairs) != len(shipped):
        bad.append("CD_MALARIA holds a country twice")
    if set(src["exceptions"]) != ALLOWED_EXCEPTIONS:
        bad.append("exceptions changed: each one needs a review here")
    wrong = [k for k in sorted(src["who_certified"]) if shipped.get(k) != 0 and k not in src["exceptions"]]
    if wrong:
        bad.append("certified malaria-free, but not level 0: " + " ".join(wrong))
    for name, codes, ok in (("must show no risk", MUST_BE_ZERO, lambda v: v == 0),
                            ("must show a risk", MUST_HAVE_RISK, lambda v: v is not None and v >= 2)):
        miss = [k for k in codes if not ok(shipped.get(k))]
        if miss:
            bad.append(name + ": " + " ".join(miss))
    if bm.render(derived, src["read"]) not in data:
        bad.append("data.js differs from docs/malaria-sources.json: run scripts/build_malaria.py --write")
    if re.search(r"\bmalaria\s*:", read("data-detail.js")):
        bad.append("data-detail.js holds a second set of malaria levels")
    app = read("app-07-sections.js")
    if "read:'%s' };" % src["read"] not in data or "naReadOld(MALARIA_BASIS.read)" not in app:
        bad.append("the malaria note must show the day its lists were read, and mark it when old")
    if re.search(r"\.malaria\b(?!\[malRaw\])", app):
        bad.append("app-07-sections.js reads malaria levels from a second place")
    if not re.search(r"'FR-GF', 'GF'.*'FR-YT', 'YT'", read("app-03-style.js")):
        bad.append("the map must rate French Guiana and Mayotte apart from France (NA_OVERSEAS)")
    for text in ("prophylaxis is essential", "prophylaxis recommended"):
        if text in data.lower() or text in app.lower():
            bad.append("advice beyond the sources: " + text)
    return bad


result = problems()
for line in result:
    print("FAIL: " + line)
if not result:
    print("OK: one source of malaria levels, every certified country shows no risk")
sys.exit(1 if result else 0)
