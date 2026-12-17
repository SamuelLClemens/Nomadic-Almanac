"""Text contrast on the rendered screen, both themes (NA-T3). ASCII-only source.

usage: python3 -I scripts/smoke/contrast.py [375] [1440] [--list] [--country PT]     (default: 375)
For every visible text the background is read from a picture taken with the text made transparent, so gradients,
glass panels and layers count as drawn. The map is replaced by plain black, then plain white, and the worse result
counts, so a see-through panel must be readable over any map and the numbers repeat. No outside server is used.
The median pixel under the text is compared with the computed text colour (its alpha and the opacity of its parents included). WCAG 2.2 AA: 4.5, or 3.0 for 24 px, or bold from 18.66 px.
Not measured: text drawn on the map itself, disabled controls, icons without letters or digits.
Exit code 1 when a text fails. Serves the repository itself on 127.0.0.1.
"""
import base64
import functools
import http.server
import struct
import sys
import threading
import time
import zlib
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from cdp import start_chrome, stop_chrome  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
argv = sys.argv[1:]
LIST = "--list" in argv
COUNTRY = argv[argv.index("--country") + 1] if "--country" in argv else "PT"
WIDTHS = [int(a) for a in argv if a.isdigit()] or [375]

OTHERS = (("layers", "#na-layers-sheet", "na_openLayersSheet()", "na_closeLayersSheet()"),
          ("preferences", "#na-prefs-sheet", "na_openPrefsSheet()", "na_closePrefsSheet()"),
          ("more", "#na-more-sheet", "na_openMoreSheet()", "na_closeMoreSheet()"),
          ("search", "#na-search-overlay", "na_openSearch()", "na_closeSearch()"),
          ("help", "#na-help-overlay", "na_openHelp('faq')", "na_closeHelp()"),
          ("compare", "#compare-panel", "openComparePanel()", "closeComparePanel()"),
          ("finder", "#best-for-x-panel", "_toggleBestForXPanel(); document.getElementById('bfx-layer-0').value = 'safety'; _runBestForX()", "_toggleBestForXPanel()"),
          ("trip", "#trip-panel", "_tripPins = [{id: 'a', lat: 38.7, lng: -9.1, name: 'Lisbon'}, {id: 'b', lat: 13.7, lng: 100.5, name: 'Bangkok'}]; "
           "_updateTripPlannerPanel(); document.getElementById('trip-panel').classList.add('open')",
           "document.getElementById('trip-panel').classList.remove('open'); _tripPins = []"),
          # From here on two layers are active: legend, hover card, and the panel and the comparison with readings in them.
          ("legend", "#legend", "toggleLayer('tapwater'); toggleLayer('cost'); updateLegend(); "
           # The country list closes by itself after 5 s unless somebody uses it: open it and press in it, so that it is read too.
           "const l = document.getElementById('best-panel-list'); l.classList.contains('open') || document.getElementById('best-toggle').click(); "
           "l.dispatchEvent(new Event('pointerdown'))", "0"),
          ("hover", "#na-hover-card", "naHoverShow('PT', {clientX: 500, clientY: 300})", "naHoverHide()"),
          ("panel with layers", "#tt", "location.hash = 'country=" + COUNTRY + "&panel=open'", "hideTooltip()"),
          ("comparison", "#compare-panel", "pinnedCountries = ['PT', 'TH', 'KE']; openComparePanel()", "closeComparePanel()"))
WIDE_ONLY = ("hover",)  # a touch screen has no hover card


def surfaces(width):
    return [o for o in OTHERS if width >= 768 or o[0] not in WIDE_ONLY]

