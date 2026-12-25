"""The open country panel keeps what the reader did, in real Chrome. ASCII-only source.

usage: python3 -I scripts/smoke/dossier_keeps.py [375] [1440] [--shots DIR] [--root DIR]     (default: 375 and 1440)
--root serves another copy of the site, to show that a check fails on an older release.
A typed, unsaved journal note survives every way of closing and redrawing the panel; a new month reaches the panel
header and temperature; a unit switch keeps Country Intelligence, closed sections, the safety tab, scroll and map.
"""
import functools
import http.server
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
failures = []


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


class Page:
    def __init__(self, width):
        self.width, self.height = width, 812 if width < 768 else 900
        self.chrome, self.profile, self.own, self.cdp = start_chrome(
            extra=["--host-resolver-rules=MAP *.goatcounter.com ~NOTFOUND , MAP gc.zgo.at ~NOTFOUND"])
        for domain in ("Page", "Runtime"):
            self.cdp.call(domain + ".enable")
        self.cdp.call("Emulation.setFocusEmulationEnabled", enabled=True)
        self.cdp.call("Emulation.setDeviceMetricsOverride", width=width, height=self.height, deviceScaleFactor=1, mobile=width < 768)
        self.cdp.call("Page.addScriptToEvaluateOnNewDocument", source="window.__errors = []; addEventListener('error', e => __errors.push(e.message));")

    def close(self):
        stop_chrome(self.chrome, self.profile, self.own)

    def js(self, expression):
        return self.cdp.value(expression)

    def do(self, statement, wait=400):
        self.js(f"(() => {{ {statement} }})(), 0")
        self.cdp.sleep(wait)

    def until(self, expression, seconds=40):
        end = time.time() + seconds
        while time.time() < end:
            if self.js(expression) is True:
                return True
            self.cdp.sleep(100)
        return False

    def load(self, tail=""):
        self.cdp.call("Page.navigate", url="about:blank")
        self.cdp.call("Page.navigate", url=f"http://127.0.0.1:{server.server_address[1]}/{tail}")
        ready = self.until("document.readyState === 'complete' && typeof map === 'object' && !!map && !!_geoData "
                           "&& document.querySelectorAll('[data-i18n^=\"layer.\"]').length > 20", 90)
        self.cdp.sleep(1200)
        self.do("const b = document.getElementById('na-hint-dismiss'); if (b && b.offsetParent) b.click();", 100)
        return ready

    def open(self, iso="JP"):
        self.do(f"na_openCountryDossier('{iso}', true);", 100)
        self.until("typeof COUNTRY_INTEL !== 'undefined' && naSafState === 'ready' && naHistState === 'ready' "
                   "&& getComputedStyle(document.getElementById('tt')).display !== 'none'")
        self.cdp.sleep(900)

    def press(self, selector, wait=600):
        """A real click or tap on the element, after scrolling it into view. False when it is missing or covered."""
        at = self.js(f"""(() => {{ const e = document.querySelector('{selector}'); if (!e) return null; e.scrollIntoView({{ block: 'center' }});
          const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, t = document.elementFromPoint(x, y);
          return r.width && t && (e === t || e.contains(t)) ? [x, y] : null; }})()""")
        if not at:
            return False
        for kind in ("mouseMoved", "mousePressed", "mouseReleased"):
            self.cdp.call("Input.dispatchMouseEvent", type=kind, x=at[0], y=at[1], button="none" if kind == "mouseMoved" else "left", clickCount=0 if kind == "mouseMoved" else 1)
        self.cdp.sleep(wait)
        return True

    def type(self, text):
        self.cdp.call("Input.insertText", text=text)
        self.cdp.sleep(200)

    def picture(self, name):
        if SHOTS:
            self.cdp.sleep(300)
            shot(self.cdp, SHOTS / f"{self.width}-{name}.png", self.width, self.height)

    def check(self, name, ok, detail=""):
        print(("PASS " if ok is True else "FAIL ") + f"{self.width} {name} | {str(detail)[:300]}", flush=True)
        if ok is not True:
            failures.append(f"{self.width} {name}")


NOTE = "window.__note = () => { const t = document.getElementById('jta-JP'); return t ? [t.value, t.getClientRects().length > 0, t.value !== t.defaultValue] : null; }, 0"


