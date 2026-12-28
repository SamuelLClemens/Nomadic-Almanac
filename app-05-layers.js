'use strict';

// ─── Road Click Info (legacy: kept for map-click fallback on road tiles) ────
// Queries Overpass for named roads and highway refs near the click point.

async function fetchRoadInfo(lat, lng) {
  try {
    const query = `[out:json][timeout:10];(way["highway"~"motorway|trunk|primary|secondary|tertiary|residential|service|unclassified"]["name"](around:250,${lat},${lng});way["highway"~"motorway|trunk|primary|secondary"]["ref"](around:600,${lat},${lng}););out body 20;`;
    const res  = await fetch('https://overpass-api.de/api/interpreter?data=' + encodeURIComponent(query));
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    const ways = (data.elements || []);

    if (ways.length === 0) {
      return `<div class="tth"><h3>🛣 No Road Found</h3><div class="ts">ROADS: OSM</div><div class="tm">Try clicking on a highlighted road</div></div>
        <div class="ttb"><div data-nas="color:var(--tx-soft);font-size:12px">No named road within 250 m. The overlay shows all road classes: click directly on a coloured road line for data.</div></div>`;
    }

    const HW_COLOR = {
      motorway:'#e11d48', trunk:'#dc2626', primary:'#ea580c',
      secondary:'#d97706', tertiary:'#ca8a04', residential:'#6b7280',
      service:'#9ca3af', unclassified:'#9ca3af',
    };
    const rows = ways.slice(0, 5).map(w => {
      const t    = w.tags || {};
      const hw   = t.highway || '';
      const name = _esc(t.name || t['name:en'] || t.ref || `(${hw.replace(/_/g, ' ')})`);
      const ref  = t.ref  ? ` · ${_esc(t.ref)}` : '';
      const spd  = t.maxspeed ? ` · ${_esc(t.maxspeed)}` : '';
      const surf = t.surface ? ` · ${_esc(t.surface)}` : '';
      const col  = HW_COLOR[hw] || '#9ca3af';
      return `<div class="ttr">
        <div class="ttstrip" data-nas="background:${col}"></div>
        <div class="tti">
          <div class="ttln">${_esc(hw.replace(/_/g, ' ').toUpperCase())}</div>
          <div class="ttrat" data-nas="color:var(--tx-sand)">${name}</div>
          <div class="ttdesc">${ref}${spd}${surf}</div>
        </div></div>`;
    }).join('');

    return `<div class="tth">
      <h3>🛣 Roads</h3>
      <div class="ts">ROADS: OSM, ESTIMATED</div>
      <div class="tm">Within 250 m of click point</div>
    </div><div class="ttb">${rows}</div>`;

  } catch (e) {
    return `<div class="tth"><h3>🛣 Roads</h3><div class="ts">CONNECTION ERROR</div></div>
      <div class="ttb"><div data-nas="color:var(--tx-soft);font-size:12px">Could not load road data. Check your connection.</div></div>`;
  }
}

// ─── Climate Zones ────────────────────────────────────────────────────────────
function initClimateZones() {
  if (typeof CLIMATE_ZONES === 'undefined' || !CLIMATE_ZONES.length) return;
  // Dedicated SVG renderer in climatePane (z-index 290) so climate zones render
  // below the country / admin-1 choropleth (choroplethPane, z-index 300).
  // CSS blur is applied to the climatePane container only: country borders stay crisp.
  _climateRenderer = L.svg({ pane: 'climatePane' });
  climateZoneLayer = L.geoJSON(
    {
      type: 'FeatureCollection',
      features: CLIMATE_ZONES.map(z => ({
        type: 'Feature',
        properties: { id: z.id, name: z.name, parent: z.parent, layers: z.layers },
        geometry: z.geometry,
      })),
    },
    {
      pane: 'climatePane',
      renderer: _climateRenderer,
      style: f => styleClimateZone(f.properties),
      onEachFeature: (f, layer) => {
        layer.on('click', e => {
          _featureClicked = true;
          toggleTooltip('climate:' + f.properties.id, buildClimateZoneTooltip(f.properties), e.originalEvent.clientX, e.originalEvent.clientY);
          setTimeout(() => { _featureClicked = false; }, 10);
        });
      },
    }
  );
}

function styleClimateZone(props) {
  const activeGeoLayer = [...activeLayers].find(lk => GEOGRAPHIC_LAYERS.has(lk) && props.layers[lk]);
  if (!activeGeoLayer) return { fillOpacity: 0, opacity: 0, weight: 0 };
  const v = getRating(props.layers[activeGeoLayer]);
  if (v === null) return { fillOpacity: 0, opacity: 0, weight: 0 };
  return {
    fillColor: RC[Math.min(3, Math.max(0, v))],
    // Lower opacity: climate zones are background texture below choropleth fill
    fillOpacity: 0.28,
    color: 'rgba(0,0,0,0)',
    opacity: 0,
    weight: 0,
  };
}

function buildClimateZoneTooltip(props) {
  const geoRows = buildLayerRows(props.layers);
  const parentData = CD[props.parent];
  let politicalRows = '';
  if (parentData) {
    const politicalKeys = [...activeLayers].filter(lk => !GEOGRAPHIC_LAYERS.has(lk));
    if (politicalKeys.length) {
      const filtered = {};
      politicalKeys.forEach(lk => { if (parentData[lk]) filtered[lk] = parentData[lk]; });
      if (Object.keys(filtered).length) {
        politicalRows = `<div data-nas="padding:4px 8px 2px;font-size:12px;color:var(--tx-soft);letter-spacing:0.06em;text-transform:uppercase;border-top:1px solid rgba(201,168,76,0.12);margin-top:4px">Political data: ${countryNames[props.parent] || props.parent}</div>` +
          buildLayerRows(filtered, { iso2: props.parent });
      }
    }
  }
  return `<div class="tth">
    <h3 id="tt-name">${props.name}</h3>
    <div class="ts" id="tt-sub">CLIMATE ZONE</div>
    <div class="tm" id="tt-period">${periodLabel()}</div>
  </div>
  <div class="ttb" id="tt-body">${naEstRows(geoRows + politicalRows)}</div>`;
}

// ─── Tooltip ─────────────────────────────────────────────────────────────────
// The room the panel has: under the top bar and header, above the bottom navigation.
function _naTooltipRoom(tt) {
  const tb  = document.getElementById('topbar');
  const hd  = document.getElementById('na-header');
  const hdB = hd ? Math.round(hd.getBoundingClientRect().bottom) + 6 : 0;
  const tbH = Math.max(tb ? tb.offsetHeight + 6 : 90, hdB);
  // NA-D3: the dossier ends above the bottom navigation (phone bar or desktop pill), so Layers and
  // More stay tappable while it is open. A taller dossier scrolls inside its own box.
  const nav = document.getElementById('na-bottom-nav');
  const nr  = nav ? nav.getBoundingClientRect() : null;
  const floorY = (nr && nr.height > 0 && nr.top > tbH) ? Math.floor(nr.top) - 8 : window.innerHeight - 10;
  tt.style.maxHeight = Math.max(160, floorY - tbH) + 'px';
  tt._naFloor = floorY;
  return { top: tbH, floor: floorY };
}

// Move an open panel just far enough to be whole on screen (redraw, window resize).
function _naTooltipFit(tt) {
  const room = _naTooltipRoom(tt);
  if (tt.offsetLeft + tt.offsetWidth > window.innerWidth - 10) tt.style.left = Math.max(10, window.innerWidth - tt.offsetWidth - 10) + 'px';
  if (tt.offsetTop + tt.offsetHeight > room.floor) tt.style.top = Math.max(10, room.floor - tt.offsetHeight) + 'px';
}

function positionTooltip(cx, cy) {
  const tt  = document.getElementById('tt');
  const room = _naTooltipRoom(tt), tbH = room.top, floorY = room.floor;
  const W   = tt.offsetWidth  || 260;
  const H   = tt.offsetHeight || 200;
  let left  = cx + 18;
  let top   = cy - 20;
  if (left + W > window.innerWidth  - 10) left = cx - W - 18;
  // NA-DESIGN2: on a wide screen the dossier docks at the right edge, under the header, so it never sits on
  // the country it describes. If the pressed point lies under it, the map moves that point out to the left.
  const dock = window.innerWidth >= 1024;
  if (dock) {
    left = window.innerWidth - W - 16;
    top = tbH + 4;
    if (typeof map === 'object' && map && cx > left - 40 && cx <= window.innerWidth) {
      const dx = Math.round(cx - (left - 140));
      try { map.panBy([dx, 0], { animate: false }); cx -= dx; } catch (e) {}
    }
  }
  // Clamp within the viewport so the dossier is never cut off (e.g. when
  // anchored near the centre of a narrow screen, or opened from search).
  left = Math.max(10, Math.min(left, window.innerWidth - W - 10));
  top = Math.max(tbH, top);
  top = Math.min(floorY - H, top);
  top = Math.max(10, top);
  tt.style.left = left + 'px';
  tt.style.top  = top  + 'px';
  _ttX = cx; _ttY = cy;
}

// keep = a redraw of the dossier that is already open: it stays where it is, scrolled and focused as it was.
function showTooltip(html, keep) {
  const tt = document.getElementById('tt');
  // Close button injected at the top so users can dismiss and copy text freely
  const closeBtn = '<button id="tt-close" title="Close" aria-label="Close tooltip" data-na-act="hideTooltip">&#x2715;</button>';
  if (!keep) tt.scrollTop = 0;
  tt.innerHTML = closeBtn + html;
  tt.style.display = 'block';
  // Dialog semantics: the info window is a modal-style surface. Label it by the
  // title (#tt-name) so screen readers announce the country/city on open.
  tt.setAttribute('role', 'dialog');
  tt.setAttribute('aria-modal', 'true');
  if (tt.querySelector('#tt-name')) tt.setAttribute('aria-labelledby', 'tt-name');
  else tt.removeAttribute('aria-labelledby');
  tt.setAttribute('tabindex', '-1');
  tooltipVisible = true;
  // Hide the floating language control while an info window is open so it is
  // never occluded by (or overlapping) the window.
  document.body.classList.add('na-tt-open');
  naRestoreNoteDraft(tt);
  // No new position on a redraw: _ttX follows the mouse, so the panel would jump and the map could pan.
  if (!keep) positionTooltip(_ttX, _ttY);
  // Attach wishlist toggle listener if a wishlist button was rendered in this tooltip
  var wishlistBtns = tt.querySelectorAll('[id^="btn-wishlist-"]');
  wishlistBtns.forEach(function(btn) {
    var iso2 = btn.id.replace('btn-wishlist-', '');
    btn.addEventListener('click', function() { _toggleWishlist(iso2); });
  });
  // Move focus into the dialog so keyboard users land inside it.
  if (!keep) setTimeout(function () { try { tt.focus(); } catch (e) {} }, 0);
}

