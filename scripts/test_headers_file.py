"""Guard for `_headers` (Cloudflare Pages response headers, docs/cloudflare-pages-move.md).

Fails if one of the eight headers goes missing, if the header policy carries a fetch rule (the full
policy lives in the meta tag of index.html, docs/csp.md), if the referrer value drifts from the meta
tag, or if a header is weakened. Run: python3 -I scripts/test_headers_file.py
"""
import os
import re
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REQUIRED = [
    "Content-Security-Policy", "Strict-Transport-Security", "X-Content-Type-Options", "X-Frame-Options",
    "Referrer-Policy", "Permissions-Policy", "Cross-Origin-Opener-Policy", "Cross-Origin-Resource-Policy",
]


def read(name):
    with open(os.path.join(ROOT, name), encoding="utf-8") as fh:
        return fh.read()


def parse(text):
    """Returns {header: value} for the `/*` block; comment lines are skipped."""
    out, in_block = {}, False
    for line in text.splitlines():
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        if not line.startswith((" ", "\t")):
            in_block = line.strip() == "/*"
            continue
        if in_block and ":" in line:
            k, v = line.strip().split(":", 1)
            out[k.strip()] = v.strip()
        elif in_block and line.strip().startswith("!"):
            out[line.strip()] = ""
    return out


class HeadersFile(unittest.TestCase):
    def setUp(self):
        self.h = parse(read("_headers"))

    def test_all_eight_present(self):
        for name in REQUIRED:
            self.assertIn(name, self.h, name)

    def test_csp_is_frame_ancestors_only(self):
        self.assertEqual(self.h["Content-Security-Policy"], "frame-ancestors 'none'")

    def test_values(self):
        h = self.h
        self.assertEqual(h["X-Content-Type-Options"], "nosniff")
        self.assertEqual(h["X-Frame-Options"], "DENY")
        self.assertEqual(h["Cross-Origin-Opener-Policy"], "same-origin")
        self.assertEqual(h["Cross-Origin-Resource-Policy"], "same-origin")
        m = re.fullmatch(r"max-age=(\d+)", h["Strict-Transport-Security"])
        self.assertTrue(m, "HSTS must be max-age only (no includeSubDomains, no preload)")
        self.assertGreaterEqual(int(m.group(1)), 15552000)

    def test_referrer_matches_meta(self):
        meta = re.search(r'<meta name="referrer" content="([^"]+)"', read("index.html"))
        self.assertTrue(meta)
        self.assertEqual(self.h["Referrer-Policy"], meta.group(1))

    def test_permissions_policy_denies_unused_features(self):
        pp = self.h["Permissions-Policy"]
        for feat in ("camera", "microphone", "geolocation", "payment", "usb"):
            self.assertIn(feat + "=()", pp)

    def test_cors_wildcard_detached(self):
        self.assertIn("! Access-Control-Allow-Origin", self.h)


if __name__ == "__main__":
    unittest.main()
