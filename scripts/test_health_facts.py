#!/usr/bin/env python3
"""Health facts have one sourced file, and the panel cannot fall back to the old unsourced table (NA-T1c).

Run: python3 -I scripts/test_health_facts.py [ROOT]
ROOT is another checkout to test (used to prove that the guard fails on old data).
Checks: data-detail.js equals the block built from docs/health-sources.json; known answers; the vaccine table holds
suggestions only; the old tables are gone; and the builder refuses a fact with fewer than three sources.
"""
import copy
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.dont_write_bytecode = True
import build_health as bh  # noqa: E402

ROOT = sys.argv[1] if len(sys.argv) > 1 else bh.ROOT
# One known answer per rule, read on the source pages on 17 December 2026.
KNOWN = {"GH": "all", "CD": "all", "GF": "all", "TH": "risk", "ZA": "risk", "AU": "risk", "YT": "risk",
         "JP": "none", "FR": "none", "US": "none", "CR": "part", "CO": "differ", "UG": "differ", "PS": None}


def read(name):
    with open(os.path.join(ROOT, name), encoding="utf-8") as fh:
        return fh.read()


def refuses(src, change):
    bad = copy.deepcopy(src)
    change(bad)
    try:
        bh.derive(bad)
    except ValueError:
        return True
    return False


def refuses_day(src):
    try:
        bh.read_iso(dict(src, read="2026-01-01"))
    except ValueError:
        return True
    return False


def problems():
    bad = []
    src = bh.load()
    facts = bh.derive(src)
    detail, app = read("data-detail.js"), read("app-07-sections.js")
    if detail.count(bh.render(src, facts)) != 1:
        bad.append("data-detail.js differs from docs/health-sources.json: run scripts/build_health.py --write")
    wrong = [k for k, v in KNOWN.items() if facts["entry"].get(k, (None,))[0] != v]
    if wrong:
        bad.append("yellow fever certificate, not the known answer: " + " ".join(wrong))
    start = detail.find("const VACCINE_DATA = {")
    table = detail[start:detail.find("\n};", start)]
    if re.search(r"\b(required|notes|YF_ENDEMIC)\s*:", table):
        bad.append("VACCINE_DATA holds rules or notes again: they belong in docs/health-sources.json")
    for name, text in (("data.js", read("data.js")), ("data-detail.js", detail), ("app-07-sections.js", app)):
        if re.search(r"\b(ALTITUDE_DATA|YF_ENDEMIC)\b", text):
            bad.append(name + " uses an old unsourced table")
    if "Often advised (ESTIMATED)" not in app:
        bad.append("the vaccine suggestions have no sources and must say ESTIMATED")

    def thin_note(s):
        next(r for r in s["countries"].values() if r.get("notes"))["notes"][0]["src"] = ["uk", "ca", "ca"]

    def thin_height(s):
        s["heights"][0]["src"] = dict(list(s["heights"][0]["src"].items())[:2])

    def odd_height(s):
        s["heights"][0]["metres"] *= 2

    def odd_code(s):
        s["countries"]["JP"]["entry"]["uk"] = "maybe"
    for name, change in (("a note with two sources", thin_note), ("a height with two sources", thin_height),
                         ("a height far from its sources", odd_height), ("an unknown code", odd_code)):
        if not refuses(src, change):
            bad.append("the builder accepts " + name)
    if "READ_ISO: '%s'" % src["read"] not in detail or "naReadOld(HEALTH_FACTS.READ_ISO)" not in app:
        bad.append("the health sources line must carry the day read, and mark it when old")
    if not refuses_day(src):
        bad.append("the builder accepts a read_text that names another day than read")
    rule = {"entry": {"who": "all", "uk": "none", "ca": "none", "cdc": None}}
    if bh.entry_class(rule)[0] is not None:
        bad.append("two lists plus an older list that disagrees must not make a fact")
    rule["entry"].update(who="none")
    if bh.entry_class(rule)[0] != "none":
        bad.append("two lists plus a supporting older list must make a fact")
    return bad


if __name__ == "__main__":
    found = problems()
    for line in found:
        print("FAIL: " + line)
    if not found:
        print("OK: health facts come from one file with three sources each")
    sys.exit(1 if found else 0)
