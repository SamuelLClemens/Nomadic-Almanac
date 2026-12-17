"""Draw 26 shown facts and ask of each: does the screen mark it ESTIMATED? Real Chrome. ASCII-only source.

usage: python3 -I scripts/smoke/fact_sample.py SEED
Same rule and same kinds of fact as docs/AUDIT-2026-12-17.md, section 6: a fact passes only if the screen marks
it ESTIMATED, or the repository records three named independent sources for it. This script tests the first half
only, so a fact with sources and no mark prints FAIL here and needs a look by hand. The mark must be visible and
must sit in the fact's own row, in its own part of the section, or in the header of its section or window.
The seed and the kinds are fixed before the draw. Exit code 1 when fewer than 90 percent pass.
"""
import functools
import http.server
import json
import random
import sys
import threading
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from cdp import start_chrome, stop_chrome  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
SEED = int(sys.argv[1])
# kind of fact, how many: 26 in all
KINDS = [("cost", 1), ("visa", 1), ("female", 1), ("scam", 1), ("climate", 1), ("tipping", 1), ("holiday", 1),
         ("health", 1), ("emergency", 1), ("plugs", 1), ("airquality", 1), ("malaria", 1), ("nightlife", 1),
         ("timezone", 1), ("event", 1), ("safetynote", 1), ("altitude", 1), ("capital", 1), ("population", 1),
         ("profile", 2), ("tapwater", 1), ("payments", 1), ("beach", 3)]

PAGE = r"""window.__S = (() => {
  const keys = o => Object.keys(o || {}).filter(k => /^[A-Z]{2}$/.test(k)).sort();
  const panel = (iso, layer) => { activeLayers.clear(); if (layer !== 'visa') selectedNationality = null; if (layer) activeLayers.add(layer); return buildCountryTooltip(iso); };
  const facts = f => keys(COUNTRY_FACTS).filter(k => f(COUNTRY_FACTS[k]));
  const rated = lay => keys(CD).filter(k => countryLayerRating(k, lay) != null && COUNTRY_FACTS[k]);
  // pool: what can be drawn; html: what the visitor sees; at: the element that prints the fact
  const row = re => el => [...el.querySelectorAll('.ttr, .tcr, .na-fact, .na-row, .na-emg-chip, div')].filter(e => re.test(e.textContent.trim())).pop();
  const lay = (id, re) => ({ pool: () => rated(id), html: k => panel(k, id), at: el => {
    const b = inSec('doss.layers')(el); return b && b.querySelector('.ttr'); } });
  const inSec = key => el => { const t = _t(key).toLowerCase();
    const d = [...el.querySelectorAll('.na-dsec')].find(x => x.querySelector('.na-dsec-t').textContent.toLowerCase() === t); return d && d.querySelector('.na-dsec-b'); };
  const within = (key, re) => el => { const b = inSec(key)(el); return b && row(re)(b); };
  return {
    cost: { pool: () => keys(CD_COST), html: k => panel(k), at: within('doss.cost', /\$/) },
    visa: { pool: () => keys(VISA_DATA), html: k => { selectedNationality = document.getElementById('passport-select').value = 'US'; return panel(k, 'visa'); }, at: inSec('doss.visa') },
    female: { pool: () => keys(CD_FEMALE_SAFETY), tab: 'tg', html: k => panel(k), at: within('doss.safety', /^Solo female travel/) },
    scam: { pool: () => keys(CD_SCAM), tab: 'tg', html: k => panel(k), at: within('doss.safety', /^Scam risk/) },
    climate: { pool: () => keys(CD_CLIMATE), html: k => panel(k), at: inSec('doss.climate') },
    tipping: { pool: () => keys(CD_TIPPING), html: k => panel(k, 'tipping'), at: inSec('doss.tipping') },
    holiday: { pool: () => keys(COUNTRY_HOLIDAYS), html: k => panel(k), at: inSec('doss.holidays') },
    health: { pool: () => keys(VACCINE_DATA.BY_COUNTRY), html: k => panel(k), at: within('doss.health', /^(No entry requirement|Required|Health notes|Entry)/) },
    emergency: { pool: () => facts(f => f.emerg), html: k => panel(k), at: el => el.querySelector('.na-emg-chip') },
    plugs: { pool: () => facts(f => f.plugs && f.plugs.length), html: k => panel(k), at: within('doss.glance', /Type [A-Z]/) },
    airquality: lay('airquality'), malaria: lay('malaria'), nightlife: lay('nightlife'), tapwater: lay('tapwater'),
    timezone: { pool: () => facts(() => true).filter(k => COUNTRY_TIMEZONES[k]), html: k => panel(k), at: inSec('doss.timezone') },
    event: { pool: () => SEASONAL_EVENTS.map((e, i) => i), html: i => { const e = SEASONAL_EVENTS[i];
      selectedMonths.clear(); selectedMonths.add(e.month); window.__ev = e.desc; return panel(e.country, 'weather'); },
      at: el => [...el.querySelectorAll('.ttdesc')].find(d => d.textContent === window.__ev) },
    safetynote: { pool: () => keys(SAFETY_NOTES), tab: 'cx', html: k => panel(k), at: within('doss.safety', /^Local context/) },
    altitude: { pool: () => keys(ALTITUDE_DATA), html: k => panel(k), at: el => el.querySelector('.na-health-alt, .tt-altitude-warning') },
    capital: { pool: () => facts(f => f.cap || f.capital || true), html: k => panel(k), at: within('doss.glance', new RegExp(_t('doss.capital'), 'i')) },
    population: { pool: () => facts(f => typeof f.pop === 'number'), html: k => panel(k), at: within('doss.glance', new RegExp(_t('doss.population'), 'i')) },
    profile: { pool: () => keys(COUNTRY_INTEL), html: k => panel(k), at: inSec('intel.title') },
    payments: { pool: () => keys(COUNTRY_EXTRA).filter(k => COUNTRY_EXTRA[k].payments), html: k => panel(k),
      at: el => [...el.querySelectorAll('.na-extra-block')].find(d => d.textContent.includes(_t('doss.payments'))) },
    beach: { pool: () => BEACHES.map((b, i) => i), html: i => buildBeachTooltip(BEACHES[i]), at: el => el.querySelector('.ttdesc') },
  };
})(); 1"""

