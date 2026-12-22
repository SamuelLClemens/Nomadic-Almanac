"""Suggestions that are true (NA-E1) in real Chrome, through the real controls. ASCII-only source.

usage: python3 -I scripts/smoke/suggestions.py [375] [1440] [--shots DIR] [--root DIR]     (default: both widths)
--root serves another copy of the site, to show that a check fails on an older release.
"Surprise me" is pressed 200 times with a fixed random row; every place it names is judged by the ratings the map
itself paints. Then the country panel ("Similar"), the finder, the monthly list, and the export file (NA-E2). Visit-count hosts are blocked.
"""
import functools
import http.server
import json
import sys
import threading
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from cdp import shot, start_chrome, stop_chrome  # noqa: E402

args = sys.argv[1:]


def option(name, default=None):
    if name not in args:
        return default
    at = args.index(name)
    value = Path(args[at + 1])
    del args[at:at + 2]
    return value


SHOTS = option("--shots")
ROOT = option("--root", Path(__file__).resolve().parents[2])
if SHOTS:
    SHOTS.mkdir(parents=True, exist_ok=True)
DRAWS = 200
failures = []


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


# Placed in the page before its own scripts: a repeatable random row, and helpers that only read.
PAGE = r"""
(() => { let s = 20261217; Math.random = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; }; })();
window.__errors = []; addEventListener('error', e => __errors.push(e.message));
window.__shown = e => { if (!e || !e.isConnected) return false; const r = e.getBoundingClientRect(), c = getComputedStyle(e);
  return r.width > 0 && r.height > 0 && c.visibility !== 'hidden' && c.display !== 'none'; };
window.__toast = () => { const t = document.getElementById('_toast'); return t ? t.textContent : ''; };
window.__isoOf = text => { let best = '', at = ''; _geoData.features.forEach(f => { const i = getIso2(f.properties), n = countryNames[i];
  if (n && text.includes(n) && n.length > at.length) { at = n; best = i; } }); return best; };
window.__rate = (i, keys) => keys.map(k => { const r = countryLayerRating(i, k); return r === undefined ? null : r; });
window.__inside = e => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 1 && r.top >= 0 && r.bottom <= innerHeight + 1; };
window.__top = e => { const r = e.getBoundingClientRect(), h = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !!h && (e === h || e.contains(h)); };
"""
SURPRISE = {
    1440: "document.getElementById('btn-surprise').click()",
    375: "na_openSearch(), document.querySelectorAll('#na-search-quick button')[1].click()",
}
FINDER = {
    1440: "document.getElementById('btn-best-for-x').click()",
    375: "na_openSearch(), document.querySelectorAll('#na-search-quick button')[0].click()",
}


class Page:
    def __init__(self, width):
        self.width, self.height = width, 812 if width < 768 else 900
        self.chrome, self.profile, self.own, self.cdp = start_chrome(
            extra=["--host-resolver-rules=MAP *.goatcounter.com ~NOTFOUND , MAP gc.zgo.at ~NOTFOUND"])
        for domain in ("Page", "Runtime"):
            self.cdp.call(domain + ".enable")
        self.cdp.call("Emulation.setFocusEmulationEnabled", enabled=True)
        self.cdp.call("Emulation.setDeviceMetricsOverride", width=width, height=self.height, deviceScaleFactor=1,
                      mobile=width < 768)
        self.cdp.call("Page.addScriptToEvaluateOnNewDocument", source=PAGE)

    def close(self):
        stop_chrome(self.chrome, self.profile, self.own)

    def js(self, expression):
        return self.cdp.value(expression)

    def wait(self, ms=350):
        self.cdp.sleep(ms)

    def until(self, expression, seconds=20):
        end = time.time() + seconds
        while time.time() < end:
            if self.js(expression) is True:
                return True
            self.wait(100)
        return False

    def load(self, tail=""):
        self.cdp.call("Page.navigate", url="about:blank")
        self.cdp.call("Page.navigate", url=f"http://127.0.0.1:{server.server_address[1]}/{tail}")
        ready = self.until("document.readyState === 'complete' && typeof map === 'object' && !!map && !!_geoData "
                           "&& document.querySelectorAll('[data-i18n^=\"layer.\"]').length > 20", 90)
        self.wait(2500)
        self.js("(b => b && b.offsetParent && b.click())(document.getElementById('na-hint-dismiss')), 0")
        self.wait()
        return ready

    def picture(self, name):
        if SHOTS:
            shot(self.cdp, SHOTS / f"{self.width}-{name}.png", self.width, self.height)

    def check(self, name, ok, detail=""):
        print(("PASS " if ok is True else "FAIL ") + f"{self.width} {name} | {str(detail)[:300]}", flush=True)
        if ok is not True:
            failures.append(f"{self.width} {name}")

    def press(self, control):
        self.js(f"({control}, 0)")
        self.wait()