// Returns the tabbable elements inside the dossier, in DOM order.
function _ttFocusable() {
  const tt = document.getElementById('tt');
  if (!tt) return [];
  return Array.prototype.slice.call(tt.querySelectorAll(
    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
  )).filter(function (el) { return el.offsetParent !== null || el === document.activeElement; });
}

// Trap Tab within the open dossier so focus cannot escape to the page behind it
// (WCAG 2.4.3 / 2.1.2). Wraps from last→first and first→last.
function _ttTrapTab(e) {
  if (e.key !== 'Tab' || !tooltipVisible) return;
  const tt = document.getElementById('tt');
  if (!tt) return;
  const items = _ttFocusable();
  if (!items.length) { e.preventDefault(); try { tt.focus(); } catch (_) {} return; }
  const first = items[0], last = items[items.length - 1];
  const active = document.activeElement;
  if (e.shiftKey) {
    if (active === first || active === tt || !tt.contains(active)) { e.preventDefault(); last.focus(); }
  } else {
    if (active === last) { e.preventDefault(); first.focus(); }
  }
}
document.addEventListener('keydown', _ttTrapTab, true);

function hideTooltip() {
  const tt = document.getElementById('tt');
  tt.style.display = 'none';
  tt.removeAttribute('role');
  tt.removeAttribute('aria-modal');
  tt.removeAttribute('aria-labelledby');
  tooltipVisible = false;
  _activeTooltipKey = null;
  document.body.classList.remove('na-tt-open');
  // app-18-nav.js gives the focus back to the control that opened the dossier (WCAG 2.4.3).
  if (typeof updateURLState === 'function') updateURLState();   // the shared link no longer names a dossier
}

// ─── Holiday Markers ──────────────────────────────────────────────────────────
function _clearHolidayMarkers() {
  _holidayMarkers.forEach(m => m.remove());
  _holidayMarkers = [];
}

function _buildHolidayTooltip(iso2, month, holidays, events) {
  const mName = ['January','February','March','April','May','June','July','August','September','October','November','December'][month];
  const cName = (typeof countryNames !== 'undefined' && countryNames[iso2]) || iso2;
  const row = txt =>
    `<div data-nas="font-size:12px;color:var(--tx-sand);padding:3px 0;border-bottom:1px solid rgba(0,0,0,0.06)">${txt}</div>`;
  let body = '';
  if (events && events.length)   body += `<div class="ttln">FESTIVALS &amp; EVENTS</div>${events.map(row).join('')}`;
  if (holidays && holidays.length) body += `<div class="ttln">PUBLIC HOLIDAYS</div>${holidays.map(row).join('')}`;
  return `<div class="tth"><h3 id="tt-name">${cName}</h3>
    <div class="ts" id="tt-sub">🎉 EVENTS &amp; HOLIDAYS</div>
    <div class="tm" id="tt-period">${mName.toUpperCase()}, ESTIMATED</div></div>
    <div class="ttb" id="tt-body">${body}</div>`;
}

function _renderHolidayMarkers() {
  _clearHolidayMarkers();
  if (!POI_LAYERS.holidays || !POI_LAYERS.holidays.active) return;
  if (typeof COUNTRY_HOLIDAYS === 'undefined') return;
  if (!map) return;
  const months = yearMode
    ? [0,1,2,3,4,5,6,7,8,9,10,11]
    : [...selectedMonths].length ? [...selectedMonths] : [activeMonth];

  const centroids = _naCountryCentroids();

  // Union of every country that has a holiday OR a festival/event this month.
  const EV = (typeof COUNTRY_EVENTS !== 'undefined') ? COUNTRY_EVENTS : {};
  const isoCodes = new Set([...Object.keys(COUNTRY_HOLIDAYS), ...Object.keys(EV)]);

  isoCodes.forEach(iso2 => {
    const hols = [], evs = [];
    months.forEach(m => {
      const hl = COUNTRY_HOLIDAYS[iso2] && COUNTRY_HOLIDAYS[iso2][m];
      if (hl && hl.length) hols.push(...hl);
      const el = EV[iso2] && EV[iso2][m];
      if (el && el.length) evs.push(...el);
    });
    const count = hols.length + evs.length;
    if (!count) return;
    const c = centroids[iso2];
    if (!c) return;

    // Emoji glyph marker: festival 🎉 when an event is on, otherwise the holiday
    // calendar 🗓. A red badge shows how many things are happening this month.
    const hasFest = evs.length > 0;
    const html = '<div class="na-event-glyph' + (hasFest ? ' has-fest' : '') + '">'
      + '<span class="na-event-sym">' + (hasFest ? '🎉' : '🗓') + '</span>'
      + (count > 1 ? '<span class="na-event-count">' + count + '</span>' : '')
      + '</div>';
    const icon = L.divIcon({ className: 'na-event-divicon', html, iconSize: [30, 30], iconAnchor: [15, 15] });
    const marker = L.marker([c.lat, c.lng], {
      pane: 'markersPane', icon, keyboard: false,
      title: count + (count === 1 ? ' event' : ' events') + ' this month',
    });
    marker.on('click', ev => {
      _featureClicked = true;
      const activeM = months[0] !== undefined ? months[0] : activeMonth;
      toggleTooltip(
        'holiday:' + iso2 + ':' + activeM,
        _buildHolidayTooltip(iso2, activeM, hols, evs),
        ev.originalEvent.clientX, ev.originalEvent.clientY
      );
      setTimeout(() => { _featureClicked = false; }, 10);
    });
    marker.addTo(map);
    _holidayMarkers.push(marker);
  });
}

// ─── Country centroids (shared by Events & Holidays and Visitors) ───────────────
// COUNTRY_CENTERS (always available, about 95 countries) plus the centre of the _geoData bounds
// for every country it lacks. A country that straddles the antimeridian (Fiji, Kiribati) has bounds
// spanning the whole globe, whose midpoint lies in the Atlantic: for those the largest part counts.
function _naFeatureBounds(f) {
  let b = L.geoJSON(f).getBounds();
  if (b.getEast() - b.getWest() > 180 && f.geometry && f.geometry.type === 'MultiPolygon') {
    let best = null, bestArea = -1;
    f.geometry.coordinates.forEach(poly => {
      const pb = L.geoJSON({ type: 'Feature', geometry: { type: 'Polygon', coordinates: poly } }).getBounds();
      const area = (pb.getEast() - pb.getWest()) * (pb.getNorth() - pb.getSouth());
      if (area > bestArea) { bestArea = area; best = pb; }
    });
    if (best) b = best;
  }
  return b;
}
function _naCountryCentroids() {
  const centroids = {};
  if (typeof COUNTRY_CENTERS !== 'undefined') {
    Object.entries(COUNTRY_CENTERS).forEach(([iso2, c]) => {
      centroids[iso2] = { lat: c[0], lng: c[1] };
    });
  }
  if (_geoData && _geoData.features) {
    _geoData.features.forEach(f => {
      const iso2 = getIso2(f.properties);
      if (!iso2 || centroids[iso2]) return;   // already have it
      try {
        const b = _naFeatureBounds(f);
        const lat = (b.getSouth() + b.getNorth()) / 2;
        const lng = (b.getWest()  + b.getEast())  / 2;
        if (isFinite(lat) && isFinite(lng)) centroids[iso2] = { lat, lng };
      } catch(_) {}
    });
  }
  return centroids;
}

// ─── Visitors layer ─────────────────────────────────────────────────────────────
// One pin per country at its centre, sized by the number of visits (area follows the count). The
// counts come from data/visitors.json, written by scripts/update_visitors.py from an analytics
// service that never keeps IP addresses. The file is requested only when the layer is first switched
// on. No file, an empty file or a file with nothing above the floor: "No visit data yet", never
// invented numbers. Nothing here ever sees, stores or shows an IP address.
function _naLayerOn(key) {
  return activeLayers.has(key) || (key === 'visitors' && _naVisitors.active);
}

// Pure. Validates the file and returns the rows to draw, or null when its shape is wrong. Strict
// allowlist: two-letter upper-case codes, finite numbers, whole counts, and the floor applied again
// here whatever "minVisits" says (the file can only raise it), so a stale or hand-edited file can
// never publish a small count.
// @na-pure-begin (scripts/test_visitor_regions_off.py runs this block under a JavaScript engine)
function _naVisitorsParse(j, centroids) {
  if (!j || typeof j !== 'object' || !j.countries || typeof j.countries !== 'object' || Array.isArray(j.countries)) return null;
  const floor = Math.max(NA_VISITORS_FLOOR, Math.floor(Number(j.minVisits)) || 0);
  const rows = [];
  Object.keys(j.countries).forEach(function (iso2) {
    if (!/^[A-Z]{2}$/.test(iso2)) return;
    const raw = j.countries[iso2];
    if (typeof raw !== 'number' || !isFinite(raw)) return;
    const count = Math.floor(raw);
    if (count < floor) return;
    const c = centroids[iso2];
    if (!c) return;
    rows.push({ iso2: iso2, count: count, lat: c.lat, lng: c.lng });
  });
  rows.sort(function (a, b) { return b.count - a.count || (a.iso2 < b.iso2 ? -1 : 1); });
  const updated = (typeof j.updated === 'string' && /^\d{4}-\d{2}-\d{2}/.test(j.updated)) ? j.updated.slice(0, 10) : '';
  return { rows: rows, updated: updated };
}

// Pure, and only ever called while NA_VISITORS_REGIONS is true (it checks again, so a stray call
// still returns nothing). Region rows {code, iso2, count} from the file's optional "regions" object.
// Strict allowlist: keys are ISO 3166-2 shaped codes (US-CA), counts are finite whole numbers. Three
// floors apply and the file can only raise them: the region floor (NA_VISITORS_REGION_FLOOR or the
// file's minRegionVisits), and never below the effective COUNTRY floor. A region whose country is not
// itself one of the published country rows is refused, so no region can appear for a country that
// is below the country floor. No coordinates here: they come from the admin-1 polygons at draw time.
function _naRegionsParse(j, countryRows) {
  if (!NA_VISITORS_REGIONS) return [];
  if (!j || typeof j !== 'object' || !j.regions || typeof j.regions !== 'object' || Array.isArray(j.regions)) return [];
  const countryFloor = Math.max(NA_VISITORS_FLOOR, Math.floor(Number(j.minVisits)) || 0);
  const floor = Math.max(NA_VISITORS_REGION_FLOOR, countryFloor, Math.floor(Number(j.minRegionVisits)) || 0);
  const published = {};
  (countryRows || []).forEach(function (r) { published[r.iso2] = true; });
  const rows = [];
  Object.keys(j.regions).forEach(function (code) {
    if (!/^[A-Z]{2}-[A-Z0-9]{1,3}$/.test(code)) return;
    const iso2 = code.slice(0, 2);
    if (!published[iso2]) return;
    const raw = j.regions[code];
    if (typeof raw !== 'number' || !isFinite(raw) || Math.floor(raw) !== raw) return;
    if (raw < floor) return;
    rows.push({ code: code, iso2: iso2, count: raw });
  });
  rows.sort(function (a, b) { return b.count - a.count || (a.code < b.code ? -1 : 1); });
  return rows;
}