COLLECT = r"""
(scope => {
  const root = scope ? document.querySelector(scope) : document.body, out = [];
  if (!root) return out;
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const t = walk.currentNode, e = t.parentElement, s = t.data.trim();
    if (!/[\p{L}\p{N}]/u.test(s) || !e || e.closest('script,style,noscript,option,.leaflet-pane,[disabled],[aria-disabled="true"],.dismissing')) continue;
    const c = getComputedStyle(e); if (c.visibility !== 'visible') continue;
    let o = 1; for (let p = e; p; p = p.parentElement) o *= +getComputedStyle(p).opacity; if (o < 0.05) continue;
    const g = document.createRange(); g.selectNodeContents(t); const r = [...g.getClientRects()].find(r => r.width > 1 && r.height > 1);
    if (!r) continue;
    const x = r.x + r.width / 2, y = r.y + r.height / 2;
    if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) continue;
    // A text half outside its scroll box, or half under a bar, is compared with the border or the map. Its reading counts only if no scroll step shows it whole.
    // A text that ignores the pointer (the month names of the climate wheel) is invisible to elementFromPoint: it takes the pointer for this one question.
    const mute = c.pointerEvents === 'none';
    const shown = h => { const had = e.style.getPropertyValue('pointer-events'), how = e.style.getPropertyPriority('pointer-events'); if (mute) e.style.setProperty('pointer-events', 'auto', 'important');
      const top = document.elementFromPoint(x, h); if (mute) e.style.setProperty('pointer-events', had, how); return !!top && (top === e || e.contains(top) || top.contains(e)); };
    if (!shown(y)) continue;
    let cut = r.y < 0 || r.bottom > innerHeight || !shown(r.y + 1) || !shown(r.bottom - 1); for (let p = e.parentElement; p && !cut; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowY)) {
      const b = p.getBoundingClientRect(); cut = r.y < b.y - 1 || r.bottom > b.bottom + 1; }
    const ink = e.closest('svg') ? c.fill : c.color; let m = (ink.match(/-?[\d.]+(?:e-?\d+)?/g) || [0, 0, 0]).map(Number);
    if (ink.startsWith('color(srgb')) m = m.map((v, i) => i < 3 ? v * 255 : v);
    let path = e.id ? '#' + e.id : e.tagName.toLowerCase() + (e.classList.length ? '.' + [...e.classList].join('.') : '');
    if (!e.id && !e.classList.length) { const p = e.parentElement.closest('[class],[id]'); if (p) path = (p.id ? '#' + p.id : '.' + p.classList[0]) + ' > ' + path; }
    out.push({ s: s.slice(0, 40), path, cut, rgb: m.slice(0, 3), a: (m.length > 3 ? m[3] : 1) * o, px: parseFloat(c.fontSize), w: +c.fontWeight,
      box: [Math.max(0, r.x), Math.max(0, r.y), Math.min(innerWidth, r.right), Math.min(innerHeight, r.bottom)] });
  }
  return out;
})"""


def decode(png):
    """Rows of a non-interlaced 8-bit RGB or RGBA picture, as (rows, bytes per pixel)."""
    at, data, width, height, size = 8, b"", 0, 0, 3
    while at < len(png):
        length, kind = struct.unpack(">I4s", png[at:at + 8])
        body = png[at + 8:at + 8 + length]
        if kind == b"IHDR":
            width, height, _, colour = struct.unpack(">IIBB", body[:10])
            size = 4 if colour == 6 else 3
        elif kind == b"IDAT":
            data += body
        at += 12 + length
    raw, stride, rows, before = zlib.decompress(data), width * size, [], bytearray(width * size)
    for y in range(height):
        kind = raw[y * (stride + 1)]
        row = bytearray(raw[y * (stride + 1) + 1:(y + 1) * (stride + 1)])
        if kind == 1:
            for i in range(size, stride):
                row[i] = (row[i] + row[i - size]) & 255
        elif kind == 2:
            for i in range(stride):
                row[i] = (row[i] + before[i]) & 255
        elif kind == 3:
            for i in range(stride):
                row[i] = (row[i] + (((row[i - size] if i >= size else 0) + before[i]) >> 1)) & 255
        elif kind == 4:
            for i in range(stride):
                a, b, c = (row[i - size], before[i], before[i - size]) if i >= size else (0, before[i], 0)
                p = a + b - c
                pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
                row[i] = (row[i] + (a if pa <= pb and pa <= pc else b if pb <= pc else c)) & 255
        rows.append(row)
        before = row
    return rows, size


def light(rgb):
    parts = [v / 255 for v in rgb]
    parts = [v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in parts]
    return 0.2126 * parts[0] + 0.7152 * parts[1] + 0.0722 * parts[2]


def ratio(one, two):
    a, b = sorted((light(one), light(two)), reverse=True)
    return (a + 0.05) / (b + 0.05)


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


