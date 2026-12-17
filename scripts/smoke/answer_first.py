"""The traveller's answer first (NA-E3) in real Chrome. ASCII-only source.

usage: python3 -I scripts/smoke/answer_first.py [375] [1440] [--shots DIR] [--root DIR]     (default: both widths)
--root serves another copy of the site, to show that a check fails on an older release.
One sweep builds the panel of every country (with and without layers and passport, all four safety tabs) and looks for
empty rows, doubled facts and jumps that lead nowhere. Then hard cases are opened on the screen: the five lines are
inside the panel and the window without scrolling, each one opens its section, and the passport question works there.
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


PAGE = r"""
window.__errors = []; addEventListener('error', e => __errors.push(e.message));
window.__box = e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); };
window.__in = e => { const r = e.getBoundingClientRect(), t = document.getElementById('tt').getBoundingClientRect();
  return r.width > 0 && r.height > 0 && r.top >= Math.max(0, t.top) - 1 && r.bottom <= Math.min(innerHeight, t.bottom) + 1 && r.left >= t.left - 1 && r.right <= t.right + 1; };
window.__free = e => { const r = e.getBoundingClientRect(), h = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !!h && e.contains(h); };
window.__open = () => { const t = document.getElementById('tt'); return !!t && getComputedStyle(t).display !== 'none' && t.getBoundingClientRect().height > 100; };
window.__sweep = () => {
  const bad = { empty: [], doubled: [], jumps: [], missing: [], lines: [], safety: [] }, EMPTY = /[Dd]ata not available|[Nn]o data|No cost data|No heights recorded|undefined|\bnull\b|\bNaN\b/;
  const keep = [selectedNationality, new Set(activeLayers)];
  const isos = Object.keys(COUNTRY_FACTS);
  let built = 0;
  [[null, []], ['DE', []], ['IN', ['visa', 'cost', 'safety', 'tapwater', 'malaria', 'healthcare', 'english', 'internet', 'tipping']]].forEach(mode => {
    selectedNationality = mode[0]; activeLayers.clear(); mode[1].forEach(k => activeLayers.add(k));
    isos.forEach(iso => {
      const d = document.createElement('div'), at = iso + (mode[0] || ''); built++;
      d.innerHTML = buildCountryTooltip(iso) + ['cr', 'tg', 'cx'].map(t => '<div class="t">' + naSafInner(iso, t) + '</div>').join('');
      const leaves = Array.from(d.querySelectorAll('*')).filter(e => !e.children.length && !e.closest('svg, option')).map(e => e.textContent.trim()).filter(Boolean);
      leaves.filter(t => EMPTY.test(t) && t.length < 120).forEach(t => bad.empty.push(at + ': ' + t));
      const own = Array.from(d.querySelectorAll('details')).filter(e => e.dataset.naSec !== 'doss.layers').map(e => e.textContent).join('\n');
      const twice = (name, re) => { const n = (own.match(re) || []).length; if (n > 1) bad.doubled.push(at + ': ' + name + ' x' + n); };
      const plugs = (COUNTRY_FACTS[iso].plugs || []).join(' / ');
      if (plugs) twice('plug types', new RegExp('Type ' + plugs + '(?![A-Z/ ]*/)', 'g'));
      if (/Local currency:/.test(own)) bad.doubled.push(at + ': currency');
      if (d.querySelectorAll('.tw-badge').length + leaves.filter(t => /^tap water$/i.test(t)).length > (mode[1].length ? 2 : 1)) bad.doubled.push(at + ': tap water');
      const heads = Array.from(d.querySelectorAll('details:not([data-na-sec="doss.layers"]) *')).filter(e => !e.children.length && /^malaria\b.{0,35}$/i.test(e.textContent.trim()));
      if (heads.length > 1) bad.doubled.push(at + ': malaria');
      d.querySelectorAll('details').forEach(s => { if (s.querySelectorAll('.na-missing').length > 1) bad.missing.push(at + ': ' + s.dataset.naSec); });
      const rows = Array.from(d.querySelectorAll('.na-ans-row'));
      if (rows.length !== 5) bad.lines.push(at + ': ' + rows.length + ' lines');
      rows.forEach(r => { const s = d.querySelector('details[data-na-sec="' + r.dataset.naArg + '"] .na-dsec-b'); if (!s || !s.textContent.trim()) bad.jumps.push(at + ': ' + r.dataset.naArg); });
      rows.forEach(r => { const v = r.querySelector('.na-ans-v'); if ((v.dataset.naKey === 'safety') !== !v.textContent.trim()) bad.safety.push(at + ': ' + v.dataset.naKey + ' ' + v.textContent); });
    });
  });
  selectedNationality = keep[0]; activeLayers.clear(); keep[1].forEach(k => activeLayers.add(k));
  const cut = {}; Object.keys(bad).forEach(k => cut[k] = [bad[k].length, bad[k].slice(0, 4)]);
  return [built, isos.length, cut];
};
"""
LOADED = ("typeof COUNTRY_FACTS !== 'undefined' && typeof HEALTH_FACTS !== 'undefined' && typeof COUNTRY_EXTRA !== 'undefined' "
          "&& naFactsState === 'ready' && naConnState === 'ready' && naSafState === 'ready' && naHistState === 'ready'")
# country, language, passport, layers: long names, long words, right to left, no price record, no safety index.
CASES = [("PT", "en", None, ""), ("VC", "en", "IN", ""), ("BA", "de", "DE", ""), ("SA", "ar", "FR", ""), ("CD", "ru", "DE", "cost,safety"),
         ("HK", "en", None, ""), ("US", "fr", "BR", "malaria"), ("TD", "hi", None, "")]


class Page:
    def __init__(self, width):
        self.width, self.height = width, 812 if width < 768 else 900
        self.chrome, self.profile, self.own, self.cdp = start_chrome(
            extra=["--host-resolver-rules=MAP *.goatcounter.com ~NOTFOUND , MAP gc.zgo.at ~NOTFOUND"])
        for domain in ("Page", "Runtime"):
            self.cdp.call(domain + ".enable")
        self.cdp.call("Emulation.setFocusEmulationEnabled", enabled=True)
        self.cdp.call("Emulation.setDeviceMetricsOverride", width=width, height=self.height, deviceScaleFactor=1, mobile=width < 768)
        self.cdp.call("Page.addScriptToEvaluateOnNewDocument", source=PAGE)

    def close(self):
        stop_chrome(self.chrome, self.profile, self.own)

    def js(self, expression):
        return self.cdp.value(expression)

    def until(self, expression, seconds=20):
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
        self.js("(b => b && b.offsetParent && b.click())(document.getElementById('na-hint-dismiss')), 0")
        return ready

    def picture(self, name):
        if SHOTS:
            self.cdp.sleep(300)
            shot(self.cdp, SHOTS / f"{self.width}-{name}.png", self.width, self.height)

    def check(self, name, ok, detail=""):
        print(("PASS " if ok is True else "FAIL ") + f"{self.width} {name} | {str(detail)[:400]}", flush=True)
        if ok is not True:
            failures.append(f"{self.width} {name}")


def sweep(p):
    p.js("na_openCountryDossier('PT'), 0")
    p.check("every text file arrives", p.until(LOADED, 40))
    built, n, bad = p.js("__sweep()")
    print(f"     {built} panels of {n} countries")
    for key, name in (("empty", "no empty row"), ("doubled", "no fact told twice"), ("missing", "one sentence per section for what is missing"),
                      ("lines", "five lines on every country"), ("jumps", "every line has a section with content"),
                      ("safety", "the safety line is a jump only, the others say something")):
        p.check(name, bad[key][0] == 0, bad[key])


def lines(p, iso, lang, passport, layers):
    tag = f"{iso} {lang}"
    p.js(f"localStorage.setItem('na_lang', {lang!r}), 0")
    tail = "#month=5" + (f"&nat={passport}" if passport else "") + (f"&layer={layers}" if layers else "")
    p.load(tail)
    p.js(f"na_openCountryDossier({iso!r}), 0")
    up = p.until("__open() && " + LOADED, 20)
    p.cdp.sleep(900)
    got = p.js("Array.from(document.querySelectorAll('#tt .na-ans-row')).map(r => [__in(r), __free(r), r.innerText.replace(/\\s+/g, ' '), __box(r)])")
    p.picture(f"{iso}-{lang}")
    p.check(f"{tag}: five lines on the screen without scrolling", up and p.js("document.getElementById('tt').scrollTop") == 0 and len(got) == 5 and all(g[0] and g[1] for g in got),
            [g[2] for g in got] if len(got) == 5 and all(g[0] and g[1] for g in got) else [[g[0], g[1], g[2], g[3]] for g in got])
    if p.width < 768:
        p.check(f"{tag}: each line is at least 44 px high", len(got) == 5 and all(g[3][3] - g[3][1] >= 44 for g in got), [g[3][3] - g[3][1] for g in got])
    p.check(f"{tag}: the header texts and the corner buttons do not touch", p.js("""(() => { const texts = Array.from(document.querySelectorAll('#tt .tth h3, #tt .tth .ts, #tt .tth .tm')).flatMap(e => { const r = document.createRange(); r.selectNodeContents(e); return Array.from(r.getClientRects()); });
      return ['#tt-close', '#tt .na-unit-master'].every(q => { const b = document.querySelector(q).getBoundingClientRect(); return texts.every(t => t.right <= b.left || t.left >= b.right || t.bottom <= b.top || t.top >= b.bottom); }); })()"""))
    p.check(f"{tag}: the panel is not wider than its box", p.js("(t => t.scrollWidth <= t.clientWidth + 1)(document.getElementById('tt'))"))
    miss = []
    for i in range(len(got)):
        p.js(f"(r => {{ const d = document.querySelector('#tt details[data-na-sec=\"' + r.dataset.naArg + '\"]'); d.open = false; r.click(); }})(document.querySelectorAll('#tt .na-ans-row')[{i}]), 0")
        p.cdp.sleep(120)
        ok = p.js(f"(r => {{ const s = document.querySelector('#tt details[data-na-sec=\"' + r.dataset.naArg + '\"] summary'); return s.parentElement.open && __in(s) && document.activeElement === s && scrollY === 0; }})(document.querySelectorAll('#tt .na-ans-row')[{i}])")
        if ok is not True:
            miss.append(i)
    p.check(f"{tag}: each line opens its section, in view, with focus", len(got) == 5 and not miss, miss)


def passport(p):
    p.js("localStorage.setItem('na_lang', 'en'), 0")
    p.load("#month=5")
    p.js("na_openCountryDossier('TH'), 0")
    p.until("__open() && " + LOADED, 20)
    p.cdp.sleep(600)
    p.js("(r => r && r.click())(document.querySelectorAll('#tt .na-ans-row')[2]), 0")
    p.cdp.sleep(300)
    p.picture("passport-question")
    p.check("without a passport the section asks for it", p.js("(s => !!s && __in(s) && s.options.length === Object.keys(PASSPORT_NATIONALITIES).length + 1)(document.querySelector('#tt select[data-na-input=\"dosspass\"]'))"))
    top = p.js("document.getElementById('tt').scrollTop")
    p.js("(s => { if (!s) return; s.focus(); s.value = 'DE'; s.dispatchEvent(new Event('input', { bubbles: true })); s.dispatchEvent(new Event('change', { bubbles: true })); })(document.querySelector('#tt select[data-na-input=\"dosspass\"]')), 0")
    p.cdp.sleep(900)
    p.picture("passport-answer")
    said = p.js("(e => e ? e.textContent : '')(document.querySelector('#tt .na-ans-v[data-na-key=\"entry\"]'))")
    p.check("the choice answers the line and the section at once", p.js("selectedNationality") == "DE" and "Visa" in said and p.js("/German/.test(document.querySelector('#tt details[data-na-sec=\"doss.visa\"] .na-dsec-b').textContent)"), said)
    p.check("the panel stays where it was", abs(p.js("document.getElementById('tt').scrollTop") - top) < 60 and p.js("document.getElementById('tt').contains(document.activeElement)"), [top, p.js("document.getElementById('tt').scrollTop")])
    cost = "(e => e ? e.textContent : '')(document.querySelector('#tt .na-ans-v[data-na-key=\"cost\"]'))"
    before = p.js(cost)
    p.js("(b => b && b.click())(document.querySelector('#tt .na-cost-tier[data-na-tier=\"budget\"]')), 0")
    p.check("the cost line follows the price level", p.js(cost) != before and "Budget" in p.js(cost), [before, p.js(cost)])
    p.js("localStorage.removeItem('na_lang'), 0")


server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Handler, directory=str(ROOT)))
server.handle_error = lambda *a: None  # Chrome closes open downloads on exit: not a fault
threading.Thread(target=server.serve_forever, daemon=True).start()
widths = [int(a) for a in args] or [375, 1440]
for w in widths:
    page = Page(w)
    try:
        page.check("the page is ready", page.load("#month=5"))
        if w == widths[0]:
            sweep(page)
        for case in CASES:
            lines(page, *case)
        passport(page)
        page.check("no script error", page.js("__errors") == [], page.js("__errors"))
    finally:
        page.close()
server.shutdown()
print(f"{len(failures)} failed" + (": " + "; ".join(failures) if failures else ""))
sys.exit(1 if failures else 0)
