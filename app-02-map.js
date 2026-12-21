'use strict';

// ─── Rating colour palette (accessibility) ───────────────────────────────────
// Swap the working RC ramp in place between 'classic' (green→red) and 'cvd'
// (colour-blind-safe). RC/RC2 keep the same array reference so every consumer
// (choropleth fills, glyph chips, legend swatches) picks up the change on repaint.
function na_setRatingPalette(name) {
  if (typeof RC_PALETTES === 'undefined') return;
  var pal = RC_PALETTES[name] || RC_PALETTES.classic;
  for (var i = 0; i < 4 && i < pal.length; i++) { RC[i] = pal[i]; }   // RC2 aliases RC
  window._naPalette = name;
  try { NA_LS.setItem('na_palette', name); } catch (_e) {}
  if (typeof _glyphHTMLCache !== 'undefined') _glyphHTMLCache = {};    // chips cache embeds RC colours
  if (typeof refresh === 'function')            { try { refresh(); } catch (_e) {} }
  if (typeof renderLayerGlyphs === 'function')  { try { renderLayerGlyphs(); } catch (_e) {} }
  if (typeof _rerenderActiveDossier === 'function') { try { _rerenderActiveDossier(); } catch (_e) {} }
}
// Apply any stored palette preference before first paint (no repaint needed yet).
(function () {
  try {
    var p = NA_LS.getItem('na_palette');
    if (p && typeof RC_PALETTES !== 'undefined' && RC_PALETTES[p]) {
      for (var i = 0; i < 4 && i < RC_PALETTES[p].length; i++) { RC[i] = RC_PALETTES[p][i]; }
      window._naPalette = p;
    }
  } catch (_e) {}
})();

// A usable map position: two finite numbers inside the globe (rejects NaN, Infinity and 1e999).
function _validLatLng(lat, lng) {
  return typeof lat === 'number' && typeof lng === 'number' && isFinite(lat) && isFinite(lng) &&
    lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
}

// Adds the pins a shared link carries ([[lat, lng, name], ...]) to _tripPins. A pin already in the
// list (same place to three decimals and same name, which is what the link stores) is skipped, so
// loading the same link twice, or a hashchange that repeats it, never doubles the route.
// Returns how many were added. Capped at 50 pins in total.
function _mergeLinkPins(rows) {
  if (!Array.isArray(rows)) return 0;
  const key = (lat, lng, name) => Math.round(lat * 1000) + ',' + Math.round(lng * 1000) + ',' + String(name).slice(0, 40);
  const have = new Set(_tripPins.map(p => key(p.lat, p.lng, p.name)));
  let added = 0;
  rows.forEach(function (r) {
    if (!Array.isArray(r) || !_validLatLng(r[0], r[1]) || _tripPins.length >= 50) return;
    const name = (typeof r[2] === 'string' && r[2].trim() ? r[2] : 'Pin ' + (_tripPins.length + 1)).slice(0, 120);
    const k = key(r[0], r[1], name);
    if (have.has(k)) return;
    have.add(k);
    _tripPins.push({ id: 'tp_' + Date.now() + '_' + _tripPins.length, lat: r[0], lng: r[1], name: name });
    added++;
  });
  return added;
}

// Validate and sanitise a pin object loaded from localStorage.
// Returns the pin if it looks legitimate; returns null if it is malformed.
function _validatePin(p) {
  if (!p || typeof p !== 'object') return null;
  // Ids are 'tp_<time>_<n>' (_placeTripPinAt) or 'tp_<n>' (older saves). The old test accepted only
  // the second form, so every pin placed on the map was dropped at the next load.
  if (typeof p.id !== 'string' || !/^tp_[0-9]+(_[0-9]+)?$/.test(p.id)) return null;
  if (!_validLatLng(p.lat, p.lng)) return null;
  if (typeof p.name !== 'string') return null;
  // Sanitise name length: truncate anything implausibly long
  const out = { id: p.id, lat: p.lat, lng: p.lng, name: p.name.slice(0, 120) };
  // Preserve the country code so the planner flag survives a reload.
  if (typeof p.iso2 === 'string' && /^[A-Za-z]{2}$/.test(p.iso2)) out.iso2 = p.iso2.toUpperCase();
  return out;
}

function _loadTripPins() {
  try {
    const raw = NA_LS.getItem('na_trip_pins');
    const parsed = raw ? JSON.parse(raw) : [];
    _tripPins = Array.isArray(parsed)
      ? parsed.map(_validatePin).filter(Boolean)
      : [];
  } catch (_) { _tripPins = []; }
}

function _saveTripPins() {
  try {
    NA_LS.setItem('na_trip_pins', JSON.stringify(_tripPins));
    if (_tripPins.length && typeof naPersistOnce === 'function') naPersistOnce();   // after the save, once (app-17-data.js)
  } catch (_) { /* quota or private mode */ }
}

const _JOURNAL_KEY = 'na_journal';
function _getJournal() {
  try {
    const j = JSON.parse(NA_LS.getItem(_JOURNAL_KEY) || '{}');
    return (j && typeof j === 'object' && !Array.isArray(j)) ? j : {};
  } catch(_) { return {}; }
}
function _saveJournal(j) {
  try { NA_LS.setItem(_JOURNAL_KEY, JSON.stringify(j)); if (Object.keys(j).length && typeof naPersistOnce === 'function') naPersistOnce(); } catch(_) {}
}
function _getNote(iso2) { return _getJournal()[iso2] || ''; }
function _saveNote(iso2, text) {
  const j = _getJournal();
  const t = text.trim().slice(0, 2000);
  if (t) j[iso2] = t; else delete j[iso2];
  _saveJournal(j);
}

function _haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dL = (lat2 - lat1) * Math.PI / 180;
  const dG = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dL/2) * Math.sin(dL/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dG/2) * Math.sin(dG/2);
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

function _buildBudgetEstimate() {
  if (!_tripPins || _tripPins.length === 0) return '';
  var html = '<div data-nas="margin-top:10px;padding:8px;background:rgba(201,168,76,0.08);border-radius:6px;border:1px solid rgba(201,168,76,0.2)">' +
    '<div data-nas="font-size:12px;letter-spacing:1.5px;color:var(--tx-goldq);text-transform:uppercase;margin-bottom:6px">Budget Estimator (ESTIMATED)</div>' +
    '<div data-nas="font-size:12px;color:var(--tx-soft);margin-bottom:6px">Enter days per destination:</div>';
  var totalBudget = 0, totalComfort = 0;
  _tripPins.forEach(function(pin, i) {
    var cd = (typeof COST_DETAILS !== 'undefined' && pin.iso2) ? COST_DETAILS[pin.iso2] : null;
    var budgetDay = cd ? ((cd.hostel||25) + (cd.meal||8)*3 + (cd.transport||5)) : 60;
    var comfortDay = cd ? (budgetDay * 2.2) : 130;
    var days = 7;
    totalBudget += budgetDay * days;
    totalComfort += comfortDay * days;
    var flag = typeof _countryFlag === 'function' ? _countryFlag(pin.iso2 || '') : '';
    var name = _esc(pin.name || pin.iso2 || ('Pin ' + (i+1)));
    html += '<div data-nas="display:flex;align-items:center;gap:6px;margin-bottom:4px">' +
      '<span data-nas="font-size:12px">' + flag + '</span>' +
      '<span data-nas="font-size:12px;color:var(--tx-sand);flex:1">' + name + '</span>' +
      '<span data-nas="font-size:12px;color:var(--tx-quiet)">~$' + Math.round(budgetDay) + '/day</span>' +
      '</div>';
  });
  html += '<div data-nas="margin-top:8px;padding-top:6px;border-top:1px solid rgba(201,168,76,0.15)">' +
    '<div data-nas="font-size:12px;color:var(--tx-quiet)">Est. 7 days each:</div>' +
    '<div data-nas="font-size:12px;color:var(--tx-good);font-weight:700;margin-top:2px">Budget: ~$' + Math.round(totalBudget) + '</div>' +
    '<div data-nas="font-size:12px;color:var(--tx-warn);font-weight:700">Comfort: ~$' + Math.round(totalComfort) + '</div>' +
    '</div></div>';
  return html;
}

