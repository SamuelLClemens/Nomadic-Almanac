#!/usr/bin/env python3
"""docs/visa-sources.json covers every passport of the visa table and claims no check that was not made.
python3 -I scripts/test_visa_sources.py   Standard library only. No network."""
import json, os, re, unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def read(name):
    with open(os.path.join(ROOT, name), encoding="utf-8") as fh:
        return fh.read()


class VisaSources(unittest.TestCase):
    def setUp(self):
        self.doc = json.loads(read("docs/visa-sources.json"))

    def test_every_passport_is_in_exactly_one_group(self):
        s = read("data.js")
        i = s.index("const PASSPORT_NATIONALITIES = {")
        codes = re.findall(r"^\s+([A-Z]{2}):'", s[i:s.index("};", i)], re.M)
        listed = [c for g in self.doc["groups"].values() for c in g["passports"]]
        self.assertEqual(sorted(listed), sorted(codes))

    def test_sources_are_https_and_dates_are_real_or_null(self):
        for name, g in self.doc["groups"].items():
            self.assertGreaterEqual(len(g["sources"]), 3, name)
            for src in g["sources"]:
                self.assertTrue(src["url"] is None or src["url"].startswith("https://"), src)
                self.assertTrue(src["checked"] is None or re.fullmatch(r"\d{4}-\d{2}-\d{2}", src["checked"]), src)

    def test_the_table_stays_estimated_until_a_check_is_recorded(self):
        app = read("app-06-tooltip.js")
        verified = re.search(r"const VISA_VERIFIED = (null|'[^']*');", app).group(1)
        checked = [s["checked"] for g in self.doc["groups"].values() for s in g["sources"] if s["checked"]]
        if verified != "null":
            self.assertTrue(checked, "VISA_VERIFIED is set but docs/visa-sources.json records no check")


if __name__ == "__main__":
    unittest.main()
