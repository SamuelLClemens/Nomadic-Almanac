"""No dead ends (NA-T2) in real Chrome: find a country, read it, close it, find another. ASCII-only source.

usage: python3 -I scripts/smoke/no_dead_ends.py [375] [1440] [--shots DIR]     (default: both widths)
1440 is driven by the keyboard alone, 375 by touch alone. After every step the focused element must be a visible
control, never the empty page. Also checked: a misspelt search, the Back button (it closes the newest panel and
leaves the map where it was), the close button of every sheet, the landmarks, the month strip, the messages.
Serves the repository itself on 127.0.0.1. The visit-count hosts are blocked, so a run never counts a visit.
Back is sent through the history list, so Chrome's own "skip an entry made without a click" rule is not covered.
"""
import functools
import http.server
import sys
import threading
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from cdp import shot, start_chrome, stop_chrome  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
args = sys.argv[1:]
SHOTS = None
if "--shots" in args:
    at = args.index("--shots")
    SHOTS = Path(args[at + 1])
    SHOTS.mkdir(parents=True, exist_ok=True)
    del args[at:at + 2]
failures = []


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


KEYS = {"Tab": 9, "Enter": 13, "Escape": 27, "ArrowDown": 40, "ArrowUp": 38}
# Helpers placed in the page: they only read.
PAGE = r"""
window.__shown = e => { if (!e || !e.isConnected) return false; const r = e.getBoundingClientRect(), c = getComputedStyle(e);
  return r.width > 0 && r.height > 0 && c.visibility !== 'hidden' && c.display !== 'none' && r.bottom > 0 && r.top < innerHeight; };
window.__name = e => !e || e === document.body ? 'BODY' : e.id || (e.getAttribute && (e.getAttribute('data-nav') || e.getAttribute('aria-label'))) || e.tagName;
window.__focus = () => ({ name: __name(document.activeElement), ok: document.activeElement !== document.body && __shown(document.activeElement) });
window.__open = () => ['na-search-overlay','na-layers-sheet','na-prefs-sheet','na-more-sheet','tt','compare-panel','trip-panel','best-for-x-panel','na-help-overlay','na-tour-overlay']
  .filter(id => { const e = document.getElementById(id); if (!e || e.hidden) return false;
    if (id === 'compare-panel' || id === 'trip-panel') return e.classList.contains('open'); return getComputedStyle(e).display !== 'none'; });
window.__centre = () => { const c = map.getCenter(); return [c.lat, c.lng, map.getZoom()]; };
window.__spot = s => { const e = typeof s === 'string' ? document.querySelector(s) : s; if (!e) return null; const r = e.getBoundingClientRect();
  return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height, shown: __shown(e) }; };
"""


class Page:
    def __init__(self, width):
        self.width, self.height = width, 812 if width < 768 else 900
        self.chrome, self.profile, self.own, self.cdp = start_chrome(
            extra=["--host-resolver-rules=MAP *.goatcounter.com ~NOTFOUND , MAP gc.zgo.at ~NOTFOUND"])
        c = self.cdp
        for domain in ("Page", "Runtime"):
            c.call(domain + ".enable")
        c.call("Emulation.setFocusEmulationEnabled", enabled=True)
        c.call("Emulation.setDeviceMetricsOverride", width=width, height=self.height, deviceScaleFactor=1,
               mobile=width < 768)
        if width < 768:
            c.call("Emulation.setTouchEmulationEnabled", enabled=True, maxTouchPoints=5)
        c.call("Page.addScriptToEvaluateOnNewDocument", source=PAGE)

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
        ready = self.until("document.readyState === 'complete' && typeof map === 'object' && !!map "
                           "&& document.querySelectorAll('[data-i18n^=\"layer.\"]').length > 20", 90)
        self.wait(2500)
        return ready

    def key(self, name, modifiers=0):
        code = KEYS[name]
        extra = {"text": "\r"} if name == "Enter" else {}
        self.cdp.call("Input.dispatchKeyEvent", type="keyDown" if extra else "rawKeyDown", key=name, code=name,
                      windowsVirtualKeyCode=code, modifiers=modifiers, **extra)
        self.cdp.call("Input.dispatchKeyEvent", type="keyUp", key=name, code=name, windowsVirtualKeyCode=code,
                      modifiers=modifiers)
        self.wait(120)

    def type(self, text):
        self.cdp.call("Input.insertText", text=text)
        self.wait(600)

    def tap(self, selector):
        spot = self.js(f"__spot({selector!r})")
        if not spot or not spot["shown"]:
            return False
        point = [{"x": spot["x"], "y": spot["y"]}]
        self.cdp.call("Input.dispatchTouchEvent", type="touchStart", touchPoints=point)
        self.cdp.call("Input.dispatchTouchEvent", type="touchEnd", touchPoints=[])
        self.wait(450)
        return True

    def back(self):
        h = self.cdp.call("Page.getNavigationHistory")
        at = h["currentIndex"]
        if at > 0:
            self.cdp.call("Page.navigateToHistoryEntry", entryId=h["entries"][at - 1]["id"])
        time.sleep(0.7)
        return at

    def depth(self):
        return self.cdp.call("Page.getNavigationHistory")["currentIndex"]

    def here(self):
        return self.js("location.port") == str(server.server_address[1])

    def picture(self, name):
        if SHOTS:
            shot(self.cdp, SHOTS / f"{self.width}-{name}.png", self.width, self.height)

    def check(self, name, ok, detail=""):
        print(("PASS " if ok is True else "FAIL ") + f"{self.width} {name} | {detail}", flush=True)
        if ok is not True:
            failures.append(f"{self.width} {name}")

    def focus(self, step):
        f = self.js("__focus()") or {}
        self.check("focus is on a visible control: " + step, f.get("ok"), f.get("name"))
        return f.get("name")

    def opened(self):
        return self.js("__open()")


