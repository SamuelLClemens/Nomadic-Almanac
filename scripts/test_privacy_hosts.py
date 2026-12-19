#!/usr/bin/env python3
"""The privacy answer and the Preferences note name every outside host: python3 -I scripts/test_privacy_hosts.py

The text the visitor reads is built from NA_OUTSIDE_HOSTS (app-08-ui.js): per feature, what is sent and
which hosts get it. This guard fails when:
  1. a host in the CSP connect-src or img-src (index.html) is not named in NA_OUTSIDE_HOSTS;
  2. NA_OUTSIDE_HOSTS names a host the CSP does not allow (a stale entry);
  3. a feature sentence (privacy.f.*) or the Preferences note is missing in any of the 11 languages;
  4. the FAQ answer or the Preferences row stops printing the list;
  5. the old claim that the visit count is the one thing sent from the browser comes back.
Standard library only. No network.
"""
import os
import re
import sys
import unittest
from urllib.parse import urlparse

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from app_source import read_app  # noqa: E402

LANGS = ["en", "es", "fr", "de", "pt", "ar", "zh", "hi", "ja", "ru", "he"]


def read(name):
    with open(os.path.join(REPO, name), encoding="utf-8") as fh:
        return fh.read()


def csp_hosts():
    html = read("index.html")
    m = re.search(r'Content-Security-Policy"\s+content="([^"]*)"', html)
    assert m, "no CSP meta tag"
    out = {}
    for d in m.group(1).split(";"):
        parts = d.split()
        if parts and parts[0] in ("connect-src", "img-src"):
            for src in parts[1:]:
                if src.startswith("http"):
                    out.setdefault(urlparse(src).hostname.lstrip("*."), []).append(parts[0])
    return out


def named_hosts():
    src = read_app(REPO)
    m = re.search(r"var NA_OUTSIDE_HOSTS = \[(.*?)\n\];", src, re.S)
    assert m, "NA_OUTSIDE_HOSTS not found"
    hosts = [h for grp in re.findall(r"hosts: \[(.*?)\]", m.group(1), re.S) for h in re.findall(r"'([^']+)'", grp)]
    return m.group(1), hosts


class PrivacyNamesEveryHost(unittest.TestCase):
    def test_every_csp_host_is_named(self):
        _, named = named_hosts()
        missing = [h for h in csp_hosts() if h not in named]
        self.assertEqual(missing, [], "CSP hosts not named in the privacy text (NA_OUTSIDE_HOSTS): %s" % missing)

    def test_no_stale_host_is_named(self):
        # services.arcgis.com and the like are in the CSP with a path; the bare host still matches.
        csp = csp_hosts()
        stale = [h for h in named_hosts()[1] if h not in csp]
        self.assertEqual(stale, [], "NA_OUTSIDE_HOSTS names hosts the CSP does not allow: %s" % stale)

    def test_every_feature_sentence_exists_in_every_language(self):
        keys = re.findall(r"k: '(privacy\.f\.[a-z]+)'", named_hosts()[0])
        self.assertTrue(keys)
        i18n = read("app-10-i18n.js")
        for lang in LANGS:
            m = re.search(r"^  %s: \{ (\"privacy\.f\.tiles\".*)\},$" % lang, i18n, re.M)
            self.assertIsNotNone(m, "no outside-services block for " + lang)
            for k in keys + ["prefs.outsideNote"]:
                self.assertIn('"%s": "' % k, m.group(1), "%s missing in %s" % (k, lang))

    def test_the_answer_and_the_preferences_row_print_the_list(self):
        ui = read("app-08-ui.js")
        self.assertRegex(ui, r"i === 7 \? naOutsideHostsHtml\(\)")
        self.assertIn("naOutsideHostsHtml", read("app-09-boot.js"))
        self.assertIn('id="pref-outside-list"', read("index.html"))

    def test_the_untrue_claim_is_gone(self):
        for name in ("app-08-ui.js", "app-10-i18n.js", "index.html"):
            self.assertNotRegex(read(name), r"(?i)the one thing sent from your browser")


if __name__ == "__main__":
    unittest.main()