function _buildPackingList() {
  if (!_tripPins || _tripPins.length === 0) return '';
  var items = {
    essentials: ['Passport','Visa documents','Travel insurance card','Emergency contacts','Phone + charger','Power bank','Local SIM or eSIM plan','Headphones','Reusable water bottle'],
    health: ['Prescription meds (2x supply)','First aid kit','Diarrhea tabs','Antihistamines','Sunscreen SPF 50+','Insect repellent','Hand sanitiser'],
    clothing: ['Comfortable walking shoes','Flip-flops','5x underwear','4x T-shirts','2x trousers/pants','Rain jacket or poncho','Versatile layer'],
    warm: ['Thermal base layers','Warm hat and gloves','Insulated jacket','Wool socks'],
    beach: ['Swimwear (x2)','Quick-dry towel','Reef-safe sunscreen','UV rash guard'],
    unsafe_water: ['Water purification tablets','Portable water filter (Sawyer etc.)','Extra bottled water budget'],
    poor_health: ['Vaccination certificates','Comprehensive medical kit','Travel doctor consultation pre-trip','Medical evacuation insurance'],
    active: ['Hiking boots','Trekking poles','Lightweight daypack','Microfibre towel'],
  };
  var pack = new Set(items.essentials);
  items.health.forEach(function(i){pack.add(i);});
  items.clothing.forEach(function(i){pack.add(i);});
  var hasWarm=false, hasBeach=false, hasUnsafeWater=false, hasPoorHealth=false, hasActive=false;
  _tripPins.forEach(function(pin) {
    var iso2 = pin.iso2 || '';
    if (typeof CD_TAPWATER !== 'undefined' && CD_TAPWATER[iso2] >= 2) hasUnsafeWater = true;
    if (typeof CD_HEALTHCARE !== 'undefined' && CD_HEALTHCARE[iso2] >= 3) hasPoorHealth = true;
    if (typeof CD_CLIMATE !== 'undefined' && CD_CLIMATE[iso2]) {
      var temp = CD_CLIMATE[iso2].temp[activeMonth];
      if (temp != null && temp < 10) hasWarm = true;
      if (temp != null && temp > 20) hasBeach = true;
    }
  });
  var activePoi = typeof POI_LAYERS !== 'undefined' ? Object.keys(POI_LAYERS).filter(function(k){return POI_LAYERS[k].active;}) : [];
  if (activePoi.some(function(k){return ['climbing','hiking','parks'].includes(k);})) hasActive = true;
  if (hasWarm) items.warm.forEach(function(i){pack.add(i);});
  if (hasBeach) items.beach.forEach(function(i){pack.add(i);});
  if (hasUnsafeWater) items.unsafe_water.forEach(function(i){pack.add(i);});
  if (hasPoorHealth) items.poor_health.forEach(function(i){pack.add(i);});
  if (hasActive) items.active.forEach(function(i){pack.add(i);});
  var arr = Array.from(pack);
  return '<div data-nas="margin-top:10px;padding:8px;background:rgba(255,255,255,0.04);border-radius:6px;border:1px solid rgba(255,255,255,0.08)">' +
    '<div data-nas="font-size:12px;letter-spacing:1.5px;color:var(--tx-goldq);text-transform:uppercase;margin-bottom:6px">Smart Packing List (' + arr.length + ' items)</div>' +
    '<div data-nas="columns:2;column-gap:10px">' +
    arr.map(function(item){return '<div data-nas="font-size:12px;color:var(--tx-sand);margin-bottom:2px;break-inside:avoid">✓ ' + _esc(item) + '</div>';}).join('') +
    '</div></div>';
}

function _togglePackingPanel() {
  var el = document.getElementById('packing-panel');
  if (!el) {
    el = document.createElement('div');
    el.id = 'packing-panel';
    el.style.cssText = 'position:fixed;right:12px;bottom:120px;width:280px;max-height:60vh;overflow-y:auto;background:rgba(14,11,6,0.97);border:1px solid rgba(201,168,76,0.3);border-radius:10px;padding:10px;z-index:1200;display:none';
    document.body.appendChild(el);
  }
  if (el.style.display === 'none' || el.style.display === '') {
    el.innerHTML = _buildPackingList();
    el.style.display = 'block';
  } else {
    el.style.display = 'none';
  }
}

function _buildRoutePanel() {
  const el = document.getElementById('trip-route-panel');
  if (!el) return;
  if (_tripPins.length < 2) { el.style.display = 'none'; return; }
  el.style.display = 'block';
  let totalKm = 0;
  let html = '<div data-nas="font-size:12px;color:var(--tx-goldq);letter-spacing:1.4px;text-transform:uppercase;margin-bottom:5px">ROUTE DISTANCES</div>';
  for (let i = 1; i < _tripPins.length; i++) {
    const prev = _tripPins[i - 1];
    const cur = _tripPins[i];
    const km = _haversineKm(prev.lat, prev.lng, cur.lat, cur.lng);
    totalKm += km;
    html += '<div data-nas="display:flex;align-items:center;gap:5px;padding:3px 0;border-bottom:1px solid rgba(201,168,76,0.06);font-size:12px">' +
      '<span data-nas="color:var(--tx-bad);font-weight:700;flex-shrink:0">' + i + '→' + (i+1) + '</span>' +
      '<span data-nas="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--tx-quiet)">' + _esc(prev.name) + ' → ' + _esc(cur.name) + '</span>' +
      '<span data-nas="color:var(--tx-gold);font-weight:600;white-space:nowrap">' + _dist(km) + '</span>' +
      '</div>';
  }
  html += '<div data-nas="margin-top:5px;text-align:right;font-size:12px;font-weight:700;color:var(--tx-gold)">Total: ' + _dist(totalKm) + '</div>';
  html += _buildBudgetEstimate();
  html += _buildPackingList();
  el.innerHTML = html;
}