GAP = "(() => { const n = document.getElementById('na-search-note').getBoundingClientRect(), o = document.querySelector('#na-search-results [role=option]').getBoundingClientRect(); return Math.round(o.top - n.bottom) })()"
RESULTS = "[...document.querySelectorAll('#na-search-results [role=option]')].map(e => e.textContent)"


def settle(p):
    """Wait for a map flight to end, so a centre read before Back is a resting one."""
    last = None
    for _ in range(30):
        now = p.js("__centre()")
        if now == last:
            return now
        last = now
        p.wait(300)
    return last


def same_place(a, b):
    return bool(a and b) and abs(a[0] - b[0]) < 0.05 and abs(a[1] - b[1]) < 0.05 and a[2] == b[2]


def landmarks(p):
    s = p.js("""(() => { const navs = [...document.querySelectorAll('nav')].map(n => n.getAttribute('aria-label'));
      return { h1: document.querySelectorAll('h1').length, main: document.querySelectorAll('main').length, navs,
        twins: navs.length - new Set(navs).size, mapIn: !!document.querySelector('main #map') }; })()""")
    p.check("one h1, one main that holds the map, every nav with its own name",
            s["h1"] == 1 and s["main"] == 1 and s["twins"] == 0 and s["mapIn"], s)


def misspelt(p, choose):
    """The search box is open and focused. Type a misspelt name and pick the offer."""
    p.type("Portugl")
    got = p.js(RESULTS) or []
    said = p.js("(document.getElementById('na-search-note') || {}).textContent") or ""
    p.check("Portugl offers Portugal first", bool(got) and "Portugal" in got[0], f"{got[:3]} {said!r}")
    p.picture("search-portugl")
    if got:
        gap = p.js(GAP)
        p.check("the answer stands right under the message", 0 <= gap <= 40, gap)
    if got:
        choose()
    p.check("Portugal opens", p.until("__open().includes('tt') && /Portugal/.test(document.getElementById('tt').textContent)", 6),
            p.opened())
    p.wait(300)
    p.focus("Portugal is open")


