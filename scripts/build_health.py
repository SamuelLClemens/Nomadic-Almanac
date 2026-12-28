#!/usr/bin/env python3
"""Derive the health facts of the country panel from docs/health-sources.json. No network.

Run: python3 -I scripts/build_health.py --write   (writes the HEALTH_FACTS block in data-detail.js)
     python3 -I scripts/build_health.py           (checks only: exit code 1 when the block differs)

The panel says what the official lists say, nothing more. Rules:
  Yellow fever certificate: the UK, the Canadian and the US list decide. WHO 2021 is the oldest list: it only
    supports, it never overrules newer lists.
      stated     the three lists agree, or two agree, the third makes no statement and WHO agrees
      "differ"   the lists disagree: each one is quoted, none is chosen
      missing    fewer than three sources: no entry, and the panel says ESTIMATED
  Yellow fever area: all three lists name the country. "part" when one of them says part, "low" when one says low.
  Dengue: the UK, the Canadian and the US list all report it. "sporadic" and "region" follow the weakest wording.
  Notes: three sources each, or the builder stops.
  Heights: three sources within 3.5 % of the printed number, or the builder stops.
"""
import datetime
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SOURCES = os.path.join(ROOT, "docs", "health-sources.json")
DATA_JS = os.path.join(ROOT, "data-detail.js")
ENTRY = {"all", "risk", "part", "none", "not_stated", None}
AREA = {"all", "part", "low", "none", "not_stated", None}
DENGUE = {"uk": {"yes", "part", "no", None}, "ca": {"risk", "sporadic", "no", None},
          "cdc": {"frequent", "sporadic", "varies", "no"}}
SAID = {"all": "all travellers", "risk": "only from countries with yellow fever risk", "none": "not required"}
LISTS = (("uk", "UK"), ("ca", "Canada"), ("cdc", "US"))
TOLERANCE = 0.035
BLOCK = re.compile(r"^const HEALTH_FACTS = \{\n(?:.*?\n)?\};$", re.M | re.S)


def load(path=SOURCES):
    with open(path, encoding="utf-8") as fh:
        return json.load(fh)


def entry_class(row):
    """Return (class, text): class is all, risk, none, part, differ or None (fewer than three sources)."""
    e = row["entry"]
    votes = [e[k] for k, _n in LISTS if e[k] not in (None, "not_stated")]
    if len(set(votes)) > 1 or (votes and set(votes) == {"part"} and "entry_text" not in row):
        said = row.get("entry_said", {})
        parts = []
        for key, name in LISTS:
            if e[key] in (None, "not_stated"):
                continue
            text = said.get(key) or SAID.get(e[key])
            if not text:
                raise ValueError("the %s list says 'part', but entry_said has no words for it" % name)
            parts.append(name + ": " + text)
        return "differ", "; ".join(parts)
    if not votes:
        return None, None
    support = len(votes) + (e["who"] == votes[0])
    if "entry_text" in row:
        return ("part", row["entry_text"]["text"]) if len(row["entry_text"]["src"]) >= 3 else (None, None)
    return (votes[0], None) if len(votes) == 3 or support >= 3 else (None, None)


def area_class(row):
    votes = [row["yf_risk"][k] for k, _n in LISTS]
    if any(v not in ("all", "part", "low") for v in votes):
        return None
    return "low" if "low" in votes else "part" if "part" in votes else "all"


def dengue_class(row):
    d = row["dengue"]
    if d["uk"] not in ("yes", "part") or d["ca"] not in ("risk", "sporadic") or d["cdc"] == "no":
        return None
    if d["cdc"] == "varies" or d["uk"] == "part":
        return "region"
    return "sporadic" if "sporadic" in (d["ca"], d["cdc"]) else "yes"