function _naVisitorsApply(j) {
  const parsed = _naVisitorsParse(j, _naCountryCentroids());
  if (!parsed || !parsed.rows.length) {
    _naVisitors.rows = []; _naVisitors.updated = ''; _naVisitors.state = 'empty';
    _naVisitors.regions = [];
  } else {
    _naVisitors.rows = parsed.rows; _naVisitors.updated = parsed.updated; _naVisitors.state = 'ready';
    _naVisitors.regions = NA_VISITORS_REGIONS ? _naRegionsParse(j, parsed.rows) : [];
  }
}
// @na-pure-end

function _naVisitorsLoad() {
  if (_naVisitors.state !== 'idle') return;
  _naVisitors.state = 'loading';
  fetch('data/visitors.json', { cache: 'no-cache', credentials: 'omit' })
    .then(function (res) {
      if (res.status === 404) return null;            // no file yet: the honest empty state
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    })
    .then(function (j) {
      _naVisitors.json = j;
      _naVisitorsApply(j);
    })
    .catch(function () { _naVisitors.state = 'error'; })
    .then(function () {
      if (!_naVisitors.active) return;
      _naVisitorsRender();
      updateLegend();
      if (typeof showToast === 'function' && _naVisitors.state !== 'ready') {
        showToast('🌍 ' + _t(_naVisitors.state === 'error' ? 'visitors.error' : 'visitors.empty'));
      }
    });
}

function _naVisitorsClear() {
  _naVisitors.markers.forEach(function (m) { m.remove(); });
  _naVisitors.markers = [];
  _naVisitors.regionMarkers.forEach(function (m) { m.remove(); });   // empty until a region reaches the floor
  _naVisitors.regionMarkers = [];
}

// Idempotent and cheap: refresh() calls it on every change. Draws the pins when the layer is on and
// the data is ready, removes them otherwise, and starts the first fetch on first activation.
function _naVisitorsRender() {
  if (!map) return;
  if (!_naVisitors.active) {
    _naVisitorsClear();
    if (tooltipVisible && _activeTooltipKey && _activeTooltipKey.indexOf('visitors:') === 0) hideTooltip();
    return;
  }
  if (_naVisitors.state === 'idle') { _naVisitorsLoad(); return; }
  if (_naVisitors.state !== 'ready') return;
  if (_naVisitors.markers.length) { _naRegionsRender(); return; }   // returns at once while there is no region to draw
  const rows = _naVisitors.rows;
  const max = rows[0].count;
  rows.forEach(function (r) {
    const d = Math.round(24 + 26 * Math.sqrt(r.count / max));   // 24 to 50 px, area follows the count
    const text = r.count >= 10000 ? Math.round(r.count / 1000) + 'k' : r.count >= 1000 ? (Math.round(r.count / 100) / 10) + 'k' : String(r.count);
    const html = '<div class="na-visit-pin" data-nas="width:' + d + 'px;height:' + d + 'px;font-size:12px">' + text + '</div>';
    const icon = L.divIcon({ className: 'na-visit-divicon', html: html, iconSize: [d, d], iconAnchor: [d / 2, d / 2] });
    const name = (typeof countryNames !== 'undefined' && countryNames[r.iso2]) || r.iso2;
    const marker = L.marker([r.lat, r.lng], {
      pane: 'markersPane', icon: icon, keyboard: true,
      title: name + ', ' + _t('visitors.visits') + ': ' + r.count,
      alt: name + ', ' + _t('visitors.visits') + ': ' + r.count,
      zIndexOffset: -d * 100,                                  // small pins stay on top of big ones
    });
    marker.on('click', function (ev) {
      _featureClicked = true;
      const el = marker.getElement();
      const rect = el ? el.getBoundingClientRect() : null;
      const x = rect ? rect.left + rect.width / 2 : (ev.originalEvent && ev.originalEvent.clientX) || 0;
      const y = rect ? rect.top + rect.height / 2 : (ev.originalEvent && ev.originalEvent.clientY) || 0;
      toggleTooltip('visitors:' + r.iso2, _naVisitorsTooltip(r, name), x, y);
      setTimeout(function () { _featureClicked = false; }, 10);
    });
    marker.addTo(map);
    _naVisitors.markers.push(marker);
  });
  _naRegionsRender();   // returns at once while there is no region to draw
}

// ─── Visitors layer, region level (state or province pins; switched ON, slice G) ───────────────
// Every function in this section starts with the NA_VISITORS_REGIONS guard (a test checks it), so
// if the switch is ever set back to false nothing here reads data, draws, shows text or makes a
// request. While it is true, nothing here runs a request either until a region is in the data file.
// Region pins are rounded SQUARES in teal; country pins are amber CIRCLES. They sit at the centre of
// the admin-1 polygon (the same bounds-centre logic as the country pins, _naFeatureBounds), and are
// sized like the country pins (area follows the count, same scale). The polygons come from
// data/admin1.geojson through the existing lazy path (initAdmin1Choropleth); no new host.
function _naRegionCentroids(codes) {
  if (!NA_VISITORS_REGIONS) return {};
  const out = {};
  if (!_admin1GeoData || !_admin1GeoData.features) return out;
  const want = {};
  codes.forEach(function (c) { want[c] = true; });
  const bestArea = {};
  _admin1GeoData.features.forEach(function (f) {
    const code = getAdmin1Code(f.properties);
    if (!code || !want[code]) return;
    try {
      const b = _naFeatureBounds(f);
      const lat = (b.getSouth() + b.getNorth()) / 2;
      const lng = (b.getWest() + b.getEast()) / 2;
      const area = (b.getEast() - b.getWest()) * (b.getNorth() - b.getSouth());
      if (!isFinite(lat) || !isFinite(lng)) return;
      // A code can be several polygon parts: the largest part gives the centre, like a country that
      // straddles the date line.
      if (bestArea[code] === undefined || area > bestArea[code]) { bestArea[code] = area; out[code] = { lat: lat, lng: lng }; }
    } catch (_e) {}
  });
  return out;
}

// Starts the one lazy fetch of the admin-1 polygons (the same guarded path the province zoom uses).
// initAdmin1Choropleth() calls _naRegionsAdmin1Settled() when it ends, whoever started it.
function _naRegionsEnsureData() {
  if (!NA_VISITORS_REGIONS) return;
  const v = _naVisitors;
  if (_admin1GeoData || v.regionData !== 'idle') return;
  if (!_naCountriesSettledOnce) return;           // _naCountriesSettled() redraws later and calls us again
  v.regionData = 'loading';
  if (_admin1Loading) return;                     // a province-zoom load is already running
  _admin1Loading = true;
  initAdmin1Choropleth().finally(function () { _admin1Loading = false; });
}

function _naRegionsAdmin1Settled() {
  if (!NA_VISITORS_REGIONS) return;
  _naVisitors.regionData = _admin1GeoData ? 'ready' : 'failed';   // 'failed': pins stay off, no retry loop
  if (_naVisitors.active && _admin1GeoData) { _naRegionsRender(); updateLegend(); }
}

function _naRegionsRender() {
  if (!NA_VISITORS_REGIONS) return;
  const v = _naVisitors;
  if (!map || !v.active || v.state !== 'ready' || !v.rows.length || v.regionMarkers.length || !v.regions.length) return;
  if (!_admin1GeoData) { if (v.regionData === 'idle') _naRegionsEnsureData(); return; }
  const centres = _naRegionCentroids(v.regions.map(function (r) { return r.code; }));
  const max = v.rows[0].count;
  v.regions.forEach(function (r) {
    const c = centres[r.code];
    if (!c) return;                                // no polygon for this code: nothing is drawn
    const d = Math.round(22 + 24 * Math.sqrt(Math.min(1, r.count / max)));   // 22 to 46 px
    const text = r.count >= 10000 ? Math.round(r.count / 1000) + 'k' : r.count >= 1000 ? (Math.round(r.count / 100) / 10) + 'k' : String(r.count);
    const html = '<div class="na-visit-pin na-visit-pin-region" data-nas="width:' + d + 'px;height:' + d + 'px;font-size:12px">' + text + '</div>';
    const icon = L.divIcon({ className: 'na-visit-divicon na-visit-divicon-region', html: html, iconSize: [d, d], iconAnchor: [d / 2, d / 2] });
    const regionName = _admin1NameCache[r.code] || r.code;
    const countryName = (typeof countryNames !== 'undefined' && countryNames[r.iso2]) || r.iso2;
    const label = regionName + ', ' + countryName + ', ' + _t('visitors.visits') + ': ' + r.count;
    const marker = L.marker([c.lat, c.lng], {
      pane: 'markersPane', icon: icon, keyboard: true, title: label, alt: label,
      zIndexOffset: 10000 - d * 100,               // above the country pins, small ones above big ones
    });
    marker.on('click', function (ev) {
      _featureClicked = true;
      const el = marker.getElement();
      const rect = el ? el.getBoundingClientRect() : null;
      const x = rect ? rect.left + rect.width / 2 : (ev.originalEvent && ev.originalEvent.clientX) || 0;
      const y = rect ? rect.top + rect.height / 2 : (ev.originalEvent && ev.originalEvent.clientY) || 0;
      toggleTooltip('visitors:' + r.code, _naRegionTooltip(r, regionName, countryName), x, y);
      setTimeout(function () { _featureClicked = false; }, 10);
    });
    marker.addTo(map);
    v.regionMarkers.push(marker);
  });
  if (v.regionMarkers.length) updateLegend();
}

function _naRegionTooltip(r, regionName, countryName) {
  if (!NA_VISITORS_REGIONS) return '';
  const n = (function () { try { return r.count.toLocaleString(); } catch (_) { return String(r.count); } })();
  return '<div class="tth"><h3 id="tt-name">' + _esc(regionName + ', ' + countryName) + '</h3>'
    + '<div class="ts" id="tt-sub">🌍 ' + _esc(_layerName('visitors').toUpperCase() + ' · ' + _t('visitors.region').toUpperCase()) + '</div>'
    + (_naVisitors.updated ? '<div class="tm" id="tt-period">' + _esc(_t('visitors.updated') + ' ' + _naVisitors.updated) + '</div>' : '')
    + '</div><div class="ttb" id="tt-body"><div class="ttdesc" data-nas="font-size:12px">'
    + _esc(_t('visitors.visits')) + ': <b>' + _esc(n) + '</b></div></div>';
}