def journal(p):
    words = "ramen at the station"
    p.open()
    p.check("the note button can be pressed", p.press("#jbtn-JP"))
    p.type(words)
    kept = [words, True, True]
    ways = (("the close button", lambda: p.press("#tt-close")),
            ("Escape", lambda: p.do("document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));")),
            ("Back", lambda: p.do("history.back();", 900)),
            ("another country", lambda: p.open("TH")),
            ("a page reload", lambda: (p.load("#month=5"), p.js(NOTE))))
    for name, leave in ways:
        leave()
        p.open()
        got = p.js("__note()")
        p.check(f"the typed note survives {name}, shown and counted as unsaved", got == kept, got)
    p.do("document.getElementById('jta-JP').scrollIntoView({ block: 'center' });", 200)
    p.picture("note-kept")
    p.press("#tt .na-unit-master")
    p.check("the typed note survives a unit switch", p.js("__note()") == kept, p.js("__note()"))
    p.do("setMonth(2);")
    p.check("the typed note survives a month change", p.js("__note()") == kept, p.js("__note()"))
    p.press("#tt [data-na-act=\"journalSave\"]")
    p.open("TH")
    p.open()
    got = p.js("[__note(), _getNote('JP'), sessionStorage.getItem('na_jdraft_JP')]")
    p.check("Save stores the note and ends the draft", got == [[words, False, False], words, None], got)
    p.press("#jbtn-JP")
    p.do("const t = document.getElementById('jta-JP'); t.select(); document.execCommand('delete');")
    p.press("#tt-close")
    p.open()
    got = p.js("__note()")
    p.check("a note cleared but not saved stays cleared in the draft", got == ["", True, True], got)
    p.press("#tt [data-na-act=\"journalCancel\"]")
    p.open("TH")
    p.open()
    got = p.js("[__note(), sessionStorage.getItem('na_jdraft_JP')]")
    p.check("Cancel goes back to the saved note", got == [[words, False, False], None], got)


HEAD = "[document.getElementById('tt-period').textContent, (document.querySelector('#tt .tt-temp-val') || {}).textContent || null]"


def month(p):
    p.load("#month=1&layer=weather")   # the temperature card shows with the weather layer
    p.open()
    before = p.js(HEAD)
    p.check("the month wheel is there", p.js("!!document.querySelector('#tt .na-cw-seg[data-na-arg=\"6\"]')"))
    wheel = '#tt .na-cw-seg[data-na-arg="6"]'
    p.do(f"document.querySelector('{wheel}').scrollIntoView({{ block: 'center' }});", 200)
    # Text above the wheel changes with the month, so the wheel itself is measured on screen, not the scroll number.
    spot = "Math.round(document.querySelector('#tt .na-cw-seg[data-na-arg=\\\"6\\\"]').ownerSVGElement.getBoundingClientRect().top)"
    top = p.js(spot)
    p.check("the wheel can be pressed", p.press(wheel, 700))
    after = p.js(HEAD)
    p.picture("month")
    p.check("a month on the wheel reaches the header and the temperature", after[0] == "JULY" and before[1] is not None and after[1] != before[1], [before, after])
    got = p.js(f"[{spot}, document.activeElement.getAttribute('data-na-act'), document.activeElement.getAttribute('data-na-arg')]")
    p.check("the wheel keeps its place and focus", abs(got[0] - top) <= 2 and got[1:] == ["climateMonth", "6"], [top, got])
    p.do("document.getElementById('btn-year').click();", 700)
    p.check("All year reaches the header", p.js(HEAD)[0] == "ANNUAL AVERAGE", p.js(HEAD))


VIEW = """(() => { const t = document.getElementById('tt'), r = t.getBoundingClientRect(), c = map.getCenter();
  return { label: t.querySelector('.na-unit-master').textContent, intel: t.querySelector('.intel-container').textContent.trim(),
    closed: !t.querySelector('details[data-na-sec="doss.language"]').open, tab: t.querySelector('[id^="na-saf-"]').getAttribute('data-tab'),
    scroll: t.scrollTop, at: [Math.round(r.x), Math.round(r.y)], map: [c.lat.toFixed(3), c.lng.toFixed(3)] }; })()"""