def keyboard():
    p = Page(1440)
    try:
        p.check("page is ready", p.load())
        landmarks(p)
        p.key("Escape")      # the welcome card
        p.wait(600)
        p.check("the welcome card hands the focus to the map", p.js("document.activeElement.id") == "map", p.js("document.activeElement.id"))
        p.load()             # a second visit: no card, nothing focused yet
        before = p.js("__centre()")
        p.key("Tab")
        first = p.js("(document.activeElement.textContent || '').trim()")
        p.picture("skip-link")
        p.check("the first Tab stop is a skip link", "skip" in (first or "").lower(), first)
        p.key("Enter")
        p.wait()
        s = p.js("({ in: !!(document.activeElement.closest && document.activeElement.closest('main')), hash: location.hash.slice(0, 20) })")
        p.check("the skip link moves into main and keeps the address", s["in"] and s["hash"].startswith("#month"), s)
        p.check("the skip link leaves the map where it was", same_place(before, p.js("__centre()")), before)
        for _ in range(60):
            if p.js("__name(document.activeElement)") == "na-search-btn":
                break
            p.key("Tab", 8)  # Shift+Tab, back up to the header
        p.check("Tab reaches the search button", p.js("__name(document.activeElement)") == "na-search-btn", p.js("__name(document.activeElement)"))
        base = p.depth()
        p.key("Enter")
        p.wait()
        p.check("search opens with the cursor in the box", p.js("document.activeElement.id") == "na-search-input", p.opened())
        misspelt(p, lambda: (p.key("ArrowDown"), p.key("Enter")))
        settle(p)
        p.key("Escape")
        p.wait()
        p.check("Escape closes the country", p.opened() == [], p.opened())
        name = p.focus("Portugal was closed with Escape")
        p.check("focus is back on the search button", name == "na-search-btn", name)
        p.wait(400)
        p.check("no left-over history entry", p.depth() == base, f"{p.depth()} of {base}")
        p.key("Enter")
        p.wait()
        s = p.js("({ v: document.getElementById('na-search-input').value, n: document.querySelectorAll('#na-search-results [role=option]').length, open: __open() })")
        p.check("search opens empty the second time", s["open"] == ["na-search-overlay"] and s["v"] == "" and s["n"] == 0, s)
        p.js("document.getElementById('na-search-input').select(), 0")
        p.type("Kenya")
        p.key("Enter")
        p.check("Kenya opens", p.until("__open().includes('tt') && /Kenya/.test(document.getElementById('tt').textContent)", 6), p.opened())
        place = settle(p)
        p.back()
        p.check("Back from Kenya stays on the site", p.here(), p.js("location.href"))
        if not p.here():
            return
        after = p.js("__centre()")
        p.check("Back closes Kenya and the map does not move", p.opened() == [] and same_place(place, after), f"{place} {after}")
        p.check("the address names the place on screen", p.js("new URLSearchParams(location.hash.slice(1)).get('zoom')") == str(place[2]), p.js("location.hash"))
        p.focus("Back closed Kenya")
        p.js("document.getElementById('na-search-btn').focus(), 0")
        p.key("Enter")
        p.wait()
        p.js("document.getElementById('na-search-input').select(), 0")
        p.type("qzxwvkj")
        s = p.js("({ text: document.getElementById('na-search-panel').innerText, n: document.querySelectorAll('#na-search-results [role=option]').length })")
        p.check("a name nothing is close to gets plain words", s["n"] == 0 and "qzxwvkj" in s["text"] and "Incognita" not in s["text"], s["text"][-90:])
        for typed, want in (("Niger", "Niger"), ("usa", "United States"), ("Cote d'Ivoire", "Ivory Coast"), ("Germny", "Germany")):
            p.js("document.getElementById('na-search-input').select(), 0")
            p.type(typed)
            got = p.js(RESULTS) or [""]
            p.check(f"{typed} puts {want} first", got[0].replace("country", "").strip().startswith(want), got[:2])
        p.key("Escape")
        p.wait()
        p.focus("search was closed with Escape")
        p.js("document.getElementById('trip-panel').classList.add('open'), document.getElementById('na-search-btn').focus(), 0")
        p.key("Enter")
        p.wait()
        p.type("Kenya")
        p.key("Enter")
        p.until("__open().includes('tt')", 6)
        settle(p)
        p.key("Escape")
        p.wait()
        name = p.focus("a country was closed beside the open trip planner")
        p.check("the trip planner stays and the opener gets the focus", p.opened() == ["trip-panel"] and name == "na-search-btn", f"{p.opened()} {name}")
    finally:
        p.close()