// Legend rows for the region pins (a square key, the count shown, the floor). '' while no region pin is drawn.
function _naRegionsLegendHtml() {
  if (!NA_VISITORS_REGIONS) return '';
  const v = _naVisitors;
  if (v.state !== 'ready' || !v.regionMarkers.length) return '';
  return '<div class="lr na-vis-scale"><span class="na-vis-dot na-vis-dot-region" data-nas="width:14px;height:14px"></span>'
    + '<span class="llabel-note">' + _esc(_t('visitors.regionKey')) + '</span></div>'
    + '<div class="lr"><span class="llabel-note">' + _esc(_t('visitors.regionsShown') + ': ' + v.regionMarkers.length + ' · '
      + _t('visitors.regionFloor').replace('{n}', String(NA_VISITORS_REGION_FLOOR))) + '</span></div>';
}

function _naVisitorsTooltip(r, name) {
  const n = (function () { try { return r.count.toLocaleString(); } catch (_) { return String(r.count); } })();
  return '<div class="tth"><h3 id="tt-name">' + _esc(name) + '</h3>'
    + '<div class="ts" id="tt-sub">🌍 ' + _esc(_layerName('visitors').toUpperCase()) + '</div>'
    + (_naVisitors.updated ? '<div class="tm" id="tt-period">' + _esc(_t('visitors.updated') + ' ' + _naVisitors.updated) + '</div>' : '')
    + '</div><div class="ttb" id="tt-body"><div class="ttdesc" data-nas="font-size:12px">'
    + _esc(_t('visitors.visits')) + ': <b>' + _esc(n) + '</b></div></div>';
}

// Legend block: pin-size key from the real data, or the honest empty state, plus the plain-language
// privacy note. Called from updateLegend().
function _naVisitorsLegendHtml() {
  const v = _naVisitors;
  let h = '<div class="ll" id="legend-visitors"><div class="ll-name">' + _esc(LAYERS.visitors.emoji + ' ' + _layerName('visitors')) + '</div>';
  if (v.state === 'ready') {
    h += '<div class="lr na-vis-scale"><span class="na-vis-dot" data-nas="width:10px;height:10px"></span>'
      + '<span class="llabel">' + v.rows[v.rows.length - 1].count + '</span>'
      + '<span class="na-vis-dot" data-nas="width:18px;height:18px"></span>'
      + '<span class="llabel">' + v.rows[0].count + '</span></div>'
      + '<div class="lr"><span class="llabel-note">' + _esc(_t('visitors.size')) + '</span></div>'
      + '<div class="lr"><span class="llabel-note">' + _esc(_t('visitors.shown') + ': ' + v.rows.length + (v.updated ? ' · ' + _t('visitors.updated') + ' ' + v.updated : '')) + '</span></div>'
      + _naRegionsLegendHtml();   // '' while no region pin is drawn
  } else {
    const k = v.state === 'error' ? 'visitors.error' : (v.state === 'idle' || v.state === 'loading') ? 'visitors.loading' : 'visitors.empty';
    h += '<div class="lr"><span class="llabel" id="legend-visitors-state">' + _esc(_t(k)) + '</span></div>';
  }
  h += '<div class="lr"><span class="llabel-note na-vis-privacy">' + _esc(_t('visitors.privacy')) + '</span></div></div>';
  return h;
}

// ─── Visit counting (off unless NA_ANALYTICS_SITE is set) ───────────────────────
// Do Not Track and Global Privacy Control both mean "do not count me".
function _naDoNotTrack() {
  const n = navigator || {};
  return n.doNotTrack === '1' || n.doNotTrack === 'yes' || window.doNotTrack === '1'
    || n.msDoNotTrack === '1' || n.globalPrivacyControl === true;
}
// The visitor's own opt-out. 'skipgc' is the vendor script's own switch ('t' means do not count),
// so the Preferences control below and the vendor's #toggle-goatcounter fragment stay in step.
// window.localStorage is used on purpose, not NA_LS: the vendor script reads that exact store.
function _naOptedOut() {
  try { return window.localStorage.getItem('skipgc') === 't'; } catch (_e) { return false; }
}
function _naSetOptOut(on) {
  try {
    if (on) window.localStorage.setItem('skipgc', 't');
    else window.localStorage.removeItem('skipgc');
    return true;
  } catch (_e) { return false; }
}
function _naAnalyticsInit() {
  const site = (typeof NA_ANALYTICS_SITE === 'string') ? NA_ANALYTICS_SITE.trim().toLowerCase() : '';
  // Empty means off: nothing below runs and no request is made. A malformed code is treated the
  // same, so a typo can never point the script or its beacon at another host.
  if (!/^[a-z0-9][a-z0-9-]{0,62}$/.test(site)) return;
  if (_naDoNotTrack()) return;
  // The vendor script reads localStorage without a guard and throws where storage is blocked
  // (Safari with cookies off, some in-app browsers): do not load it there. A visitor who chose
  // "Do not count my visits" (skipgc = 't') never gets the script at all, not just a silent one.
  let skip;
  try { skip = window.localStorage.getItem('skipgc'); } catch (_e) { return; }
  if (skip === 't') return;
  const s = document.createElement('script');
  s.async = true;
  s.src = NA_ANALYTICS_SRC;
  s.setAttribute('data-goatcounter', 'https://' + site + '.goatcounter.com/count');
  document.head.appendChild(s);
}

// Clicking the same map feature twice toggles the tooltip off (dismiss).
// key: unique string identifying the feature (e.g. 'country:FR', 'city:Paris').
// If the feature's tooltip is already open, the tooltip is hidden.
// If a different feature is clicked, the tooltip is replaced.
function toggleTooltip(key, html, cx, cy) {
  if (_activeTooltipKey === key && tooltipVisible) {
    hideTooltip();
    return;
  }
  _activeTooltipKey = key;
  _ttX = cx; _ttY = cy;
  showTooltip(html);
  if (typeof updateURLState === 'function') updateURLState();   // an open country dossier is part of the link
}

// Track mouse position so positionTooltip() has a fallback coordinate.
// Tooltip is click-anchored and no longer repositions on mousemove.
document.addEventListener('mousemove', e => { _ttX = e.clientX; _ttY = e.clientY; });

// ─── Delegated actions (the page's policy forbids inline event handlers) ───────────────────────────
// Generated HTML marks a clickable element with data-na-act="<name>", with arguments in data-na-arg
// and data-na-name, and a typing field with data-na-input="<name>". One capture-phase listener per
// event type finds the nearest marked element and runs the matching entry below. Every name is a fixed
// key of NA_ACTIONS and NA_INPUTS, so markup (including text that slipped past _esc) can never name an
// arbitrary function. Capture phase keeps the old inline-handler order: the action runs before any
// ancestor's bubble handler, whatever those do with the event. scripts/test_csp_policy.py fails if an
// inline handler attribute is added to index.html or app.js, or if a name used in markup is missing here.
const NA_ACTIONS = {
  hideTooltip:     () => hideTooltip(),
  toggleTempUnit:  () => toggleTempUnit(),
  toggleRainUnit:  () => toggleRainUnit(),
  toggleUnits:     () => na_toggleUnitSystem(),
  togglePin:       (el) => togglePinCountry(el.dataset.naArg),
  toggleVisited:   (el) => toggleVisited(el.dataset.naArg, el),
  openMine:        (el) => naMineOpen(el),
  openCountry:     (el) => na_openCountryDossier(el.dataset.naArg, true),
  journalOpen:     (el) => _openJournalEditor(el.dataset.naArg),
  journalSave:     (el) => _saveJournalEntry(el.dataset.naArg),
  journalCancel:   (el) => _closeJournalEditor(el.dataset.naArg),
  // Climate wheel segment: set the map month (setMonth writes #month=), then redraw the wheel in place.
  climateMonth: (el) => {
    const mo = parseInt(el.dataset.naArg, 10), iso = el.dataset.naIso;
    if (!(mo >= 0 && mo <= 11)) return;
    setMonth(mo);   // setMonth redraws the wheel (naRedrawClimateWheels)
    const f = !/^[A-Z]{2}$/.test(iso) ? null : document.querySelector('#na-cw-' + iso + ' .na-cw-seg[aria-pressed="true"]');
    if (f && f.focus) f.focus();
  },
  // Safety tabs: repaint the chosen tab in place; the Context tab is always one of the four.
  safetyTab: (el) => {
    const iso = el.dataset.naIso, t = el.dataset.naArg;
    if (!/^[A-Z]{2}$/.test(iso) || !['ov', 'cr', 'tg', 'cx'].includes(t)) return;
    const box = document.getElementById('na-saf-' + iso);
    if (!box) return;
    box.setAttribute('data-tab', t);
    naSafPaint(box);
    const b = box.querySelector('[role="tab"][aria-selected="true"]');
    if (b && b.focus) b.focus();
  },
  shareCompareUrl: () => _shareCompareURL(),
  closeCompare:    () => closeComparePanel(),
  closeMore:   () => na_closeMoreSheet(),
  closeLayers: () => na_closeLayersSheet(),
  closePrefs:  () => na_closePrefsSheet(),
  closeSearch: () => na_closeSearch(),
  closeBestForX: () => {
    const p = document.getElementById('best-for-x-panel');
    if (p) p.style.display = 'none';
  },
  openSuggested: (el) => naSugOpen(el.dataset.naArg),
  costtier: (el) => {
    const tier = el.dataset.naTier, iso2 = el.dataset.naIso;
    if (tier !== 'budget' && tier !== 'mid' && tier !== 'lux') return;
    try { NA_LS.setItem('na_cost_tier', tier); } catch (_) {}
    document.querySelectorAll('.na-cost-tier').forEach(b => { const on = b.dataset.naTier === tier; b.setAttribute('aria-pressed', String(on)); b.style.opacity = on ? '1' : '0.5'; });
    const bd = document.getElementById('na-cost-bd-' + iso2);
    if (bd && typeof COST_DETAILS !== 'undefined' && COST_DETAILS[iso2]) bd.innerHTML = naCostBreakdownHtml(COST_DETAILS[iso2], tier);
    naAnsRefresh();
  },
  addTripPin: (el) => {
    const iso2 = el.dataset.naArg, name = el.dataset.naName || '';
    const c = (typeof COUNTRY_CENTERS !== 'undefined') && COUNTRY_CENTERS[iso2];
    if (c && typeof _placeTripPinAt === 'function') {
      _placeTripPinAt(c[0], c[1], name, iso2);
      if (typeof showToast === 'function') showToast('📍 ' + name + ': added to your trip');
    }
  },
  ansJump: (el) => naAnsJump(el.dataset.naArg),
};
const NA_INPUTS = {
  // Tip calculator in the tipping dossier: shows the tip for the bill typed, at the country's rate.
  tipcalc: (el) => {
    const res = document.getElementById(el.dataset.naTarget);
    if (!res) return;
    const r = naTipCalc(parseFloat(el.value), parseFloat(el.dataset.naLo), parseFloat(el.dataset.naHi));
    if (!r) { res.textContent = ''; return; }
    const cur = el.dataset.naCur ? ' ' + el.dataset.naCur : '';
    res.textContent = 'Min ' + r.min + ' / Typical ' + r.typical + ' / Generous ' + r.generous + cur + '. Total with typical tip ' + r.total + cur;
  },
  // Cost card (R5): home-country comparison and daily budget slider. Logic lives in app-13-cost.js.
  costhome:   (el) => { if (typeof naCostHomeSet === 'function') naCostHomeSet(el); },
  costbudget: (el) => { if (typeof naCostBudgetSet === 'function') naCostBudgetSet(el); },
  // The passport question inside the visa section: the choice goes to the menu, which does the rest.
  dosspass: (el) => {
    const top = document.getElementById('passport-select');
    if (!top || !el.value) return;
    top.value = el.value;
    top.dispatchEvent(new Event('change'));
  },
};
document.addEventListener('click', function (e) {
  const el = e.target && e.target.closest ? e.target.closest('[data-na-act]') : null;
  if (!el) return;
  const fn = Object.prototype.hasOwnProperty.call(NA_ACTIONS, el.dataset.naAct) ? NA_ACTIONS[el.dataset.naAct] : null;
  if (fn) fn(el, e);
}, true);
document.addEventListener('input', function (e) {
  const el = e.target && e.target.closest ? e.target.closest('[data-na-input]') : null;
  if (!el) return;
  const fn = Object.prototype.hasOwnProperty.call(NA_INPUTS, el.dataset.naInput) ? NA_INPUTS[el.dataset.naInput] : null;
  if (fn) fn(el, e);
}, true);