function _renderTripPinMarker(pin, index) {
  if (_tripPinMarkers[pin.id]) _tripPinMarkers[pin.id].remove();
  const icon = L.divIcon({
    className: 'trip-pin-icon',
    html: `<div class="trip-pin-marker">
      <div class="trip-pin-bubble"><span class="trip-pin-num">${index + 1}</span></div>
      <div class="trip-pin-stem"></div>
      <div class="trip-pin-shadow"></div>
    </div>`,
    iconSize: [28, 40],
    iconAnchor: [14, 40],
  });
  const m = _naLabelMarker(L.marker([pin.lat, pin.lng], { icon, pane: 'markersPane', draggable: true }), 'Trip pin ' + (index + 1) + ': ' + pin.name);
  m.on('click', ev => {
    // While placing a new pin, clicks on existing pin markers are ignored so the
    // user can position the new pin precisely without accidentally triggering tooltips.
    if (_placingPin) return;
    ev.originalEvent.stopPropagation();
    _featureClicked = true;
    setTimeout(() => { _featureClicked = false; }, 10);

    const idx = _tripPins.findIndex(p => p.id === pin.id);
    // Build tooltip HTML: pin.name is escaped to prevent XSS
    const html = `<div class="tth">
      <h3 id="tt-name">📍 ${_esc(pin.name)}</h3>
      <div class="ts" id="tt-sub">Trip Pin #${idx + 1}</div>
      <div class="tm" id="tt-period">${pin.lat.toFixed(4)}, ${pin.lng.toFixed(4)}</div>
    </div>
    <div class="ttb" id="tt-body">
      <div id="trip-pin-tooltip-btns" data-nas="display:flex;gap:6px;margin-top:4px">
        <button id="tp-rename-btn" data-nas="flex:1;padding:5px;font-family:var(--fm);font-size:12px;background:rgba(201,168,76,0.08);border:1px solid var(--b1);border-radius:4px;color:var(--tx-gold);cursor:pointer">Rename</button>
        <button id="tp-delete-btn" data-nas="flex:1;padding:5px;font-family:var(--fm);font-size:12px;background:rgba(155,28,46,0.08);border:1px solid rgba(155,28,46,0.3);border-radius:4px;color:var(--tx-bad);cursor:pointer">Remove</button>
      </div>
    </div>`;
    toggleTooltip('trip-pin:' + pin.id, html, ev.originalEvent.clientX, ev.originalEvent.clientY);
    // Attach listeners programmatically, never use inline onclick with data from storage
    const ttEl = document.getElementById('tt');
    if (ttEl) {
      const rBtn = ttEl.querySelector('#tp-rename-btn');
      const dBtn = ttEl.querySelector('#tp-delete-btn');
      if (rBtn) rBtn.addEventListener('click', () => _renameTripPin(pin.id));
      if (dBtn) dBtn.addEventListener('click', () => _deleteTripPin(pin.id));
    }
  });
  m.on('drag', () => {
    // Live-follow: update the dragged pin's coordinates and re-point the route
    // line without rebuilding it, so the journey line tracks the cursor smoothly.
    const ll = m.getLatLng();
    const p = _tripPins.find(p => p.id === pin.id);
    if (!p) return;
    p.lat = ll.lat; p.lng = ll.lng;
    const latlngs = _tripPins.length >= 2 ? _buildRouteLatLngs() : [];
    if (_tripRouteLine) _tripRouteLine.setLatLngs(latlngs);
    if (_tripRouteCasing) _tripRouteCasing.setLatLngs(latlngs);
  });
  m.on('dragend', () => {
    const ll = m.getLatLng();
    const p = _tripPins.find(p => p.id === pin.id);
    if (p) { p.lat = ll.lat; p.lng = ll.lng; _saveTripPins(); _updateTripPlannerPanel(); }
  });
  m.addTo(map);
  _tripPinMarkers[pin.id] = m;
}

// Animated trip route line. Draws the journey as an ordered polyline through the
// trip pins, beneath the numbered markers: a soft gold casing for depth plus a
// flowing dashed line whose dashes "march" from the first pin toward the last,
// giving the route a clear sense of direction and travel. Continuous CSS dash
// animation means pin edits update geometry without a jarring re-draw, and the
// motion is disabled under prefers-reduced-motion (handled in CSS).
var _tripRouteLine = null;
var _tripRouteCasing = null;

function _clearTripRouteLine() {
  if (_tripRouteCasing) { _tripRouteCasing.remove(); _tripRouteCasing = null; }
  if (_tripRouteLine) { _tripRouteLine.remove(); _tripRouteLine = null; }
}

// Interpolate points along the GREAT CIRCLE between two coordinates (spherical
// slerp), so a journey line bows along the true shortest path the way flights
// do, rather than drawing a flat straight segment on the Mercator projection.
function _greatCirclePoints(lat1, lng1, lat2, lng2, n) {
  const toR = Math.PI / 180, toD = 180 / Math.PI;
  const p1 = lat1 * toR, l1 = lng1 * toR, p2 = lat2 * toR, l2 = lng2 * toR;
  const d = 2 * Math.asin(Math.sqrt(
    Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin((l2 - l1) / 2) ** 2));
  if (!d) return [[lat1, lng1], [lat2, lng2]];
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const f = i / n;
    const A = Math.sin((1 - f) * d) / Math.sin(d);
    const B = Math.sin(f * d) / Math.sin(d);
    const x = A * Math.cos(p1) * Math.cos(l1) + B * Math.cos(p2) * Math.cos(l2);
    const y = A * Math.cos(p1) * Math.sin(l1) + B * Math.cos(p2) * Math.sin(l2);
    const z = A * Math.sin(p1) + B * Math.sin(p2);
    pts.push([Math.atan2(z, Math.sqrt(x * x + y * y)) * toD, Math.atan2(y, x) * toD]);
  }
  return pts;
}

// Build the full route polyline as concatenated great-circle arcs through the
// pins. Longitudes are "unwrapped" (kept continuous across ±180°) so a route
// that crosses the antimeridian draws the short way instead of streaking across
// the whole map.
function _buildRouteLatLngs() {
  let out = [];
  let prevLng = null;
  for (let i = 0; i < _tripPins.length - 1; i++) {
    const a = _tripPins[i], b = _tripPins[i + 1];
    const km = (typeof _haversineKm === 'function') ? _haversineKm(a.lat, a.lng, b.lat, b.lng) : 0;
    const segs = Math.max(8, Math.min(128, Math.round(km / 120)));
    const arc = _greatCirclePoints(a.lat, a.lng, b.lat, b.lng, segs);
    arc.forEach((pt, j) => {
      if (i > 0 && j === 0) return; // skip duplicate junction point
      let lng = pt[1];
      if (prevLng !== null) { while (lng - prevLng > 180) lng -= 360; while (lng - prevLng < -180) lng += 360; }
      prevLng = lng;
      out.push([pt[0], lng]);
    });
  }
  return out;
}

// The route must stay SVG even under map-wide preferCanvas: its marching-dots
// effect is a CSS animation on the path element's stroke-dashoffset, and the
// na-route-* classNames only exist on real DOM nodes.
var _routeSvgRenderer = null;
function _renderTripRouteLine() {
  if (!map) return;
  _clearTripRouteLine();
  if (!_tripPins || _tripPins.length < 2) return;
  if (!_routeSvgRenderer) _routeSvgRenderer = L.svg({ pane: 'routePane' });
  const latlngs = _buildRouteLatLngs();
  _tripRouteCasing = L.polyline(latlngs, {
    pane: 'routePane', interactive: false, className: 'na-route-casing', renderer: _routeSvgRenderer,
    color: '#c9a84c', weight: 6, opacity: 0.16, lineCap: 'round', lineJoin: 'round',
  }).addTo(map);
  _tripRouteLine = L.polyline(latlngs, {
    pane: 'routePane', interactive: false, className: 'na-route-flow', renderer: _routeSvgRenderer,
    color: '#e8d5a3', weight: 2.4, opacity: 0.92, dashArray: '1 11', lineCap: 'round',
  }).addTo(map);
}

function _renderAllTripPins() {
  _tripPins.forEach((pin, i) => _renderTripPinMarker(pin, i));
  _renderTripRouteLine();
}

function _deleteTripPin(id) {
  _tripPins = _tripPins.filter(p => p.id !== id);
  if (_tripPinMarkers[id]) { _tripPinMarkers[id].remove(); delete _tripPinMarkers[id]; }
  _saveTripPins();
  _updateTripPlannerPanel();
  _reRenderAllPinNumbers();
  const tt = document.getElementById('tt');
  if (tt) tt.style.display = 'none';
}