def redraw(p):
    """What a redraw must keep when a whole section appears above the reader (June has no holidays, May has)."""
    p.load("#month=5")
    p.open()
    p.press("#jbtn-JP")
    p.type("one\ntwo\nthree\nfour\nfive\nsix\nseven\neight")
    p.do("const t = document.getElementById('jta-JP'); t.style.height = '150px'; t.scrollTop = 40; "
         "document.querySelector('#tt .na-ph-more').open = true; t.scrollIntoView({ block: 'center' }); t.scrollTop = 40;", 300)
    box = "(t => [Math.round(t.getBoundingClientRect().top), t.offsetHeight, Math.round(t.scrollTop), document.activeElement === t])(document.getElementById('jta-JP'))"
    before = p.js(box)
    p.do("setMonth(4);", 900)
    after = p.js(box)
    p.check("the note box stays where it was, its size, inner scroll and focus too",
            abs(after[0] - before[0]) <= 2 and abs(after[1] - before[1]) <= 2 and after[2:] == before[2:], [before, after])
    p.check("More phrases stays open", p.js("document.querySelector('#tt .na-ph-more').open"))
    p.do("window.__f = document.querySelector('#tt details[data-na-sec] a[href], #tt input[type=range], #tt select'); __f.scrollIntoView({ block: 'center' }); __f.focus({ preventScroll: true });", 200)
    held = "[document.activeElement.tagName, document.activeElement.id, document.activeElement.getAttribute('href'), Math.round(document.activeElement.getBoundingClientRect().top)]"
    before = p.js(held)
    p.do("setMonth(5);", 900)
    after = p.js(held)
    p.check("focus on a link or control survives a redraw, in place", after[:3] == before[:3] and abs(after[3] - before[3]) <= 2, [before, after])
    if p.width >= 1440:
        p.cdp.call("Emulation.setDeviceMetricsOverride", width=800, height=p.height, deviceScaleFactor=1, mobile=False)
        p.cdp.sleep(700)
        p.do("document.querySelector('#tt .na-unit-master').click();", 900)
        at = p.js("(r => [Math.round(r.left), Math.round(r.right), innerWidth])(document.getElementById('tt').getBoundingClientRect())")
        p.check("after the window narrows, a redraw keeps the panel on screen", at[0] >= 0 and at[1] <= at[2], at)
        p.cdp.call("Emulation.setDeviceMetricsOverride", width=p.width, height=p.height, deviceScaleFactor=1, mobile=False)


def untouched(p):
    """A note box opened with nothing typed yet, and a section that the new month takes away."""
    p.load("#month=5")
    p.open("TH")
    p.do("sessionStorage.removeItem('na_jdraft_JP');")
    p.open()
    p.press("#jbtn-JP")
    p.do("document.activeElement.blur(); document.getElementById('jta-JP').scrollIntoView({ block: 'center' });", 200)
    box = "(t => [t.getClientRects().length > 0, Math.round(t.getBoundingClientRect().top)])(document.getElementById('jta-JP'))"
    before = p.js(box)
    p.do("setMonth(6);", 900)
    after = p.js(box)
    p.check("an open, still empty note box stays open and in place", after[0] and before[0] and abs(after[1] - before[1]) <= 2, [before, after])
    keys = "[...document.querySelectorAll('#tt details[data-na-sec]')].map(d => d.getAttribute('data-na-sec'))"
    p.do("setMonth(5);", 900)
    june = p.js(keys)
    p.do("setMonth(11);", 900)
    december = p.js(keys)
    gone = [k for k in december if k not in june]
    p.check("December has a section that June has not", len(gone) > 0, gone)
    if not gone:
        return
    later = december[december.index(gone[0]) + 1]
    place = f"Math.round(document.querySelector('#tt details[data-na-sec=\"{later}\"]').getBoundingClientRect().top - document.getElementById('tt').getBoundingClientRect().top)"
    p.do(f"const t = document.getElementById('tt'), d = t.querySelector('details[data-na-sec=\"{gone[0]}\"]'); "
         "if (document.activeElement) document.activeElement.blur(); t.scrollTop += d.getBoundingClientRect().bottom - t.getBoundingClientRect().top - 25;", 200)
    before = p.js(place)
    p.do("setMonth(5);", 900)
    p.check("the reader keeps their place when the section above goes away", abs(p.js(place) - before) <= 2, [gone, later, before, p.js(place)])
    p.do(f"const t = document.getElementById('tt'); t.scrollTop += document.querySelector('#tt details[data-na-sec=\\'{later}\\']').getBoundingClientRect().top - t.getBoundingClientRect().top - 25;", 200)
    before = p.js(place)
    p.do("setMonth(11);", 900)
    p.check("the reader keeps their place when a section appears above", abs(p.js(place) - before) <= 2, [gone, later, before, p.js(place)])
    p.do(f"const t = document.getElementById('tt'); t.scrollTop += document.querySelector('#tt details[data-na-sec=\\'{gone[0]}\\']').getBoundingClientRect().top - t.getBoundingClientRect().top - 25;", 200)
    before = p.js(place)
    p.do("setMonth(5);", 900)
    p.check("when the heading in view goes away, the next section stays put", abs(p.js(place) - before) <= 2, [gone, later, before, p.js(place)])
    p.do("setMonth(11);", 900)
    p.do("const b = document.querySelector('#tt .na-cost-tier[data-na-tier=mid]'); b.scrollIntoView({ block: 'center' }); b.focus({ preventScroll: true });", 200)
    p.do("setMonth(5);", 900)
    p.check("focus stays on the chosen cost button, not the first one", p.js("document.activeElement.getAttribute('data-na-tier')") == "mid", p.js("document.activeElement.textContent"))


