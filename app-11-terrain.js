// ─── Terrain (Gate 10) ─────────────────────────────────────────────────────────
// Shown while the Terrain layer chip is on. Everything is keyless and uses hosts the CSP already
// lists. Sources and licences are in docs/terrain.md.
//   tint      NASA GIBS ASTER_GDEM_Color_Index (hypsometric tint, land only)
//   hillshade Esri World_Hillshade, multiplied over what is below it
//   combined  tint + hillshade
//   contours  OpenTopoMap tiles (contour lines are part of that map's cartography)
//   elevation Open-Meteo elevation API (Copernicus DEM, 90 m, CC BY 4.0), batched, no key
//   peaks and trenches: data/terrain.json, rounded figures, labelled ESTIMATED
// Styles are inline (written before the style sheet split in R1).
var NA_TERRAIN = {
  mode: 'combined', tool: '', layers: [], panel: null, data: null, dataState: 'idle',
  groups: { peaks: null, trenches: null }, pts: [], tmp: null, click: null,
};
var NA_TERRAIN_MODES = [['tint', 'Tint'], ['hill', 'Hillshade'], ['combined', 'Combined'], ['contours', 'Contours']];
var NA_TERRAIN_SRC = {
  tint: 'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/ASTER_GDEM_Color_Index/default/GoogleMapsCompatible_Level12/{z}/{y}/{x}.png',
  hill: 'https://server.arcgisonline.com/ArcGIS/rest/services/Elevation/World_Hillshade/MapServer/tile/{z}/{y}/{x}',
  topo: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
};

function naTerrainBtn(act, label, on) {
  return '<button type="button" data-t="' + act + '" aria-pressed="' + (on ? 'true' : 'false') + '" data-nas="' +
    'font:11px/1 \'IBM Plex Mono\',monospace;padding:8px 9px;min-height:36px;border-radius:4px;cursor:pointer;' +
    'border:1px solid ' + (on ? '#C9A84C' : 'rgba(201,168,76,.35)') + ';' +
    'background:' + (on ? 'rgba(201,168,76,.25)' : 'rgba(20,20,20,.9)') + ';color:var(--tx-sand)">' + label + '</button>';
}

function naTerrainClear() {
  NA_TERRAIN.layers.forEach(function (l) { try { l.remove(); } catch (e) {} });
  NA_TERRAIN.layers = [];
}

function naTerrainLayer(url, opts, blend) {
  var o = { pane: 'choroplethPane', crossOrigin: false, maxZoom: 19 };
  for (var k in opts) o[k] = opts[k];
  var l = L.tileLayer(url, o).addTo(map);
  if (blend && l.getContainer()) l.getContainer().style.mixBlendMode = blend;
  NA_TERRAIN.layers.push(l);
  return l;
}

function naTerrainApplyMode() {
  naTerrainClear();
  var m = NA_TERRAIN.mode;
  if (m === 'tint' || m === 'combined') {
    naTerrainLayer(NA_TERRAIN_SRC.tint, { maxNativeZoom: 12, opacity: 0.8,
      attribution: 'Tint: NASA GIBS, ASTER GDEM (METI and NASA)' });
  }
  if (m === 'hill' || m === 'combined') {
    naTerrainLayer(NA_TERRAIN_SRC.hill, { maxNativeZoom: 16, opacity: 1,
      attribution: 'Hillshade: Esri, USGS, NASA, CGIAR and others' }, 'multiply');
  }
  if (m === 'contours') {
    naTerrainLayer(NA_TERRAIN_SRC.topo, { maxNativeZoom: 17, subdomains: 'abc', opacity: 0.85,
      attribution: 'Contours: OpenTopoMap (CC-BY-SA), OpenStreetMap, SRTM' });
  }
}

function naTerrainHint() {
  var t = NA_TERRAIN.tool, h = document.getElementById('na-terrain-out');
  if (!h) return;
  if (t === 'elev') h.textContent = 'Tap the map to read the elevation.';
  else if (t === 'prof') h.textContent = NA_TERRAIN.pts.length === 1 ? 'Tap the end point.' : 'Tap the start point, then the end point.';
  else if (!h.getAttribute('data-keep')) h.textContent = '';
}

function naTerrainPaint() {
  var p = NA_TERRAIN.panel;
  if (!p) return;
  var T = NA_TERRAIN, h = '<div data-nas="display:flex;flex-wrap:wrap;gap:4px;margin-bottom:4px" role="group" aria-label="Terrain mode">';
  NA_TERRAIN_MODES.forEach(function (m) { h += naTerrainBtn('m:' + m[0], m[1], T.mode === m[0]); });
  h += '</div><div data-nas="display:flex;flex-wrap:wrap;gap:4px" role="group" aria-label="Terrain tools">';
  h += naTerrainBtn('t:elev', 'Elevation', T.tool === 'elev');
  h += naTerrainBtn('t:prof', 'Profile', T.tool === 'prof');
  h += naTerrainBtn('g:peaks', 'Peaks', !!T.groups.peaks && map.hasLayer(T.groups.peaks));
  h += naTerrainBtn('g:trenches', 'Trenches', !!T.groups.trenches && map.hasLayer(T.groups.trenches));
  h += '</div><div id="na-terrain-out" aria-live="polite" data-nas="font:11px/1.4 \'IBM Plex Mono\',monospace;margin-top:5px;min-height:14px"></div>';
  p.innerHTML = h;
  naTerrainHint();
}

