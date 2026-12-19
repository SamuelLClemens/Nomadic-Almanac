#!/usr/bin/env python3
"""Build data/facts.json from a Wikidata query result (R8): python3 -I scripts/build_facts.py QA.json OUT.json [DATE]

Source: Wikidata (CC0). Fields per sovereign state, keyed by ISO 3166-1 alpha-2:
  a  area in square kilometres  (P2046)
  t  internet domain(s)         (P78, ASCII ".xx" labels only)
No government-form field (decision 2026-12-19): raw Wikidata labels were outdated or contested for several states, and
no neutral label had three agreeing sources. Do not add one back without three sources per country.
A field with no usable value is left out and the app names it in one sentence under the facts. National day and the UNESCO
site count are NOT in this file: Wikidata has no clean national-day property, and the UNESCO list was not
reachable without defeating a bot check (see docs/PLAN.md R8). The two queries (English labels):

  QA: SELECT ?iso ?area ?tldLabel WHERE { ?c wdt:P297 ?iso . ?c wdt:P31 wd:Q3624078 .
        OPTIONAL { ?c wdt:P2046 ?area . } OPTIONAL { ?c wdt:P78 ?tld . }
        SERVICE wikibase:label { bd:serviceParam wikibase:language "en". } }
(Q3624078 = sovereign state.) Standard library only.
"""
import json
import re
import sys


def area_value(values):
    """One area from the values Wikidata holds. Values under half the largest are treated as errors
    (for example 10 km2 beside 51,187 km2); of the rest the largest wins. None when there is none."""
    vals = [v for v in values if isinstance(v, (int, float)) and v > 0]
    if not vals:
        return None
    top = max(vals)
    kept = [v for v in vals if v >= top / 2]
    best = max(kept)
    return round(best, 2) if best < 100 else int(round(best))   # small states keep their decimals


def tld_value(labels):
    """ASCII country-code domains such as '.fr', sorted, joined with ', '. None when none qualify."""
    ok = sorted({l for l in labels if re.fullmatch(r"\.[a-z]{2,6}", l or "")})
    return ", ".join(ok) if ok else None


def build(qa_rows):
    area, tld = {}, {}
    for r in qa_rows:
        iso = r["iso"]["value"]
        if "area" in r:
            area.setdefault(iso, []).append(float(r["area"]["value"]))
        if "tldLabel" in r:
            tld.setdefault(iso, []).append(r["tldLabel"]["value"])
        area.setdefault(iso, area.get(iso, []))
        tld.setdefault(iso, tld.get(iso, []))
    out = {}
    for iso in sorted(set(area) | set(tld)):
        if not re.fullmatch(r"[A-Z]{2}", iso):
            continue
        entry = {}
        a, t = area_value(area.get(iso, [])), tld_value(tld.get(iso, []))
        if a is not None:
            entry["a"] = a
        if t:
            entry["t"] = t
        if entry:
            out[iso] = entry
    return out


def main(argv):
    if len(argv) < 3:
        print(__doc__)
        return 2
    with open(argv[1], encoding="utf-8") as fh:
        qa = json.load(fh)["results"]["bindings"]
    date = argv[3] if len(argv) > 3 else ""
    doc = {
        "meta": {"source": "Wikidata (CC0)", "retrieved": date, "fields": {"a": "area, km2", "t": "internet domain"},
                 "label": "ESTIMATED: Wikidata statements, not checked against a second source"},
        "data": build(qa),
    }
    with open(argv[2], "w", encoding="utf-8") as fh:
        json.dump(doc, fh, ensure_ascii=True, separators=(",", ":"), sort_keys=True)
        fh.write("\n")
    print("wrote %d countries" % len(doc["data"]))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
