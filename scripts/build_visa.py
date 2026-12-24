#!/usr/bin/env python3
"""Derive the visa rows of covered destinations from docs/visa-destinations.json. No network.

Run: python3 -I scripts/build_visa.py --write   (writes the VISA_SOURCED block in data.js)
     python3 -I scripts/build_visa.py           (checks only: exit code 1 when the block differs)

Rules, per destination and passport:
  answer    the strictest one any source gives (refused, then visa, then online or arrival, then free;
            between equals the shorter stay)
  differ    two sources give different answers: the app says so
  verified  three sources with different origins agree on that answer; fewer stays ESTIMATED
  unknown   no source names the passport: no row, the app says "not known"
A source without a read date, a date in the future or an unknown code stops the build.
An old date does not: age is a state the app shows, not a build failure.
"""
import datetime
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SOURCES = os.path.join(ROOT, "docs", "visa-destinations.json")
DATA_JS = os.path.join(ROOT, "data.js")
PASSPORTS = frozenset("US GB CA AU NZ IE DE FR IT ES PT NL BE AT CH SE NO DK FI PL CZ GR JP KR SG CN IN BR ZA IL".split())
RANK = {"free": 0, "eta": 1, "evisa": 1, "voa": 1, "req": 2, "banned": 3}
ANSWER = re.compile(r"(%s)(?::(\d+))?(?::(\d+))?" % "|".join(RANK))
NEEDED = 3
# Body lines are indented or empty, so the match cannot run past the block into the next table.
BLOCK = re.compile(r"^const VISA_SOURCED = \{.*\n(?:[ \t].*\n)*\};$", re.M)


def load(path=SOURCES):
    with open(path, encoding="utf-8") as fh:
        return json.load(fh)


def read_date(value, today):
    if not isinstance(value, str) or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", value):
        raise ValueError("no read date: %r" % value)
    if datetime.date.fromisoformat(value) > today:
        raise ValueError("the read date %s lies in the future" % value)
    return value


def strictness(answer):
    kind, days, fee = ANSWER.fullmatch(answer).groups()
    return (RANK[kind], -int(days) if days else 0, int(fee or 0))


def derive_one(dest, entry, today):
    said = {}
    for src in entry["sources"]:
        for key in ("name", "origin", "url", "quote"):
            if not src.get(key):
                raise ValueError("%s: a source has no %s" % (dest, key))
        if not src["url"].startswith("https://"):
            raise ValueError("%s: %s is not https" % (dest, src["url"]))
        read_date(src.get("read"), today)
        mine = set()
        for answer, codes in src["answers"].items():
            if not ANSWER.fullmatch(answer):
                raise ValueError("%s: unknown answer %r" % (dest, answer))
            for code in codes.split():
                if code not in PASSPORTS or code == dest or code in mine:
                    raise ValueError("%s: passport %s is unknown, its own country or listed twice" % (dest, code))
                mine.add(code)
                said.setdefault(code, []).append((answer, src["origin"], src))
    if not said:
        raise ValueError("%s: no source names a passport" % dest)
    rows, verified, differ, other = {}, [], [], {}
    for code, votes in said.items():
        worst = max((v[0] for v in votes), key=strictness)
        shown = next(v[2] for v in votes if v[0] == worst)  # the link must be a page that states this answer
        if shown is not entry["sources"][0]:
            other.setdefault((shown["name"], shown["url"], shown["read"]), []).append(code)
        kind = worst.split(":")[0]
        if len({a.split(":")[0] for a, _o, _s in votes}) > 1 or len({a.split(":")[1:2] and a.split(":")[1] for a, _o, _s in votes if ":" in a}) > 1:
            differ.append(code)
        elif len({o for a, o, _s in votes if a.split(":")[0] == kind}) >= NEEDED:
            verified.append(code)
        rows.setdefault(worst, []).append(code)
    first = entry["sources"][0]
    # The date shown is that of the linked page's own reading, never a newer one from another source.
    return {"src": first["name"], "url": first["url"], "read": first["read"], "note": entry.get("note", ""),
            "rows": {a: " ".join(sorted(c)) for a, c in sorted(rows.items())},
            "ver": " ".join(sorted(verified)), "differ": " ".join(sorted(differ)),
            "alt": [list(k) + [" ".join(sorted(c))] for k, c in sorted(other.items())]}


def derive(doc, today=None):
    today = today or datetime.date.today()
    return {dest: derive_one(dest, entry, today) for dest, entry in sorted(doc["destinations"].items())}


def quote(text):
    if re.search(r"[\\<>\"\n]", text) or chr(0x2014) in text:
        raise ValueError("unsafe character in: " + text)
    return "'" + text.replace("'", "\\'") + "'"


def render(facts):
    out = ["const VISA_SOURCED = {  // built by scripts/build_visa.py from docs/visa-destinations.json, never by hand"]
    for dest, f in facts.items():
        rows = ", ".join("%s: %s" % (quote(a), quote(c)) for a, c in f["rows"].items())
        head = ", ".join("%s: %s" % (k, quote(f[k])) for k in ("src", "url", "read", "note", "ver", "differ"))
        alt = ", ".join("[%s]" % ", ".join(quote(x) for x in a) for a in f["alt"])
        out.append("  %s: { %s, rows: { %s }, alt: [%s] }," % (dest, head, rows, alt))
    return "\n".join(out + ["};"])


def hand_rows(text, covered):
    """Covered destinations that still have a hand-written row in the VISA_DATA literal."""
    start = text.index("const VISA_DATA = {")
    literal = text[start:text.index("\n};", start)]
    return sorted(d for d in covered if re.search(r"^\s*%s\s*:\s*\{" % d, literal, re.M))


def main(argv):
    with open(DATA_JS, encoding="utf-8", newline="") as fh:
        text = fh.read()
    if len(BLOCK.findall(text)) != 1:
        print("FAIL: data.js must hold the VISA_SOURCED block exactly once")
        return 1
    facts = derive(load())
    left = hand_rows(text, facts)
    if left:
        print("FAIL: hand-written VISA_DATA rows for covered destinations: " + " ".join(left))
        return 1
    new = BLOCK.sub(lambda _m: render(facts), text)
    if "--write" in argv and new != text:
        with open(DATA_JS, "w", encoding="utf-8", newline="") as fh:
            fh.write(new)
        print("data.js written")
    elif new != text:
        print("FAIL: VISA_SOURCED differs from docs/visa-destinations.json. Run with --write")
        return 1
    else:
        print("OK: visa rows match docs/visa-destinations.json")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
