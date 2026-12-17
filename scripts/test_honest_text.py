#!/usr/bin/env python3
"""Shown facts are labelled, and the wording stays plain (NA-T3).

Run: python3 -I scripts/test_honest_text.py [ROOT]
ROOT is another checkout to test (used to prove that the guard fails on old data).
Checks: every section of the country panel carries an ESTIMATED label, and so do the other fact windows;
no template sentence and no unsourced praise in the data tables; a dated holiday sits in its own month.
"""
import os
import re
import sys

ROOT = sys.argv[1] if len(sys.argv) > 1 else os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# Sections of the country panel that print their own label inside, with the text that proves it.
OWN_LABEL = {
    "doss.cost": ("app-07-sections.js", "ESTIMATED"),
    "doss.climate": ("app-07-sections.js", "ESTIMATED"),
    "doss.safety": ("app-07-sections.js", "Overall safety index (estimated)"),
    "doss.history": ("app-07-sections.js", "'</p>' + naEst()"),
    "doss.visa": ("app-06-tooltip.js", "label: 'ESTIMATED'"),
    "doss.tipping": ("app-14-tipping.js", "ESTIMATED"),
    "doss.journal": None,  # the visitor's own notes
}
# Fact windows outside the country panel: file, text that must be present.
WINDOWS = [
    ("app-02-map.js", "Budget Estimator (ESTIMATED)"),
    ("app-03-style.js", "naEstRows(buildLayerRows(CD[dataId]"),
    ("app-04-markers.js", "PUBLIC BEACH, ESTIMATED"),
    ("app-05-layers.js", "naEstRows(geoRows + politicalRows)"),
    ("app-05-layers.js", "mName.toUpperCase()}, ESTIMATED"),
    ("app-05-layers.js", "${NA_EST_CHIP}"),
    ("app-06-tooltip.js", "naEstRows(buildLayerRows(city.data"),
    ("app-07-sections.js", "Best time (ESTIMATED)"),
    ("app-06-tooltip.js", "BORDER CROSSING, ESTIMATED"),
    ("app-06-tooltip.js", "naEst('these levels"),
    ("app-19-suggest.js", "rows.length) + ' (ESTIMATED)'"),
    ("app-19-suggest.js", "naSugReason(pick.r, keys) + ' (ESTIMATED)'"),
    ("app-19-suggest.js", "NA_EST_CHIP"),
    ("app-08-ui.js", "naEst() +"),
    ("app-12-hover.js", "naEst()"),
]
PRAISE = re.compile(r"world-class|iconic\b|stunning|breathtaking|legendary|\bvibrant|magical|\bparadise\b"
                    r"|most beautiful|most photographed|must-see|unforgettable|hidden gem", re.I)
TEMPLATE = re.compile(r"\b(?:Visitors|Travellers|Travelers)\b[^.\"]{0,80}\b(?:surprised|struck)\b", re.I)
KEEP = ("Super Paradise",)  # names
KEEP_TEMPLATE_MAX = 2  # North Korea, and mate in Argentina: each says something about that country only
MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split()


def read(name):
    with open(os.path.join(ROOT, name), encoding="utf-8") as fh:
        return fh.read()


def shown(text):
    """Text without // comments that start a line or follow code."""
    return re.sub(r"(^|\s)//[^\n]*", r"\1", text)


def holidays(data):
    start = data.index("const COUNTRY_HOLIDAYS = {")
    block = data[start:data.index("\n};", start)]
    for country in re.finditer(r"^\s*([A-Z]{2}):\{(.*)$", block, re.M):
        for month in re.finditer(r"\b(\d{1,2}):\[((?:'(?:[^'\\]|\\.)*',?\s*)*)\]", country[2]):
            for item in re.findall(r"'((?:[^'\\]|\\.)*)'", month[2]):
                yield country[1], int(month[1]), item


def problems():
    bad = []
    tip = read("app-06-tooltip.js")
    calls = re.findall(r"\$\{[^{}]*?_dsec\('([\w.]+)',\s*\w+(?:,\s*(\{[^}]*\}))?\)", tip)
    if len(calls) < 14:
        bad.append("only %d panel sections found: the guard no longer reads the panel" % len(calls))
    for key, opts in calls:
        if "est:" in opts:
            continue
        if key not in OWN_LABEL:
            bad.append("panel section without an ESTIMATED label: " + key)
        elif OWN_LABEL[key] and OWN_LABEL[key][1] not in read(OWN_LABEL[key][0]):
            bad.append("panel section lost its own label: " + key)
    for name, text in WINDOWS:
        if text not in read(name):
            bad.append("%s: label missing: %s" % (name, text))
    for name in re.findall(r"^.*: OSM(?: DATA)?</div>.*$", read("app-04-markers.js") + tip, re.M):
        if "No " not in name:
            bad.append("OSM window without ESTIMATED: " + name.strip()[:80])
    count = 0
    for name in ("data.js", "data-detail.js"):
        text = shown(read(name))
        for hit in PRAISE.finditer(text):
            around = text[max(0, hit.start() - 30):hit.end() + 30].replace("\n", " ")
            if not any(k in around for k in KEEP):
                bad.append("%s: unsourced praise: %s" % (name, around))
        count += len(TEMPLATE.findall(text))
    if count > KEEP_TEMPLATE_MAX:
        bad.append("%d template sentences (visitors are surprised), at most %d" % (count, KEEP_TEMPLATE_MAX))
    dated = 0
    for iso, month, item in holidays(read("data.js")):
        names = re.findall(r"\b(" + "|".join(MONTHS) + r")\w*\.? \d", item)
        if names:
            dated += 1
            if not any(MONTHS.index(n) == month for n in names):
                bad.append("holiday in the wrong month: %s %s: %s" % (iso, MONTHS[month], item))
    if dated < 500:
        bad.append("only %d dated holidays read: the guard no longer reads the table" % dated)
    return bad, dated, len(calls)


def main():
    bad, dated, sections = problems()
    if bad:
        print("honest text: FAIL (%d)" % len(bad))
        for line in bad[:40]:
            print("  " + line)
        return 1
    print("honest text: ok (%d panel sections, %d windows, %d dated holidays)" % (sections, len(WINDOWS), dated))
    return 0


if __name__ == "__main__":
    sys.exit(main())