// Climate wheel segments are focusable SVG paths: Enter or Space selects the month.
document.addEventListener('keydown', e => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.classList && e.target.classList.contains('na-cw-seg')) {
    e.preventDefault(); NA_ACTIONS.climateMonth(e.target);
  }
});

// ─── Persistence helpers ──────────────────────────────────────────────────────
// Silently no-ops if localStorage is unavailable (private browsing, quota full).
function saveState() {
  try {
    NA_LS.setItem('na_layers',      JSON.stringify([...activeLayers]));
    NA_LS.setItem('na_nationality', selectedNationality || '');
    NA_LS.setItem('na_nationality2', selectedNationality2 || '');
  } catch (_) {}
}
function loadState() {
  try {
    // The month is intentionally NOT persisted: the almanac always opens on the
    // REAL current month (activeMonth defaults to new Date().getMonth()), so a
    // traveller opening the app in October sees October. Only an explicit URL
    // hash (#month=N: shared links, mid-session reloads) overrides it via
    // initURLState. Clean open: activeLayers is likewise NOT seeded from
    // localStorage, so a bare visit always opens on clean satellite.
    // Nationality, units and basemap still persist.
    NA_LS.removeItem('na_month');   // clear the legacy persisted month
    const nat = NA_LS.getItem('na_nationality');
    if (_naKnownNationality(nat)) selectedNationality = nat;
    const nat2 = NA_LS.getItem('na_nationality2');
    if (_naKnownNationality(nat) && nat2 && nat2 !== nat && /^[A-Z]{2}$/.test(nat2) && typeof PASSPORT_NATIONALITIES !== 'undefined' && PASSPORT_NATIONALITIES[nat2]) selectedNationality2 = nat2;
  } catch (_) {}
}

// ─── Sparkline ────────────────────────────────────────────────────────────────
const BAR_H = [15, 10, 6, 2];

function buildSparkline(arr) {
  const bars = arr.map((v, i) => {
    const h = BAR_H[Math.min(3, Math.max(0, v))];
    const active = selectedMonths.has(i) || yearMode;
    const op = active ? 1 : 0.3;
    return `<div class="spark-bar" data-nas="height:${h}px;background:${RC[v]};opacity:${op}"></div>`;
  }).join('');
  return `<div class="spark">${bars}</div>
    <div class="spark-labels">
      <span class="spark-label">JAN</span>
      <span class="spark-label">JUN</span>
      <span class="spark-label">DEC</span>
    </div>`;
}

// ─── Tooltip Content ──────────────────────────────────────────────────────────

// Returns a two-character flag emoji for the given ISO-2 code.
// Uses Unicode Regional Indicator symbols (U+1F1E6–U+1F1FF).
function getFlag(iso2) {
  if (!iso2 || iso2.length !== 2) return '';
  try {
    return iso2.toUpperCase().split('').map(c =>
      String.fromCodePoint(0x1F1E6 + c.charCodeAt(0) - 65)
    ).join('');
  } catch(_) { return ''; }
}

// Renders a 4-segment horizontal bar where filled segments reflect quality.
// rating 0 (best) → 4 filled bars; rating 3 (worst) → 1 filled bar.
function buildRatingBar(rating, color) {
  const count = 4 - Math.round(Math.min(3, Math.max(0, rating)));
  const seg = (on) => `<span data-nas="display:inline-block;width:9px;height:6px;border-radius:2px;margin-right:3px;background:${on ? color : 'rgba(255,255,255,0.10)'}"></span>`;
  return `<div data-nas="margin-top:5px;line-height:1">${[0,1,2,3].map(i => seg(i < count)).join('')}</div>`;
}

// Builds a composite travel-score chip (0–100, higher = better) from all
// currently active layers.  Returns an empty string when nothing is active.
function buildCompositeScore(dataObj, iso2) {
  if (!dataObj || activeLayers.size === 0) return '';
  const ratings = [], keys = [];
  activeLayers.forEach(key => {
    if (key === 'strength') return;   // never part of this score, so an unknown visa adds no floor for it
    let r = null;
    if (key === 'cost'     && typeof CD_COST     !== 'undefined') r = CD_COST[iso2]     ?? null;
    else if (key === 'safety'   && typeof CD_SAFETY   !== 'undefined') r = CD_SAFETY[iso2]   ?? null;
    else if (key === 'internet' && typeof CD_INTERNET !== 'undefined') r = CD_INTERNET[iso2] ?? null;
    else if (key === 'visa') r = selectedNationality ? getVisaRating(iso2, naEffectivePassport(iso2)) : null;
    else if (dataObj[key] != null) r = getRating(dataObj[key]);
    keys.push(key);
    ratings.push(r);
  });
  const rated = naWithVisaFloor(keys, ratings, iso2);
  if (!rated.length) return '';
  const avg   = rated.reduce((a, b) => a + b, 0) / rated.length;
  const score = Math.round(100 - (avg / 3) * 100);
  const col   = score >= 75 ? '#22c55e' : score >= 50 ? '#f59e0b' : '#ef4444';
  const lbl   = score >= 75 ? 'Great time to visit' : score >= 50 ? 'Decent conditions' : 'Check advisories';
  return `<div data-nas="display:inline-flex;align-items:center;gap:7px;margin-top:7px;padding:4px 10px 4px 6px;background:rgba(${score>=75?'34,197,94':score>=50?'245,158,11':'239,68,68'},0.10);border:1px solid rgba(${score>=75?'34,197,94':score>=50?'245,158,11':'239,68,68'},0.30);border-radius:20px">
    <span data-nas="width:22px;height:22px;border-radius:50%;background:${col};display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;color:#140d02;flex-shrink:0">${score}</span>
    <span data-nas="font-size:12px;color:var(--tx-sand);letter-spacing:0.6px;text-transform:uppercase;font-weight:600">${lbl}</span>
    ${NA_EST_CHIP}
  </div>`;
}

// Toggles the temperature unit (°C ↔ °F) in the currently visible tooltip.
// Works by updating data-celsius spans in-place: no full re-render needed.
function toggleTempUnit() {
  _tempUnit = _tempUnit === 'C' ? 'F' : 'C';
  NA_LS.setItem('na_temp', _tempUnit);
  if (typeof window !== 'undefined') window._tempUnit = _tempUnit;
  document.querySelectorAll('.tt-temp-val').forEach(el => {
    const c = parseFloat(el.dataset.celsius);
    if (!isNaN(c)) {
      el.textContent = _tempUnit === 'F' ? (Math.round(c * 9 / 5 + 32) + '°F') : (c + '°C');
    }
  });
  document.querySelectorAll('.tt-unit-btn').forEach(el => {
    el.textContent = _tempUnit === 'C' ? '→°F' : '→°C';
    el.title = _tempUnit === 'C' ? 'Switch to Fahrenheit' : 'Switch to Celsius';
  });
}

// Format a rainfall amount (mm) in the active rain unit; the unit suffix is a
// small styled span matching the climate-card typography.
function _fmtRainHTML(mm) {
  const suffix = s => `<span data-nas="font-size:12px;font-weight:400;opacity:0.7">${s}</span>`;
  if (_rainUnit === 'in') {
    const inches = mm / 25.4;
    return (inches >= 10 ? Math.round(inches) : inches.toFixed(1)) + suffix('in');
  }
  return Math.round(mm) + suffix('mm');
}

// Toggles the rainfall unit (mm ↔ in) in the currently visible tooltip.
// Same in-place mechanism as toggleTempUnit: data-mm spans, no re-render.
function toggleRainUnit() {
  _rainUnit = _rainUnit === 'mm' ? 'in' : 'mm';
  try { NA_LS.setItem('na_rain', _rainUnit); } catch (e) {}
  if (typeof window !== 'undefined') window._rainUnit = _rainUnit;
  document.querySelectorAll('.tt-rain-val').forEach(el => {
    const mm = parseFloat(el.dataset.mm);
    if (!isNaN(mm)) el.innerHTML = _fmtRainHTML(mm);
  });
  document.querySelectorAll('.tt-rain-btn').forEach(el => {
    el.textContent = _rainUnit === 'mm' ? '→in' : '→mm';
    el.title = _rainUnit === 'mm' ? 'Switch to inches' : 'Switch to millimetres';
  });
}