function _renameTripPin(id) {
  const pin = _tripPins.find(p => p.id === id);
  if (!pin) return;
  // Replace the rename button area with an inline input (non-blocking, mobile-safe)
  const btnArea = document.getElementById('trip-pin-tooltip-btns');
  if (!btnArea) return;
  btnArea.innerHTML = '';
  const input = document.createElement('input');
  input.type = 'text';
  input.value = pin.name;
  input.maxLength = 120;
  input.style.cssText = 'flex:1;background:rgba(14,11,6,0.9);border:1px solid var(--b2);border-radius:4px;color:var(--tx-sand);font-family:var(--fm);font-size:12px;padding:4px 7px;outline:none;min-width:0';
  const saveBtn = document.createElement('button');
  saveBtn.textContent = 'Save';
  saveBtn.style.cssText = 'padding:4px 9px;font-family:var(--fm);font-size:12px;background:rgba(201,168,76,0.12);border:1px solid var(--b2);border-radius:4px;color:var(--tx-gold);cursor:pointer;white-space:nowrap';
  const doSave = () => {
    const v = input.value.trim();
    if (v) {
      pin.name = v.slice(0, 120);
      _saveTripPins();
      _reRenderAllPinNumbers();
      _updateTripPlannerPanel();
    }
    const tt = document.getElementById('tt');
    if (tt) tt.style.display = 'none';
  };
  saveBtn.addEventListener('click', doSave);
  input.addEventListener('keydown', e => { if (e.key === 'Enter') doSave(); if (e.key === 'Escape') { e.preventDefault(); hideTooltip(); } });
  btnArea.style.display = 'flex';
  btnArea.appendChild(input);
  btnArea.appendChild(saveBtn);
  setTimeout(() => input.focus(), 50);
}

function _reRenderAllPinNumbers() {
  Object.values(_tripPinMarkers).forEach(m => m.remove());
  _tripPinMarkers = {};
  _renderAllTripPins();
}

function _updateTripPlannerPanel() {
  const list = document.getElementById('trip-pin-list');
  if (!list) return;
  list.innerHTML = '';
  if (_tripPins.length === 0) {
    list.innerHTML = '<li data-nas="font-size:12px;color:var(--tx-goldq);text-align:center;padding:8px 0">No pins placed yet.</li>';
    return;
  }
  _tripPins.forEach((pin, i) => {
    // Build list item using DOM methods, never innerHTML with pin.name (XSS risk)
    const li = document.createElement('li');
    li.className = 'trip-pin-item';

    const numSpan = document.createElement('span');
    numSpan.className = 'trip-pin-item-num';
    numSpan.textContent = i + 1;

    const nameSpan = document.createElement('span');
    nameSpan.style.cssText = 'flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
    // Prefix the country flag when the pin remembers which country it belongs to.
    const _pinFlag = (pin.iso2 && typeof getFlag === 'function') ? getFlag(pin.iso2) : '';
    nameSpan.textContent = (_pinFlag ? _pinFlag + ' ' : '') + pin.name;   // textContent: safe, no HTML parsing
    nameSpan.addEventListener('click', () => {
      if (map) map.flyTo([pin.lat, pin.lng], Math.max(map.getZoom(), 8), { duration: 0.8 });
    });

    const delBtn = document.createElement('button');
    delBtn.className = 'trip-pin-item-del';
    delBtn.title = 'Remove pin';
    delBtn.textContent = '✕';
    delBtn.addEventListener('click', () => _deleteTripPin(pin.id));

    li.appendChild(numSpan);
    li.appendChild(nameSpan);
    li.appendChild(delBtn);
    list.appendChild(li);
  });
  _buildRoutePanel();
}

function initTripPlanner() {
  // _tripPins is already loaded (boot calls _loadTripPins, then initURLState adds a link's pins).
  // Loading again here used to throw the link's pins away.

  // Add the floating trip planner button
  const floatBtn = document.createElement('button');
  floatBtn.id = 'btn-trip-planner';
  floatBtn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><use href="#icon-planner"/></svg> Trip Planner';
  floatBtn.title = 'Plan your trip with pins';
  document.body.appendChild(floatBtn);

  // Create the trip panel
  const panel = document.createElement('div');
  panel.id = 'trip-panel';
  panel.innerHTML = `
    <div id="trip-panel-title">${naIcon('pin', 18)} Trip Planner</div>
    <ol id="trip-pin-list"></ol>
    <div id="trip-panel-actions">
      <button id="btn-add-pin" class="trip-action-btn">+ Add Pin</button>
      <button id="btn-clear-pins" class="trip-action-btn">Clear All</button>
    </div>
    <div id="trip-hint">Click the map while "Add Pin" is active to place a waypoint. Drag pins to reposition.</div>
  `;
  panel.insertAdjacentHTML('beforeend', '<div id="trip-route-panel" data-nas="display:none;margin-top:8px;padding:6px 8px;background:rgba(201,168,76,0.04);border:1px solid rgba(201,168,76,0.10);border-radius:6px"></div>');
  document.body.appendChild(panel);

  // Render existing pins
  _renderAllTripPins();
  _updateTripPlannerPanel();
  if (typeof naDataMountUI === 'function') naDataMountUI();   // Export / Import (app-17-data.js)

  // Float button toggles the panel
  floatBtn.addEventListener('click', e => {
    e.stopPropagation();
    panel.classList.toggle('open');
  });

  // Add Pin button: toggles continuous placement mode.
  document.getElementById('btn-add-pin').addEventListener('click', () => {
    _setPlacingPin(!_placingPin);
    // Make sure the panel is open so the user can see the pin list grow.
    if (_placingPin) panel.classList.add('open');
  });

  // Clear All button: two-click confirmation (no blocking window.confirm)
  let _clearPending = false;
  document.getElementById('btn-clear-pins').addEventListener('click', () => {
    if (_tripPins.length === 0) return;
    if (!_clearPending) {
      _clearPending = true;
      const btn = document.getElementById('btn-clear-pins');
      btn.textContent = 'Tap again to confirm';
      btn.style.color = '#e88888';
      setTimeout(() => {
        _clearPending = false;
        if (btn) { btn.textContent = 'Clear All'; btn.style.color = ''; }
      }, 2500);
      return;
    }
    _clearPending = false;
    _tripPins.forEach(p => { if (_tripPinMarkers[p.id]) _tripPinMarkers[p.id].remove(); });
    _tripPins = [];
    _tripPinMarkers = {};
    _saveTripPins();
    _updateTripPlannerPanel();
    const btn = document.getElementById('btn-clear-pins');
    if (btn) { btn.textContent = 'Clear All'; btn.style.color = ''; }
  });

  // Share button: copies current URL (with encoded pins) to clipboard
  const shareBtn = document.createElement('button');
  shareBtn.id = 'btn-share-trip';
  shareBtn.className = 'trip-action-btn';
  shareBtn.textContent = '📤 Share';
  shareBtn.style.cssText = 'background:rgba(14,165,233,0.08);border:1px solid rgba(14,165,233,0.25);color:var(--tx-info);';
  shareBtn.addEventListener('click', function() {
    if (_tripPins.length === 0) { shareBtn.textContent = 'No pins!'; setTimeout(function(){shareBtn.textContent='📤 Share';},1500); return; }
    updateURLState();
    var _failed = function() { if (typeof na_toast === 'function') na_toast('Copy failed: copy the address bar instead.'); };
    try {
      navigator.clipboard.writeText(window.location.href).then(function() {
        shareBtn.textContent = '✓ Copied!';
        setTimeout(function(){ shareBtn.textContent = '📤 Share'; }, 2000);
      }).catch(_failed);
    } catch(_e) { _failed(); }
  });
  document.getElementById('trip-panel-actions').appendChild(shareBtn);

  // Packing List button: toggles the floating packing panel
  const packingBtn = document.createElement('button');
  packingBtn.id = 'btn-packing-list';
  packingBtn.className = 'trip-action-btn';
  packingBtn.textContent = 'Packing List';
  packingBtn.style.cssText = 'background:rgba(201,168,76,0.08);border:1px solid rgba(201,168,76,0.25);color:var(--tx-gold);';
  packingBtn.addEventListener('click', function() { _togglePackingPanel(); });
  document.getElementById('trip-panel-actions').appendChild(packingBtn);

  // Share Trip card button: copies a human-readable trip card to clipboard
  const shareTripCardBtn = document.createElement('button');
  shareTripCardBtn.id = 'btn-share-trip-card';
  shareTripCardBtn.className = 'trip-action-btn';
  shareTripCardBtn.textContent = '📤 Share Trip';
  shareTripCardBtn.style.cssText = 'background:rgba(236,72,153,0.08);border:1px solid rgba(236,72,153,0.25);color:var(--tx-lux);';
  shareTripCardBtn.addEventListener('click', function() { _shareTrip(); });
  document.getElementById('trip-panel-actions').appendChild(shareTripCardBtn);

  // Map click handler: place a pin whenever "Add Pin" mode is active.
  //
  // Pin placement takes priority over every feature tooltip: the country / admin /
  // territory / city click handlers now bail out early while _placingPin is true
  // (see their handlers), so they neither open a tooltip nor set _featureClicked.
  // That means a click anywhere over land drops a pin instead of being swallowed
  // by the full-coverage country polygon underneath the cursor: the bug that
  // made pin placement impossible.
  //
  // Placement is CONTINUOUS: each click adds the next waypoint and we stay in
  // placing mode, so a multi-stop trip is just click-click-click. The user exits
  // by pressing the "Add Pin" toggle again (now labelled "✓ Done") or Escape.
  if (map) {
    map.on('click', e => {
      if (!_placingPin) return;
      _placeTripPinAt(e.latlng.lat, e.latlng.lng);
    });
    // Escape leaves placing mode without dropping a pin.
    document.addEventListener('keydown', ev => {
      if (ev.key === 'Escape' && _placingPin) { ev.preventDefault(); _setPlacingPin(false); }
    });
  }
}

