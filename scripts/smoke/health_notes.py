"""Every health note stored in VACCINE_DATA must reach the visitor. Real Chrome. ASCII-only source.

usage: python3 -I scripts/smoke/health_notes.py
Serves the repository on 127.0.0.1, builds the health section of every country in the vaccine table with the
page's own code, inside the country panel at 375 px, and checks in both themes: the stored note is there in
full, notes and the neutral entry text are 12 px or more, and no panel says "None required" (a missing record
is not an all-clear). It also checks that the malaria note, the zones row and the map level agree,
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
  const out = { rows: 0, notes: 0, missing: [], small: [], allClear: [], noText: [], malaria: [], noRow: [], altitude: [], layerRows: 0, sizes: {} };
  const tt = document.getElementById('tt'), box = document.createElement('div');
  tt.style.display = 'block'; tt.appendChild(box);
  for (const [iso, row] of Object.entries(VACCINE_DATA.BY_COUNTRY)) {
    out.rows++;
    box.innerHTML = buildHealthSection(iso);
    const text = box.textContent.replace(/\s+/g, ' ');
    if (row.notes) {
      out.notes++;
      const el = box.querySelector('.na-health-stored');
      if (!el || !el.textContent.includes(row.notes) || !el.getClientRects().length) out.missing.push(iso);
      else if (!el.textContent.includes('ESTIMATED')) out.noText.push(iso);
    }
    if (!(row.required || []).length && !text.includes('No entry requirement recorded')) out.noText.push(iso);
    if (/none required/i.test(text)) out.allClear.push(iso);
    box.querySelectorAll('.na-health-note').forEach(e => {
      const px = parseFloat(getComputedStyle(e).fontSize);
      out.sizes[px] = (out.sizes[px] || 0) + 1;
      if (px < 12) out.small.push(iso);
    });
  }
  // NA-T1b: one malaria level everywhere. The note, the figure row and the zones row must agree with CD_MALARIA.
  for (const [iso, level] of Object.entries(CD_MALARIA)) {
    box.innerHTML = buildHealthSection(iso);
    const zone = (box.querySelector('.na-health-zones') || {}).textContent || '';
    const note = box.querySelector('.na-health-malaria');
    if (!note || !zone.includes(LAYER_LABELS.malaria[level]) || countryLayerRating(iso, 'malaria') !== level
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
  for (const iso of Object.keys(ALTITUDE_DATA)) if (/no altitude warning/i.test(buildHealthSection(iso))) out.altitude.push(iso);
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
    ready = "typeof VACCINE_DATA !== 'undefined' && typeof buildHealthSection === 'function' && document.readyState === 'complete'"
    while time.time() < end and not cdp.value(ready):
        time.sleep(0.2)
    for theme in ("dark", "light"):
        cdp.value(f"document.documentElement.setAttribute('data-theme', '{theme}')")
        r = cdp.value(PROBE)
        bad = {k: r[k] for k in ("missing", "small", "allClear", "noText", "malaria", "noRow", "altitude") if r[k]}
        ok = not bad and r["rows"] > 150 and r["notes"] > 50 and r["layerRows"] > 3000
        failed = failed or not ok
        print(("PASS " if ok else "FAIL ") + f"{theme} | {r['rows']} countries, {r['notes']} stored notes, {r['layerRows']} layer readings, sizes {r['sizes']}, "
              + (", ".join(f"{k}: {len(v)} {v[:5]}" for k, v in bad.items()) or "all shown"), flush=True)
finally:
    stop_chrome(chrome, profile, own)
    server.shutdown()
sys.exit(1 if failed else 0)
