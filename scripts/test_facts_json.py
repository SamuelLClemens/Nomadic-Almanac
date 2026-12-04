"""Guards for data/facts.json and its builder (R8): python3 -I scripts/test_facts_json.py
Checks the file's shape and a hand-checked sample, and the builder's cleaning rules on fixture rows."""
import json
import os
import re
import sys
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
import build_facts  # noqa: E402


class FactsFile(unittest.TestCase):
    def setUp(self):
        with open(os.path.join(ROOT, "data", "facts.json"), encoding="utf-8") as fh:
            self.doc = json.load(fh)
        self.data = self.doc["data"]

    def test_meta_names_source_and_label(self):
        self.assertIn("Wikidata", self.doc["meta"]["source"])
        self.assertIn("ESTIMATED", self.doc["meta"]["label"])
        self.assertRegex(self.doc["meta"]["retrieved"], r"^\d{4}-\d{2}-\d{2}$")

    def test_shape(self):
        self.assertGreater(len(self.data), 180)
        for iso, e in self.data.items():
            self.assertRegex(iso, r"^[A-Z]{2}$")
            self.assertTrue(set(e) <= {"a", "t", "g"}, iso)
            if "a" in e:
                self.assertGreater(e["a"], 0, iso)
            if "t" in e:
                self.assertRegex(e["t"], r"^\.[a-z]{2,6}(, \.[a-z]{2,6})*$", iso)

    def test_hand_checked_sample(self):
        # Round figures every reader can check: France about 640,000 km2, Japan about 378,000 km2.
        self.assertTrue(630000 < self.data["FR"]["a"] < 660000)
        self.assertTrue(370000 < self.data["JP"]["a"] < 380000)
        self.assertEqual(self.data["FR"]["t"], ".fr")
        self.assertEqual(self.data["JP"]["t"], ".jp")


class Builder(unittest.TestCase):
    def test_area_drops_outlier_and_keeps_decimals(self):
        self.assertEqual(build_facts.area_value([10.0, 51187.0, 51209.2]), 51209)
        self.assertEqual(build_facts.area_value([0.44]), 0.44)
        self.assertIsNone(build_facts.area_value([]))
        self.assertIsNone(build_facts.area_value([0, -3]))

    def test_tld_keeps_ascii_codes_only(self):
        self.assertEqual(build_facts.tld_value(["الاردن.", ".jo"]), ".jo")
        self.assertEqual(build_facts.tld_value([".swiss", ".ch"]), ".ch, .swiss")
        self.assertIsNone(build_facts.tld_value(["AlSaudiah"]))

    def test_government_sorted_capped_capitalised(self):
        self.assertEqual(build_facts.gov_value(["unitary state", "constitutional monarchy"]), "Constitutional monarchy, Unitary state")
        self.assertEqual(len(build_facts.gov_value(["a", "b", "c", "d"]).split(", ")), 3)
        self.assertIsNone(build_facts.gov_value(["Q12345"]))


if __name__ == "__main__":
    unittest.main()