// Drop a waypoint at the given coordinates and refresh the panel + route line,
// keeping placing mode active for the next click.
function _placeTripPinAt(lat, lng, label, iso2) {
  const name = (label && String(label).trim()) ? String(label).slice(0, 120) : `Pin ${_tripPins.length + 1}`;
  const pin = { id: 'tp_' + Date.now() + '_' + _tripPins.length, lat, lng, name };
  if (iso2 && iso2 !== '-99') pin.iso2 = iso2;   // remember which country this waypoint belongs to
  _tripPins.push(pin);
  _saveTripPins();
  _renderTripPinMarker(pin, _tripPins.length - 1);
  _renderTripRouteLine();
  _updateTripPlannerPanel();
  const hint = document.getElementById('trip-hint');
  if (hint) hint.textContent = `Placed ${_tripPins.length} pin${_tripPins.length === 1 ? '' : 's'}. Keep clicking to add more · drag to reposition · press "✓ Done" or Esc to finish.`;
}

// Single source of truth for entering/leaving pin-placement mode, so the button
// label, cursor, hint, and panel state never drift apart.
function _setPlacingPin(on) {
  _placingPin = !!on;
  const addBtn = document.getElementById('btn-add-pin');
  if (addBtn) {
    addBtn.classList.toggle('placing', _placingPin);
    addBtn.textContent = _placingPin ? '✓ Done' : '+ Add Pin';
  }
  const hint = document.getElementById('trip-hint');
  if (hint) hint.textContent = _placingPin
    ? 'Click anywhere on the map to drop a waypoint. Keep clicking to add more.'
    : (_tripPins.length ? 'Drag pins to reposition · click "Add Pin" to add more.' : 'Click "Add Pin", then tap the map to place your first waypoint.');
  if (map) map.getContainer().style.cursor = _placingPin ? 'crosshair' : '';
}

let _ttX = 0, _ttY = 0;

// ─── Comparison panel state ───────────────────────────────────────────────────
let _naOpenCompare = false;   // a #compare= link opens the panel on the next refresh()
let pinnedCountries = [];   // ordered list of ISO-2 codes pinned to comparison

