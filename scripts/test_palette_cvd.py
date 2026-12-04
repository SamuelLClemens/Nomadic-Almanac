#!/usr/bin/env python3
"""Guard for the map rating ramps: python3 -I scripts/test_palette_cvd.py

R2 (2026-12-04). The four-step ramps (default, high-contrast, safety) must stay distinguishable for
colour-blind viewers: the smallest CIEDE2000 distance between any two steps must be above 20 under
deuteranopia and protanopia (Machado 2009, severity 1.0). The CSS tokens (--na-rate-*) are the source
of truth; the fallbacks in data.js and app-03-style.js must equal them, or the guard fails.
guards.yml runs every scripts/test_*.py.
"""
import itertools
import math
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MIN_DELTA_E = 20.0

M = {
    "deuteranopia": [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.011820, 0.042940, 0.968881]],
    "protanopia": [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
}


def _lin(c):
    c /= 255
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def _unlin(c):
    c = max(0.0, min(1.0, c))
    return 12.92 * c if c <= 0.0031308 else 1.055 * c ** (1 / 2.4) - 0.055


def simulate(hexcol, kind):
    rgb = [_lin(int(hexcol[i:i + 2], 16)) for i in (1, 3, 5)]
    m = M[kind]
    return [_unlin(sum(m[r][c] * rgb[c] for c in range(3))) * 255 for r in range(3)]


def to_lab(rgb):
    r, g, b = [_lin(x) for x in rgb]
    x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047
    y = 0.2126 * r + 0.7152 * g + 0.0722 * b
    z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883
    f = lambda t: t ** (1 / 3) if t > 0.008856 else 7.787 * t + 16 / 116
    return 116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))


def de2000(p, q):
    l1, a1, b1 = p
    l2, a2, b2 = q
    cb = (math.hypot(a1, b1) + math.hypot(a2, b2)) / 2
    g = 0.5 * (1 - math.sqrt(cb ** 7 / (cb ** 7 + 25 ** 7)))
    a1p, a2p = (1 + g) * a1, (1 + g) * a2
    c1, c2 = math.hypot(a1p, b1), math.hypot(a2p, b2)
    h1, h2 = math.degrees(math.atan2(b1, a1p)) % 360, math.degrees(math.atan2(b2, a2p)) % 360
    dl, dc = l2 - l1, c2 - c1
    if c1 * c2 == 0:
        dh = 0.0
    else:
        dh = h2 - h1
        dh -= 360 if dh > 180 else (-360 if dh < -180 else 0)
    dhh = 2 * math.sqrt(c1 * c2) * math.sin(math.radians(dh / 2))
    lb, cbp = (l1 + l2) / 2, (c1 + c2) / 2
    if c1 * c2 == 0:
        hb = h1 + h2
    else:
        hb = (h1 + h2) / 2
        if abs(h1 - h2) > 180:
            hb += 180 if h1 + h2 < 360 else -180
    t = (1 - 0.17 * math.cos(math.radians(hb - 30)) + 0.24 * math.cos(math.radians(2 * hb))
         + 0.32 * math.cos(math.radians(3 * hb + 6)) - 0.2 * math.cos(math.radians(4 * hb - 63)))
    dt = 30 * math.exp(-(((hb - 275) / 25) ** 2))
    rc = 2 * math.sqrt(cbp ** 7 / (cbp ** 7 + 25 ** 7))
    sl = 1 + 0.015 * (lb - 50) ** 2 / math.sqrt(20 + (lb - 50) ** 2)
    sc, sh = 1 + 0.045 * cbp, 1 + 0.015 * cbp * t
    rt = -math.sin(math.radians(2 * dt)) * rc
    return math.sqrt((dl / sl) ** 2 + (dc / sc) ** 2 + (dhh / sh) ** 2 + rt * (dc / sc) * (dhh / sh))


def min_delta_e(cols, kind):
    labs = [to_lab(simulate(c, kind)) for c in cols]
    return min(de2000(labs[i], labs[j]) for i, j in itertools.combinations(range(len(labs)), 2))


def css_ramp(css, prefix):
    out = []
    for i in range(4):
        m = re.search(r"--%s%d:\s*(#[0-9A-Fa-f]{6})" % (re.escape(prefix), i), css)
        out.append(m.group(1).upper() if m else None)
    return out


def js_fallback(src, call_prefix):
    m = re.search(r"NA_TOKEN_RAMP\('%s',\s*\[([^\]]*)\]" % re.escape(call_prefix), src)
    return [x.upper() for x in re.findall(r"#[0-9A-Fa-f]{6}", m.group(1))] if m else None


def check(css, data_js, style_js):
    problems = []
    for name, token, src in (("default", "na-rate-", data_js), ("high-contrast", "na-rate-hc-", data_js),
                             ("safety", "na-rate-saf-", style_js)):
        ramp = css_ramp(css, token)
        if None in ramp:
            problems.append("%s ramp: a --%s0..3 token is missing in style.css" % (name, token))
            continue
        fb = js_fallback(src, "--" + token)
        if fb != ramp:
            problems.append("%s ramp: JS fallback %s differs from CSS tokens %s" % (name, fb, ramp))
        for kind in M:
            d = min_delta_e(ramp, kind)
            if d <= MIN_DELTA_E:
                problems.append("%s ramp: minimum delta E %.1f under %s is not above %.0f" % (name, d, kind, MIN_DELTA_E))
    return problems


def _read(name):
    with open(os.path.join(ROOT, name), encoding="utf-8") as fh:
        return fh.read()


def self_test():
    bad = ["#43A047", "#FDD835", "#EF6C00", "#C62828"]  # the retired red-green ramp must fail
    assert min_delta_e(bad, "protanopia") < MIN_DELTA_E
    good = ["#2C7BB6", "#ABD9E9", "#FDAE61", "#D7191C"]
    assert all(min_delta_e(good, k) > MIN_DELTA_E for k in M)
    css = "--na-rate-0: #43A047; --na-rate-1: #FDD835; --na-rate-2: #EF6C00; --na-rate-3: #C62828;"
    assert css_ramp(css, "na-rate-") == [c.upper() for c in bad]
    assert any("fallback" in p for p in check(css + "--na-rate-hc-0:#000000;", "", ""))


if __name__ == "__main__":
    self_test()
    found = check(_read("style.css"), _read("data.js"), _read("app-03-style.js"))
    for p in found:
        print("FAIL", p)
    if found:
        sys.exit(1)
    print("ok: map ramps hold delta E above %.0f for deuteranopia and protanopia" % MIN_DELTA_E)