def touch():
    p = Page(375)
    try:
        p.check("page is ready", p.load())
        p.key("Escape")
        p.wait(600)
        landmarks(p)
        p.js("setMonth(11), 0")
        p.wait(500)
        s = p.js("""(() => { const b = document.querySelector('.mb.on').getBoundingClientRect(), m = document.getElementById('months').getBoundingClientRect();
          return { left: Math.round(b.left), right: Math.round(b.right), strip: [Math.round(m.left), Math.round(m.right)] }; })()""")
        p.check("the chosen month is in view", s["left"] >= s["strip"][0] and s["right"] <= s["strip"][1], s)
        p.picture("month")
        base = p.depth()
        for opener, sheet, panel in (("#na-bottom-nav [data-nav=more]", "na-more-sheet", "#na-more-panel"),
                                     ("#na-layers-toggle", "na-layers-sheet", "#na-sheet-panel"),
                                     ("#na-bottom-nav [data-nav=preferences]", "na-prefs-sheet", "#na-prefs-panel"),
                                     ("#na-search-btn", "na-search-overlay", "#na-search-panel")):
            p.tap(opener)
            p.check(f"{sheet} opens", p.opened() == [sheet], p.opened())
            p.picture(sheet)
            spot = p.js(f"__spot({panel + ' .na-sheet-close'!r})")
            big = bool(spot) and spot["shown"] and spot["w"] >= 44 and spot["h"] >= 44
            p.check(f"{sheet} has a visible close button of 44 px", big, spot)
            if not (big and p.tap(panel + " .na-sheet-close")):
                p.key("Escape")
            p.check(f"{sheet} closes", p.opened() == [], p.opened())
            same = p.js(f"document.activeElement === document.querySelector({opener!r})")
            p.check(f"{sheet} gives focus back to its opener", same, p.js("__name(document.activeElement)"))
        p.wait(400)
        p.check("no left-over history entry", p.depth() == base, f"{p.depth()} of {base}")

        p.tap("#na-search-btn")
        misspelt(p, lambda: p.tap("#na-search-results [role=option]"))
        p.picture("portugal")
        settle(p)
        p.tap("#tt-close")
        p.check("the close button closes the country", p.opened() == [], p.opened())
        p.focus("Portugal was closed by touch")
        p.tap("#na-search-btn")
        p.check("search opens empty the second time", p.js("document.getElementById('na-search-input').value") == "", p.js("document.getElementById('na-search-input').value"))
        p.js("document.getElementById('na-search-input').select(), 0")
        p.type("Kenya")
        p.tap("#na-search-results [role=option]")
        p.check("Kenya opens", p.until("__open().includes('tt')", 6), p.opened())
        place = settle(p)
        # A second panel over the first: Back takes the newest, then the one below it.
        p.js("document.querySelector('#tt .tt-pin-btn').click(), 0")
        p.wait()
        two = p.opened()
        p.picture("kenya-compare")
        p.back()
        one = p.opened() if p.here() else "left the site"
        p.check("Back closes the newest panel first", sorted(two) == ["compare-panel", "tt"] and one == ["tt"], f"{two} then {one}")
        if not p.here():
            return
        p.back()
        p.check("the next Back closes the country and stays", p.here() and p.opened() == [], p.js("location.href"))
        if not p.here():
            return
        p.check("the map does not move on Back", same_place(place, p.js("__centre()")), f"{place} {p.js('__centre()')}")
        p.focus("Back closed Kenya")
        p.wait(400)
        p.check("no left-over history entry after Back", p.depth() == base, f"{p.depth()} of {base}")

        p.js("closeComparePanel(), pinnedCountries = [], openComparePanel(), 0")
        text = p.js("document.getElementById('compare-panel').innerText")
        label = p.js("_t('act.compare')")
        p.check("the compare text names the real button", label in text.split("Compare Countries", 1)[-1] and "pin" not in text.lower(), text[-150:])
        p.js("closeComparePanel(), 0")
        p.wait()

        p.js("(document.getElementById('na-theme-btn').click(), 0)")   # NA-DESIGN2: no theme button on a phone header
        s = p.js("""(() => { const t = document.querySelector('#na-toast-container .na-toast, #_toast'); if (!t) return null; const r = t.getBoundingClientRect();
          return { text: t.textContent, left: Math.round(r.left), right: Math.round(r.right), cut: t.scrollWidth > t.clientWidth + 1 }; })()""")
        p.check("the theme message fits the screen", bool(s) and s["left"] >= 0 and s["right"] <= 375 and not s["cut"], s)
        p.picture("theme-message")

        # A shared link that opens a country: the first touch arms Back.
        p.check("a shared country link is ready", p.load("#month=5&country=KE&panel=open"))
        p.check("the link opens Kenya", p.until("__open().includes('tt')", 8), p.opened())
        settle(p)
        p.tap("#tt-name")
        p.back()
        p.check("Back from a shared link closes the country and stays", p.here() and p.opened() == [], p.js("location.href"))
        if p.here():
            p.focus("Back closed a shared country")
            p.check("the month of the link is kept", p.js("activeMonth") == 5, p.js("activeMonth"))
            p.back()
            p.check("the next Back leaves the site", not p.here(), p.js("location.href"))
    finally:
        p.close()


server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Handler, directory=str(ROOT)))
server.handle_error = lambda *a: None  # Chrome closes open downloads on exit: not a fault
threading.Thread(target=server.serve_forever, daemon=True).start()
for w in [int(a) for a in args] or [375, 1440]:
    touch() if w < 768 else keyboard()
server.shutdown()
print(f"{len(failures)} failed" + (": " + "; ".join(failures) if failures else ""))
sys.exit(1 if failures else 0)