// ─── Map Init ────────────────────────────────────────────────────────────────
function initMap() {
  // #map is a flex child of <body>: it fills exactly the space below #topbar.
  // No JS height calculation needed; CSS flexbox handles it automatically.
  map = L.map('map', {
    center: [20, 0],
    zoom: 2,
    minZoom: 2,
    maxZoom: 18,
    worldCopyJump: true,        // snap back to primary copy when panning past ±180°
    // Latitude-only clamp: matches the -75/83 world bounds used below for
    // min-zoom/fit-bounds, keeping the view off the blank polar space past real
    // tile coverage. Longitude is left at ±Infinity (i.e. unclamped) on purpose:
    // clamping it too would fight worldCopyJump's own ±180 wrap-around correction
    // right at the date line, since the two features both react to 'moveend'.
    maxBounds: L.latLngBounds([-75, -Infinity], [83, Infinity]),
    maxBoundsViscosity: 0.85,   // resist panning into blank polar/edge areas
    // MUST stay false. preferCanvas was tried (2026-06-10) and reverted: with
    // this app's stacked custom panes Leaflet creates one full-viewport canvas
    // PER PANE, and only the topmost canvas under the cursor hit-tests its own
    // layers: DOM clicks never reach the canvases beneath, which killed every
    // country/admin-1/admin-2 polygon click (the politicalPane canvas sat over
    // the choroplethPane). Re-enabling requires solving cross-canvas event
    // forwarding first.
    preferCanvas: false,
  });
  window.naMap = map;   // expose Leaflet instance (window.map is the #map div) for URL view-state + tests

  // Prevent zooming out past the point where the full world is visible.
  // Recalculates on every resize so it works correctly across screen sizes.
  // Deferred via map.whenReady() so Leaflet has performed a layout pass and
  // map.getSize() returns real pixel dimensions (not {x:0,y:0}).
  const WORLD_BOUNDS = L.latLngBounds([-75, -180], [83, 180]);
  function lockWorldMinZoom() {
    const z = map.getBoundsZoom(WORLD_BOUNDS);
    if (z > 0) map.setMinZoom(z);   // guard: ignore degenerate zero-size result
  }
  map.whenReady(function () {
    lockWorldMinZoom();
    // Frame the whole world on first load, centered for whatever viewport the
    // visitor has: a fixed center/zoom left mobile widths (and anything not
    // near [22,14]) looking at little more than Africa/Europe with the rest
    // of the world cropped off. Skipped when a URL hash already requested a
    // specific view (#zoom=&center=), which is applied right after boot.
    if (!_pendingView) map.fitBounds(WORLD_BOUNDS);
  });
  map.on('resize', lockWorldMinZoom);

  // climatePane sits BELOW all choropleth panes: climate-zone polygons are
  // a background texture; country/province/county fills render above them.
  map.createPane('climatePane');
  map.getPane('climatePane').style.zIndex = '290';
  map.getPane('climatePane').style.pointerEvents = 'auto';

  // admin2Pane: county/municipality fills sit above climate zones but below
  // province/country fills so province borders remain visually dominant.
  map.createPane('admin2Pane');
  map.getPane('admin2Pane').style.zIndex = '295';
  map.getPane('admin2Pane').style.pointerEvents = 'auto';

  map.createPane('choroplethPane');
  map.getPane('choroplethPane').style.zIndex = '300';
  map.getPane('choroplethPane').style.pointerEvents = 'auto';

  map.createPane('politicalPane');
  map.getPane('politicalPane').style.zIndex = '350';
  map.getPane('politicalPane').style.pointerEvents = 'auto';

  // glyphPane: multi-layer "enamel chip" glyphs sit above borders/fills but below
  // city markers, so city discovery dots remain clickable on top of a glyph cluster.
  map.createPane('glyphPane');
  map.getPane('glyphPane').style.zIndex = '360';
  map.getPane('glyphPane').style.pointerEvents = 'auto';

  // routePane: the animated trip route line draws beneath the numbered trip-pin
  // markers (markersPane, z400) but above glyphs/fills, and never intercepts clicks.
  map.createPane('routePane');
  map.getPane('routePane').style.zIndex = '392';
  map.getPane('routePane').style.pointerEvents = 'none';

  map.createPane('markersPane');
  map.getPane('markersPane').style.zIndex = '400';

  map.createPane('transportPane');
  map.getPane('transportPane').style.zIndex = '310';
  map.getPane('transportPane').style.pointerEvents = 'none';

  // parkPane: green vector park borders sit above the transport tile overlay but
  // below markers so they are interactive without blocking city / border markers.
  map.createPane('parkPane');
  map.getPane('parkPane').style.zIndex = '320';
  map.getPane('parkPane').style.pointerEvents = 'auto';

  map.createPane('labelPane');
  map.getPane('labelPane').style.zIndex = '450';
  map.getPane('labelPane').style.pointerEvents = 'none';

  // Invalidate Leaflet's tile cache when the window is resized (orientation
  // change, panel resize) so tiles fill the new dimensions cleanly.
  // Debounced: invalidateSize() forces a full size recompute + pane reflow, and
  // resize fires continuously during window drags / mobile orientation changes.
  let _resizeDebounce = null;
  window.addEventListener('resize', () => {
    clearTimeout(_resizeDebounce);
    _resizeDebounce = setTimeout(() => { if (map) map.invalidateSize(); }, 150);
  }, { passive: true });

  // Basemap tile configurations: satellite is the default; user can switch in Preferences.
  // CARTO's free raster tiles (basemaps.cartocdn.com) were removed in favour of Esri's keyless
  // services because CARTO now answers EVERY tile request with one fixed "API KEY REQUIRED"
  // image. It arrives as HTTP 200, so Leaflet's tileerror never fires and the watermark shows
  // on top of the map. maxNativeZoom values below were measured per service: past them Esri
  // serves a constant placeholder tile instead of a 404.
  var ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services/';
  // Place-name overlays. Streets and Terrain already print their own names, so they get no
  // overlay (it would draw every label twice); labels:null marks that.
  // holder: the credit is skipped when the basemap's own attribution already names that holder.
  var LABELS_IMAGERY = { url: ESRI + 'Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', maxNativeZoom: 19, opacity: 0.85, holder: 'Esri', credit: 'Labels &copy; Esri' };
  var LABELS_DARK    = { url: ESRI + 'Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',     maxNativeZoom: 16, opacity: 0.85, holder: 'Esri', credit: 'Labels &copy; Esri' };
  var BASEMAP_CONFIGS = {
    satellite: {
      url: ESRI + 'World_Imagery/MapServer/tile/{z}/{y}/{x}',
      attribution: 'Tiles &copy; Esri, Maxar, Earthstar Geographics',
      maxZoom: 19, maxNativeZoom: 19, labels: LABELS_IMAGERY,
    },
    streets: {
      url: ESRI + 'World_Street_Map/MapServer/tile/{z}/{y}/{x}',
      attribution: 'Tiles &copy; Esri, HERE, Garmin, &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19, maxNativeZoom: 19, labels: null,
    },
    dark: {
      url: ESRI + 'Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
      attribution: 'Tiles &copy; Esri, HERE, Garmin, &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19, maxNativeZoom: 16, labels: LABELS_DARK,
    },
    nightlights: {
      // NASA GIBS: VIIRS City Lights / Black Marble. Keyless public WMTS, static
      // composite (no date dimension). Earth from space at night: city lights and lit
      // coastlines. Native to z8; maxNativeZoom upscales deeper zooms instead of 404.
      url: 'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_CityLights_2012/default/GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpg',
      attribution: 'Earth at Night: NASA Earth Observatory / GIBS (VIIRS City Lights)',
      maxZoom: 19, maxNativeZoom: 8, labels: LABELS_IMAGERY,
    },
    terrain: {
      // OpenTopoMap: keyless topographic relief (Google-Terrain-like). Native to
      // z17; maxNativeZoom lets Leaflet upscale tiles to z19 instead of 404-ing.
      url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
      attribution: 'Map data: &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, SRTM | Style: &copy; <a href="https://opentopomap.org">OpenTopoMap</a> (CC-BY-SA)',
      maxZoom: 19, maxNativeZoom: 17, subdomains: 'abc', labels: null,
    },
  };
  window._BASEMAP_CONFIGS = BASEMAP_CONFIGS;  // expose for na_setBasemap

  // The MAP always opens on satellite, even though the UI/menu defaults to dark.
  // A dark/night basemap left in storage from a prior session is reset to
  // satellite at launch (the dark theme must not pull the map into a dark map).
  if (_mapStyle === 'dark' || _mapStyle === 'nightlights') {
    _mapStyle = 'satellite';
    try { NA_LS.setItem('na_mapstyle', 'satellite'); } catch (e) {}
  }
  var style = (_mapStyle && BASEMAP_CONFIGS[_mapStyle]) ? _mapStyle : 'satellite';
  _mapStyle = style;   // an unknown stored value must not outlive this line (labels and credits key off it)
  _basemapLayer = na_newBasemapLayer(BASEMAP_CONFIGS[style]).addTo(map);
  na_watchBasemap(_basemapLayer, style);

  // Place-labels overlay, kept in a reference so it can be toggled on/off independently of
  // the basemap (the on-map switcher exposes a Labels control). Built per basemap style.
  na_applyLabelLayer();
}

// ─── Month Selector ───────────────────────────────────────────────────────────
function buildMonthSelector() {
  const container = document.getElementById('months');
  let dragging = false;
  let dragStart = null;

  MONTHS.forEach((m, i) => {
    const btn = document.createElement('button');
    btn.className = 'mb';
    btn.textContent = m;
    btn.dataset.idx = i;
    // Accessible name starts with the visible text (WCAG 2.5.3): "Jan, January".
    var _full = (typeof MONTHS_F !== 'undefined' && MONTHS_F[i]) ? MONTHS_F[i] : m;
    btn.setAttribute('aria-label', _full.toLowerCase() === String(m).toLowerCase() ? m : (m + ', ' + _full));
    // Keyboard activation: the mouse path uses mousedown for drag-select, which
    // keyboard cannot reach, so Enter/Space explicitly selects the single month.
    btn.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setMonth(i); }
    });

    btn.addEventListener('mousedown', e => {
      e.preventDefault();
      dragging = true;
      dragStart = i;
      setMonth(i);
    });

    btn.addEventListener('mouseover', () => {
      if (!dragging) return;
      const a = Math.min(dragStart, i);
      const b = Math.max(dragStart, i);
      selectedMonths = new Set();
      for (let j = a; j <= b; j++) selectedMonths.add(j);
      yearMode = false;
      activeMonth = dragStart;
      syncMonthButtons();
      refresh();
    });

    container.appendChild(btn);
  });

  const yearBtn = document.createElement('button');
  yearBtn.id = 'btn-year';
  yearBtn.textContent = 'ALL YEAR';
  yearBtn.setAttribute('aria-label', 'All year: toggle year-round selection');
  yearBtn.addEventListener('click', () => {
    yearMode = !yearMode;
    if (yearMode) {
      selectedMonths = new Set([0,1,2,3,4,5,6,7,8,9,10,11]);
    } else {
      selectedMonths = new Set([activeMonth]);
    }
    syncMonthButtons();
    refresh();
  });
  container.appendChild(yearBtn);

  document.addEventListener('mouseup', () => { dragging = false; dragStart = null; });

  syncMonthButtons();
  naInitMonthPill(container);
}