// ─── Master unit system (temperature + distance + elevation together) ───────────
// A single control in the dossier flips every measurement between metric and
// imperial, persists each unit, syncs the in-page/preferences toggles, and
// re-renders the open dossier so climate, distances and elevation all update.
function _unitsAreImperial() { return _tempUnit === 'F'; }
function na_setUnitSystem(sys) {
  var imp = (sys === 'imperial');
  _tempUnit = imp ? 'F'  : 'C';
  _distUnit = imp ? 'mi' : 'km';
  _elevUnit = imp ? 'ft' : 'm';
  _rainUnit = imp ? 'in' : 'mm';
  try {
    NA_LS.setItem('na_temp', _tempUnit);
    NA_LS.setItem('na_dist', _distUnit);
    NA_LS.setItem('na_elev', _elevUnit);
    NA_LS.setItem('na_rain', _rainUnit);
  } catch (_e) {}
  if (typeof window !== 'undefined') { window._tempUnit = _tempUnit; window._distUnit = _distUnit; window._elevUnit = _elevUnit; window._rainUnit = _rainUnit; }
  var distBtn = document.getElementById('btn-dist-unit');
  if (distBtn) distBtn.textContent = _distUnit;
  if (typeof na_syncPrefsUI === 'function') { try { na_syncPrefsUI(); } catch (_e) {} }
  _rerenderActiveDossier();
}
function na_toggleUnitSystem() { na_setUnitSystem(_unitsAreImperial() ? 'metric' : 'imperial'); }

// Convert a metre value to the active elevation unit, formatted with a label.
function fmtElev(m) {
  if (m === null || m === undefined || isNaN(m)) return '';
  return _elevUnit === 'ft' ? (Math.round(m * 3.28084).toLocaleString() + ' ft')
                            : (Math.round(m).toLocaleString() + ' m');
}

// What the reader changed inside the open dossier, so that a redraw can put it back.
// A redraw can add or drop whole sections (holidays with a month, detail tables arriving late), so nothing here is
// remembered by its position in the whole panel: elements are named by id, action, or place inside their section.
var NA_FOCUSABLE = 'a[href],button,input,select,textarea,summary,[tabindex]';
function _naSection(tt, name) { return name ? tt.querySelector('details[data-na-sec="' + name + '"]') : tt; }
function _naDetailsByKey(tt) {
  var out = {}, seen = {};
  tt.querySelectorAll('details').forEach(function (d) {
    var key = d.getAttribute('data-na-sec');
    if (!key) {
      var sec = d.parentElement.closest('details[data-na-sec]');
      var name = sec ? sec.getAttribute('data-na-sec') : '';
      seen[name] = (seen[name] || 0) + 1;
      key = name + '#' + seen[name];
    }
    out[key] = d;
  });
  return out;
}
function _naElementRef(tt, el) {
  var sec = el.closest('details[data-na-sec]'), name = sec ? sec.getAttribute('data-na-sec') : null;
  return { id: el.id, act: el.getAttribute('data-na-act'), arg: el.getAttribute('data-na-arg'), tier: el.getAttribute('data-na-tier'), sec: name, tag: el.tagName,
    n: [].indexOf.call(_naSection(tt, name).querySelectorAll(NA_FOCUSABLE), el) };
}
function _naFindElement(tt, ref) {
  if (ref.id) return document.getElementById(ref.id);
  var scope = _naSection(tt, ref.sec);
  if (!scope) return null;
  if (ref.act) {
    var same = [].filter.call(scope.querySelectorAll('[data-na-act]'), function (n) {
      return n.getAttribute('data-na-act') === ref.act && n.getAttribute('data-na-arg') === ref.arg && n.getAttribute('data-na-tier') === ref.tier;
    })[0];
    if (same) return same;
  }
  var at = scope.querySelectorAll(NA_FOCUSABLE)[ref.n];
  return at && at.tagName === ref.tag ? at : null;
}

function _naDossierView(tt) {
  var at = document.activeElement, saf = tt.querySelector('[id^="na-saf-"]'), box = tt.getBoundingClientRect();
  var view = { scroll: tt.scrollTop, open: {}, tab: saf && saf.getAttribute('data-tab'), focus: null, note: null, editor: false, anchor: null, sections: [] };
  var ed = tt.querySelector('[id^="jed-"]');
  view.editor = !!ed && ed.style.display !== 'none';   // open, even with nothing typed yet
  var details = _naDetailsByKey(tt);
  Object.keys(details).forEach(function (k) { view.open[k] = details[k].open; });
  var ta = tt.querySelector('textarea[id^="jta-"]');
  if (ta && ta.offsetHeight) view.note = { height: ta.offsetHeight, scroll: ta.scrollTop };
  var inView = false;
  if (at && at !== tt && tt.contains(at)) {
    view.focus = _naElementRef(tt, at);
    if (at.tagName === 'TEXTAREA') { view.focus.start = at.selectionStart; view.focus.end = at.selectionEnd; }
    var r = at.getBoundingClientRect();
    inView = r.height > 0 && r.bottom > box.top && r.top < box.bottom;
    if (inView) view.anchor = { focus: true, offset: r.top - box.top };
  }
  // Otherwise hold still the first section that reaches into the panel, or the one after it when the redraw drops
  // that one (holidays in a month without any). At the very top there is nothing to hold.
  if (!inView && view.scroll > 0) tt.querySelectorAll('details[data-na-sec]').forEach(function (d) {
    var r2 = d.getBoundingClientRect();
    if (r2.bottom > box.top + 1) view.sections.push({ sec: d.getAttribute('data-na-sec'), offset: r2.top - box.top });
  });
  // A heading in the upper half is what is being read, not the last lines of the section above it.
  var lead = view.sections.findIndex(function (a) { return a.offset >= 0 && a.offset < box.height / 2; });
  // If that section goes away, the next one is held, so the ones above come last.
  if (lead > 0) view.sections = view.sections.slice(lead).concat(view.sections.slice(0, lead));
  return view;
}

function _naRestoreDossierView(tt, view) {
  var details = _naDetailsByKey(tt);
  Object.keys(details).forEach(function (k) { if (k in view.open) details[k].open = view.open[k]; });
  var saf = tt.querySelector('[id^="na-saf-"]');
  if (saf && view.tab && saf.getAttribute('data-tab') !== view.tab) { saf.setAttribute('data-tab', view.tab); naSafPaint(saf); }
  var ed = tt.querySelector('[id^="jed-"]'), edit = tt.querySelector('[id^="jbtn-"]');
  if (view.editor && ed) { ed.style.display = 'block'; if (edit) edit.style.display = 'none'; }
  var ta = tt.querySelector('textarea[id^="jta-"]');
  if (ta && view.note) ta.style.height = view.note.height + 'px';
  var f = view.focus, el = f ? _naFindElement(tt, f) : null;
  if (f) {
    try {
      (el || tt).focus({ preventScroll: true });
      if (el && typeof f.start === 'number') el.setSelectionRange(f.start, f.end);
    } catch (_e) {}
  }
  // Same place as before, unless the window changed since.
  _naTooltipFit(tt);
  tt.scrollTop = view.scroll;
  if (ta && view.note) ta.scrollTop = view.note.scroll;
  var anchor = view.anchor, held = anchor && el;
  if (!held) anchor = view.sections.filter(function (a) { return !!_naSection(tt, a.sec); })[0];
  if (!held && anchor) held = _naSection(tt, anchor.sec);
  if (held && held.getClientRects().length) tt.scrollTop += held.getBoundingClientRect().top - tt.getBoundingClientRect().top - anchor.offset;
}

// Rebuild the currently-open dossier in place (after a change of unit, month, language or palette).
function _rerenderActiveDossier() {
  var key = (typeof _activeTooltipKey !== 'undefined') ? _activeTooltipKey : null;
  var tt  = document.getElementById('tt');
  if (!key || !tt || tt.style.display === 'none') return;
  var html = null;
  try {
    if (key.indexOf('country:') === 0 && typeof buildCountryTooltip === 'function') {
      html = buildCountryTooltip(key.slice('country:'.length));
    }
  } catch (_e) { html = null; }
  if (!html || typeof showTooltip !== 'function') return;
  var view = _naDossierView(tt);
  showTooltip(html, true);
  var ic = tt.querySelector('.intel-container');   // empty in the template
  if (ic) { try { var cc = key.slice('country:'.length); _renderCountryIntel(cc, (countryNames && countryNames[cc]) || cc, ic); } catch (_e) {} }
  // Re-inject the live current-conditions weather row (lost on rebuild) so it
  // re-appears in the newly chosen unit.
  if (html && key.indexOf('country:') === 0) {
    var iso = key.slice('country:'.length);
    var c = (typeof COUNTRY_CENTERS !== 'undefined') ? COUNTRY_CENTERS[iso] : null;
    if (c && typeof _injectWeatherRow === 'function') { try { _injectWeatherRow(iso, c[0], c[1]); } catch (_e) {} }
  }
  _naRestoreDossierView(tt, view);
}

// Builds a detailed climate card for the weather info section.
// Shows average temperature (with live F/C toggle) and average rainfall
// for the currently selected month(s), plus any seasonal event alerts.
// ─── Solar Calculator ─────────────────────────────────────────────────────────
// Pure-JS sunrise/sunset estimation using solar declination + hour angle formula.
// Accuracy: ±5 minutes (ignores equation of time). No API, no network call.
// lat/lng in decimal degrees; utcOffset in integer hours; month 0–11.
// Returns { rise:'HH:MM', set:'HH:MM', daylight:'Xh Ym', polar:'night'|'day'|null }
function calcSunriseSunset(lat, lng, utcOffset, month) {
  // Representative day-of-year for the 15th of each month
  const DOY = [15, 46, 74, 105, 135, 166, 196, 227, 258, 288, 319, 349];
  const d = DOY[month];
  const toRad = x => x * Math.PI / 180;

  // Solar declination (Spencer formula)
  const decl = -23.45 * Math.cos(toRad((360 / 365) * (d + 10)));

  // Hour angle at sunrise/sunset (cos(H) = -tan(lat)·tan(decl))
  const cosH = -Math.tan(toRad(lat)) * Math.tan(toRad(decl));
  if (cosH >  1) return { rise: null, set: null, daylight: null, polar: 'night' };
  if (cosH < -1) return { rise: null, set: null, daylight: null, polar: 'day'   };

  const H = Math.acos(cosH) * 180 / Math.PI;          // degrees

  // Solar noon in UTC (longitude offset, ignores equation of time)
  const noonUTC = 12 - (lng / 15);
  const riseUTC = noonUTC - H / 15;
  const setUTC  = noonUTC + H / 15;

  // Shift to local clock using UTC offset, wrap to 0–24
  const wrap = v => ((v % 24) + 24) % 24;
  const riseL = wrap(riseUTC + utcOffset);
  const setL  = wrap(setUTC  + utcOffset);

  const fmt = h => {
    let hh = Math.floor(h), mm = Math.round((h - hh) * 60);
    if (mm === 60) { mm = 0; hh++; }
    return `${String(hh % 24).padStart(2,'0')}:${String(mm).padStart(2,'0')}`;
  };

  const daylightH = Math.floor(H * 2 / 15);
  const daylightM = Math.round(((H * 2 / 15) - daylightH) * 60);
  const daylight  = `${daylightH}h ${daylightM}m`;

  return { rise: fmt(riseL), set: fmt(setL), daylight, polar: null };
}

