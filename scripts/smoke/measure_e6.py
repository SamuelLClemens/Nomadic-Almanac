"""NA-E6 measurements in real headless Chrome: axe-core, timed tasks, loading states, edge cases. ASCII-only source.

usage: python3 -I scripts/smoke/measure_e6.py AXE_JS_PATH [axe|tasks|loading|edge ...] [--runs N]
AXE_JS_PATH is axe.min.js of a pinned axe-core installed OUTSIDE the repository (see docs/MEASURE-2026-12-21.md).
Prints one JSON document. Serves the repository on 127.0.0.1; the visit-count hosts are blocked, so a run never
counts a visit. Timings run in the page with performance.now(); a CDP round trip adds about 1 to 3 ms.
"""
import functools
import http.server
import json
import statistics
import sys
import threading
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from cdp import start_chrome, stop_chrome  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
args = sys.argv[1:]
RUNS = 5
if "--runs" in args:
    at = args.index("--runs")
    RUNS = int(args[at + 1])
    del args[at:at + 2]
AXE = Path(args[0]).read_text(encoding="utf-8")
MODES = args[1:] or ["axe", "tasks", "loading", "edge"]
GC = "MAP *.goatcounter.com ~NOTFOUND , MAP gc.zgo.at ~NOTFOUND"


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Handler, directory=str(ROOT)))
threading.Thread(target=server.serve_forever, daemon=True).start()
import os  # noqa: E402
# NA_URL: measure another local server (for example a gzip one, like GitHub Pages) instead of the built-in plain one.
URL = os.environ.get("NA_URL") or f"http://127.0.0.1:{server.server_address[1]}/"

READY = ("document.readyState === 'complete' && typeof map === 'object' && !!map && typeof _geoData !== 'undefined' && !!_geoData "
         "&& document.querySelectorAll('[data-i18n^=\"layer.\"]').length > 20")
LOADED = ("typeof COUNTRY_FACTS !== 'undefined' && typeof HEALTH_FACTS !== 'undefined' && typeof COUNTRY_EXTRA !== 'undefined' "
          "&& naFactsState === 'ready' && naConnState === 'ready' && naSafState === 'ready' && naHistState === 'ready'")
DOSSIER = "(e => !!e && getComputedStyle(e).display !== 'none' && !!e.querySelector('.na-ans'))(document.getElementById('tt'))"
SPOT = ("((s) => { const e = typeof s === 'string' ? document.querySelector(s) : s; if (!e) return null; "
        "const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height }; })")


class Page:
    def __init__(self, width, host_rules=GC, extra=None, profile=None):
        self.width, self.height = width, 812 if width < 768 else 900
        self.chrome, self.profile, self.own, self.cdp = start_chrome(
            profile=profile, extra=["--host-resolver-rules=" + host_rules] + (extra or []))
        for domain in ("Page", "Runtime", "Network"):
            self.cdp.call(domain + ".enable")
        self.cdp.call("Emulation.setFocusEmulationEnabled", enabled=True)
        self.cdp.call("Emulation.setDeviceMetricsOverride", width=width, height=self.height, deviceScaleFactor=1, mobile=width < 768)
        self.cdp.call("Page.setBypassCSP", enabled=True)

    def close(self):
        stop_chrome(self.chrome, self.profile, self.own)

    def js(self, expression, wait=False):
        return self.cdp.value(expression, wait=wait)

    def until(self, expression, seconds=30):
        import time
        end = time.time() + seconds
        while time.time() < end:
            if self.js(expression) is True:
                return True
            self.cdp.sleep(100)
        return False

    def load(self, seen=False, settle=1500):
        """Open the app. seen=True stores the welcome latch first, so the visit counts as a returning one."""
        self.cdp.call("Page.navigate", url="about:blank")
        if seen:
            self.cdp.call("Page.navigate", url=URL + "manifest.json")
            self.js("localStorage.setItem('na_hint_seen', '1'), 0")
        self.cdp.call("Page.navigate", url=URL)
        ready = self.until(READY, 90)
        self.cdp.sleep(settle)
        return ready

    def tap(self, selector):
        s = self.js(f"({SPOT})({json.dumps(selector)})")
        if not s:
            return False
        self.tap_at(s["x"], s["y"])
        return True

    def tap_at(self, x, y):
        for kind in ("mousePressed", "mouseReleased"):
            self.cdp.call("Input.dispatchMouseEvent", type=kind, x=x, y=y, button="left", clickCount=1)

    def timed(self, condition, do, timeout=20000):
        """Start a page-side timer, run do(), return the ms until condition is true (None on timeout)."""
        self.js("window.__t = new Promise(res => { const t0 = performance.now(); (function p() { "
                f"if (({condition})) res(Math.round(performance.now() - t0)); "
                f"else if (performance.now() - t0 > {timeout}) res(null); else requestAnimationFrame(p); }})(); }}), 0")
        do()
        return self.js("window.__t", wait=True)