def derive(src):
    known = set(src["sources"])
    out = {"entry": {}, "area": {}, "dengue": {}, "notes": {}, "heights": {}}
    for iso, row in sorted(src["countries"].items()):
        for group, allowed in (("entry", ENTRY), ("yf_risk", AREA)):
            for key, value in row[group].items():
                if value not in allowed:
                    raise ValueError("%s: %s.%s has the unknown code %r" % (iso, group, key, value))
        for key, allowed in DENGUE.items():
            if row["dengue"][key] not in allowed:
                raise ValueError("%s: dengue.%s has the unknown code %r" % (iso, key, row["dengue"][key]))
        try:
            out["entry"][iso] = entry_class(row)
        except ValueError as err:
            raise ValueError("%s: %s" % (iso, err))
        out["area"][iso] = area_class(row)
        out["dengue"][iso] = dengue_class(row)
        for note in row.get("notes", []):
            if len(set(note["src"])) < 3 or not set(note["src"]) <= known:
                raise ValueError("%s: the note on %s needs three known sources" % (iso, note["topic"]))
        if row.get("notes"):
            out["notes"][iso] = " ".join(n["text"] for n in row["notes"])
    for place in src["heights"]:
        near = [v for k, v in place["src"].items() if abs(v - place["metres"]) <= TOLERANCE * place["metres"]]
        if len(near) < 3 or not set(place["src"]) <= known:
            raise ValueError("%s: %s needs three known sources near %d m" % (place["iso"], place["name"], place["metres"]))
        # a summit is shown to the metre, so two published figures must lie within 3 m of it
        exact = [v for k, v in place["src"].items() if k != "terrain" and abs(v - place["metres"]) <= 3]
        if place["kind"] == "summit" and len(exact) < 2:
            raise ValueError("%s: %s needs two published heights within 3 m" % (place["iso"], place["name"]))
        if place["kind"] not in ("town", "summit"):
            raise ValueError("%s: kind must be town or summit" % place["name"])
        out["heights"].setdefault(place["iso"], []).append((place["kind"] == "summit", -place["metres"], place["name"]))
    return out


def read_iso(src):
    """The day the pages were read. "read" and "read_text" must name the same day."""
    day = datetime.date.fromisoformat(src["read"])
    if "%d %s" % (day.day, day.strftime("%B %Y")) != src["read_text"]:
        raise ValueError("read and read_text name different days")
    return src["read"]


def quote(text):
    if re.search(r"[\\<>\n]", text) or chr(0x2014) in text:
        raise ValueError("unsafe character in: " + text)
    return "'" + text.replace("'", "\\'") + "'"


def render(src, facts):
    def codes(table, value):
        return quote(" ".join(k for k in sorted(table) if table[k] == value))
    entry = {k: v[0] for k, v in facts["entry"].items()}

    def texts(value):
        return "{ " + ", ".join("%s: %s" % (k, quote(v[1])) for k, v in facts["entry"].items() if v[0] == value) + " }"
    rows = [
        "  // Built by scripts/build_health.py from docs/health-sources.json. Never edit by hand.",
        "  READ: %s, READ_ISO: %s," % (quote(src["read_text"]), quote(read_iso(src))),
        "  ENTRY: { all: %s," % codes(entry, "all"),
        "    risk: %s," % codes(entry, "risk"),
        "    none: %s }," % codes(entry, "none"),
        "  ENTRY_PART: %s," % texts("part"),
        "  ENTRY_DIFFER: %s," % texts("differ"),
        "  YF_AREA: { all: %s, part: %s, low: %s }," % tuple(codes(facts["area"], c) for c in ("all", "part", "low")),
        "  DENGUE: { yes: %s," % codes(facts["dengue"], "yes"),
        "    sporadic: %s," % codes(facts["dengue"], "sporadic"),
        "    region: %s }," % codes(facts["dengue"], "region"),
        "  // [name, metres, 1 for a summit]",
        "  HEIGHTS: { " + ", ".join("%s: [%s]" % (iso, ", ".join(
            "[%s, %d%s]" % (quote(n), -m, ", 1" if s else "") for s, m, n in sorted(v)))
            for iso, v in sorted(facts["heights"].items())) + " },",
        "  NOTES: {",
    ] + ["    %s: %s," % (k, quote(v)) for k, v in facts["notes"].items()] + ["  },"]
    return "const HEALTH_FACTS = {\n" + "\n".join(rows) + "\n};"


def main(argv):
    with open(DATA_JS, encoding="utf-8", newline="") as fh:
        text = fh.read()
    if len(BLOCK.findall(text)) != 1:
        print("FAIL: data-detail.js must hold the HEALTH_FACTS block exactly once")
        return 1
    src = load()
    facts = derive(src)
    new = BLOCK.sub(lambda _m: render(src, facts), text)
    if "--write" in argv and new != text:
        with open(DATA_JS, "w", encoding="utf-8", newline="") as fh:
            fh.write(new)
        print("data-detail.js written")
    elif new != text:
        print("FAIL: HEALTH_FACTS differs from docs/health-sources.json. Run with --write")
        return 1
    else:
        print("OK: health facts match docs/health-sources.json")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