// NA-DESIGN2: on a phone the 12 months and "All year" sit behind one button that shows the choice
// (the leaders keep one chip for a choice of this kind). Wider screens keep the strip; the button is
// hidden there by CSS. The strip itself is the same element, so drag, keys and links work as before.
function naInitMonthPill(strip) {
  var box = document.getElementById('na-header-months');
  var pill = document.getElementById('na-month-pill');
  var txt = document.getElementById('na-month-pill-text');
  if (!box || !pill || !txt) return;
  function label() {
    var on = strip.querySelectorAll('.mb.on, .mb.range');
    var all = document.getElementById('btn-year');
    var t = '';
    if (all && all.classList.contains('on')) t = all.textContent;
    else if (on.length === 1) t = on[0].textContent;
    else if (on.length > 1) t = on[0].textContent + '-' + on[on.length - 1].textContent;
    txt.textContent = t;
    var name = (typeof _t === 'function' && _t('hdr.months')) || 'Months';
    if (name === 'hdr.months') name = 'Months';
    pill.setAttribute('aria-label', t ? t + ', ' + name : name);
  }
  function setOpen(o) {
    box.classList.toggle('open', !!o);
    pill.setAttribute('aria-expanded', o ? 'true' : 'false');
  }
  pill.addEventListener('click', function (e) { e.stopPropagation(); setOpen(!box.classList.contains('open')); });
  // A single month ends the choice; a drag or "All year" keeps the grid open until the visitor is done.
  strip.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.mb');
    if (b && box.classList.contains('open')) setTimeout(function () { setOpen(false); }, 120);
  });
  document.addEventListener('click', function (e) {
    if (box.classList.contains('open') && !box.contains(e.target)) setOpen(false);
  });
  new MutationObserver(label).observe(strip, { attributes: true, attributeFilter: ['class'], childList: true, subtree: true, characterData: true });
  window.addEventListener('resize', function () { if (box.classList.contains('open') && window.innerWidth > 767) setOpen(false); });
  label();
}

function setMonth(i) {
  activeMonth = i;
  yearMode = false;
  selectedMonths = new Set([i]);
  syncMonthButtons();
  refresh();
  if (POI_LAYERS.holidays && POI_LAYERS.holidays.active) _renderHolidayMarkers();
  if (typeof naRedrawClimateWheels === 'function') naRedrawClimateWheels();
  updateURLState();
  saveState();
}

// The month strip scrolls on a phone and used to open at January. Put the chosen month in its middle. Not
// scrollIntoView: that can move the page as well.
function showActiveMonth() {
  const strip = document.getElementById('months');
  const on = strip && !yearMode && strip.querySelector('.mb.on');
  if (!on || strip.scrollWidth <= strip.clientWidth) return;
  const a = on.getBoundingClientRect(), b = strip.getBoundingClientRect();
  strip.scrollLeft += (a.left + a.width / 2) - (b.left + b.width / 2);
}
window.addEventListener('resize', showActiveMonth);

function syncMonthButtons() {
  const btns = document.querySelectorAll('.mb');
  btns.forEach(btn => {
    const i = parseInt(btn.dataset.idx);
    btn.classList.remove('on', 'range');
    if (yearMode) {
      btn.classList.add('range');
    } else if (selectedMonths.size === 1 && selectedMonths.has(i)) {
      btn.classList.add('on');
    } else if (selectedMonths.size > 1 && selectedMonths.has(i)) {
      const arr = [...selectedMonths].sort((a,b) => a-b);
      if (i === arr[0] || i === arr[arr.length-1]) btn.classList.add('on');
      else btn.classList.add('range');
    }
    btn.setAttribute('aria-pressed', (yearMode || selectedMonths.has(i)) ? 'true' : 'false');
  });
  showActiveMonth();
  const yearBtn = document.getElementById('btn-year');
  if (yearBtn) { yearBtn.classList.toggle('on', yearMode); yearBtn.setAttribute('aria-pressed', yearMode ? 'true' : 'false'); }
}

// ─── Layer Buttons ────────────────────────────────────────────────────────────
// Primary layers always visible in the topbar row.
const PRIMARY_LAYER_KEYS = ['weather','safety','cost','internet','visa'];
// All secondary layer keys (kept for reference / legacy functions).
const SECONDARY_LAYER_KEYS = ['health','beaches','family','solo','remote','crowds','corrupt','disaster','lgbtq','vaccines','road'];

// Category groups: each becomes a dropdown button in the topbar row.
const CAT_GROUPS = [
  { id:'health-safety', label:'Health & Safety', icon:'health', keys:['health','vaccines','road','corrupt','disaster','healthcare','femalesafety','malaria'] },
  { id:'lifestyle',     label:'Lifestyle',       icon:'person', keys:['solo','lgbtq','family','remote','kids','cannabis','nomad','nightlife'] },
  { id:'local-info',    label:'Local Info',      icon:'info', keys:['english','tapwater','airquality','scam','tipping'] },
  { id:'environment',   label:'Environment',     icon:'leaf', keys:['parks','beaches','crowds'] },
];

// Canonical layer toggle: the single entry point every layer surface routes
// through (topbar pills, sidebar items, mobile sheet, keyboard shortcuts). Handles
// choropleth layers and the elevation tile overlay uniformly: refresh() applies
// toggleElevationLayer(activeLayers.has('elevation')), so no special-casing here.
function toggleLayer(key) {
  if (!key) return;
  // The Visitors pin overlay keeps its own on/off flag (see _naVisitors); everything else below,
  // refresh() included, then treats it like any other layer surface.
  if (key === 'visitors') {
    _naVisitors.active = !_naVisitors.active;
    if (_naVisitors.active && _naVisitors.state === 'error') _naVisitors.state = 'idle';   // retry after a failed load
  }
  else if (activeLayers.has(key)) activeLayers.delete(key);
  else activeLayers.add(key);
  const pill = document.querySelector('.lb[data-key="' + key + '"]');
  if (pill) { pill.classList.toggle('on', _naLayerOn(key)); pill.setAttribute('aria-pressed', _naLayerOn(key) ? 'true' : 'false'); }
  _announceLayerToggle(key);
  syncMoreButtonState();
  syncCatButtons();
  refresh();
  _renderNYCCrime();
  updateURLState();
  saveState();
}

function makeLbButton(key, layer) {
  const btn = document.createElement('button');
  btn.className = 'lb' + (activeLayers.has(key) ? ' on' : '');
  btn.setAttribute('aria-pressed', activeLayers.has(key) ? 'true' : 'false');
  btn.dataset.key = key;
  // When active the chip shows only the emoji, so keep the name reachable.
  btn.title = _layerName(key);
  btn.setAttribute('aria-label', _layerName(key));
  btn.setAttribute('data-i18n-title', 'layer.' + key);
  btn.setAttribute('data-i18n-aria', 'layer.' + key);
  if (layer.color) btn.style.setProperty('--lb-color', layer.color);
  const emoji = naMedEl(NA_ICON_OF[key], 'na-med-s');
  const name  = document.createElement('span');
  name.className = 'lb-name';
  name.setAttribute('data-i18n', 'layer.' + key);
  name.textContent = _layerName(key);
  btn.appendChild(emoji);
  btn.appendChild(name);
  btn.addEventListener('click', () => { toggleLayer(key); });
  return btn;
}