def axe_run(p, label):
    p.js(AXE + "\n;0")
    res = p.js("axe.run(document, { resultTypes: ['violations', 'incomplete'] }).then(r => ({"
               "violations: r.violations.map(v => ({ id: v.id, impact: v.impact, help: v.help, n: v.nodes.length, "
               "sample: v.nodes.slice(0, 3).map(n => n.target.join(' ') + ' :: ' + (n.failureSummary || '').split('\\n').slice(0, 2).join(' ').slice(0, 160)) })),"
               "incomplete: r.incomplete.map(v => ({ id: v.id, n: v.nodes.length })), passes: r.passes.length, url: location.pathname }))", wait=True)
    return {"state": label, "width": p.width, "result": res}


def axe_all():
    out = []
    for width in (375, 1440):
        p = Page(width)
        try:
            p.load()
            out.append(axe_run(p, "welcome card (first visit)"))
            p.js("(b => b && b.click())(document.getElementById('na-hint-dismiss')), 0")
            p.cdp.sleep(500)
            out.append(axe_run(p, "main screen (welcome closed)"))
            p.js("na_openCountryDossier('PT'), 0")
            p.until(LOADED, 40)
            p.cdp.sleep(800)
            out.append(axe_run(p, "country panel (Portugal)"))
        finally:
            p.close()
        q = Page(width)
        try:
            q.load(seen=True)
            q.until("!!document.querySelector('.na-ret-month') && document.querySelector('.na-ret-month').textContent.length > 5", 20)
            out.append(axe_run(q, "month card (returning visit)"))
        finally:
            q.close()
    return out


def med(values):
    v = [x for x in values if x is not None]
    return {"median": statistics.median(v) if v else None, "min": min(v) if v else None, "max": max(v) if v else None,
            "n": len(v), "all": values}