def surprise(p):
    p.press(SURPRISE[p.width])
    p.until("__toast() !== ''", 5)
    p.wait(1800)
    text = p.js("__toast()")
    iso = p.js("__isoOf(__toast())")
    p.picture("surprise")
    p.check("the message names the country and the reason in words", bool(iso) and "Safety: " in text and "Cost: " in text and "Weather: " in text, text)
    p.check("the country it names is open", p.js(f"__shown(document.getElementById('tt')) && _activeTooltipKey === 'country:{iso}'"), p.js("_activeTooltipKey"))
    p.check("the message fits the screen", p.js("__inside(document.getElementById('_toast'))"), p.js("(r => [r.left, r.right, r.top, r.bottom])(document.getElementById('_toast').getBoundingClientRect())"))
    # One press at a time, as a person would; the message is read before the next press.
    p.js("window.__draws = [], window.__last = '', 0")
    p.js("""new MutationObserver(() => { const t = __toast(); if (t) __draws.push(t); }).observe(document.getElementById('_toast') || document.body, { childList: true, characterData: true, subtree: true }), 0""")
    for _ in range(DRAWS):
        p.js(f"({SURPRISE[p.width]}, 0)")
        p.wait(20)
    p.wait(2500)
    rows = p.js("__draws.map(t => { const i = __isoOf(t); return [i, __rate(i, ['safety', 'cost', 'weather'])]; })")
    unknown = sorted({r[0] for r in rows if None in r[1]})
    p.check(f"{DRAWS} draws name a country each time", len(rows) >= DRAWS and all(r[0] for r in rows), f"{len(rows)} messages, {len({r[0] for r in rows})} places")
    p.check(f"{DRAWS} draws: no place with a missing rating", not unknown, f"{sum(None in r[1] for r in rows)} draws, {unknown}")
    p.check(f"{DRAWS} draws: no weak point", all(max((x for x in r[1] if x is not None), default=0) <= 1 for r in rows),
            [r for r in rows if max((x for x in r[1] if x is not None), default=0) > 1][:5])


def similar(p):
    for iso in ("PT", "KE"):
        p.check(f"{iso} opens", p.load(f"#month=5&country={iso}&panel=open") and p.until("__shown(document.getElementById('tt'))", 8))
        got = p.js("""Array.from(document.querySelectorAll('#tt [data-na-act="openSuggested"], #tt [data-na-act="flyToCountry"]')).map(b => b.dataset.naArg)""")
        keys = "['safety','cost','weather','internet','english','healthcare','tapwater','airquality','scam']"
        both = p.js(f"{got!r}.map(i => {{ const a = __rate('{iso}', {keys}), b = __rate(i, {keys}); return a.filter((x, n) => x !== null && b[n] !== null).length; }})")
        p.check(f"{iso}: five similar countries that share ratings", len(got) == 5 and min(both) >= 4, list(zip(got, both)))
        if iso == "PT":
            p.js("""(e => e && e.scrollIntoView({ block: 'center' }))(document.querySelector('#tt .na-sim')), 0""")
            p.wait()
            p.picture("similar")
            p.js("""(b => b && b.click())(document.querySelector('#tt [data-na-act="openSuggested"], #tt [data-na-act="flyToCountry"]')), 0""")
            p.wait(1200)
            p.check("a similar country opens on a press", p.js("_activeTooltipKey") == "country:" + got[0] and p.js("__shown(document.getElementById('tt'))"), p.js("_activeTooltipKey"))