function syncMoreButtonState() {
  // Legacy stub: kept so any saved references don't throw.
  // Category buttons now handle their own active state.
}
function syncCatButtons() {
  CAT_GROUPS.forEach(group => {
    const btn = document.getElementById('cat-btn-' + group.id);
    if (!btn) return;
    const anyOn = group.keys.some(k => activeLayers.has(k));
    btn.classList.toggle('has-active', anyOn);
  });
}

function initVisaPassportGroup() {
  // Move the Visa Access layer button out of the primary layers row
  // and into the dedicated Visa & Passport group for visual clarity.
  const wrap = document.getElementById('visa-btn-wrap');
  if (!wrap) return;
  const visaBtn = document.querySelector('.lb[data-key="visa"]');
  if (visaBtn) wrap.appendChild(visaBtn);
}

function buildLayerButtons() {
  const container = document.getElementById('layers');

  // ── Primary layer buttons ──────────────────────────────────────────────────
  PRIMARY_LAYER_KEYS.forEach(key => {
    const layer = LAYERS[key];
    if (!layer) return;
    container.appendChild(makeLbButton(key, layer));
  });

  // ── Category dropdown buttons (one per group) ──────────────────────────────
  CAT_GROUPS.forEach(group => {
    const catBtn = document.createElement('button');
    catBtn.id = 'cat-btn-' + group.id;
    catBtn.className = 'cat-btn';
    catBtn.innerHTML = `${naMed(group.icon, 'na-med-s')}<span data-i18n="cat.${group.id}">${_catLabel(group.id)}</span><span data-nas="font-size:12px;opacity:0.6">▾</span>`;
    const anyOn = group.keys.some(k => activeLayers.has(k));
    catBtn.classList.toggle('has-active', anyOn);

    const catDd = document.createElement('div');
    catDd.id = 'cat-dd-' + group.id;
    catDd.className = 'cat-dropdown';
    catDd.style.cssText = 'position:fixed;z-index:1600;background:var(--panel);border:1px solid var(--b2);border-radius:10px;padding:10px;display:none;flex-direction:column;gap:4px;min-width:185px;max-width:250px;box-shadow:0 10px 36px rgba(0,0,0,.88);-webkit-backdrop-filter:blur(20px);backdrop-filter:blur(20px);max-height:80vh;overflow-y:auto;scrollbar-width:thin;scrollbar-color:rgba(201,168,76,0.3) transparent';
    document.body.appendChild(catDd);

    // Group header label
    const lbl = document.createElement('div');
    lbl.className = 'more-dropdown-label';
    lbl.setAttribute('data-i18n', 'cat.' + group.id);
    lbl.textContent = _catLabel(group.id);
    catDd.appendChild(lbl);

    // Layer buttons for this group
    group.keys.forEach(key => {
      const layer = LAYERS[key];
      if (!layer) return;
      const lb = makeLbButton(key, layer);
      lb.addEventListener('click', () => syncCatButtons());
      catDd.appendChild(lb);
    });

    catBtn.addEventListener('click', e => {
      e.stopPropagation();
      _openDropdown(catDd, catBtn);
    });

    container.appendChild(catBtn);
  });

  // ── 🛂 Borders (standalone: was inside Overlays dropdown) ────────────────
  const borderBtn = document.createElement('button');
  borderBtn.id = 'btn-borders';
  borderBtn.className = 'lb';
  borderBtn.appendChild(naMedEl('visa', 'na-med-s')); const bn = document.createElement('span'); bn.className = 'lb-name'; bn.textContent = 'Borders'; borderBtn.appendChild(bn);
  borderBtn.classList.toggle('on', showBorders);
  borderBtn.addEventListener('click', () => {
    showBorders = !showBorders;
    borderBtn.classList.toggle('on', showBorders);
    renderBorderMarkers();
    updateLegend();
    syncCatButtons();
  });
  container.appendChild(borderBtn);

  // ── 🗺 Political (last: most users leave this on and never touch it) ──────
  const politicalBtn = document.createElement('button');
  politicalBtn.id = 'btn-political';
  politicalBtn.className = 'lb';
  politicalBtn.appendChild(naMedEl('map', 'na-med-s')); const pon = document.createElement('span'); pon.className = 'lb-name'; pon.textContent = 'Political'; politicalBtn.appendChild(pon);
  politicalBtn.classList.toggle('on', showPolitical);
  politicalBtn.addEventListener('click', () => {
    showPolitical = !showPolitical;
    politicalBtn.classList.toggle('on', showPolitical);
    renderPoliticalLayers();
    updateLegend();
  });
  container.appendChild(politicalBtn);

  // Close all category dropdowns when clicking outside any of them
  if (!buildLayerButtons._catCloseAdded) {
    buildLayerButtons._catCloseAdded = true;
    document.addEventListener('click', e => {
      if (!e.target.closest('.cat-dropdown') && !e.target.closest('.cat-btn')) {
        document.querySelectorAll('.cat-dropdown').forEach(dd => { dd.style.display = 'none'; });
      }
    });
  }
}

// ─── Unit / Currency / Language Topbar Buttons ───────────────────────────────
function buildUnitButtons() {
  var row2 = document.getElementById('tb-row2');
  if (!row2) return;

  var wrap = document.createElement('div');
  wrap.id = 'unit-btn-wrap';
  wrap.style.cssText = 'display:flex;align-items:center;gap:4px;margin-left:4px;flex-shrink:0';

  var btnStyle = 'font-size:12px;color:var(--tx-gold);background:rgba(201,168,76,0.08);border:1px solid rgba(201,168,76,0.22);border-radius:4px;padding:3px 7px;cursor:pointer;font-family:var(--fm);letter-spacing:0.5px;line-height:1.4;transition:border-color 0.15s,background 0.15s;white-space:nowrap';
  var hoverIn  = function(e){ e.currentTarget.style.background='rgba(201,168,76,0.18)'; e.currentTarget.style.borderColor='rgba(201,168,76,0.6)'; };
  var hoverOut = function(e){ e.currentTarget.style.background='rgba(201,168,76,0.08)'; e.currentTarget.style.borderColor='rgba(201,168,76,0.22)'; };

  var distBtn = document.createElement('button');
  distBtn.id = 'btn-dist-unit';
  distBtn.style.cssText = btnStyle;
  distBtn.setAttribute('title', 'Toggle distance unit (km / mi)');
  distBtn.textContent = _distUnit === 'km' ? 'km' : 'mi';
  distBtn.addEventListener('click', _toggleDistUnit);
  distBtn.addEventListener('mouseenter', hoverIn);
  distBtn.addEventListener('mouseleave', hoverOut);

  var currBtn = document.createElement('button');
  currBtn.id = 'btn-currency';
  currBtn.style.cssText = btnStyle;
  currBtn.setAttribute('title', 'Cycle currency');
  currBtn.textContent = _currCode;
  currBtn.addEventListener('click', _cycleCurrency);
  currBtn.addEventListener('mouseenter', hoverIn);
  currBtn.addEventListener('mouseleave', hoverOut);

  var langBtn = document.createElement('button');
  langBtn.id = 'btn-lang';
  langBtn.style.cssText = btnStyle;
  langBtn.setAttribute('title', 'Cycle interface language');
  langBtn.textContent = (_LANG_META[_lang] && _LANG_META[_lang].flag) ? _LANG_META[_lang].flag : '🌐';
  langBtn.addEventListener('click', _cycleLang);
  langBtn.addEventListener('mouseenter', hoverIn);
  langBtn.addEventListener('mouseleave', hoverOut);

  wrap.appendChild(distBtn);
  wrap.appendChild(currBtn);
  wrap.appendChild(langBtn);
  row2.appendChild(wrap);
}

