"""NA-E1: suggestions that are true. Runs the real app-19-suggest.js on the real tables in node or jsc.

A missing rating is unknown, never good: no tool may suggest a country without a safety and a cost rating, or
without a rating for every layer in the question. The controls on the screen: scripts/smoke/suggestions.py.
"""
import json
import os
import re
import shutil
import subprocess
import tempfile
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JSC = "/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc"
RUNNER = shutil.which("node") or (JSC if os.path.exists(JSC) else None)
NOBODY_LIVES_THERE = {"AQ", "TF", "HM", "GS", "UM", "IO", "BV", "CP"}


def read(name):
    with open(os.path.join(ROOT, name), encoding="utf-8") as fh:
        return fh.read()


def cut(text, start, end):
    i = text.index(start)
    return text[i:text.index(end, i) + len(end)]


def program(tail):
    style, app = read("app-03-style.js"), read("app.js")
    shapes = [f["properties"] for f in json.loads(read("data/countries.geojson"))["features"]]
    names = {p.get("ISO3166-1-Alpha-2"): p["name"] for p in shapes}
    body = "if (typeof print === 'undefined') { var print = console.log; }\n"
    body += read("data.js") + "\n" + read("data-detail.js") + "\n"
    body += "var yearMode = false, selectedMonths = new Set([11]), activeMonth = 11, selectedNationality = null, _lang = 'en';\n"
    body += "var activeLayers = new Set(), _activeTooltipKey = null, map = null, said = [], opened = [];\n"
    body += "var document = { getElementById: function () { return null; } };\n"
    body += "function _t(k) { return k; } function _layerName(k) { return k; } function _countryFlag() { return ''; }\n"
    body += "function naLocalCountry() { return ''; } function na_openCountryDossier(i) { opened.push(i); } function showToast(t) { said.push(t); }\n"
    body += "var countryNames = %s, COUNTRY_NAMES = {}, COUNTRY_CENTERS = {};\n" % json.dumps(names)
    body += "var _geoData = {features: %s.map(function (p) { return {properties: p}; })};\n" % json.dumps(shapes)
    body += cut(app, "const _NE_ISO2_BY_NAME", "\n};\n") + "\n"
    body += re.search(r"const GEOGRAPHIC_LAYERS[^;]*;", app, re.S).group(0) + "\n"
    body += cut(style, "function getRating(", "\n}\n") + cut(style, "function countryLayerRating(", "\n}\n")
    sections = read("app-07-sections.js")
    body += sections[sections.index("function naClimateScore("):sections.index("function _naWheelSeg(")]   # the weather rule
    return body + read("app-19-suggest.js") + "\n" + tail


def run(expression):
    with tempfile.TemporaryDirectory() as tmp:
        path = os.path.join(tmp, "t.js")
        with open(path, "w", encoding="utf-8") as fh:
            fh.write(program("print(JSON.stringify(%s));" % expression))
        r = subprocess.run([RUNNER, path], capture_output=True, text=True, timeout=120, cwd=tmp)
    if r.returncode != 0:
        raise AssertionError("js failed: " + (r.stdout + r.stderr)[-800:])
    return json.loads(r.stdout.strip().splitlines()[-1])