def finder(p):
    p.load("#month=5")
    p.press(FINDER[p.width])
    p.check("the finder opens inside the screen", p.js("__shown(document.getElementById('best-for-x-panel')) && __inside(document.getElementById('best-for-x-panel'))"))
    p.check("its close button is not covered", p.js("__top(document.getElementById('bfx-close'))"))
    p.check("its top edge is not covered", p.js("(b => document.elementFromPoint(b.left + b.width / 2, b.top + 4)?.closest('#best-for-x-panel') != null)(document.getElementById('best-for-x-panel').getBoundingClientRect())"))
    p.js("""(() => { const s = document.querySelectorAll('#best-for-x-panel select'); s[0].value = 'safety'; s[2].value = 'cannabis'; })(), 0""")
    p.js("document.getElementById('bfx-run').click(), 0")
    p.wait()
    p.picture("finder")
    rows = p.js("""Array.from(document.querySelectorAll('#bfx-results [data-na-arg]')).map(b => [b.dataset.naArg, __rate(b.dataset.naArg, ['safety', 'cost', 'cannabis'])])""")
    p.check("every answer of the finder is rated and within the limit", bool(rows) and all(None not in r[1] and r[1][0] <= 1 and r[1][2] <= 1 for r in rows),
            f"{len(rows)} rows, {[r for r in rows if None in r[1]][:5]}")
    p.js("(b => b && b.click())(document.querySelector('#bfx-results [data-na-arg]')), 0")
    p.wait(1200)
    p.check("an answer opens its country", p.js("__shown(document.getElementById('tt'))") and bool(rows) and p.js("_activeTooltipKey") == "country:" + rows[0][0], p.js("_activeTooltipKey"))
    p.picture("finder-country")


def weather(p):
    """One weather rule: what the finder calls excellent in March is 'best' on the country's own page (release 125)."""
    p.load("#month=2&layer=weather")   # 0 is January
    p.press(FINDER[p.width])
    p.js("""(() => { const s = document.querySelectorAll('#best-for-x-panel select'); s[0].value = 'weather'; s[1].value = '0'; })(), 0""")
    p.js("document.getElementById('bfx-run').click(), 0")
    p.wait()
    p.picture("weather-march-finder")
    rows = p.js("""Array.from(document.querySelectorAll('#bfx-results [data-na-arg]')).map(b => [b.dataset.naArg, (m => m && m.ratings[activeMonth])(naClimateModel(b.dataset.naArg))])""")
    month = p.js("activeMonth")
    p.check("every 'excellent' country for March is best on its own page", month == 2 and len(rows) > 10 and all(r[1] == "best" for r in rows),
            f"month {month}, {len(rows)} rows, wrong {[r for r in rows if r[1] != 'best']}")
    for iso, known in (("AU", True), ("LU", True), ("PR", False)):
        p.load(f"#month=2&layer=weather&country={iso}&panel=open")
        p.until("__shown(document.getElementById('tt'))", 8)
        row = p.js("(e => e ? e.innerText.replace(/\\s+/g, ' ').slice(0, 90) : '')(document.querySelector('#tt .ttr'))")
        want = p.js(f"(r => r === null ? '' : LAYER_LABELS.weather[r])(countryLayerRating('{iso}', 'weather'))")
        empty = p.js("Array.from(document.querySelectorAll('#tt .na-missing')).some(e => e.textContent.includes(_t('doss.layers')))")
        p.check(f"{iso}: the page shows the finder's word, or says that it has no record", (bool(want) and want.lower() in row.lower()) if known else (not want and not row and empty), f"{want!r} in {row!r}, missing line {empty}")
        band = p.js("document.getElementById('tt').innerText.includes('Weather data shown below')")
        p.check(f"{iso}: 'shown below' stands only over a real reading", band == known, band)
        p.js("(e => e && e.scrollIntoView({block: 'center'}))(document.querySelector('#tt .ttr') || document.querySelector('#tt .na-missing')), 0")
        p.wait(500)
        p.picture("weather-march-" + iso)