def tasks():
    out = {}
    for width in (375, 1440):
        t1, t2, t3, t4, extra = [], [], [], [], []
        for _ in range(RUNS):
            p = Page(width)
            try:
                p.load()
                # Task 1: first visit, welcome card, "Show me a country" until a country panel with its answer lines shows.
                t1.append(p.timed(DOSSIER, lambda: p.tap("#na-hint-go")))
                p.until(LOADED, 40)
                p.cdp.sleep(800)
            finally:
                p.close()
            q = Page(width)
            try:
                q.load(seen=True)
                q.js("(b => b && b.click())(document.querySelector('.na-return-card .hint-btn:not(.primary)')), 0")
                q.cdp.sleep(400)
                # Task 2: returning visit, search "Portugal", pick the first offer, until the panel shows Portugal.
                q.tap("#na-search-btn")
                q.until("document.activeElement && document.activeElement.id === 'na-search-input'", 5)
                q.cdp.call("Input.insertText", text="Portugal")
                q.until("document.querySelectorAll('#na-search-results [role=option]').length > 0", 5)
                cond = DOSSIER + " && /Portugal/.test(document.getElementById('tt').innerText.slice(0, 400))"
                t2.append(q.timed(cond, lambda: q.tap("#na-search-results [role=option]")))
                q.until(LOADED, 40)
                q.cdp.sleep(800)
                # Task 3: open the visa section from the five answer lines.
                vis = "(d => !!d && d.open && d.getBoundingClientRect().height > 40)(document.querySelector('#tt details[data-na-sec=\"doss.visa\"]'))"
                t3.append(q.timed(vis, lambda: q.tap('#tt .na-ans-row[data-na-arg="doss.visa"]')))
                # Task 4: mark visited. Distance of the button down the panel is recorded, then the person scrolls to it.
                extra.append(q.js("(b => b ? Math.round(b.getBoundingClientRect().top - document.getElementById('tt').getBoundingClientRect().top + document.getElementById('tt').scrollTop) : null)(document.querySelector('[data-na-act=\"toggleVisited\"]'))"))
                q.js("document.querySelector('[data-na-act=\"toggleVisited\"]').scrollIntoView({block: 'center'}), 0")
                q.cdp.sleep(400)
                on = "document.querySelector('[data-na-act=\"toggleVisited\"]').getAttribute('aria-pressed') === 'true'"
                t4.append(q.timed(on, lambda: q.tap('[data-na-act="toggleVisited"]')))
            finally:
                q.close()
        out[str(width)] = {
            "T1 first visit: Show me a country until a country panel shows (ms)": med(t1),
            "T2 returning: search Portugal, pick it, panel shows Portugal (ms, from the tap on the offer)": med(t2),
            "T3 open the visa section from the answer lines (ms, from the tap)": med(t3),
            "T4 mark visited, button already in view (ms, from the tap)": med(t4),
            "visited button distance down the panel (px)": med(extra),
        }
    return out


def loading():
    out = {}
    nets = {"fast (local)": None,
            "slow 4G (150 ms, 1.6 Mbit/s down, 0.75 up; the worker is not in play on a first visit)": dict(latency=150, down=1638400 / 8, up=750 * 1024 / 8)}
    for name, net in nets.items():
        for width in (375, 1440):
            rows = []
            for _ in range(max(3, RUNS - 2)):
                p = Page(width)
                try:
                    if net:
                        p.cdp.call("Network.emulateNetworkConditions", offline=False, latency=net["latency"],
                                   downloadThroughput=net["down"], uploadThroughput=net["up"])
                    p.cdp.call("Page.navigate", url="about:blank")
                    p.js("0")
                    p.cdp.call("Page.navigate", url=URL)
                    marks = {}
                    import time
                    t0 = time.time()
                    for key, cond in (("map and countries drawn", READY), ("welcome card shown", "!!document.getElementById('onboarding-hint')"),
                                      ("country panel with the four text tables ready (opened right after boot)", LOADED)):
                        if key.startswith("country panel"):
                            p.js("na_openCountryDossier('PT'), 0")
                        ok = p.until(cond, 120)
                        marks[key] = round((time.time() - t0) * 1000) if ok else None
                    marks["page lcp ms"] = p.js("new Promise(r => new PerformanceObserver(l => r(Math.round(l.getEntries().pop().startTime))).observe({type: 'largest-contentful-paint', buffered: true}))", wait=True)
                    rows.append(marks)
                finally:
                    p.close()
            keys = rows[0].keys()
            out[f"{name} / {width}"] = {k: med([r[k] for r in rows]) for k in keys}
    return out


def say(*a):
    print(*a, file=sys.stderr, flush=True)


