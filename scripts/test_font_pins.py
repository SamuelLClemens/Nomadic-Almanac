#!/usr/bin/env python3
"""Guard for the self-hosted fonts: python3 scripts/test_font_pins.py

The interface fonts are files in assets/fonts/, declared in style-fonts.css. A font file is parsed by the
browser, so a changed byte is a changed input; each file is pinned by SHA-256 (same style as
scripts/test_lib_pins.py). Source of every .woff2: the Google Fonts release of the family (latin subset,
the files fonts.googleapis.com/css2 served for the previous <link>, fetched 2026-12-08); every OFL-*.txt
is the licence file from https://github.com/google/fonts (ofl/<family>/OFL.txt). All five families are
licensed under the SIL Open Font License 1.1, which allows self-hosting and requires the licence text to
travel with the files.

Cormorant Garamond was loaded by the old link but no style sheet or script names it, so it is not hosted.
Only the latin subset is hosted: other scripts fall back to the system serif, as before for any glyph
outside the file.

To upgrade a font: replace the file and its pin in the same change, and bump the release.
The tests read local files only. They make no network request.
"""
import base64
import hashlib
import os
import re
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FONTS = os.path.join(ROOT, "assets", "fonts")

PINS = {
    "Cinzel-latin-variable.woff2": "sha256-75UpbHeHGcPWWKgoTWUHgQBFCUiFG5EUSFraAdnT0/g=",
    "CinzelDecorative-700-latin.woff2": "sha256-nzYoik50l8YCzOIXFn7AEe5PxQFW8DYqv0V24krTN2M=",
    "EBGaramond-italic-400-latin.woff2": "sha256-B4uxwIIlW5Pe1FoF5ACSIe20cn9kp31PGcnUcV0C4pc=",
    "EBGaramond-latin-variable.woff2": "sha256-jI4fNCf8b1gdYrYBdA1zhNVoKuotC27zED7H0YIr7Vo=",
    "IBMPlexMono-400-latin.woff2": "sha256-Ut5wCRITyeqzQOKnrFnntrK5Tgib9p7zhHmyLP3kJ0w=",
    "IBMPlexMono-700-latin.woff2": "sha256-KtKjb1yXC2Me1yapeuTrUUaiusn27LK/3Nwhdne7tcI=",
    "IMFellEnglish-400-latin.woff2": "sha256-JIMA3xZHvsSRVaXK2h1l9xmuYz70hWTR8ZsTWopbf18=",
    "IMFellEnglish-italic-400-latin.woff2": "sha256-j8Z4V16Dho+Czlqm4CPwVupo1IDhbdEIs+FLw3XI/eo=",
    "OFL-Cinzel.txt": "sha256-8rMCmrpkw3i/CWO2KUXu4V5WT+QzC5NMjy6wWCgrXoM=",
    "OFL-CinzelDecorative.txt": "sha256-Hl1mYDZt3Pyk8vwQ4qz7qfpNl9QK7IDX2/1B1zCkIK4=",
    "OFL-EBGaramond.txt": "sha256-CYUGZmLrdV7TaDrlSCqBqRlbSc4/fhZcwjiLPb7Ofdc=",
    "OFL-IBMPlexMono.txt": "sha256-fmsoGO29j2oBroBkHMjxalEIDQj7TlMr46C290rbB9o=",
    "OFL-IMFellEnglish.txt": "sha256-KjylAfxNXvytl5hTHj4GliseIMYORk9svWwXYwESx3M=",
}
# One licence file per family, kept beside the fonts. Pinned too, so the text cannot be edited away.
LICENCE_FAMILY = {
    "OFL-Cinzel.txt": "Cinzel", "OFL-CinzelDecorative.txt": "Cinzel Decorative", "OFL-EBGaramond.txt": "EB Garamond",
    "OFL-IBMPlexMono.txt": "IBM Plex Mono", "OFL-IMFellEnglish.txt": "IM Fell English",
}


def integrity(path):
    with open(path, "rb") as fh:
        return "sha256-" + base64.b64encode(hashlib.sha256(fh.read()).digest()).decode("ascii")


class FontPins(unittest.TestCase):
    def test_every_file_matches_its_pin(self):
        for name, expected in sorted(PINS.items()):
            self.assertEqual(integrity(os.path.join(FONTS, name)), expected, "%s differs from the pinned file" % name)

    def test_every_file_in_the_folder_is_pinned(self):
        self.assertEqual(sorted(set(os.listdir(FONTS)) - set(PINS)), [], "files in assets/fonts/ without a pin")

    def test_woff2_files_have_the_woff2_signature(self):
        for name in PINS:
            if name.endswith(".woff2"):
                with open(os.path.join(FONTS, name), "rb") as fh:
                    self.assertEqual(fh.read(4), b"wOF2", name)

    def test_each_family_has_its_licence_beside_it(self):
        css = open(os.path.join(ROOT, "style-fonts.css"), encoding="utf-8").read()
        families = set(re.findall(r"font-family: '([^']+)'", css))
        self.assertEqual(families, set(LICENCE_FAMILY.values()))
        for name in LICENCE_FAMILY:
            text = open(os.path.join(FONTS, name), encoding="utf-8").read()
            self.assertIn("SIL OPEN FONT LICENSE Version 1.1", text, name)

    def test_the_style_sheet_names_only_pinned_files_and_every_file_is_used(self):
        css = open(os.path.join(ROOT, "style-fonts.css"), encoding="utf-8").read()
        used = set(re.findall(r"url\('assets/fonts/([^']+)'\)", css))
        self.assertEqual(used, set(n for n in PINS if n.endswith(".woff2")))
        self.assertNotIn("http", css.replace("https://github.com", ""), "style-fonts.css must not name a remote URL")

    def test_the_service_worker_precaches_every_font_file(self):
        sw = open(os.path.join(ROOT, "sw.js"), encoding="utf-8").read()
        for name in PINS:
            if name.endswith(".woff2"):
                self.assertIn("'./assets/fonts/%s'" % name, sw)
        self.assertIn("'./style-fonts.css'", sw)


if __name__ == "__main__":
    unittest.main()