function naTerrainMount() {
  if (NA_TERRAIN.panel) return;
  var p = document.createElement('div');
  p.id = 'na-terrain';
  p.setAttribute('role', 'region');
  p.setAttribute('aria-label', 'Terrain tools');
  // Top right: the bottom edge holds the Field Guide legend and the bottom menu, the left holds the sidebar.
  p.style.cssText = 'position:fixed;right:8px;width:min(343px,calc(100vw - 72px));z-index:900;box-sizing:border-box;' +
    'top:' + (window.innerWidth < 768 ? 112 : 68) + 'px;padding:7px;border-radius:6px;' +
    'background:rgba(12,12,12,.93);border:1px solid rgba(201,168,76,.4);color:var(--tx-sand)';
  document.body.appendChild(p);
  p.addEventListener('click', function (ev) {
    var b = ev.target.closest ? ev.target.closest('button[data-t]') : null;
    if (!b) return;
    var a = b.getAttribute('data-t').split(':');
    if (a[0] === 'm') { NA_TERRAIN.mode = a[1]; naTerrainApplyMode(); }
    else if (a[0] === 't') { naTerrainTool(NA_TERRAIN.tool === a[1] ? '' : a[1]); }
    else if (a[0] === 'g') { naTerrainGroup(a[1]); }
    naTerrainPaint();
  });
  NA_TERRAIN.panel = p;
}

function naTerrainTool(t) {
  NA_TERRAIN.tool = t;
  NA_TERRAIN.pts = [];
  if (NA_TERRAIN.tmp) { NA_TERRAIN.tmp.remove(); NA_TERRAIN.tmp = null; }
  var o = document.getElementById('na-terrain-out');
  if (o) { o.removeAttribute('data-keep'); o.textContent = ''; }
  if (t && !NA_TERRAIN.click) {
    NA_TERRAIN.click = function (e) { naTerrainClick(e.latlng); };
    map.on('click', NA_TERRAIN.click);
  }
  if (!t && NA_TERRAIN.click) { map.off('click', NA_TERRAIN.click); NA_TERRAIN.click = null; }
  map.getContainer().style.cursor = t ? 'crosshair' : '';
}

function naTerrainOut(html, keep) {
  var o = document.getElementById('na-terrain-out');
  if (!o) return;
  o.innerHTML = html;
  if (keep) o.setAttribute('data-keep', '1'); else o.removeAttribute('data-keep');
}

// Open-Meteo accepts up to 100 coordinates per call. Returns an array of metres (null when unknown).
function naTerrainElev(lats, lons) {
  var url = 'https://api.open-meteo.com/v1/elevation?latitude=' + lats.map(function (x) { return x.toFixed(4); }).join(',') +
    '&longitude=' + lons.map(function (x) { return x.toFixed(4); }).join(',');
  return fetch(url, { credentials: 'omit' }).then(function (r) {
    if (!r.ok) throw new Error('elevation ' + r.status);
    return r.json();
  }).then(function (j) { return (j && j.elevation) || []; });
}

function naTerrainClick(ll) {
  var T = NA_TERRAIN, lat = ll.lat, lng = ((ll.lng + 540) % 360) - 180;
  if (T.tool === 'elev') {
    if (T.tmp) T.tmp.remove();
    T.tmp = L.circleMarker(ll, { radius: 5, color: '#C9A84C', weight: 2, fillOpacity: 0.6 }).addTo(map);
    naTerrainOut('Reading elevation...', true);
    naTerrainElev([lat], [lng]).then(function (e) {
      var v = e[0];
      naTerrainOut(typeof v === 'number'
        ? lat.toFixed(3) + ', ' + lng.toFixed(3) + ': <b>' + fmtElev(v) + '</b> (DEM, 90 m)'
        : 'No elevation data here.', true);
    }).catch(function () { naTerrainOut('Elevation service unavailable.', true); });
    return;
  }
  if (T.tool === 'prof') {
    if (T.pts.length >= 2) { T.pts = []; if (T.tmp) { T.tmp.remove(); T.tmp = null; } }
    T.pts.push(ll);
    if (T.pts.length === 1) {
      T.tmp = L.layerGroup([L.circleMarker(ll, { radius: 5, color: '#C9A84C', weight: 2, fillOpacity: 0.6 })]).addTo(map);
      naTerrainHint();
      return;
    }
    var a = T.pts[0], b = T.pts[1], N = 60, la = [], lo = [], i;
    T.tmp.addLayer(L.polyline([a, b], { color: '#C9A84C', weight: 2, dashArray: '5,5' }));
    T.tmp.addLayer(L.circleMarker(b, { radius: 5, color: '#C9A84C', weight: 2, fillOpacity: 0.6 }));
    for (i = 0; i < N; i++) {
      la.push(a.lat + (b.lat - a.lat) * i / (N - 1));
      lo.push((((a.lng + (b.lng - a.lng) * i / (N - 1)) + 540) % 360) - 180);
    }
    naTerrainOut('Reading profile...', true);
    naTerrainElev(la, lo).then(function (e) { naTerrainProfile(e, map.distance(a, b)); })
      .catch(function () { naTerrainOut('Elevation service unavailable.', true); });
  }
}