JUDGE = r"""(async (kind, key) => {
  const K = __S[kind], tt = document.getElementById('tt');
  tt.style.display = 'block'; tt.innerHTML = K.html(key);
  tt.querySelectorAll('[data-nas]').forEach(e => { e.style.cssText = e.dataset.nas; });
  if (kind === 'profile') _renderCountryIntel(key, countryNames[key] || key, document.getElementById('intel-' + key));
  await new Promise(r => setTimeout(r, 700));
  if (K.tab) { tt.querySelector(`[data-na-act="safetyTab"][data-na-arg="${K.tab}"]`).click(); await new Promise(r => setTimeout(r, 300)); }
  const el = K.at(tt), name = typeof key === 'string' ? key : '#' + key;
  if (!el) return { kind, name, gone: true, text: tt.textContent.replace(/\s+/g, ' ').slice(0, 160) };
  const seen = e => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
  const mark = e => e && [...e.querySelectorAll('*'), e].some(x => [...x.childNodes].some(n => n.nodeType === 3 && /estimated/i.test(n.data)) && seen(x));
  let where = '';
  const sec = el.closest('.na-dsec');
  if (mark(el)) where = 'own row';
  else if (sec && mark(sec.querySelector('summary'))) where = 'section header';
  else if (!sec && mark(tt.querySelector('.tth'))) where = 'window header';
  else if (sec && mark(sec)) where = 'same section';
  return { kind, name, where, shown: seen(el), text: el.innerText.replace(/\s+/g, ' ').slice(0, 110) };
})"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def wait(cdp, ready, seconds=90):
    end = time.time() + seconds
    while time.time() < end:
        if cdp.value(ready):
            return True
        time.sleep(0.3)
    return False


server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
server.handle_error = lambda *args: None
threading.Thread(target=server.serve_forever, daemon=True).start()
chrome, profile, own, cdp = start_chrome(
    extra=["--host-resolver-rules=MAP *.goatcounter.com ~NOTFOUND , MAP gc.zgo.at ~NOTFOUND"])
rows = []
try:
    for domain in ("Page", "Runtime"):
        cdp.call(domain + ".enable")
    cdp.call("Emulation.setDeviceMetricsOverride", width=375, height=812, deviceScaleFactor=1, mobile=True)
    cdp.call("Page.navigate", url=f"http://127.0.0.1:{server.server_address[1]}/")
    wait(cdp, "document.readyState === 'complete' && typeof buildCountryTooltip === 'function'")
    cdp.value("_naEnsureDetail(); 1")
    if not wait(cdp, "typeof COUNTRY_FACTS !== 'undefined' && typeof COUNTRY_INTEL !== 'undefined'"):
        sys.exit("the country tables did not load")
    cdp.value("naSafLoad(); 1")
    time.sleep(3)
    cdp.value(PAGE)
    draw = random.Random(SEED)
    for kind, count in KINDS:
        pool = cdp.value(f"JSON.stringify(__S['{kind}'].pool())")
        for key in draw.sample(json.loads(pool), count):
            rows.append(cdp.value(f"{JUDGE}('{kind}', {json.dumps(key)})", wait=True))
finally:
    stop_chrome(chrome, profile, own)
    server.shutdown()
good = 0
for r in rows:
    ok = bool(r.get("where")) and r.get("shown")
    good += ok
    print("%s %-10s %-5s %-15s %s" % ("PASS" if ok else "FAIL", r["kind"], r["name"],
                                      "not shown" if r.get("gone") else r["where"] or "no mark", r["text"].encode("ascii", "replace").decode()))
print("seed %d: %d of %d marked ESTIMATED on screen (%d%%)" % (SEED, good, len(rows), 100 * good / len(rows)))
sys.exit(0 if good >= 0.9 * len(rows) else 1)
