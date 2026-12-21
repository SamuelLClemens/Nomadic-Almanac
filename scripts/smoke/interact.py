"""End-to-end smoke test in real Chrome with real mouse events. ASCII-only source.

usage: python3 scripts/smoke/interact.py URL [WIDTH] [TAG]     (WIDTH 1440 desktop, 375 phone)
Serve the repository first: python3 -m http.server 8080 --bind 127.0.0.1
The visit-count hosts are blocked, so a run never counts a visit. Exit code 1 when a check fails.
In CI (environment variable CI set) the checks that need third-party map tile servers are reported as
WARN and do not fail the run: those servers are outside this repository's control. Locally they are strict.
"""
import json
import os
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from cdp import CACHE_DIR, shot, start_chrome, stop_chrome  # noqa: E402

url = sys.argv[1]
width = int(sys.argv[2]) if len(sys.argv) > 2 else 1440
height = 812 if width < 768 else 900
tag = sys.argv[3] if len(sys.argv) > 3 else "int"
out_dir = CACHE_DIR / "shots"
out_dir.mkdir(parents=True, exist_ok=True)

INIT = "window.__errs=[];addEventListener('error',e=>__errs.push((e.message||'')+' @'+(e.filename||'').split('/').pop()+':'+e.lineno));addEventListener('unhandledrejection',e=>__errs.push('rej:'+String(e.reason&&(e.reason.message||e.reason)).slice(0,160)));"

chrome, profile, own, cdp = start_chrome(extra=["--host-resolver-rules=MAP *.goatcounter.com ~NOTFOUND , MAP gc.zgo.at ~NOTFOUND"])
IN_CI = bool(os.environ.get("CI"))
SOFT = ("basemap ", "satellite shows")
results = []


def check(name, ok, detail=""):
    if IN_CI and not ok and name.startswith(SOFT):
        print("WARN " + name + " (third-party tiles, not counted in CI) | " + str(detail))
        return
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + ((" | " + str(detail)) if detail else ""))


def center(sel, visible_only=True):
    return cdp.value("""(() => {
      const els = [...document.querySelectorAll(%s)].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; });
      if (!els.length) return null; const r = els[0].getBoundingClientRect();
      return [Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)];
    })()""" % json.dumps(sel))


def click_xy(x, y):
    for t in ("mouseMoved", "mousePressed", "mouseReleased"):
        cdp.call("Input.dispatchMouseEvent", type=t, x=x, y=y, button="left", clickCount=1 if t != "mouseMoved" else 0)


def click(sel):
    c = center(sel)
    if not c:
        return False
    click_xy(*c)
    return True


