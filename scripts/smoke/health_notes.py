"""Every health fact stored in HEALTH_FACTS must reach the visitor. Real Chrome. ASCII-only source.

usage: python3 -I scripts/smoke/health_notes.py
Serves the repository on 127.0.0.1, builds the health section of every country with stored facts with the
page's own code, inside the country panel at 375 px, and checks in both themes: the stored note, the yellow fever
certificate rule, the dengue and yellow fever areas and the heights are there in full with a source line, a country
without three sources says ESTIMATED, the text is 12 px or more, and no panel says "None required" (a missing
record is not an all-clear). It also checks that the malaria note and the map level agree and malaria is named once,
that every country the map colours for a layer has that reading in its panel (NA-T3), and that no altitude line
reads as an all-clear. The visit-count hosts are blocked. Exit code 1 when a check fails.
"""
import functools
import http.server
import sys
import threading
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from cdp import start_chrome, stop_chrome  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]

PROBE = r"""(() => {
  const out = { rows: 0, notes: 0, missing: [], zones: [], source: [], small: [], allClear: [], noText: [], malaria: [], noRow: [], altitude: [], layerRows: 0, sizes: {} };
  const tt = document.getElementById('tt'), box = document.createElement('div');
  tt.style.display = 'block'; tt.appendChild(box);
  const H = HEALTH_FACTS, of = table => Object.values(table).join(' ').split(' ');
  const entry = [...of(H.ENTRY), ...Object.keys(H.ENTRY_PART), ...Object.keys(H.ENTRY_DIFFER)];
  const say = { all: 'Required for all travellers', risk: 'Required if you arrive from a country with yellow fever risk', none: 'Not required for entry' };
  out.entries = entry.length; out.twice = entry.filter((k, i) => entry.indexOf(k) !== i);
  for (const iso of new Set([...Object.keys(VACCINE_DATA.BY_COUNTRY), ...entry, ...Object.keys(H.HEIGHTS)])) {
    out.rows++;
    box.innerHTML = buildHealthSection(iso);
    const text = box.textContent.replace(/\s+/g, ' ');
    const part = cls => { const e = box.querySelector(cls); return e && e.getClientRects().length ? e.textContent.replace(/\s+/g, ' ') : ''; };
    if (H.NOTES[iso]) { out.notes++; if (!part('.na-health-stored').includes(H.NOTES[iso])) out.missing.push(iso); }
    const group = Object.keys(say).find(k => H.ENTRY[k].split(' ').includes(iso));
    const want = group ? say[group] : H.ENTRY_PART[iso] || H.ENTRY_DIFFER[iso] || 'No entry requirement recorded (ESTIMATED)';
    if (!part('.na-health-entry').includes(want)) out.noText.push(iso);
    if (of(H.DENGUE).includes(iso) !== /dengue/i.test(part('.na-health-zones'))) out.zones.push(iso);
    if (of(H.YF_AREA).includes(iso) !== /yellow fever/i.test(part('.na-health-zones'))) out.zones.push(iso);
    const alt = part('.tt-altitude-warning') || part('.na-health-alt');
    if (!(H.HEIGHTS[iso] || []).every(p => alt.includes(p[0]) && alt.includes(p[1].toLocaleString('en-US') + ' m')) || !/altitude sickness is possible/i.test(alt)) out.altitude.push(iso);
    if (entry.includes(iso) && !/Sources, read .*TravelHealthPro.*Government of Canada.*CDC/.test(part('.na-health-src'))) out.source.push(iso);
    if (/none required/i.test(text)) out.allClear.push(iso);
    box.querySelectorAll('.na-health-note').forEach(e => {
      const px = parseFloat(getComputedStyle(e).fontSize);
      out.sizes[px] = (out.sizes[px] || 0) + 1;
      if (px < 12) out.small.push(iso);
    });
  }
  // NA-T1b: one malaria level everywhere. The note must agree with CD_MALARIA; NA-E3: the zones row does not name malaria again.
  for (const [iso, level] of Object.entries(CD_MALARIA)) {
    box.innerHTML = buildHealthSection(iso);
    const zone = (box.querySelector('.na-health-zones') || {}).textContent || '';
    const note = box.querySelector('.na-health-malaria');
    if (!note || /malaria/i.test(zone) || !note.textContent.startsWith('Malaria: ' + ['No risk', 'Very low or local', 'Some areas', 'Most areas'][level]) || countryLayerRating(iso, 'malaria') !== level
        || (iso === 'FR' && !note.textContent.includes('French Guiana: ' + LAYER_LABELS.malaria[CD_MALARIA.GF]))
        || (level === 0 && /tablets/i.test(note.textContent))) out.malaria.push(iso);
  }
  // NA-T3: a country the map colours for a layer has that reading in its panel, and a low main city is no all-clear.
  const before = [...activeLayers];
  for (const key of Object.keys(LAYERS)) {
    activeLayers.clear(); activeLayers.add(key);
    const rated = Object.keys(countryNames).filter(iso => countryLayerRating(iso, key) !== null);
    for (const iso of rated) {
      out.layerRows++;
      if (!buildLayerRows(CD[iso] || {}, { iso2: iso }).includes('class="ttr"')) out.noRow.push(key + ':' + iso);
    }
    for (const iso of [rated[0], rated.find(i => !CD[i])]) {
      if (iso && !buildCountryTooltip(iso).includes('class="ttr"')) out.noRow.push('panel ' + key + ':' + iso);
    }
  }
  activeLayers.clear(); before.forEach(k => activeLayers.add(k));
  box.innerHTML = buildHealthSection('FR');
  if (!/French Guiana: Required for all travellers/.test(box.textContent)) out.noText.push('FR overseas');
  box.remove();
  return out;
})()"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
server.handle_error = lambda *args: None  # Chrome closes open downloads on exit: not a fault
threading.Thread(target=server.serve_forever, daemon=True).start()
chrome, profile, own, cdp = start_chrome(
    extra=["--host-resolver-rules=MAP *.goatcounter.com ~NOTFOUND , MAP gc.zgo.at ~NOTFOUND"])
failed = False
try:
    for domain in ("Page", "Runtime"):
        cdp.call(domain + ".enable")
    cdp.call("Emulation.setDeviceMetricsOverride", width=375, height=812, deviceScaleFactor=1, mobile=True)
    cdp.call("Page.navigate", url=f"http://127.0.0.1:{server.server_address[1]}/")
    end = time.time() + 90
    ready = "typeof HEALTH_FACTS !== 'undefined' && typeof buildHealthSection === 'function' && document.readyState === 'complete'"
    while time.time() < end and not cdp.value(ready):
        time.sleep(0.2)
    for theme in ("dark", "light"):
        cdp.value(f"document.documentElement.setAttribute('data-theme', '{theme}')")
        r = cdp.value(PROBE)
        bad = {k: r[k] for k in ("missing", "zones", "source", "twice", "small", "allClear", "noText", "malaria", "noRow", "altitude") if r[k]}
        ok = not bad and r["rows"] > 150 and r["notes"] >= 38 and r["entries"] > 170 and r["layerRows"] > 3000
        failed = failed or not ok
        print(("PASS " if ok else "FAIL ") + f"{theme} | {r['rows']} countries, {r['notes']} stored notes, {r['entries']} entry rules, {r['layerRows']} layer readings, sizes {r['sizes']}, "
              + (", ".join(f"{k}: {len(v)} {v[:5]}" for k, v in bad.items()) or "all shown"), flush=True)
finally:
    stop_chrome(chrome, profile, own)
    server.shutdown()
sys.exit(1 if failed else 0)