function naTerrainProfile(el, dist) {
  var v = el.filter(function (x) { return typeof x === 'number'; });
  if (v.length < 2) { naTerrainOut('No elevation data on this line.', true); return; }
  var mn = Math.min.apply(null, v), mx = Math.max.apply(null, v), up = 0, i;
  for (i = 1; i < el.length; i++) if (typeof el[i] === 'number' && typeof el[i - 1] === 'number' && el[i] > el[i - 1]) up += el[i] - el[i - 1];
  var W = 300, H = 64, rng = Math.max(mx - mn, 1), d = '';
  for (i = 0; i < el.length; i++) {
    if (typeof el[i] !== 'number') continue;
    d += (d ? 'L' : 'M') + (i * W / (el.length - 1)).toFixed(1) + ',' + (H - 4 - (el[i] - mn) / rng * (H - 8)).toFixed(1);
  }
  var km = dist / 1000, dtxt = (typeof _unitsAreImperial === 'function' && _unitsAreImperial())
    ? (km * 0.621371).toFixed(km > 100 ? 0 : 1) + ' mi' : km.toFixed(km > 100 ? 0 : 1) + ' km';
  naTerrainOut('<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" height="' + H + '" role="img" aria-label="Elevation profile" ' +
    'preserveAspectRatio="none" data-nas="display:block;background:rgba(201,168,76,.08);border-radius:3px">' +
    '<path d="' + d + '" fill="none" stroke="#C9A84C" stroke-width="1.6"/></svg>' +
    dtxt + ' | low ' + fmtElev(mn) + ' | high ' + fmtElev(mx) + ' | climb ' + fmtElev(up), true);
}

// Peaks and trenches: lazy JSON, same pattern as the other data files.
function naTerrainGroup(kind) {
  var T = NA_TERRAIN;
  if (T.groups[kind] && map.hasLayer(T.groups[kind])) { T.groups[kind].remove(); return; }
  var build = function () {
    var g = L.layerGroup(), rows = (T.data && T.data[kind]) || [];
    rows.forEach(function (r) {
      var peak = kind === 'peaks';
      var m = L.circleMarker([r[1], r[2]], { radius: 6, weight: 2, color: peak ? '#C9A84C' : '#8FBCE3',
        fillColor: peak ? '#C9A84C' : '#2B6CB0', fillOpacity: 0.85, pane: 'markerPane' });
      m.bindTooltip(_esc(r[0]) + ': ' + (peak ? '' : '-') + fmtElev(r[3]) + ' (ESTIMATED, rounded)', { direction: 'top' });
      m.bindPopup('<b>' + _esc(r[0]) + '</b><br>' + (peak ? 'Height ' : 'Depth ') + fmtElev(r[3]) +
        '<br><i>ESTIMATED: rounded figure from public references, see docs/terrain.md.</i>');
      g.addLayer(m);
    });
    T.groups[kind] = g;
    g.addTo(map);
    naTerrainPaint();
  };
  if (T.data) { build(); return; }
  if (T.dataState === 'loading') return;
  T.dataState = 'loading';
  fetch('data/terrain.json', { credentials: 'omit' }).then(function (r) {
    if (!r.ok) throw new Error('terrain ' + r.status);
    return r.json();
  }).then(function (j) { T.data = j; T.dataState = 'ready'; build(); })
    .catch(function () { T.dataState = 'idle'; naTerrainOut('Could not load the peak list.', true); });
}

// Called from toggleElevationLayer on every refresh, so it must be idempotent.
function naTerrainSet(active) {
  var T = NA_TERRAIN;
  if (!map) return;
  if (active) {
    if (T.layers.length) return;
    naTerrainMount();
    T.panel.style.display = 'block';
    naTerrainApplyMode();
    naTerrainPaint();
  } else {
    if (!T.panel) return;
    naTerrainClear();
    naTerrainTool('');
    ['peaks', 'trenches'].forEach(function (k) { if (T.groups[k]) T.groups[k].remove(); });
    T.panel.style.display = 'none';
  }
}
