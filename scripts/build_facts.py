#!/usr/bin/env python3
"""Build data/facts.json from two Wikidata query results (R8): python3 -I scripts/build_facts.py QA.json QG.json OUT.json [DATE]

Source: Wikidata (CC0). Fields per sovereign state, keyed by ISO 3166-1 alpha-2:
  a  area in square kilometres  (P2046)
  t  internet domain(s)         (P78, ASCII ".xx" labels only)
  g  forms of government        (P122, labels as Wikidata lists them, at most three)
A field with no usable value is left out and the app names it in one sentence under the facts. National day and the UNESCO
site count are NOT in this file: Wikidata has no clean national-day property, and the UNESCO list was not
reachable without defeating a bot check (see docs/PLAN.md R8). The two queries (English labels):

  QA: SELECT ?iso ?area ?tldLabel WHERE { ?c wdt:P297 ?iso . ?c wdt:P31 wd:Q3624078 .
        OPTIONAL { ?c wdt:P2046 ?area . } OPTIONAL { ?c wdt:P78 ?tld . }
        SERVICE wikibase:label { bd:serviceParam wikibase:language "en". } }
  QG: SELECT ?iso ?govLabel WHERE { ?c wdt:P297 ?iso . ?c wdt:P31 wd:Q3624078 .
        OPTIONAL { ?c wdt:P122 ?gov . } SERVICE wikibase:label { bd:serviceParam wikibase:language "en". } }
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


def gov_value(labels):
    """Up to three government-form labels, sorted, first letter capitalised, joined with ', '."""
    clean = sorted({l.strip() for l in labels if l and l.strip() and not re.fullmatch(r"Q\d+", l.strip())})[:3]
    return ", ".join(c[:1].upper() + c[1:] for c in clean) if clean else None


def build(qa_rows, qg_rows):
    area, tld, gov = {}, {}, {}
    for r in qa_rows:
        iso = r["iso"]["value"]
        if "area" in r:
            area.setdefault(iso, []).append(float(r["area"]["value"]))
        if "tldLabel" in r:
            tld.setdefault(iso, []).append(r["tldLabel"]["value"])
        area.setdefault(iso, area.get(iso, []))
        tld.setdefault(iso, tld.get(iso, []))
    for r in qg_rows:
        iso = r["iso"]["value"]
        gov.setdefault(iso, [])
        if "govLabel" in r:
            gov[iso].append(r["govLabel"]["value"])
    out = {}
    for iso in sorted(set(area) | set(tld) | set(gov)):
        if not re.fullmatch(r"[A-Z]{2}", iso):
            continue
        entry = {}
        a, t, g = area_value(area.get(iso, [])), tld_value(tld.get(iso, [])), gov_value(gov.get(iso, []))
        if a is not None:
            entry["a"] = a
        if t:
            entry["t"] = t
        if g:
            entry["g"] = g
        if entry:
            out[iso] = entry
    return out


def main(argv):
    if len(argv) < 4:
        print(__doc__)
        return 2
    with open(argv[1], encoding="utf-8") as fh:
        qa = json.load(fh)["results"]["bindings"]
    with open(argv[2], encoding="utf-8") as fh:
        qg = json.load(fh)["results"]["bindings"]
    date = argv[4] if len(argv) > 4 else ""
    doc = {
        "meta": {"source": "Wikidata (CC0)", "retrieved": date, "fields": {"a": "area, km2", "t": "internet domain", "g": "form of government"},
                 "label": "ESTIMATED: Wikidata statements, not checked against a second source"},
        "data": build(qa, qg),
    }
    with open(argv[3], "w", encoding="utf-8") as fh:
        json.dump(doc, fh, ensure_ascii=True, separators=(",", ":"), sort_keys=True)
        fh.write("\n")
    print("wrote %d countries" % len(doc["data"]))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