// ─── Live Weather (Open-Meteo) ────────────────────────────────────────────────
var _weatherCache = {};

var _WMO_DESC = {0:'Clear sky',1:'Mainly clear',2:'Partly cloudy',3:'Overcast',45:'Foggy',48:'Icy fog',51:'Light drizzle',53:'Drizzle',55:'Heavy drizzle',61:'Light rain',63:'Rain',65:'Heavy rain',71:'Light snow',73:'Snow',75:'Heavy snow',80:'Showers',81:'Rain showers',82:'Heavy showers',85:'Snow showers',95:'Thunderstorm',96:'Thunderstorm + hail',99:'Heavy thunderstorm'};
var _WMO_EMOJI = {0:'☀️',1:'🌤',2:'⛅',3:'☁️',45:'🌫',48:'🌫',51:'🌦',53:'🌦',55:'🌧',61:'🌦',63:'🌧',65:'🌧',71:'🌨',73:'❄️',75:'❄️',80:'🌦',81:'🌧',82:'⛈',85:'🌨',95:'⛈',96:'⛈',99:'⛈'};

function _fetchCurrentWeather(lat, lng, iso2, callback) {
  var key = iso2 || (Math.round(lat*2)/2 + ',' + Math.round(lng*2)/2);
  if (_weatherCache[key]) { callback(_weatherCache[key]); return; }
  var url = 'https://api.open-meteo.com/v1/forecast?latitude=' + lat.toFixed(3) + '&longitude=' + lng.toFixed(3) + '&current_weather=true&wind_speed_unit=kmh';
  fetch(url, {signal: na_timeoutSignal(5000)})
    .then(function(r){return r.json();})
    .then(function(d){
      if (d && d.current_weather) {
        _weatherCache[key] = d.current_weather;
        callback(d.current_weather);
      }
    })
    .catch(function(){});
}

function _injectWeatherRow(iso2, lat, lng) {
  var el = document.getElementById('weather-live-' + iso2);
  if (!el) return;
  _fetchCurrentWeather(lat, lng, iso2, function(w) {
    var code = w.weathercode || 0;
    var emoji = _WMO_EMOJI[code] || '🌡';
    var desc = _WMO_DESC[code] || ('Code ' + code);
    var temp = (typeof _tempUnit !== 'undefined' && _tempUnit === 'F')
      ? Math.round(w.temperature * 9/5 + 32) + '°F'
      : Math.round(w.temperature) + '°C';
    el.innerHTML = '<div data-nas="display:flex;align-items:center;gap:6px;padding:4px 0;border-top:1px solid rgba(255,255,255,0.06);margin-top:4px">' +
      '<span data-nas="font-size:16px">' + emoji + '</span>' +
      '<span data-nas="font-size:12px;color:var(--tx-sand)">' + temp + ': ' + _esc(desc) + '</span>' +
      '<span data-nas="font-size:12px;color:var(--tx-quiet);margin-left:auto">💨' + Math.round(w.windspeed) + 'km/h</span>' +
      '</div>';
  });
}

function _buildSeasonCalendar(iso2) {
  if (typeof CD_CLIMATE === 'undefined' || !CD_CLIMATE[iso2]) return '';
  var temps = CD_CLIMATE[iso2].temp;
  if (!temps) return '';
  var valid = temps.filter(function(t){return t!=null;});
  if (valid.length < 4) return '';
  var maxT = Math.max.apply(null, valid);
  var minT = Math.min.apply(null, valid);
  var rng = maxT - minT || 1;
  // Convert for display; bar heights/colours stay on the raw Celsius scale.
  var _impSC = (typeof _tempUnit !== 'undefined' && _tempUnit === 'F');
  var _scT = function (c) { return _impSC ? Math.round(c * 9 / 5 + 32) : c; };
  var _scU = _impSC ? '°F' : '°C';
  var mn = ['J','F','M','A','M','J','J','A','S','O','N','D'];
  var bars = temps.map(function(t,i) {
    if (t == null) return '<div data-nas="flex:1"></div>';
    var pct = Math.round(((t-minT)/rng)*100);
    var col = t > 25 ? '#ef4444' : t > 15 ? '#fbbf24' : t > 5 ? '#22d3ee' : '#818cf8';
    var h = Math.max(4, Math.round(pct * 0.36));
    var active = (i === activeMonth) ? 'box-shadow:0 0 4px ' + col + ';outline:1px solid ' + col + ';outline-offset:1px;' : '';
    return '<div data-nas="display:flex;flex-direction:column;align-items:center;flex:1;cursor:default" title="' + mn[i] + ': ' + _scT(t) + _scU + '">' +
      '<div data-nas="font-size:12px;color:var(--tx-quiet);margin-bottom:1px">' + _scT(t) + '°</div>' +
      '<div data-nas="width:8px;height:' + h + 'px;background:' + col + ';border-radius:2px 2px 0 0;' + active + '"></div>' +
      '<div data-nas="font-size:12px;color:var(--tx-quiet);margin-top:2px">' + mn[i] + '</div>' +
      '</div>';
  }).join('');
  return '<div data-nas="margin-top:8px;padding:6px;background:rgba(255,255,255,0.03);border-radius:6px;border:1px solid rgba(255,255,255,0.06)">' +
    '<div data-nas="font-size:12px;color:var(--tx-quiet);margin-bottom:6px">📅 Temperature year-round (click month bar to filter)</div>' +
    '<div data-nas="display:flex;align-items:flex-end;height:52px;gap:1px">' + bars + '</div>' +
    '<div data-nas="display:flex;justify-content:space-between;margin-top:4px">' +
    '<span data-nas="font-size:12px;color:var(--tx-quiet)">❄️ ' + _scT(minT) + _scU + '</span>' +
    '<span data-nas="font-size:12px;color:var(--tx-quiet)">☀️ ' + _scT(maxT) + _scU + '</span></div>' +
    '</div>';
}

function buildWeatherDetails(iso2) {
  if (typeof CD_CLIMATE === 'undefined' || !CD_CLIMATE[iso2]) return '';
  const cl = CD_CLIMATE[iso2];
  const months = yearMode ? [0,1,2,3,4,5,6,7,8,9,10,11] : [...selectedMonths];
  const temps = months.map(m => cl.temp[m]).filter(v => v != null && !isNaN(v));
  const rains = months.map(m => cl.rain[m]).filter(v => v != null && !isNaN(v));
  if (!temps.length) return '';

  const avgTempC = Math.round(temps.reduce((a, b) => a + b, 0) / temps.length);
  const avgRain  = Math.round(rains.reduce((a, b) => a + b, 0) / rains.length);

  const dispTemp = _tempUnit === 'F'
    ? (Math.round(avgTempC * 9 / 5 + 32) + '°F')
    : (avgTempC + '°C');
  const unitLabel = _tempUnit === 'C' ? '→°F' : '→°C';
  const unitTitle = _tempUnit === 'C' ? 'Switch to Fahrenheit' : 'Switch to Celsius';
  const rainLabel = _rainUnit === 'mm' ? '→in' : '→mm';
  const rainTitle = _rainUnit === 'mm' ? 'Switch to inches' : 'Switch to millimetres';

  // Determine rainfall emoji (thresholds are mm regardless of display unit)
  const rainEmoji = avgRain < 20 ? '☀️' : avgRain < 80 ? '🌤' : avgRain < 180 ? '🌧' : '⛈';

  // Seasonal events for this country + month(s)
  const events = (typeof SEASONAL_EVENTS !== 'undefined' ? SEASONAL_EVENTS : [])
    .filter(e => e.country === iso2 && months.includes(e.month));
  const eventHtml = events.map(e =>
    `<div data-nas="margin-top:6px;padding:5px 8px;background:rgba(201,168,76,0.06);border-left:2px solid rgba(201,168,76,0.35);border-radius:0 4px 4px 0">
       <div data-nas="font-size:12px;font-weight:700;color:var(--tx-gold);letter-spacing:0.6px;text-transform:uppercase">${e.emoji} ${e.name}</div>
       <div class="ttdesc" data-nas="margin-top:2px">${e.desc}</div>
     </div>`
  ).join('');

  // Sunrise / sunset: computed for the representative month using solar declination
  let solarHtml = '';
  const center = (typeof COUNTRY_CENTERS !== 'undefined') ? COUNTRY_CENTERS[iso2] : null;
  const utcOff = (typeof CD_TIMEZONE !== 'undefined' && CD_TIMEZONE[iso2] != null) ? CD_TIMEZONE[iso2] : 0;
  if (center) {
    const repMonth = yearMode ? 5 : [...selectedMonths].sort((a, b) => a - b)[0]; // June for year mode
    const solar = calcSunriseSunset(center[0], center[1], utcOff, repMonth);
    if (solar.polar === 'night') {
      solarHtml = `<div data-nas="margin-top:6px;padding:5px 8px;background:rgba(30,20,60,0.35);border:1px solid rgba(100,80,200,0.2);border-radius:6px;font-size:12px;color:var(--tx-lux);text-align:center">🌑 Polar Night: sun does not rise this month</div>`;
    } else if (solar.polar === 'day') {
      solarHtml = `<div data-nas="margin-top:6px;padding:5px 8px;background:rgba(251,191,36,0.08);border:1px solid rgba(251,191,36,0.2);border-radius:6px;font-size:12px;color:var(--tx-warn);text-align:center">☀️ Midnight Sun: sun does not set this month</div>`;
    } else {
      solarHtml = `<div data-nas="margin-top:6px;display:flex;align-items:center;justify-content:space-around;padding:5px 8px;background:rgba(251,191,36,0.04);border:1px solid rgba(251,191,36,0.12);border-radius:6px">
        <div data-nas="text-align:center">
          <div data-nas="font-size:12px;color:var(--tx-warn);letter-spacing:0.6px;text-transform:uppercase;margin-bottom:2px">SUNRISE</div>
          <div data-nas="font-size:13px;font-weight:700;color:var(--tx-warn)">🌅 ${solar.rise}</div>
        </div>
        <div data-nas="width:1px;height:28px;background:rgba(251,191,36,0.12)"></div>
        <div data-nas="text-align:center">
          <div data-nas="font-size:12px;color:var(--tx-warn);letter-spacing:0.6px;text-transform:uppercase;margin-bottom:2px">SUNSET</div>
          <div data-nas="font-size:13px;font-weight:700;color:var(--tx-warn)">🌇 ${solar.set}</div>
        </div>
        <div data-nas="width:1px;height:28px;background:rgba(251,191,36,0.12)"></div>
        <div data-nas="text-align:center">
          <div data-nas="font-size:12px;color:var(--tx-warn);letter-spacing:0.6px;text-transform:uppercase;margin-bottom:2px">DAYLIGHT</div>
          <div data-nas="font-size:12px;font-weight:700;color:var(--tx-warn)">⏱ ${solar.daylight}</div>
        </div>
      </div>`;
    }
  }

  return `<div data-nas="margin-top:10px;padding-top:8px;border-top:1px solid rgba(201,168,76,0.12)">
    <div id="weather-live-${iso2}" data-nas="min-height:10px"></div>
    <div class="ttln">MONTHLY CLIMATE: ${periodLabel()}</div>
    <div data-nas="display:flex;gap:10px;margin-top:8px;align-items:flex-start">
      <div data-nas="flex:1;background:rgba(201,168,76,0.05);border:1px solid rgba(201,168,76,0.12);border-radius:6px;padding:7px 9px;text-align:center">
        <div data-nas="font-size:12px;color:var(--tx-goldq);letter-spacing:0.6px;text-transform:uppercase;margin-bottom:4px">AVG TEMP</div>
        <div data-nas="display:flex;align-items:center;justify-content:center;gap:5px">
          <span class="tt-temp-val" data-celsius="${avgTempC}" data-nas="font-size:19px;font-weight:700;color:var(--tx-sand)">${dispTemp}</span>
        </div>
        <button class="tt-unit-btn" data-na-act="toggleTempUnit" title="${unitTitle}" data-nas="margin-top:5px;font-size:12px;color:var(--tx-gold);background:rgba(201,168,76,0.10);border:1px solid rgba(201,168,76,0.25);border-radius:3px;padding:2px 6px;cursor:pointer;font-family:var(--fm);letter-spacing:0.5px;line-height:1.4">${unitLabel}</button>
      </div>
      <div data-nas="flex:1;background:rgba(96,165,250,0.05);border:1px solid rgba(96,165,250,0.15);border-radius:6px;padding:7px 9px;text-align:center">
        <div data-nas="font-size:12px;color:var(--tx-info);letter-spacing:0.6px;text-transform:uppercase;margin-bottom:4px">AVG RAINFALL</div>
        <div data-nas="font-size:19px;font-weight:700;color:var(--tx-info)">${rainEmoji} <span class="tt-rain-val" data-mm="${avgRain}">${_fmtRainHTML(avgRain)}</span></div>
        <button class="tt-rain-btn" data-na-act="toggleRainUnit" title="${rainTitle}" data-nas="margin-top:5px;font-size:12px;color:var(--tx-info);background:rgba(96,165,250,0.10);border:1px solid rgba(96,165,250,0.25);border-radius:3px;padding:2px 6px;cursor:pointer;font-family:var(--fm);letter-spacing:0.5px;line-height:1.4">${rainLabel}</button>
      </div>
    </div>
    ${solarHtml}
    ${eventHtml}
    ${ _buildSeasonCalendar(iso2) }
  </div>`;
}

