#!/usr/bin/env python3
"""Derive the malaria levels in data.js from docs/malaria-sources.json. No network.

Run: python3 -I scripts/build_malaria.py --write   (writes CD_MALARIA and MALARIA_BASIS in data.js)
     python3 -I scripts/build_malaria.py           (checks only: exit code 1 when data.js differs)

The levels say what the official lists say, nothing more. Rules, in this order:
  0  no malaria risk: WHO certified (unless a list still reports risk, see "exceptions"), or no transmission listed
  3  the UK and the Canadian list both advise tablets for most or all areas
  2  at least one of the two advises tablets for some areas
  1  some risk is reported, and neither list generally advises tablets
MALARIA_BASIS marks how the level is supported: "certified" (WHO list), "differ" (the UK advises bite avoidance
only where Canada advises tablets) and "estimated" (fewer than three lists support the level).
"""
import datetime
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SOURCES = os.path.join(ROOT, "docs", "malaria-sources.json")
DATA_JS = os.path.join(ROOT, "data.js")
CODES = {"uk": {"all", "part", "bite", "none", "unlisted"}, "ca": {"all", "part", "bite", "none", "unlisted"},
         "who2021": {"tablets", "bite", "none", "unlisted"}}
SUPPORT = {0: ({"none"}, {"none"}, {"none"}), 1: ({"bite"}, {"bite"}, {"bite"}),
           2: ({"all", "part"}, {"all", "part"}, {"tablets"}), 3: ({"all"}, {"all"}, {"tablets"})}
BLOCK = re.compile(r"^const CD_MALARIA = \{[^}]*\};\nconst MALARIA_BASIS = \{[^}]*\};$", re.M)


def load(path=SOURCES):
    with open(path, encoding="utf-8") as fh:
        return json.load(fh)


def derive(src):
    """Return {iso2: (level, certified, differ, estimated)} for every country in the table."""
    out = {}
    for iso, row in src["countries"].items():
        for key, allowed in CODES.items():
            if row[key] not in allowed:
                raise ValueError("%s: %s has the unknown code %r" % (iso, key, row[key]))
        uk, ca = row["uk"], row["ca"]
        certified = iso in src["who_certified"]
        if certified and iso not in src["exceptions"]:
            level = 0
        elif uk == "all" and ca == "all":
            level = 3
        elif {uk, ca} & {"all", "part"}:
            level = 2
        elif "bite" in (uk, ca) or iso in src["exceptions"]:
            level = 1
        else:
            level = 0
        votes = sum(row[k] in ok for k, ok in zip(("uk", "ca", "who2021"), SUPPORT[level]))
        votes += 1 if certified and level == 0 else 0
        out[iso] = (level, certified, level == 2 and uk in ("bite", "none", "unlisted"), votes < 3)
    missing = set(src["who_certified"]) - set(out)
    if missing:
        raise ValueError("certified countries without a row: " + " ".join(sorted(missing)))
    return out


def render(levels, read):
    datetime.date.fromisoformat(read)
    def group(i):
        return " ".join(k for k in sorted(levels) if levels[k][i])
    return ("const CD_MALARIA = {" + ",".join("%s:%d" % (k, levels[k][0]) for k in sorted(levels)) + "};\n"
            "const MALARIA_BASIS = { certified:'%s', differ:'%s', estimated:'%s', read:'%s' };"
            % (group(1), group(2), group(3), read))


def main(argv):
    with open(DATA_JS, encoding="utf-8", newline="") as fh:
        text = fh.read()
    if len(BLOCK.findall(text)) != 1:
        print("FAIL: data.js must hold the CD_MALARIA and MALARIA_BASIS pair exactly once")
        return 1
    src = load()
    new = BLOCK.sub(lambda _m: render(derive(src), src["read"]), text)
    if "--write" in argv and new != text:
        with open(DATA_JS, "w", encoding="utf-8", newline="") as fh:
            fh.write(new)
        print("data.js written")
    elif new != text:
        print("FAIL: malaria levels in data.js differ from docs/malaria-sources.json. Run with --write")
        return 1
    else:
        print("OK: malaria levels match docs/malaria-sources.json")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
