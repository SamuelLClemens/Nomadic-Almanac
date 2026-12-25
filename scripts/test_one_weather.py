"""One weather rule (2026-12-22): the finders, the map and the country panel must say the same about a country.

Runs the real functions on the real tables in node or jsc. The panel rates a month 'best', 'fair' or 'poor'
(naClimateModel); the map and every finder rate it 0 to 3 (countryLayerRating). Before release 125 they used two
sources and disagreed in 60 of 161 countries. Cities, regions and districts keep their own local ratings.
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
REPLACE = "if (typeof CD !== 'undefined') Object.keys(CD).forEach("


def read(name):
    with open(os.path.join(ROOT, name), encoding="utf-8") as fh:
        return fh.read()


def cut(text, start, end="\n}\n"):
    i = text.index(start)
    return text[i:text.index(end, i) + len(end)]


def program(tail, keep_hand_rows=False):
    style, sections, rows = read("app-03-style.js"), read("app-07-sections.js"), read("app-05-layers.js")
    body = "if (typeof print === 'undefined') { var print = console.log; }\n" + read("data.js") + "\n"
    body += "var HAND = JSON.parse(JSON.stringify(CD));\n"
    body += "var yearMode = false, selectedMonths = new Set([0]), activeMonth = 0, selectedNationality = null;\n"
    body += "var activeLayers = new Set(['weather']), _admin1CityData = {}, _admin2CityData = {};\n"
    body += "function _cdA1(c) { return CD_A1[c] || null; } function getActiveContext() { return ''; } function _layerName(k) { return k; }\n"
    body += "function naInk(c) { return c; } function buildRatingBar(v) { return '[row ' + v + ']'; } function buildWeatherDetails() { return ''; }\n"
    body += "function buildSparkline(a) { return '[line ' + a.join('') + ']'; }\n"
    rule = sections[sections.index("function naClimateScore("):sections.index("function _naWheelSeg(")]
    if keep_hand_rows:
        rule = "\n".join(line for line in rule.splitlines() if not line.startswith(REPLACE))
    body += rule + "\n"
    for name in ("getRating", "countryLayerRating", "naUnknownVisaFloor", "naWithVisaFloor", "getAdmin1Rating", "getAdmin2Rating"):
        body += cut(style, "function %s(" % name)
    body += cut(rows, "function buildLayerRows(")
    return body + tail


# Every country, in 12 single months, 2 sets of months and the whole year.
SWEEP = """
var TIERS = { best: [0], fair: [1], poor: [2, 3] }, bad = [], seen = 0, unknown = [];
var isos = Array.from(new Set(Object.keys(CD).concat(Object.keys(CD_CLIMATE)))).sort();
function check(iso, at) {
  var finder = countryLayerRating(iso, 'weather'), html = buildLayerRows(CD[iso] || {}, { iso2: iso });
  var row = /\\[row (\\d)\\]/.exec(html), panel = row ? +row[1] : null, own = Object.assign({}, CD_A1), out = [finder, panel];
  if (CD[iso]) out.push(getAdmin1Rating('no-such-region', iso), getAdmin2Rating(null, null, iso));
  if (new Set(out).size !== 1) bad.push(iso + ' ' + at + ' ' + JSON.stringify(out));
  return finder;
}
isos.forEach(function (iso) {
  var m = naClimateModel(iso);
  if (!m) unknown.push(iso);
  yearMode = false;
  for (var i = 0; i < 12; i++) {
    activeMonth = i; selectedMonths = new Set([i]);
    var got = check(iso, 'month ' + (i + 1)); seen++;
    if (m && (got === 3) !== m.alerts[i].length > 0) bad.push(iso + ' month ' + (i + 1) + ' harsh ' + got + ' but warnings ' + m.alerts[i]);
    if (m ? TIERS[m.ratings[i]].indexOf(got) < 0 : got !== null) bad.push(iso + ' month ' + (i + 1) + ' page ' + (m && m.ratings[i]) + ' finder ' + got);
  }
  [[0, 1, 2], [5, 11]].forEach(function (set) { activeMonth = set[0]; selectedMonths = new Set(set); check(iso, 'months ' + set); });
  yearMode = true; check(iso, 'year');
});
print(JSON.stringify({ bad: bad, seen: seen, unknown: unknown, countries: isos.length }));
"""


def run(tail, **kw):
    with tempfile.TemporaryDirectory() as tmp:
        path = os.path.join(tmp, "t.js")
        with open(path, "w", encoding="utf-8") as fh:
            fh.write(program(tail, **kw))
        r = subprocess.run([RUNNER, path], capture_output=True, text=True, timeout=120, cwd=tmp)
    if r.returncode != 0:
        raise AssertionError("js failed: " + (r.stdout + r.stderr)[-800:])
    return json.loads(r.stdout.strip().splitlines()[-1])


@unittest.skipUnless(RUNNER, "neither node nor jsc found")
class OneWeather(unittest.TestCase):
    def test_finder_map_and_panel_agree_for_every_country_and_month(self):
        got = run(SWEEP)
        self.assertGreater(got["countries"], 190)
        self.assertEqual(got["seen"], got["countries"] * 12)
        self.assertEqual(got["bad"], [])
        # No climate record: unknown, never a guess. A country leaves this list when it gets a record.
        self.assertLessEqual(set(got["unknown"]), {"MO", "PR", "PF", "GZ", "XWB"})

    def test_the_sweep_catches_the_old_hand_rows(self):
        self.assertGreater(len(run(SWEEP, keep_hand_rows=True)["bad"]), 100)

    def test_regions_keep_their_own_rows(self):
        got = run("""var n = 0, bad = [];
          Object.keys(CD_A1).forEach(function (c) { if (!CD_A1[c].weather) return; n++;
            for (var i = 0; i < 12; i++) { activeMonth = i; selectedMonths = new Set([i]);
              if (getAdmin1Rating(c, c.split('-')[0]) !== CD_A1[c].weather[i]) bad.push(c + ' ' + i); } });
          print(JSON.stringify({ n: n, bad: bad }));""")
        self.assertGreater(got["n"], 300)
        self.assertEqual(got["bad"], [])

    def test_only_weather_was_replaced(self):
        got = run("""print(JSON.stringify(Object.keys(HAND).filter(function (k) {
          var a = Object.assign({}, HAND[k], { weather: 0 }), b = Object.assign({}, CD[k], { weather: 0 });
          return JSON.stringify(a) !== JSON.stringify(b); })));""")
        self.assertEqual(got, [])

    def test_visa_and_sun_uses_the_same_rule(self):
        self.assertIn("countryLayerRating(iso2, 'weather')", cut(read("app-06-tooltip.js"), "function getStrengthRating("))

    def test_words_claim_only_what_is_calculated(self):
        words = re.search(r"const DESCS = \{\s*weather: \[(.*?)\]", read("data.js"), re.S).group(1)
        self.assertNotRegex(words, r"(?i)hurricane|clear skies|advisor|monsoon")


if __name__ == "__main__":
    unittest.main()