def edge():
    out = {}
    say("edge: reduced motion")
    # Reduced motion: animations still running after load, with and without the preference.
    for rm in (False, True):
        p = Page(375)
        try:
            if rm:
                p.cdp.call("Emulation.setEmulatedMedia", features=[{"name": "prefers-reduced-motion", "value": "reduce"}])
            p.load()
            p.js("(b => b && b.click())(document.getElementById('na-hint-go')), 0")
            p.cdp.sleep(1500)
            out["reduced motion " + ("ON" if rm else "off") + ": running animations / transitions after Show me a country"] = p.js(
                "({ running: document.getAnimations().filter(a => a.playState === 'running').length, "
                "infinite: document.getAnimations().filter(a => a.effect && a.effect.getComputedTiming().iterations === Infinity).length, "
                "names: [...new Set(document.getAnimations().map(a => a.animationName || a.transitionProperty || a.constructor.name))].slice(0, 8) })")
        finally:
            p.close()
    say("edge: no third-party network")
    # No network to anything but this server (tiles, fonts of third parties, counters all fail).
    p = Page(375, host_rules="MAP * ~NOTFOUND , EXCLUDE 127.0.0.1")
    try:
        ready = p.load()
        p.js("(b => b && b.click())(document.getElementById('na-hint-go')), 0")
        ok = p.until(DOSSIER, 20)
        p.until(LOADED, 40)
        out["no third-party network (tiles, outside hosts): ready / panel opens / tables ready"] = {
            "map ready": ready, "panel opens": ok, "tables ready": p.js(LOADED),
            "tile images loaded": p.js("[...document.querySelectorAll('.leaflet-tile')].filter(i => i.complete && i.naturalWidth > 0).length"),
            "tile images broken or pending": p.js("[...document.querySelectorAll('.leaflet-tile')].filter(i => !(i.complete && i.naturalWidth > 0)).length"),
            "countries drawn (svg paths)": p.js("document.querySelectorAll('.leaflet-overlay-pane path').length"),
            "message to the person": p.js("(document.getElementById('na-tile-note') || document.querySelector('.na-tile-warn') || {}).textContent || null"),
        }
    finally:
        p.close()
    say("edge: offline")
    # Returning visit offline: load online so the worker caches, then go offline and reload.
    p = Page(375)
    try:
        p.load(seen=True)
        p.js("Promise.race([navigator.serviceWorker.ready.then(() => 1), new Promise(r => setTimeout(() => r(0), 10000))])", wait=True)
        p.js("na_openCountryDossier('PT'), 0")
        p.until(LOADED, 40)
        p.cdp.sleep(3000)
        p.cdp.call("Page.navigate", url=URL)
        p.until(READY, 60)
        p.cdp.sleep(1500)
        out["returning visit, worker in control before going offline"] = p.js("!!navigator.serviceWorker.controller")
        p.cdp.call("Network.emulateNetworkConditions", offline=True, latency=0, downloadThroughput=-1, uploadThroughput=-1)
        p.cdp.call("Page.navigate", url="about:blank")
        p.cdp.call("Page.navigate", url=URL)
        ready = p.until(READY, 60)
        p.cdp.sleep(1500)
        p.js("na_openCountryDossier('PT'), 0")
        ok = p.until(DOSSIER, 20)
        loaded = p.until(LOADED, 30)
        out["offline returning visit: map ready / Portugal panel / all four tables ready"] = {
            "map ready": ready, "panel opens": ok, "tables ready": loaded,
            "visa section present": p.js("!!document.querySelector('#tt details[data-na-sec=\"doss.visa\"]')"),
            "update banner or offline note": p.js("(document.querySelector('.na-update-banner') || document.getElementById('na-offline-note') || {}).textContent || null"),
        }
    finally:
        p.close()
    # Stale data: the worker answers a cached copy of the version file; the app must still run and say nothing false.
    return out


result = {}
if "axe" in MODES:
    result["axe"] = axe_all()
if "tasks" in MODES:
    result["tasks"] = tasks()
if "loading" in MODES:
    result["loading"] = loading()
if "edge" in MODES:
    result["edge"] = edge()
result["runs"] = RUNS
print(json.dumps(result, indent=1))
