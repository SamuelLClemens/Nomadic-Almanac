"""The first screen (NA-DESIGN2) in real Chrome. ASCII-only source.

usage: python3 -I scripts/smoke/first_screen.py [--shots DIR]
Checks, on a returning visit (the welcome latch is set):
  375 px: at most 8 persistent controls on the first screen (map, attribution and the return card are not counted),
          the header mark is not a control, the month chip opens a grid of 12 months plus "All year".
  light theme, 375 and 1440 px: the header is light (not a dark bar on a parchment page).
  1440 px: the open country panel does not cover the country's centre or the bottom menu.
"""
import functools
import http.server
import sys
import threading
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from cdp import shot, start_chrome, stop_chrome  # noqa: E402

args = sys.argv[1:]
SHOTS = None
if "--shots" in args:
    SHOTS = Path(args[args.index("--shots") + 1])
    SHOTS.mkdir(parents=True, exist_ok=True)
ROOT = Path(__file__).resolve().parents[2]
failures = []


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Handler, directory=str(ROOT)))
threading.Thread(target=server.serve_forever, daemon=True).start()
URL = f"http://127.0.0.1:{server.server_address[1]}/"
BLOCK = "--host-resolver-rules=MAP *.goatcounter.com 127.0.0.1, MAP gc.zgo.at 127.0.0.1"
READY = "typeof map==='object'&&!!map&&document.querySelectorAll('[data-i18n^=\"layer.\"]').length>20"

COUNT = r"""(() => { const out = [], vh = innerHeight, vw = innerWidth;
 document.querySelectorAll('a[href],button,input,select,textarea,[role=button],[tabindex]:not([tabindex="-1"]),summary').forEach(e => {
  if (e.closest('.leaflet-control-attribution,#map,.onboarding-hint,#na-hint-card,[id^="na-return"]')) return;
  if (e.closest('.na-hint-card,#na-welcome,.na-return-card')) return;
  if (/hint-btn/.test(e.className)) return;
  const r = e.getBoundingClientRect(); if (!e.getClientRects().length || r.width < 2 || r.height < 2) return;
  if (r.bottom <= 0 || r.top >= vh || r.right <= 0 || r.left >= vw) return;
  let p = e; while (p && p !== document.body) { const s = getComputedStyle(p); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0) return; p = p.parentElement; }
  out.push((e.id || e.className || e.tagName) + ''); });
 return out; })()"""


def check(name, ok, detail=""):
    print(("PASS " if ok else "FAIL ") + name + (" | " + str(detail) if detail else ""))
    if not ok:
        failures.append(name)


def run(width, theme):
    height = 812 if width < 768 else 900
    chrome, profile, own, c = start_chrome(extra=[BLOCK])
    try:
        for d in ("Page", "Runtime"):
            c.call(d + ".enable")
        c.call("Emulation.setDeviceMetricsOverride", width=width, height=height, deviceScaleFactor=1, mobile=width < 768)
        c.call("Page.setBypassCSP", enabled=True)
        c.call("Page.navigate", url=URL + "manifest.json")
        c.sleep(400)
        c.value("localStorage.setItem('na_hint_seen','1'); " + ("localStorage.setItem('na_theme','light'); " if theme == "light" else "") + "0")
        c.call("Page.navigate", url=URL)
        for _ in range(120):
            if c.value(READY) is True:
                break
            c.sleep(300)
        c.sleep(2500)
        tag = f"{theme}-{width}"
        if width < 768 and theme == "dark":
            found = c.value(COUNT)
            check("375: at most 8 persistent controls on the first screen", len(found) <= 8, f"{len(found)}: {found}")
            check("375: the header mark is not a control", c.value("!document.getElementById('na-header-logo').hasAttribute('role')") is True)
            c.value("document.getElementById('na-month-pill').click(), 0")
            c.sleep(400)
            n = c.value("[...document.querySelectorAll('#months button')].filter(b => b.getClientRects().length).length")
            check("375: the month chip opens 12 months and All year", n == 13, n)
            c.value("document.getElementById('na-month-pill').click(), 0")
        if theme == "light":
            lum = c.value("(() => { const m = getComputedStyle(document.getElementById('na-header')).backgroundImage.match(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)/); return m ? (+m[1] + +m[2] + +m[3]) / 3 : -1; })()")
            check(f"{width} light: the header is light", lum > 180, lum)
        if width >= 1280 and theme == "dark":
            c.value("na_openCountryDossier('PT'), 0")
            c.sleep(2500)
            res = c.value("""(() => { const t = document.getElementById('tt').getBoundingClientRect(), n = document.getElementById('na-bottom-nav').getBoundingClientRect();
              const pt = map.latLngToContainerPoint(COUNTRY_CENTERS.PT), m = document.getElementById('map').getBoundingClientRect();
              const x = m.left + pt.x, y = m.top + pt.y;
              return { under: x >= t.left && x <= t.right && y >= t.top && y <= t.bottom, navHit: !(t.right < n.left || t.left > n.right || t.bottom < n.top || t.top > n.bottom), x: Math.round(x), left: Math.round(t.left) }; })()""")
            check("1440: the panel does not cover the country's centre", res and not res["under"], res)
            check("1440: the panel does not cover the bottom menu", res and not res["navHit"], res)
        if SHOTS:
            shot(c, str(SHOTS / f"first-{tag}.png"), width, height)
    finally:
        stop_chrome(chrome, profile, own)


for w in (375, 1440):
    run(w, "dark")
    run(w, "light")
print("RESULT first_screen: %s" % ("all passed" if not failures else "FAILED: " + ", ".join(failures)))
sys.exit(1 if failures else 0)
