"""NA-T2: no dead ends. Runs the real search functions of app-18-nav.js on the real tables, and checks the page frame.

The behaviour on the screen (Back, Escape, focus) is proved by scripts/smoke/no_dead_ends.py in a real browser.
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


def read(name):
    with open(os.path.join(ROOT, name), encoding="utf-8") as fh:
        return fh.read()


def names():
    """iso2 -> name, read from the map file the way app-03-style.js reads it."""
    out = {}
    for f in json.loads(read("data/countries.geojson"))["features"]:
        p = f["properties"]
        iso = p.get("ISO_A2") or p.get("iso_a2") or p.get("ISO3166-1-Alpha-2") or p.get("iso2")
        name = p.get("ADMIN") or p.get("NAME") or p.get("name")
        if iso and name and re.fullmatch("[A-Z]{2}", iso):
            out[iso] = name
    return out


def search(queries):
    """For each text: the exact matches and the nearest names, as labels."""
    cities = [{"name": "Lisbon", "country": "PT"}, {"name": "Portland", "country": "US"}, {"name": "Nairobi", "country": "KE"}]
    body = "if (typeof print === 'undefined') { var print = console.log; }\nvar _lang = 'en', window = {}, document = {};\n"
    body += "var countryNames = %s;\nvar LAYERS = {safety: {label: 'Safety'}, weather: {label: 'Weather'}};\nvar CITIES = %s;\n" % (
        json.dumps(names()), json.dumps(cities))
    body += read("app-18-nav.js") + "\n"
    for q in queries:
        body += "print(JSON.stringify([naSearchMatches(%s), naSearchNear(%s)].map(function (l) { return l.map(function (m) { return m.label; }); })));\n" % (
            json.dumps(q), json.dumps(q))
    with tempfile.TemporaryDirectory() as tmp:
        path = os.path.join(tmp, "t.js")
        with open(path, "w", encoding="utf-8") as fh:
            fh.write(body)
        r = subprocess.run([RUNNER, path], capture_output=True, text=True, timeout=120, cwd=tmp)
    if r.returncode != 0:
        raise AssertionError("js failed: " + (r.stdout + r.stderr)[-800:])
    return dict(zip(queries, [json.loads(x) for x in r.stdout.strip().splitlines()]))


@unittest.skipUnless(RUNNER, "neither node nor jsc found")
class Search(unittest.TestCase):
    def test_the_name_table_was_read(self):
        self.assertGreater(len(names()), 200)

    def test_exact_names_come_first(self):
        got = search(["niger", "Niger", "usa", "UK", "Cote d'Ivoire", "holland", "são tom", "guinea", "lisbon", "safety"])
        for q, want in (("niger", "Niger"), ("Niger", "Niger"), ("usa", "United States of America"), ("UK", "United Kingdom"),
                        ("Cote d'Ivoire", "Ivory Coast"), ("holland", "Netherlands"), ("guinea", "Guinea"),
                        ("lisbon", "Lisbon, Portugal"), ("safety", "Safety")):
            with self.subTest(q):
                self.assertEqual((got[q][0] or [""])[0], want)
        self.assertIn("Principe", (got["são tom"][0] or [""])[0].replace("í", "i"))

    def test_slips_find_the_nearest_name(self):
        pairs = (("Portugl", "Portugal"), ("Germny", "Germany"), ("Tailand", "Thailand"), ("Phillipines", "Philippines"),
                 ("Morroco", "Morocco"), ("Eygpt", "Egypt"), ("Colombai", "Colombia"), ("Nairobbi", "Nairobi, Kenya"))
        got = search([p[0] for p in pairs])
        for q, want in pairs:
            with self.subTest(q):
                self.assertEqual(got[q][0], [], "the wrong spelling matched something as it is")
                self.assertEqual((got[q][1] or [""])[0], want)

    def test_nonsense_offers_nothing(self):
        got = search(["qzxwvkj", "xx", "12345678"])
        for q in got:
            with self.subTest(q):
                self.assertEqual(got[q][1], [])

    def test_every_country_survives_one_missing_letter(self):
        table = [n for n in names().values() if len(n) > 5]
        typed = {n: n[:3] + n[4:] for n in table}
        got = search(sorted(set(typed.values())))
        lost = [n for n, q in typed.items() if n not in got[q][0] and n not in got[q][1]]
        self.assertEqual(lost, [])


class Frame(unittest.TestCase):
    def setUp(self):
        self.html = read("index.html")

    def test_landmarks(self):
        self.assertEqual(len(re.findall(r"<h1[\s>]", self.html)), 1)
        self.assertEqual(len(re.findall(r"<main[\s>]", self.html)), 1)
        body = self.html[self.html.index("\n<body"):]
        first = re.search(r'<(a|button|input|select|textarea)[\s>][^>]*', body).group(0)
        self.assertIn('id="na-skip" href="#map"', first, "the skip link is not the first Tab stop")
        labels = re.findall(r'<nav[^>]*aria-label="([^"]+)"', self.html)
        self.assertEqual(len(labels), len(re.findall(r"<nav[\s>]", self.html)), "a nav has no name")
        self.assertEqual(len(labels), len(set(labels)), labels)

    def test_every_sheet_has_a_close_button(self):
        for act in ("closeMore", "closeLayers", "closePrefs", "closeSearch"):
            with self.subTest(act):
                self.assertEqual(len(re.findall(r'class="na-sheet-close" data-na-act="%s" aria-label="Close"' % act, self.html)), 1)

    def test_one_module_owns_history_and_panel_escape(self):
        for i in range(2, 18):
            name = next(n for n in os.listdir(ROOT) if re.match(r"app-%02d-.*\.js$" % i, n))
            self.assertNotIn("pushState(", read(name), name)
        self.assertIn("history.replaceState(history.state,", read("app-07-sections.js"))


if __name__ == "__main__":
    unittest.main()