def units(p):
    p.load("#month=5")
    p.open()
    p.do("document.querySelector('#tt [data-na-act=\"safetyTab\"][data-na-arg=\"cr\"]').click(); document.querySelector('#tt details[data-na-sec=\"doss.language\"]').open = false;")
    p.do("document.getElementById('tt').scrollTop = 120;", 200)
    before = p.js(VIEW)
    # The unit button sits in the header, which has scrolled out of view: press() brings it back, so the
    # scroll compared below is the one right before the press.
    p.do("document.querySelector('#tt .na-unit-master').scrollIntoView({ block: 'center' });", 200)
    before["scroll"] = p.js("document.getElementById('tt').scrollTop")
    p.check("the unit button can be pressed", p.press("#tt .na-unit-master", 900))
    after = p.js(VIEW)
    p.picture("units")
    p.check("the unit switch switches", after["label"] != before["label"], [before["label"], after["label"]])
    p.check("Country Intelligence stays", len(after["intel"]) > 40 and after["intel"] == before["intel"], after["intel"][:60])
    p.check("a closed section stays closed", before["closed"] and after["closed"])
    p.check("the safety tab stays", after["tab"] == "cr", after["tab"])
    p.check("the panel keeps its scroll", abs(after["scroll"] - before["scroll"]) <= 2, [before["scroll"], after["scroll"]])
    p.check("the panel and the map stay where they were", after["at"] == before["at"] and after["map"] == before["map"], [before["at"], after["at"], before["map"], after["map"]])
    edge = p.js("(t => [Math.round(t.getBoundingClientRect().bottom), t._naFloor || innerHeight])(document.getElementById('tt'))")
    p.check("the redrawn panel ends above the bottom bar", edge[0] <= edge[1] + 1, edge)


server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Handler, directory=str(ROOT)))
server.handle_error = lambda *a: None  # Chrome closes open downloads on exit: not a fault
threading.Thread(target=server.serve_forever, daemon=True).start()
widths = [int(a) for a in args] or [375, 1440]
for w in widths:
    page = Page(w)
    try:
        page.check("the page is ready", page.load("#month=5"))
        page.js(NOTE)
        for part in (journal, month, redraw, untouched, units):
            try:
                part(page)
            except Exception as error:   # an older release: report it and go on to the next part
                page.check(f"{part.__name__} ran to the end", False, error)
        page.check("no script error", page.js("__errors") == [], page.js("__errors"))
    finally:
        page.close()
server.shutdown()
print(f"{len(failures)} failed" + (": " + "; ".join(failures) if failures else ""))
sys.exit(1 if failures else 0)