class Screen:
    def __init__(self, width, theme):
        self.width, self.height = width, 812 if width < 768 else 900
        self.chrome, self.profile, self.own, self.cdp = start_chrome(
            extra=["--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1"])
        c = self.cdp
        c.call("Page.enable")
        c.call("Runtime.enable")
        c.call("Emulation.setDeviceMetricsOverride", width=width, height=self.height, deviceScaleFactor=1, mobile=width < 768)
        c.call("Emulation.setEmulatedMedia", features=[{"name": "prefers-reduced-motion", "value": "reduce"}])
        c.call("Page.navigate", url=f"http://127.0.0.1:{server.server_address[1]}/")
        self.until("document.readyState === 'complete' && typeof map === 'object' && !!map "
                   "&& document.querySelectorAll('[data-i18n^=\"layer.\"]').length > 20")
        c.sleep(2500)
        c.value(f"(() => {{ na_applyTheme('{theme}'); return 1; }})()")
        c.sleep(1500)
        now = c.value("document.documentElement.getAttribute('data-theme') || 'dark'")
        if now != theme:
            raise SystemExit(f"FAIL the page shows the {now} theme, not {theme}")
        self.seen, self.parts = {}, {}

    def until(self, expression, seconds=60):
        end = time.time() + seconds
        while time.time() < end and self.cdp.value(expression) is not True:
            self.cdp.sleep(150)

    def sheet(self, name, css):
        """One named extra stylesheet. Constructed, because the page's content policy blocks style elements."""
        self.cdp.value(f"(() => {{ const w = window; w.__sheets = w.__sheets || {{}}; if (!w.__sheets.{name}) {{ w.__sheets.{name} = new CSSStyleSheet(); "
                       f"document.adoptedStyleSheets = [...document.adoptedStyleSheets, w.__sheets.{name}]; }} w.__sheets.{name}.replaceSync({css!r}); return 1; }})()")
        self.cdp.sleep(150)

    def measure(self, where, scope=""):
        for ground in ("#000", "#fff"):
            self.sheet("ground", "#na-hover-card{pointer-events:auto!important}.leaflet-pane{visibility:hidden!important}body,#map,.leaflet-container{background:" + ground + "!important}")
            self.measure_once(where, scope)

    def measure_once(self, where, scope):
        """The places of the texts are read before and after the picture. A panel that moved in between (the key sinks when its
        list closes by itself) would be compared with whatever lies beside it, so the picture is taken again."""
        items = self.cdp.value(COLLECT + "(" + repr(scope) + ")")
        for attempt in range(5):
            rows, size = self.without_text()
            after = self.cdp.value(COLLECT + "(" + repr(scope) + ")")
            moved = [(i["s"], i["box"], j["box"]) for i, j in zip(items, after) if i["box"] != j["box"]]
            if not moved and len(items) == len(after):
                break
            print(f"   again | {self.width} {where}: {len(moved)} of {len(items)} texts moved, now {len(after)}, for example {moved[:1]}", flush=True)
            if scope and len(after) < len(items):   # on the whole page a toast may leave
                raise SystemExit(f"FAIL {self.width} {where}: {len(items) - len(after)} texts went away while the panel was read, so they were not measured")
            items = after
        else:
            raise SystemExit(f"FAIL {self.width} {where}: the texts never stood still for a picture")
        for item in items:
            x0, y0, x1, y1 = (int(v) for v in item["box"])
            dots = [tuple(rows[y][x * size:x * size + 3]) for y in range(y0, max(y0 + 1, y1), 2)
                    for x in range(x0, max(x0 + 1, x1), 3) if y < self.height and x < self.width]
            if not dots:
                continue
            ground = sorted(dots, key=light)[len(dots) // 2]
            ink = [f * item["a"] + g * (1 - item["a"]) for f, g in zip(item["rgb"], ground)]
            need = 3.0 if item["px"] >= 24 or (item["px"] >= 18.66 and item["w"] >= 700) else 4.5
            got = ratio(ink, ground)
            key = (where, item["path"], item["s"])
            rows_of = self.parts if item["cut"] else self.seen
            if key not in rows_of or got < rows_of[key][0]:
                rows_of[key] = (got, need, item["px"], tuple(round(v) for v in item["rgb"]), round(item["a"], 2), ground)

    def without_text(self):
        self.sheet("clear", "*,*::before,*::after{color:transparent!important;-webkit-text-fill-color:transparent!important;"
                   "text-shadow:none!important;transition:none!important;animation:none!important}svg text,svg tspan{fill:transparent!important}")
        if not self.cdp.value("getComputedStyle(document.body).color === 'rgba(0, 0, 0, 0)'"):
            raise SystemExit("FAIL the text could not be hidden for the picture")
        rows, size = decode(base64.b64decode(self.cdp.call("Page.captureScreenshot", format="png")["data"]))
        self.sheet("clear", "")
        return rows, size

    def close_welcome(self):
        """A press outside the welcome card closes it, as for a visitor. Then the screen behind it can be read too."""
        self.cdp.value("(() => { document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); return 1; })()")
        self.until("!document.getElementById('onboarding-hint')", 10)
        if self.cdp.value("!!document.getElementById('onboarding-hint')"):
            raise SystemExit("FAIL the welcome card did not close")

    def panel(self):
        self.cdp.value(f"(() => {{ location.hash = 'country={COUNTRY}&panel=open'; return 1; }})()")
        self.until("(() => { const e = document.getElementById('tt'); return !!e && getComputedStyle(e).display !== 'none' && e.innerText.length > 400; })()")
        self.cdp.sleep(1800)
        self.scrolled("panel", "#tt")

    def scrolled(self, where, scope):
        """Measure one panel from top to bottom, every fold open."""
        self.cdp.value(f"(() => {{ const root = document.querySelector('{scope}'); root.querySelectorAll('details').forEach(d => d.open = true); "
                       "window.__box = [root, ...root.querySelectorAll('*')].filter(e => e.scrollHeight > e.clientHeight + 40 && "
                       "/auto|scroll/.test(getComputedStyle(e).overflowY)).sort((a, b) => b.scrollHeight - a.scrollHeight)[0]; return 1; })()")
        at, end = 0, self.cdp.value("window.__box ? __box.scrollHeight : 0")
        step = max(200, (self.cdp.value("window.__box ? __box.clientHeight : 0") or 400) - 160)  # a fixed header covers part of the overlap
        while True:
            self.cdp.value(f"(() => {{ if (window.__box) __box.scrollTop = {at}; return 1; }})()")
            self.cdp.sleep(200)
            self.measure(where, scope)
            at += step
            if at >= end:
                break

    def others(self):
        self.cdp.value("(() => { hideTooltip(); return 1; })()")
        for name, scope, opener, closer in surfaces(self.width):
            self.cdp.value(f"(() => {{ {opener}; return 1; }})()")
            self.cdp.sleep(900)
            self.scrolled(name, scope)
            self.cdp.value(f"(() => {{ {closer}; return 1; }})()")
            self.cdp.sleep(500)

    def close(self):
        stop_chrome(self.chrome, self.profile, self.own)


server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Handler, directory=str(ROOT)))
threading.Thread(target=server.serve_forever, daemon=True).start()
total = 0
for width in WIDTHS:
    for theme in ("dark", "light"):
        page = Screen(width, theme)
        try:
            page.measure("main")
            page.close_welcome()
            page.measure("main")
            page.panel()
            page.others()
        finally:
            page.close()
        for where in ["main", "panel"] + [o[0] for o in surfaces(width)]:
            rows = {k: v for k, v in {**page.parts, **page.seen}.items() if k[0] == where}
            never = [k[2] for k in rows if k not in page.seen]
            bad = sorted(((v, k) for k, v in rows.items() if v[0] < v[1] - 0.005), key=lambda b: b[0][0])
            total += len(bad) + (not rows)
            small = sum(v[2] < 12 for v in rows.values())
            print(("PASS " if rows and not bad else "FAIL ") + f"{width} {theme} {where}: {len(bad)} of {len(rows)} texts "
                  f"below AA, {small} below 12 px" + (f", worst {bad[0][0][0]:.2f}:1" if bad else "")
                  + (f", {len(never)} never shown whole" if never else ""), flush=True)
            if LIST:
                for text in never:
                    print(f"   never whole | {text}")
                for v, k in bad:
                    print(f"   {v[0]:.2f} need {v[1]} {v[2]:g}px {v[3]} a{v[4]} on {v[5]} | {k[1]} | {k[2]}")
server.shutdown()
sys.exit(1 if total else 0)
