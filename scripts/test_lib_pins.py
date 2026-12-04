#!/usr/bin/env python3
"""Guard for the self-hosted map library: python3 scripts/test_lib_pins.py

lib/leaflet.js and lib/leaflet.css are unmodified copies of Leaflet 1.9.4. The page runs lib/leaflet.js
with the site's full rights (script-src 'self'), so a changed byte there is a changed program. These
tests fail when either file differs from the integrity value the Leaflet project publishes for 1.9.4
(https://leafletjs.com/download.html, the sha256 values of the unpkg script and link tags; the local
files matched both on 2026-12-04). lib/count.js has its own pin in scripts/test_count_js_pin.py.

To upgrade Leaflet: replace both files from the official release, then put the new published
integrity values below in the same change.

The tests read local files only. They make no network request.
"""
import base64
import hashlib
import os
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

PINS = {
    "lib/leaflet.js": "sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=",
    "lib/leaflet.css": "sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=",
}
# Every file in lib/ must be pinned somewhere, so a new vendor file cannot arrive unpinned.
PINNED_ELSEWHERE = frozenset(["count.js"])


def integrity(path):
    with open(os.path.join(ROOT, path), "rb") as fh:
        digest = hashlib.sha256(fh.read()).digest()
    return "sha256-" + base64.b64encode(digest).decode("ascii")


class LibPins(unittest.TestCase):
    def test_leaflet_files_match_the_published_integrity_values(self):
        for path, expected in sorted(PINS.items()):
            self.assertEqual(integrity(path), expected, "%s differs from the published Leaflet 1.9.4 file" % path)

    def test_leaflet_script_names_its_version(self):
        with open(os.path.join(ROOT, "lib/leaflet.js"), "rb") as fh:
            head = fh.read(200).decode("utf-8", "replace")
        self.assertIn("Leaflet 1.9.4", head)

    def test_every_file_in_lib_is_pinned(self):
        present = set(os.listdir(os.path.join(ROOT, "lib")))
        pinned = set(os.path.basename(p) for p in PINS) | PINNED_ELSEWHERE
        self.assertEqual(sorted(present - pinned), [], "files in lib/ without a pin")


if __name__ == "__main__":
    unittest.main()
