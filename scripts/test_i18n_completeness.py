#!/usr/bin/env python3
"""Guard for the per-language completeness report: python3 -I scripts/test_i18n_completeness.py

The arithmetic and the rendering are tested on a fixture. When JavaScriptCore (jsc) is present, the
committed docs/i18n-completeness.md must also match a fresh run of the script, so a change to the
strings that is not followed by a rerun fails here. On a machine without jsc that check is skipped.
"""
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import i18n_completeness as m  # noqa: E402


def fixture():
    keys = {lang: ["a.one", "a.two", "a.three"] for lang in m.LANGS}
    keys["es"] = ["a.one", "a.two"]          # one missing
    keys["hi"] = ["a.one", "a.two", "a.three", "a.extra"]  # one extra, nothing missing
    keys[m.VARIANT] = ["a.one"]
    return keys


class Compare(unittest.TestCase):
    def test_missing_and_extra_are_counted_against_english(self):
        result = m.compare(fixture())
        self.assertEqual(result["reference_total"], 3)
        self.assertEqual(result["languages"]["es"]["missing"], ["a.three"])
        self.assertEqual(result["languages"]["hi"]["missing"], [])
        self.assertEqual(result["languages"]["hi"]["extra"], ["a.extra"])
        self.assertEqual(result["languages"]["fr"]["missing"], [])
        self.assertEqual(result["variant"]["missing"], ["a.three", "a.two"])

    def test_eleven_languages_are_reported(self):
        self.assertEqual(len(m.LANGS), 11)
        self.assertEqual(len(set(m.LANGS)), 11)
        result = m.compare(fixture())
        self.assertEqual(sorted(result["languages"]), sorted(m.LANGS))

    def test_render_has_one_section_per_non_english_language(self):
        text = m.render(m.compare(fixture()))
        for lang in m.LANGS[1:]:
            self.assertIn("(`%s`)" % lang, text)
        self.assertIn("| `a.three` |", text)
        self.assertNotIn(chr(0x2014), text)


class CommittedReport(unittest.TestCase):
    def test_report_matches_a_fresh_run(self):
        if not m.find_jsc():
            self.skipTest("JavaScriptCore (jsc) not available here; run the script on macOS to check")
        with open(m.REPORT, encoding="utf-8") as fh:
            committed = fh.read()
        self.assertEqual(committed, m.render(m.compare(m.load_keys())),
                         "docs/i18n-completeness.md is stale: run python3 scripts/i18n_completeness.py --write")


class Parity(unittest.TestCase):
    """NA-14 part 1: every one of the ten languages holds every English key, with the same {tokens}."""

    def test_no_language_misses_a_key_and_tokens_match_english(self):
        if not m.find_jsc():
            self.skipTest("JavaScriptCore (jsc) not available here; run the script on macOS to check")
        table = m.load_keys(placeholders=True)
        en = table["en"]
        for lang in m.LANGS[1:]:
            missing = sorted(set(en) - set(table[lang]))
            self.assertEqual(missing, [], "%s misses %d keys, first: %s" % (lang, len(missing), missing[:3]))
            bad = [k for k in en if table[lang].get(k) != en[k]]
            self.assertEqual(bad, [], "%s has different {tokens} in: %s" % (lang, bad[:3]))


if __name__ == "__main__":
    unittest.main()