// Returns a string key representing the primary active context for tooltip
// content decisions.  Transport layers take priority over geographic choropleth
// layers; within each group the priority order matches the order of the keys.
function getActiveContext() {
  // Transport layers take priority when active
  if (TRANSPORT_LAYERS.roads.active)    return 'roads';
  if (TRANSPORT_LAYERS.rail.active)     return 'rail';
  if (TRANSPORT_LAYERS.trails.active)   return 'trails';
  if (TRANSPORT_LAYERS.maritime.active) return 'maritime';
  if (TRANSPORT_LAYERS.natparks.active) return 'natparks';
  // Geographic choropleth layers
  if (activeLayers.has('weather'))  return 'weather';
  if (activeLayers.has('cost'))     return 'cost';
  if (activeLayers.has('safety'))   return 'safety';
  if (activeLayers.has('visa'))     return 'visa';
  if (activeLayers.has('internet')) return 'internet';
  // Any other active layer
  for (const k of activeLayers) return k;
  return 'default';
}

function periodLabel() {
  if (yearMode) return 'ANNUAL AVERAGE';
  if (selectedMonths.size === 1) return MONTHS_F[activeMonth].toUpperCase();
  const arr = [...selectedMonths].sort((a, b) => a - b);
  return `${MONTHS[arr[0]]}–${MONTHS[arr[arr.length - 1]]} AVG`;
}

// context is optional: { iso2 }: used to append country-specific safety notes.
function buildLayerRows(dataObj, context) {
  const layerCtx = getActiveContext();
  const _monthLabel = (typeof MONTHS_F !== 'undefined' && MONTHS_F[activeMonth])
    ? MONTHS_F[activeMonth].toUpperCase() : '';
  const layerHeader = {
    weather:  `<div class="ttln">WEATHER CONDITIONS: ${_monthLabel}</div>`,
    cost:     `<div class="ttln">COST OF LIVING</div>`,
    safety:   `<div class="ttln">SAFETY INDEX</div>`,
    visa:     `<div class="ttln">VISA REQUIREMENTS</div>`,
    internet: `<div class="ttln">CONNECTIVITY INDEX</div>`,
  };
  let html = layerHeader[layerCtx] || '';
  activeLayers.forEach(key => {
    const layer = LAYERS[key];
    let arr = key === 'visa' ? null : dataObj[key];   // visa follows the passport, not a stored row
    // Scalar layers: look up CD_COST / CD_SAFETY / CD_INTERNET using iso2 from context
    let scalarVal = null;
    if (!arr && context && context.iso2) {
      if (key === 'cost') {
        scalarVal = (typeof CD_COST !== 'undefined' && CD_COST[context.iso2] != null)
          ? CD_COST[context.iso2]
          : (dataObj.cost != null ? getRating(dataObj.cost) : null);
      } else if (key === 'safety') {
        scalarVal = (typeof CD_SAFETY !== 'undefined' && CD_SAFETY[context.iso2] != null)
          ? CD_SAFETY[context.iso2]
          : (dataObj.safety != null ? getRating(dataObj.safety) : null);
      } else if (key === 'internet') {
        scalarVal = (typeof CD_INTERNET !== 'undefined' && CD_INTERNET[context.iso2] != null)
          ? CD_INTERNET[context.iso2]
          : (dataObj.remote != null ? getRating(dataObj.remote) : null);
      } else if (key === 'kids') {
        scalarVal = (typeof CD_KIDS !== 'undefined' && CD_KIDS[context.iso2] != null)
          ? CD_KIDS[context.iso2]
          : (dataObj.family != null ? getRating(dataObj.family) : null);
      } else {
        scalarVal = countryLayerRating(context.iso2, key);   // every other table: the value the map is coloured by
      }
    }
    if (!arr && scalarVal === null) return;
    const v = arr ? getRating(arr) : scalarVal;
    if (v === null) return;
    const vc = Math.min(3, Math.max(0, v));
    const color = RC[vc];
    // Prefer LAYER_LABELS (from data.js) for display text; fall back to layer.levels
    const lyrLabels = (typeof LAYER_LABELS !== 'undefined' && LAYER_LABELS[key]) || (layer && layer.levels) || ['Excellent','Acceptable','Challenging','Harsh'];
    const label = lyrLabels[vc] || (layer && layer.levels && layer.levels[vc]) || vc;
    const desc = DESCS[key] ? DESCS[key][vc] : '';
    // Append country-specific crime context when the Safety layer is active.
    const crimeNote = (key === 'safety' && context && context.iso2 && SAFETY_NOTES && SAFETY_NOTES[context.iso2])
      ? `<div class="ttdesc" data-nas="margin-top:4px;padding-top:4px;border-top:1px solid rgba(201,168,76,0.08);color:var(--tx-soft)">${SAFETY_NOTES[context.iso2]}</div>`
      : '';
    html += `<div class="ttr">
      <div class="ttstrip" data-nas="background:${color}"></div>
      <div class="tti">
        <div class="ttln">${_layerName(key)}</div>
        <div class="ttrat" data-nas="color:${naInk(color)}">${label}</div>
        ${buildRatingBar(vc, color)}
        <div class="ttdesc">${desc}</div>
        ${crimeNote}
        ${arr ? buildSparkline(arr) : ''}
      </div>
    </div>`;
    // Append detailed climate card directly under the Weather row
    if (key === 'weather' && context && context.iso2) {
      html += buildWeatherDetails(context.iso2);
    }
  });
  return html;
}

// "Plan / Book" deep-links: built entirely from data already held (name + coords +
// active month), opening in a new tab with NO API keys. Turns the atlas into a tool a
// traveller can act on. Providers: Google Flights, Booking, Rome2Rio, Google Maps,
// GetYourGuide. Month is woven into the flights query when available.
function _buildPlanBook(label, lat, lng) {
  if (!label) return '';
  var monthName = (typeof MONTHS_F !== 'undefined' && typeof activeMonth !== 'undefined' && MONTHS_F[activeMonth]) ? (' in ' + MONTHS_F[activeMonth]) : '';
  var q = encodeURIComponent(label);
  var coord = (typeof lat === 'number' && typeof lng === 'number') ? (lat + ',' + lng) : '';
  var links = [
    ['✈', 'Flights', 'https://www.google.com/travel/flights?q=' + encodeURIComponent('Flights to ' + label + monthName)],
    ['🛏', 'Stays', 'https://www.booking.com/searchresults.html?ss=' + q],
    ['🧭', 'Routes', 'https://www.rome2rio.com/map/' + q],
    ['🗺', 'Map', 'https://www.google.com/maps/search/?api=1&query=' + (coord || q)],
    ['🎟', 'Tours', 'https://www.getyourguide.com/s/?q=' + q],
  ];
  var btns = links.map(function (l) {
    return '<a class="pb-link" href="' + l[2] + '" target="_blank" rel="noopener noreferrer" title="' + l[1] + ': ' + _esc(label) + '"><span class="pb-ic" aria-hidden="true">' + l[0] + '</span>' + l[1] + '</a>';
  }).join('');
  return '<div class="pb-section"><div class="pb-title">Plan / Book</div><div class="pb-links">' + btns + '</div></div>';
}

