#!/usr/bin/env python3
"""Derive the visa rows of covered destinations from docs/visa-destinations.json. No network.

Run: python3 -I scripts/build_visa.py --write   (writes the VISA_SOURCED block in data.js)
     python3 -I scripts/build_visa.py           (checks only: exit code 1 when the block differs)

Rules, per destination and passport:
  answer    the strictest one any source gives (refused, then visa, then online or arrival, then free;
            between equals the shorter stay)
  differ    two sources give different answers: the app says so
  verified  three sources with different origins agree on that answer; fewer stays ESTIMATED
  unknown   no source names the passport and the earlier table has nothing: no row, the app says "not known"
  rest      a source's answer for every passport its page does not name (complete "visa required" list)
  hand      earlier answers, shown (ESTIMATED) only where no source answers. A page marked closed
            contradicts an earlier answer of its type for a passport it leaves out.
  len       the earlier stay length, kept where the source states none and the answer is as strict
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
LINKS = re.compile(r"^const VISA_LINKS = \{.*\n(?:[ \t].*\n)*\};$", re.M)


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
        if src.get("rest"):
            if not ANSWER.fullmatch(src["rest"]):
                raise ValueError("%s: unknown answer %r" % (dest, src["rest"]))
            named = {c for codes in src["answers"].values() for c in codes.split()}
            for code in sorted(PASSPORTS - named - {dest}):
                said.setdefault(code, []).append((src["rest"], src["origin"], src))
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
    closed = {s["closed"] for s in entry["sources"] if s.get("closed")}
    old, length, listed = {}, {}, set()
    for answer, codes in entry.get("hand", {}).items():
        if not ANSWER.fullmatch(answer):
            raise ValueError("%s: unknown answer %r" % (dest, answer))
        kind, days, _fee = ANSWER.fullmatch(answer).groups()
        for code in codes.split():
            if code not in PASSPORTS or code == dest or code in listed:
                raise ValueError("%s: passport %s is unknown, its own country or listed twice" % (dest, code))
            listed.add(code)
            if code not in said:
                if kind not in closed:
                    old.setdefault(answer, []).append(code)
                continue
            shown = ANSWER.fullmatch(next(a for a, c in rows.items() if code in c))
            if days and int(days) and not entry.get("stay") and not shown.group(2) and RANK[shown.group(1)] == RANK[kind]:
                length.setdefault(days, []).append(code)
    first = entry["sources"][0]
    # The date shown is that of the linked page's own reading, never a newer one from another source.
    return {"src": first["name"], "url": first["url"], "read": first["read"], "note": entry.get("note", ""), "stay": entry.get("stay", ""),
            "rows": {a: " ".join(sorted(c)) for a, c in sorted(rows.items())},
            "old": {a: " ".join(sorted(c)) for a, c in sorted(old.items())},
            "len": {d: " ".join(sorted(c)) for d, c in sorted(length.items())},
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
        if f["stay"]:
            head += ", stay: " + quote(f["stay"])
        alt = ", ".join("[%s]" % ", ".join(quote(x) for x in a) for a in f["alt"])
        old = ", ".join("%s: %s" % (quote(a), quote(c)) for a, c in f["old"].items())
        length = ", ".join("%s: %s" % (quote(a), quote(c)) for a, c in f["len"].items())
        out.append("  %s: { %s, rows: { %s }, old: { %s }, len: { %s }, alt: [%s] }," % (dest, head, rows, old, length, alt))
    return "\n".join(out + ["};"])


def render_links(links):
    """Official page for a destination that has no read source: its own (not read), else the UK government page."""
    own = ", ".join("%s: [%s, %s]" % (d, quote(n), quote(u)) for d, (n, u) in sorted(links["own"].items()))
    uk = " ".join("%s:%s" % (d, s) for d, s in sorted(links["uk"].items()))
    for url in [u for _n, u in links["own"].values()]:
        if not url.startswith("https://"):
            raise ValueError("not https: " + url)
    if not re.fullmatch(r"(?:[A-Z]{2,3}:[a-z0-9-]+ ?)+", uk):
        raise ValueError("unsafe UK page name")
    return "const VISA_LINKS = {  // built by scripts/build_visa.py, never by hand\n  own: { %s },\n  uk: '%s',\n};" % (own, uk)


def hand_rows(text, covered):
    """Covered destinations that still have a hand-written row in the VISA_DATA literal."""
    start = text.index("const VISA_DATA = {")
    literal = text[start:text.index("\n};", start)]
    return sorted(d for d in covered if re.search(r"^\s*%s\s*:\s*\{" % d, literal, re.M))


def main(argv):
    with open(DATA_JS, encoding="utf-8", newline="") as fh:
        text = fh.read()
    if len(BLOCK.findall(text)) != 1 or len(LINKS.findall(text)) != 1:
        print("FAIL: data.js must hold the VISA_SOURCED and VISA_LINKS blocks exactly once")
        return 1
    doc = load()
    facts = derive(doc)
    left = hand_rows(text, facts)
    if left:
        print("FAIL: hand-written VISA_DATA rows for covered destinations: " + " ".join(left))
        return 1
    new = BLOCK.sub(lambda _m: render(facts), text)
    new = LINKS.sub(lambda _m: render_links(doc["links"]), new)
    if "--write" in argv and new != text:
        with open(DATA_JS, "w", encoding="utf-8", newline="") as fh:
            fh.write(new)
        print("data.js written")
    elif new != text:
        print("FAIL: the visa blocks of data.js differ from docs/visa-destinations.json. Run with --write")
        return 1
    else:
        print("OK: visa rows match docs/visa-destinations.json")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