def monthly(p):
    words = "document.getElementById('best-toggle-label').textContent"
    for layer, want in (("safety", "all year"), ("weather", "June")):
        p.load(f"#month=5&layer={layer}")
        if p.width < 768:
            p.js("typeof na_toggleLegend === 'function' && na_toggleLegend(), 0")
        p.wait(700)
        p.check(f"{layer}: the title says {want}", want in p.js(words), p.js(words))
        # It opens by itself on the first load and closes again after 5 s, unless somebody uses it.
        p.js("document.getElementById('best-panel-list').classList.contains('open') || document.getElementById('best-toggle').click(), 0")
        p.js("document.getElementById('best-panel-list').dispatchEvent(new Event('pointerdown')), 0")
        p.wait(6000)
        p.check(f"{layer}: the list in use stays open and can be pressed", p.js("__top(document.querySelector('#best-panel-list [data-na-arg]'))"))
        got = p.js("""(() => { let n = 0, out = []; document.querySelectorAll('#best-panel-list > li').forEach(li => {
          const b = li.querySelector('[data-na-arg]'); if (!b) { n++; return; } const i = b.dataset.naArg; out.push([n, i, countryLayerRating(i, activeLayers.values().next().value)]); }); return out; })()""")
        groups = {}
        for n, iso, rating in got:
            groups.setdefault(n, set()).add(rating)
        p.check(f"{layer}: equal countries stand in one group", bool(got) and 0 not in groups and all(len(g) == 1 and None not in g for g in groups.values()), f"{len(got)} rows, {groups}")
        p.picture("monthly-" + layer)


KEPT = "JSON.stringify(['na_trip_pins', 'na_journal', 'na_visited', 'na_wishlist'].map(k => JSON.parse(NA_LS.getItem(k) || 'null')), (k, v) => k === 'id' ? undefined : v)"   # an imported pin gets a new id by design


def own_data(p):
    """NA-E2: export, clear the storage, import. Everything the person made comes back, marks included."""
    p.load("#month=5")
    p.js("markVisited('FR'), markVisited('JP'), _toggleWishlist('IS'), 0")
    p.js("window.__blob = null, (o => { URL.createObjectURL = b => { window.__blob = b; return o.call(URL, b); }; })(URL.createObjectURL), 0")
    p.press("document.getElementById('btn-data-export').click()")
    p.check("a person with only marks can export", p.js("!!__blob"), p.js("document.getElementById('na-data-msg').textContent"))
    p.js("_saveNote('PT', 'Porto in May'), _tripPins.push(_validatePin({id: 'tp_1700000000000_0', lat: 48.85, lng: 2.35, name: 'Paris', iso2: 'FR'})), _saveTripPins(), 0")
    before = p.js(KEPT)
    p.press("document.getElementById('btn-data-export').click()")
    text = p.cdp.value("__blob.text()", wait=True)
    p.js("localStorage.clear(), 0")
    p.load("#month=5")
    empty = p.js(KEPT)
    p.js("na_openCountryDossier('IS'), 0")
    p.wait(1200)
    p.js(f"""(text => {{ const d = new DataTransfer(), i = document.getElementById('na-data-file'); d.items.add(new File([text], 'mine.json', {{ type: 'application/json' }}));
      i.files = d.files; i.dispatchEvent(new Event('change')); }})({json.dumps(text)}), 0""")
    p.wait(800)
    p.check("pins, note, visited and wish list come back after clear and import", p.js(KEPT) == before and empty != before, p.js(KEPT))
    p.check("the open country panel shows the heart at once", p.js("document.getElementById('btn-wishlist-IS')?.textContent") == "\u2665",
            p.js("document.getElementById('na-data-msg').textContent"))


server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Handler, directory=str(ROOT)))
server.handle_error = lambda *a: None  # Chrome closes open downloads on exit: not a fault
threading.Thread(target=server.serve_forever, daemon=True).start()
for w in [int(a) for a in args] or [375, 1440]:
    page = Page(w)
    try:
        page.check("the page is ready", page.load("#month=5"))
        for part in (surprise, similar, finder, weather, monthly, own_data):
            part(page)
        page.check("no script error", page.js("__errors") == [], page.js("__errors"))
    finally:
        page.close()
server.shutdown()
print(f"{len(failures)} failed" + (": " + "; ".join(failures) if failures else ""))
sys.exit(1 if failures else 0)