try:
    for d in ("Page", "Runtime"):
        cdp.call(d + ".enable")
    cdp.call("Emulation.setDeviceMetricsOverride", width=width, height=height, deviceScaleFactor=1, mobile=width < 768)
    cdp.call("Page.addScriptToEvaluateOnNewDocument", source=INIT)
    cdp.call("Page.navigate", url=url)
    end = time.time() + 60
    while time.time() < end:
        if cdp.value("document.readyState") == "complete":
            break
        time.sleep(0.2)
    cdp.sleep(2500)

    # 1. Welcome card -> explore on my own
    check("welcome card is shown", cdp.value("!!([...document.querySelectorAll('button,a')].find(b => /Explore on my own/i.test(b.textContent)))"))
    cdp.value("[...document.querySelectorAll('button')].find(b => /Explore on my own/i.test(b.textContent)).click()")
    cdp.sleep(600)

    # 2. A month
    before = cdp.value("activeMonth")
    target_idx = 2 if before != 2 else 5
    month = '#months button.mb[data-idx="%d"]' % target_idx
    # On a phone the strip opens at the current month: swipe it to the wanted one first, as a visitor does.
    cdp.value("(() => { const s = document.getElementById('months'), b = document.querySelector(%s).getBoundingClientRect(), r = s.getBoundingClientRect(); s.scrollLeft += (b.left + b.width / 2) - (r.left + r.width / 2); })()" % json.dumps(month))
    cdp.sleep(300)
    if width < 768:   # NA-DESIGN2: on a phone the months sit behind one chip under the header
        click('#na-month-pill')
        cdp.sleep(400)
    ok = click(month)
    cdp.sleep(500)
    check("clicking a month changes activeMonth", ok and cdp.value("activeMonth") == target_idx, f"{before} -> {cdp.value('activeMonth')}")

    # 3. A layer colours the map
    if width >= 768:
        ok = click('.na-layer-item[data-layer="weather"]')
    else:
        click("#na-layers-btn, #na-bottom-nav [data-nav='layers'], #na-bottom-nav button:nth-child(3)")
        cdp.sleep(700)
        ok = click('#na-sheet-panel [data-layer="weather"], .na-sheet-item[data-layer="weather"]')
    cdp.sleep(2500)
    check("Weather layer activates", ok and cdp.value("activeLayers.has('weather')"), cdp.value("[...activeLayers]"))
    filled = cdp.value("""[...document.querySelectorAll('.leaflet-choropleth-pane path')].filter(p => { const cs = getComputedStyle(p); return cs.fill !== 'none' && parseFloat(cs.fillOpacity) > 0.05; }).length""")
    check("choropleth paints countries", filled and filled > 50, f"{filled} filled polygons")
    if width < 768:
        click("#na-sheet-overlay, .na-sheet-close, #na-sheet-handle")
        cdp.sleep(500)
    shot(cdp, out_dir / f"{tag}-{width}-1-weather.png", width, height)

    # 3b. Visitors layer (pin overlay). A real click switches it on: pins when data/visitors.json exists,
    # otherwise the honest "No visit data yet" state; a second click switches it off and clears the pins.
    VIS_SEL = '.na-layer-item[data-layer="visitors"]' if width >= 768 else '.na-sheet-item[data-layer="visitors"]'

    def vis_click():
        if width < 768:
            click("#na-layers-btn, #na-bottom-nav [data-nav='layers'], #na-bottom-nav button:nth-child(3)")
            cdp.sleep(700)
        cdp.value("(() => { const e = document.querySelector(%s); if (e) e.scrollIntoView({block: 'center'}); })()" % json.dumps(VIS_SEL))
        cdp.sleep(300)
        done = click(VIS_SEL)
        cdp.sleep(2500)
        return done

    VIS_JS = "({on: _naVisitors.active, state: _naVisitors.state, pins: document.querySelectorAll('.na-visit-pin').length, legend: ((document.getElementById('legend-visitors') || {}).innerText || '').slice(0, 120)})"
    on_ok = vis_click()
    st_on = cdp.value(VIS_JS)
    good_on = on_ok and st_on and st_on["on"] and ((st_on["state"] == "ready" and st_on["pins"] > 0) or (st_on["state"] == "empty" and st_on["pins"] == 0 and "No visit data yet" in st_on["legend"]))
    shot(cdp, out_dir / f"{tag}-{width}-1b-visitors.png", width, height)
    off_ok = vis_click()
    st_off = cdp.value(VIS_JS)
    check("Visitors layer toggles on (pins, or the empty state) and off", good_on and off_ok and st_off and not st_off["on"] and st_off["pins"] == 0, f"{st_on} -> {st_off}")

    # 4. Real click on France opens its guide
    cdp.value("void map.setView([46.6, 2.4], %d, {animate:false})" % (4 if width >= 768 else 5))
    cdp.sleep(1500)
    cdp.sleep(1500)
    xy = cdp.value("""(() => { const p = map.latLngToContainerPoint(L.latLng(46.6, 2.4)); const r = document.getElementById('map').getBoundingClientRect(); return [Math.round(r.left + p.x), Math.round(r.top + p.y)]; })()""")
    TT_JS = """(() => { const t = document.getElementById('tt'); if (!t) return null; const cs = getComputedStyle(t); return {display: cs.display, name: (document.getElementById('tt-name') || {}).innerText || '', len: (document.getElementById('tt-body') || {}).innerText.length}; })()"""
    taps = 0
    tt = None
    for _ in range(2):
        click_xy(*xy); taps += 1
        cdp.sleep(2000)
        tt = cdp.value(TT_JS)
        if tt and tt["display"] != "none":
            break
    # Accept the country ("France") or, at province zoom, a French province (flag in the title).
    ok_tt = tt and tt["display"] != "none" and ("france" in tt["name"].lower() or chr(0x1F1EB) in tt["name"]) and tt["len"] > 40
    check("clicking France opens its tooltip/guide", ok_tt, f"{taps} tap(s): {tt}")
    shot(cdp, out_dir / f"{tag}-{width}-2-france.png", width, height)

    # 4b. NA-D3: with the dossier open, the bottom navigation stays reachable (the dossier ends above it).
    NAV_JS = """(() => { const tt = document.getElementById('tt'), nav = document.getElementById('na-bottom-nav');
      const out = {tt: null, nav: null, hit: {}};
      const a = tt.getBoundingClientRect(), b = nav.getBoundingClientRect();
      out.tt = [Math.round(a.top), Math.round(a.bottom)]; out.nav = [Math.round(b.top), Math.round(b.bottom)];
      for (const k of ['layers', 'more']) { const el = nav.querySelector('[data-nav=' + k + ']'); const r = el.getBoundingClientRect();
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        out.hit[k] = !!hit && (hit === el || el.contains(hit)); }
      return out; })()"""
    if ok_tt:
        nav_state = cdp.value(NAV_JS)
        check("bottom navigation stays tappable with the dossier open", nav_state and nav_state["hit"]["layers"] and nav_state["hit"]["more"] and nav_state["tt"][1] <= nav_state["nav"][0], nav_state)

    # 5. Every basemap loads real tiles
    for style, host in (("streets", "World_Street_Map"), ("terrain", "opentopomap"), ("nightlights", "gibs.earthdata"), ("satellite", "World_Imagery")):
        cdp.value("void map.setView([48.85, 2.35], 5, {animate:false}); void na_setBasemap(%s)" % json.dumps(style))
        cdp.sleep(3500)
        info = cdp.value("""(() => { const imgs = [...document.querySelectorAll('.leaflet-tile-pane img.leaflet-tile-loaded')]; return {n: imgs.length, host: imgs.filter(i => i.src.indexOf(%s) >= 0).length, style: _mapStyle, labels: !!_labelLayer, labelsDisabled: (document.querySelector('#pref-labels .pref-opt') || {}).disabled}; })()""" % json.dumps(host))
        check(f"basemap {style} loads tiles from its provider", info["n"] > 3 and info["host"] > 3 and info["style"] == style, info)
        shot(cdp, out_dir / f"{tag}-{width}-3-{style}.png", width, height)

    # 6. Labels overlay follows the style
    cdp.value("void na_setBasemap('satellite')"); cdp.sleep(1500)
    lab = cdp.value("""(() => { const n = document.querySelectorAll('.leaflet-label-pane img').length; return n; })()""")
    check("satellite shows the Esri place-labels overlay", lab and lab > 2, f"{lab} label tiles")

    # 7. Theme toggle. The button cycles dark -> auto -> light, and 'auto' resolves from the local hour,
    # so after 18:00 one click can legitimately show no change. Click up to 3 times and compare the
    # theme actually applied to the document.
    THEME_JS = "(typeof _naEffective !== 'undefined' ? _naEffective : '?') + '/' + (typeof _naThemeMode !== 'undefined' ? _naThemeMode : '?')"
    t0 = cdp.value("typeof _naEffective !== 'undefined' ? _naEffective : document.documentElement.getAttribute('data-theme')")
    ok, t1, clicks = False, t0, 0
    for _ in range(3):
        # NA-DESIGN2: on a phone the header has no theme button (it is in Settings); the same handler is run directly.
        ok = click("#na-theme-btn") if width >= 768 else bool(cdp.value("(document.getElementById('na-theme-btn').click(), true)"))
        clicks += 1
        cdp.sleep(900)
        t1 = cdp.value("typeof _naEffective !== 'undefined' ? _naEffective : document.documentElement.getAttribute('data-theme')")
        if t1 != t0:
            break
    check("theme toggle changes the theme", ok and t0 != t1, f"{t0!r} -> {t1!r} after {clicks} click(s); state {cdp.value(THEME_JS)}")
    shot(cdp, out_dir / f"{tag}-{width}-4-theme.png", width, height)

    # 8. Search
    ok = click("#na-search-btn")
    cdp.sleep(600)
    cdp.value("(() => { const i = document.getElementById('na-search-input'); i.focus(); i.value = 'Japan'; i.dispatchEvent(new Event('input', {bubbles:true})); })()")
    cdp.sleep(900)
    n = cdp.value("document.getElementById('na-search-results').children.length")
    check("search finds Japan", ok and n and n > 0, f"{n} result rows")

    # 9. Layout and errors
    sideways = cdp.value("document.documentElement.scrollWidth > innerWidth + 1")
    check("no sideways scroll", not sideways)
    errs = cdp.value("window.__errs")
    check("no uncaught JS errors during the whole run", not errs, errs)
    cons = [e for e in cdp.events if e.get("method") == "Runtime.exceptionThrown"]
    check("no exceptions reported by the runtime", not cons, [c["params"]["exceptionDetails"].get("text") for c in cons][:3])
finally:
    stop_chrome(chrome, profile, own)
    bad = [r for r in results if not r[1]]
    print(f"\nRESULT {tag} {width}px: {len(results) - len(bad)}/{len(results)} passed" + ("" if not bad else "  FAILED: " + ", ".join(b[0] for b in bad)))
sys.exit(1 if bad else 0)