@unittest.skipUnless(RUNNER, "neither node nor jsc found")
class Suggestions(unittest.TestCase):
    def test_surprise_two_hundred_draws_in_every_month(self):
        got = run("""(function () { var out = [];
          for (var m = 0; m < 12; m++) { activeMonth = m; selectedMonths = new Set([m]); opened = [];
            for (var i = 0; i < 200; i++) _surpriseMe();
            opened.forEach(function (c) { out.push([m, c, ['safety', 'cost', 'weather'].map(function (k) { return countryLayerRating(c, k); })]); }); }
          return { draws: out, said: said }; })()""")
        self.assertEqual(len(got["draws"]), 2400)
        for month, iso, ratings in got["draws"]:
            self.assertNotIn(None, ratings, (month, iso))
            self.assertLessEqual(max(ratings), 1, (month, iso, ratings))
            self.assertNotIn(iso, NOBODY_LIVES_THERE)
        self.assertGreater(len({d[1] for d in got["draws"]}), 40)
        for text in got["said"]:
            self.assertIn("safety: ", text)
            self.assertNotRegex(text, r"undefined|null|\d/\d|: \d")

    def test_surprise_does_not_repeat_at_once(self):
        got = run("(function () { for (var i = 0; i < 11; i++) _surpriseMe(); return opened; })()")
        self.assertEqual(len(set(got)), 11)

    def test_surprise_with_an_unsafe_choice_of_layers_still_asks_for_safety(self):
        got = run("""(function () { activeLayers = new Set(['beaches', 'visa']); for (var i = 0; i < 200; i++) _surpriseMe();
          return { r: opened.map(function (c) { return [countryLayerRating(c, 'safety'), countryLayerRating(c, 'beaches')]; }), said: said[0] }; })()""")
        self.assertEqual(len(got["r"]), 200)
        self.assertTrue(all(v is not None and v <= 1 for pair in got["r"] for v in pair))
        self.assertIn("sug.needPass", got["said"])

    def test_no_list_holds_a_country_with_a_missing_rating(self):
        got = run("""(function () { var isos = naSugIsos(), bad = [], sizes = {}, keys = Array.from(new Set(Array.from(GEOGRAPHIC_LAYERS).concat(NA_BFX_LAYERS)));
          keys.forEach(function (k) { var rows = naSugRank(isos, [k], countryLayerRating, naSugName); sizes[k] = rows.length;
            rows.forEach(function (x) { if (['safety', 'cost', k].some(function (q) { return countryLayerRating(x.iso2, q) === null; })) bad.push([k, x.iso2]); }); });
          return { n: isos.length, bad: bad, sizes: sizes, all: naSugRank(isos, ['safety'], countryLayerRating, naSugName).map(function (x) { return x.iso2; }) }; })()""")
        self.assertGreater(got["n"], 200)
        self.assertEqual(got["bad"], [])
        self.assertGreater(len(got["all"]), 150)
        self.assertFalse(NOBODY_LIVES_THERE & set(got["all"]))
        self.assertEqual(got["sizes"]["visa"], 0)

    def test_a_tie_is_one_group_and_groups_are_in_order(self):
        got = run("""naSugGroups(naSugRank(naSugIsos(), ['weather'], countryLayerRating, naSugName), 7).map(function (g) {
          return g.map(function (x) { return [x.worst, x.sum, x.name]; }); })""")
        self.assertGreaterEqual(sum(map(len, got)), 7)
        for group in got:
            self.assertEqual(len({(w, s) for w, s, _ in group}), 1)
        heads = [g[0][:2] for g in got]
        self.assertEqual(heads, sorted(heads))

    def test_similar_compares_only_ratings_both_have(self):
        got = run("""naSugIsos().map(function (i) { return [i, naSugSimilar(i, naSugIsos(), countryLayerRating, naSugName, 5).map(function (s) {
          return [s.iso2, s.shared.length, s.shared.every(function (k) { return countryLayerRating(i, k) !== null && countryLayerRating(s.iso2, k) !== null; }), s.dist]; })]; })""")
        rows = [s for _, near in got for s in near]
        self.assertGreater(len(rows), 700)
        self.assertTrue(all(s[2] and s[1] >= 4 for s in rows))
        self.assertFalse(NOBODY_LIVES_THERE & {s[0] for s in rows})
        self.assertEqual(dict(got)["AQ"], [])
        for _, near in got:
            self.assertEqual([s[3] for s in near], sorted(s[3] for s in near))

    def test_the_list_of_monthly_layers_matches_the_data(self):
        got = run("""(function () { var isos = naSugIsos(), moves = [];
          Array.from(new Set(Array.from(GEOGRAPHIC_LAYERS).concat(NA_BFX_LAYERS))).forEach(function (k) {
            if (isos.some(function (i) { var seen = {}; for (var m = 0; m < 12; m++) { activeMonth = m; selectedMonths = new Set([m]); seen[countryLayerRating(i, k)] = 1; }
              return Object.keys(seen).length > 1; })) moves.push(k); });
          return [moves.sort(), NA_SUG_MONTHLY.slice().sort()]; })()""")
        self.assertEqual(got[0], got[1])

    def test_the_period_is_named_only_when_it_matters(self):
        got = run("""(function () { var a = naSugPeriod(['safety', 'cost']), b = naSugPeriod(['safety', 'weather']);
          selectedMonths = new Set([5, 6]); var c = naSugPeriod(['weather']); yearMode = true; return [a, b, c, naSugPeriod(['weather']), naSugPeriod(['cost'])]; })()""")
        self.assertEqual(got[0], "")
        self.assertEqual(got[3:], ["best.avg", ""])
        if got[1] != "":   # the plain jsc shell has no month names in some builds; the browser check reads the real words
            self.assertIn("Dec", got[1])
            self.assertEqual(got[2], "Jun, Jul")

    def test_no_other_file_keeps_a_copy(self):
        for name in sorted(f for f in os.listdir(ROOT) if re.fullmatch(r"app(-\d\d-[a-z0-9]+)?\.js", f)):
            if name != "app-19-suggest.js":
                for fn in ("_surpriseMe", "_findSimilarCountries", "_runBestForX", "updateBestPanel"):
                    self.assertNotIn("function %s(" % fn, read(name), name)


if __name__ == "__main__":
    unittest.main()
