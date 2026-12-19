#!/usr/bin/env python3
"""Guard for the 12 px text floor (owner decision 2026-12-19): python3 -I scripts/test_font_floor.py

No text in the interface is set under 12 px. The guard reads every style*.css file (comments removed) and
fails on a font-size, or a font shorthand, below 12 px (px, pt, rem and em are converted at 16 px per rem).
It also reads the inline styles written by app*.js and index.html (font-size:Npx) because those reach the
screen the same way. An entry in ALLOWED (file, snippet, reason) is a reviewed exception, for text that a
library draws and the stylesheet cannot reach. The list is empty on purpose: add to it only with a reason.
Standard library only.
"""
import glob
import os
import re
import sys
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FLOOR_PX = 12.0
ALLOWED = []  # (file name, text that must appear in the offending declaration, reason)
UNITS = {"px": 1.0, "pt": 4.0 / 3.0, "rem": 16.0, "em": 16.0}
SIZE = re.compile(r"font-size\s*:\s*([0-9.]+)(px|pt|rem|em)\b", re.I)
SHORT = re.compile(r"(?<![-\w])font\s*:\s*(?:[a-z0-9]+\s+){0,2}([0-9.]+)(px|pt|rem|em)\b", re.I)
TOKEN = re.compile(r"--(?:ts|fs|font-size)[a-z0-9-]*\s*:\s*([0-9.]+)(px|pt|rem|em)\b", re.I)
INLINE = re.compile(r"font-size\s*:\s*([0-9.]+)px", re.I)


def read(path):
    with open(os.path.join(ROOT, path), encoding="utf-8") as fh:
        return fh.read()


def strip_comments(css):
    return re.sub(r"/\*.*?\*/", lambda m: re.sub(r"[^\n]", " ", m.group(0)), css, flags=re.S)


def allowed(name, snippet):
    return any(name == a[0] and a[1] in snippet for a in ALLOWED)


def scan(name, text, patterns):
    """Yield (line, declaration) for each size under the floor."""
    for rx in patterns:
        for m in rx.finditer(text):
            px = float(m.group(1)) * (UNITS[m.group(2).lower()] if len(m.groups()) > 1 else 1.0)
            if px < FLOOR_PX and not allowed(name, m.group(0)):
                yield text.count("\n", 0, m.start()) + 1, m.group(0)


def problems():
    out = []
    for path in sorted(glob.glob(os.path.join(ROOT, "style*.css"))):
        name = os.path.basename(path)
        for line, decl in scan(name, strip_comments(read(name)), (SIZE, SHORT, TOKEN)):
            out.append("%s:%d %s" % (name, line, decl))
    inline = ["index.html"] + sorted(os.path.basename(p) for p in glob.glob(os.path.join(ROOT, "app*.js")))
    for name in inline:
        for line, decl in scan(name, read(name), (INLINE,)):
            out.append("%s:%d %s" % (name, line, decl))
    return out


class FontFloor(unittest.TestCase):
    def test_no_text_under_12px(self):
        found = problems()
        self.assertEqual(found, [], "text under 12 px (raise it to 0.75rem or more):\n" + "\n".join(found))

    def test_detector_catches_small_sizes(self):
        sample = "a{font-size: 11px} b{font: 700 9px/1.2 x} c{font-size: 0.7rem} d{font-size: 12px} e{font-size: 0.75rem}"
        hits = [d for _, d in scan("x.css", sample, (SIZE, SHORT, TOKEN))]
        self.assertEqual(len(hits), 3, hits)

    def test_allowlist_is_reviewed(self):
        for entry in ALLOWED:
            self.assertEqual(len(entry), 3)
            self.assertTrue(entry[2].strip(), "an allowlist entry needs a reason")


if __name__ == "__main__":
    sys.exit(0 if unittest.main(exit=False).result.wasSuccessful() else 1)
