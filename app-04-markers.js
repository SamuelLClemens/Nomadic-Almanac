'use strict';

// ─── City Markers ─────────────────────────────────────────────────────────────
// Country capitals only: computed once from COUNTRY_CAPITALS (ISO-2 → capital
// name) by matching against the CITIES list. Used for the first zoom tier.
let _capitalCitiesCache = null;
function _capitalCities() {
  if (_capitalCitiesCache) return _capitalCitiesCache;
  if (typeof COUNTRY_CAPITALS === 'undefined') { _capitalCitiesCache = []; return _capitalCitiesCache; }
  _capitalCitiesCache = CITIES.filter(c => c && COUNTRY_CAPITALS[c.country] === c.name);
  return _capitalCitiesCache;
}

// City-marker pool: the wanted set is DIFFED against the existing markers
// instead of destroy-all + rebuild. On a typical pan most markers carry over
// untouched, and because makeMarkerIcon returns cached icon objects keyed by
// pixel signature, an identity check makes "icon unchanged" a true no-op.
let _cityMarkerPool = new Map();   // 'name|lat|lng' → L.Marker

function renderCityMarkers() {
  const zoom = map.getZoom();
  // Three-tier reveal, calm at world view and progressively richer on zoom-in:
  //   • world view (zoom < 4)      → no city dots at all
  //   • first zoom step (zoom 4)   → country capitals only
  //   • zoomed in (zoom ≥ 5)       → every city dot
  if (zoom < 4) {
    if (_cityMarkerPool.size) {
      _cityMarkerPool.forEach(m => m.remove());
      _cityMarkerPool.clear();
      cityMarkers = [];
    }
    return;
  }
  // Table not loaded yet (data-cities.js arrives after boot): ask for it; _naCitiesArrived re-runs this.
  if (!_naCitiesDone) { _naEnsureCities(); return; }
  const list = zoom < 5 ? _capitalCities() : CITIES;
  // Viewport-gated like the glyph clusters: only cities inside the padded
  // bounds get DOM markers; the debounced moveend handler fills in newly
  // panned-into areas.
  const bounds = map.getBounds().pad(0.3);
  const wanted = new Set();
  list.forEach(city => {
    if (!bounds.contains([city.lat, city.lng])) return;
    const icon = makeMarkerIcon(city, zoom);
    if (!icon) return;
    const key = city.name + '|' + city.lat + '|' + city.lng;
    wanted.add(key);
    const existing = _cityMarkerPool.get(key);
    if (existing) {
      // Same cached icon object → nothing changed → no DOM work at all.
      if (existing._naIcon !== icon) { existing.setIcon(icon); existing._naIcon = icon; }
      return;
    }
    const marker = _naLabelMarker(L.marker([city.lat, city.lng], { icon, pane: 'markersPane' }), city.name);
    marker._naIcon = icon;

    marker.on('click', e => {
      if (_placingPin) { _placeTripPinAt(city.lat, city.lng, city.name, city.country); return; }   // drop a pin on the city
      _featureClicked = true;
      toggleTooltip('city:' + city.name + ':' + city.lat, buildCityTooltip(city), e.originalEvent.clientX, e.originalEvent.clientY);
      setTimeout(() => { _featureClicked = false; }, 10);
    });

    marker.addTo(map);
    _cityMarkerPool.set(key, marker);
  });
  // Drop markers that left the wanted set (panned away / tier change).
  _cityMarkerPool.forEach((m, key) => {
    if (!wanted.has(key)) { m.remove(); _cityMarkerPool.delete(key); }
  });
  cityMarkers = [..._cityMarkerPool.values()];
}

// ─── Multi-Layer Glyph Overlay ────────────────────────────────────────────────
// The signature multi-layer visualization. With ONE active layer the area is
// filled with that layer's score colour (handled in getCountryStyle). With TWO
// OR MORE active layers the fill drops to a faint worst-case wash and each layer
// is rendered as its own "enamel chip": the layer's symbol on an opaque,
// score-coloured rounded chip with a dark-inner / gold-outer double stroke,
// clustered at the country centroid, so several layers read individually in the
// same space. Reveal-by-zoom keeps the world view calm; chips appear on zoom-in.
var layerGlyphMarkers = [];
var _glyphHTMLCache = {};

function clearLayerGlyphs() {
  layerGlyphMarkers.forEach(m => m.remove());
  layerGlyphMarkers = [];
}

// Layers that carry a 0-3 country rating (everything except pure tile/marker
// overlays such as the elevation topo tiles and the seasonal-events markers).
function _glyphRatedLayers() {
  return [...activeLayers].filter(lk => LAYERS[lk] && lk !== 'elevation' && lk !== 'events');
}

// One chip: opaque RC fill + the layer symbol. Grey (RC_NODATA) when this country
// has no datum for the layer. Cached by layerKey:rating since the markup is identical.
function _glyphChipHTML(lk, rating) {
  // Cache key includes the palette so the colour-blind tier badge is rebuilt when
  // the palette flips (na_setRatingPalette also clears _glyphHTMLCache).
  const cvd = (typeof window !== 'undefined' && window._naPalette === 'cvd');
  const key = lk + ':' + (rating == null ? 'x' : rating) + (cvd ? ':c' : '');
  if (_glyphHTMLCache[key]) return _glyphHTMLCache[key];
  const def = LAYERS[lk] || {};
  const sym = def.emoji || def.icon || '•';
  const tier = rating != null ? Math.min(3, Math.max(0, rating)) : null;
  const col = tier != null ? RC[tier] : RC_NODATA;
  // Non-colour encoding: in colour-blind mode each chip carries a numeric tier
  // badge (1 best → 4 worst) so score is readable without relying on hue.
  const badge = (cvd && tier != null)
    ? '<span class="na-glyph-tier" aria-hidden="true">' + (tier + 1) + '</span>'
    : '';
  const html = '<span class="na-glyph-chip" style="background:' + col + '">' +
               '<span class="na-glyph-sym">' + sym + '</span>' + badge + '</span>';
  _glyphHTMLCache[key] = html;
  return html;
}

// Build the cluster markup + chip count for a country across the active layers.
// Caps the visible chips and shows a "+N" overflow chip so dense selections stay legible.
function _buildGlyphCluster(iso2, layers) {
  // Tighter cap on narrow phones so clusters stay compact on the primary surface.
  const CAP = (typeof window !== 'undefined' && window.innerWidth && window.innerWidth < 480) ? 3 : 4;
  let visible = layers, overflow = 0;
  if (layers.length > CAP) { visible = layers.slice(0, CAP - 1); overflow = layers.length - (CAP - 1); }
  let chips = visible.map(lk => _glyphChipHTML(lk, countryLayerRating(iso2, lk))).join('');
  let count = visible.length;
  if (overflow > 0) {
    chips += '<span class="na-glyph-chip na-glyph-more">+' + overflow + '</span>';
    count += 1;
  }
  return { html: '<div class="na-glyph-cluster">' + chips + '</div>', count };
}

function renderLayerGlyphs() {
  if (!map) return;
  clearLayerGlyphs();
  const layers = _glyphRatedLayers();
  // Glyphs are the language of MULTI-layer mode only. 0 = clean map, 1 = fill.
  if (layers.length < 2) return;
  // Calm at world view; reveal per-country glyphs once the user zooms into a region.
  if (map.getZoom() < 4) return;
  const bounds = map.getBounds().pad(0.2);
  const CW = 22, H = 26;
  // Greedy screen-space de-overlap: skip a cluster whose pixel position falls
  // within MINPX of an already-placed one, so dense regions (e.g. central
  // Europe at low zoom) stay legible. Zooming in spreads centres apart, so the
  // suppression naturally relaxes and full coverage returns.
  const placed = [];
  const MINPX = 44;
  Object.keys(COUNTRY_CENTERS).forEach(iso2 => {
    if (!CD[iso2]) return;                       // same data gate as the choropleth fill
    const c = COUNTRY_CENTERS[iso2];
    if (!c) return;
    const ll = L.latLng(c[0], c[1]);
    if (!bounds.contains(ll)) return;
    // Skip all-grey clusters: require at least one layer with real data here.
    if (!layers.some(lk => countryLayerRating(iso2, lk) != null)) return;
    const pt = map.latLngToContainerPoint(ll);
    let tooClose = false;
    for (let k = 0; k < placed.length; k++) {
      const dx = pt.x - placed[k].x, dy = pt.y - placed[k].y;
      if (dx * dx + dy * dy < MINPX * MINPX) { tooClose = true; break; }
    }
    if (tooClose) return;
    placed.push(pt);
    const cluster = _buildGlyphCluster(iso2, layers);
    const w = cluster.count * CW + 8;
    const icon = L.divIcon({
      html: cluster.html,
      className: 'na-glyph-icon',
      iconSize: [w, H],
      iconAnchor: [w / 2, H / 2],
    });
    const m = L.marker(ll, { icon, pane: 'glyphPane', interactive: true, keyboard: false, riseOnHover: true });
    m.on('click', e => {
      _featureClicked = true;
      if (typeof na_openCountryDossier === 'function') {
        na_openCountryDossier(iso2);
      } else {
        const html = buildCountryTooltip(iso2);
        if (html) toggleTooltip('country:' + iso2, html, e.originalEvent.clientX, e.originalEvent.clientY);
      }
      setTimeout(() => { _featureClicked = false; }, 10);
    });
    m.addTo(map);
    layerGlyphMarkers.push(m);
  });
}

// ─── Border Markers ───────────────────────────────────────────────────────────
// At zoom < 3: show nothing (too cluttered at world view).
// At zoom 3–6: show static BORDERS curated list (206 major crossings worldwide).
// At zoom ≥ 7: fetch all OSM barrier=border_control nodes via Overpass (live, bbox-cached).
function renderBorderMarkers() {
  borderMarkers.forEach(m => m.remove());
  borderMarkers = [];
  _borderPoiMarkers.forEach(m => m.remove());
  _borderPoiMarkers = [];
  if (!showBorders) return;

  const zoom = map.getZoom();
  if (zoom < 3) return;

  if (zoom >= 7) {
    _fetchAndRenderBorders();
    return;
  }

  // Zoom 3–6: render curated static list
  BORDERS.forEach(bc => {
    const icon = makeBorderIcon(bc, zoom);
    const marker = _naLabelMarker(L.marker([bc.lat, bc.lng], { icon, pane: 'markersPane' }), 'Border crossing: ' + (bc.name || ''));
    marker.on('click', e => {
      _featureClicked = true;
      toggleTooltip('border:' + (bc.id || (bc.lat + ':' + bc.lng)), buildBorderTooltip(bc), e.originalEvent.clientX, e.originalEvent.clientY);
      setTimeout(() => { _featureClicked = false; }, 10);
    });
    marker.addTo(map);
    borderMarkers.push(marker);
  });
}

// Fetch all international border control nodes in the current viewport via Overpass.
// Results are cached by bbox key so panning re-uses previously fetched data.
function _fetchAndRenderBorders() {
  if (_borderDebounce) clearTimeout(_borderDebounce);
  _borderDebounce = setTimeout(async () => {
    if (!showBorders || !map) return;
    const b   = map.getBounds();
    const pad = 0.05;
    const s   = (b.getSouth() - pad).toFixed(4);
    const w   = (b.getWest()  - pad).toFixed(4);
    const n   = (b.getNorth() + pad).toFixed(4);
    const e   = (b.getEast()  + pad).toFixed(4);
    const key = `${s},${w},${n},${e}`;
    if (_borderPoiCache[key]) { _placeBorderPois(_borderPoiCache[key]); return; }
    const query = `[out:json][timeout:20];
(
  node["barrier"="border_control"](${s},${w},${n},${e});
  node["border_control"="yes"](${s},${w},${n},${e});
  node["crossing:barrier"="border_control"](${s},${w},${n},${e});
);
out body;`;
    try {
      const res  = await fetch('https://overpass-api.de/api/interpreter', {
        method: 'POST',
        body: 'data=' + encodeURIComponent(query),
        signal: na_timeoutSignal(22000),
      });
      if (!res.ok) return;
      const json = await res.json();
      const elements = (json.elements || []).filter(el => el.lat && el.lon);
      _borderPoiCache[key] = elements;
      if (showBorders) _placeBorderPois(elements);
    } catch(_) { /* network error: silently skip, user can pan to retry */ }
  }, 400);
}

function _placeBorderPois(elements) {
  _borderPoiMarkers.forEach(m => m.remove());
  _borderPoiMarkers = [];
  if (!showBorders || !map) return;
  const zoom = map.getZoom();
  elements.forEach(el => {
    const tags = el.tags || {};
    const name = tags.name || tags['name:en'] || tags['int_name'] || 'Border Crossing';
    // Infer status from OSM tags
    let status = 'open';
    if (tags.access === 'no' || tags.operational_status === 'closed') status = 'closed';
    else if (tags.access === 'restricted' || tags.access === 'private') status = 'restricted';
    const fromNote = tags['from:country'] || tags['addr:country'] || '';
    const toNote   = tags['to:country']   || '';
    const hours    = tags.opening_hours   || '';
    const bc = { id: 'osm:' + el.id, name, from: fromNote || '–', to: toNote || '–',
                 lat: el.lat, lng: el.lon, status, hours, note: tags.note || tags.description || '' };
    const icon = makeBorderIcon(bc, zoom);
    const marker = _naLabelMarker(L.marker([el.lat, el.lon], { icon, pane: 'markersPane' }), 'Border crossing: ' + name);
    marker.on('click', e => {
      _featureClicked = true;
      toggleTooltip('border:' + el.id, buildBorderTooltip(bc), e.originalEvent.clientX, e.originalEvent.clientY);
      setTimeout(() => { _featureClicked = false; }, 10);
    });
    marker.addTo(map);
    _borderPoiMarkers.push(marker);
  });
}

// ─── Beach Markers ────────────────────────────────────────────────────────────
function makeBeachIcon(beach, zoom) {
  const col = BEACH_STATUS_COL[beach.status] || '#06b6d4';
  const r = zoom >= 9 ? 8 : zoom >= 7 ? 6 : zoom >= 5 ? 5 : 4;
  const D = r * 2 + 4;
  const cv = document.createElement('canvas');
  cv.width = D; cv.height = D;
  const ctx = cv.getContext('2d');
  const cx = D / 2, cy = D / 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = col;
  ctx.globalAlpha = 0.90;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(255,255,255,0.90)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  if (r >= 5) {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.arc(cx - 1, cy + 1, r * 0.38, Math.PI, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + 1, cy - 1, r * 0.28, Math.PI, 0);
    ctx.stroke();
  }
  return L.divIcon({
    html: `<img src="${cv.toDataURL()}" width="${D}" height="${D}" style="display:block">`,
    className: '',
    iconSize: [D, D],
    iconAnchor: [D / 2, D / 2],
  });
}

function renderBeachMarkers() {
  // Always clear live POI markers; they will be re-fetched below if needed.
  _beachPoiMarkers.forEach(m => m.remove());
  _beachPoiMarkers = [];
  // Clear static curated markers.
  beachMarkers.forEach(m => m.remove());
  beachMarkers = [];

  if (!activeLayers.has('beaches') || !map) return;

  const zoom = map.getZoom();

  if (zoom >= 7) {
    // Zoom ≥ 7: query Overpass for real beach locations in the visible viewport.
    _fetchAndRenderBeaches();
    return;
  }

  // Zoom < 7: show hand-curated static beach icons for world-zoom overview.
  if (zoom < 3) return;
  BEACHES.forEach(beach => {
    const icon = makeBeachIcon(beach, zoom);
    const marker = _naLabelMarker(L.marker([beach.lat, beach.lng], { icon, pane: 'markersPane' }), 'Beach: ' + (beach.name || ''));
    marker.on('click', e => {
      _featureClicked = true;
      toggleTooltip('beach:' + (beach.name || beach.lat + ':' + beach.lng), buildBeachTooltip(beach), e.originalEvent.clientX, e.originalEvent.clientY);
      setTimeout(() => { _featureClicked = false; }, 10);
    });
    marker.addTo(map);
    beachMarkers.push(marker);
  });
}

// ─── Seasonal Event Markers ───────────────────────────────────────────────────
let eventMarkers = [];
function renderEventMarkers() {
  // On-map seasonal-event emoji icons (e.g. rain over India, a guitar over London)
  // are disabled by design: they cluttered the map. The event details still appear
  // as text inside the country/city dossier. Clear any existing markers and stop.
  eventMarkers.forEach(m => m.remove());
  eventMarkers = [];
  return;
  // --- legacy rendering retained for reference (intentionally unreachable) ---
  if (typeof SEASONAL_EVENTS === 'undefined') return;
  const zoom = map ? map.getZoom() : 0;
  if (zoom < 2) return;
  SEASONAL_EVENTS.forEach(ev => {
    if (!selectedMonths.has(ev.month) && !yearMode) return;
    const center = COUNTRY_CENTERS[ev.country];
    if (!center) return;
    // Offset slightly so multiple events in same country don't overlap
    const offset = eventMarkers.filter(m => m._eventCountry === ev.country).length * 0.8;
    const icon = L.divIcon({
      html: `<div style="font-size:${zoom >= 5 ? 18 : 14}px;cursor:pointer;filter:drop-shadow(0 1px 2px rgba(0,0,0,.6))">${ev.emoji}</div>`,
      className: '', iconSize: [24, 24], iconAnchor: [12, 12]
    });
    const marker = L.marker([center[0] + offset, center[1]], { icon, pane: 'markersPane', zIndexOffset: 100 });
    marker._eventCountry = ev.country;
    marker.on('click', e => {
      _featureClicked = true;
      toggleTooltip('event:' + ev.country + ':' + ev.month + ':' + ev.name,
        `<div class="tth"><h3>${ev.emoji} ${ev.name}</h3><div class="ts">SEASONAL EVENT</div><div class="tm">${MONTHS_F[ev.month]}</div></div><div class="ttb"><div class="ttdesc" style="font-size:10px;line-height:1.7;color:#333">${ev.desc}</div></div>`,
        e.originalEvent.clientX, e.originalEvent.clientY);
      setTimeout(() => { _featureClicked = false; }, 10);
    });
    marker.addTo(map);
    eventMarkers.push(marker);
  });
}

function buildBeachTooltip(beach) {
  const cname = countryNames[beach.country] || beach.country;
  const scol = BEACH_STATUS_COL[beach.status] || '#06b6d4';
  const wqCol = { excellent:'#4ade80', good:'#facc15', fair:'#fb923c', poor:'#f87171' }[beach.water] || '#facc15';
  const dcMap = {
    'standard': 'Standard swimwear',
    'topless-ok': 'Topless accepted',
    'naturist': 'Naturist / Fully nude',
    'clothing-required': 'Covered clothing required',
  };
  const dc = dcMap[beach.dresscode] || beach.dresscode || 'n/a';
  const fac = beach.facilities || 'n/a';
  const note = beach.note ? `<div class="ttdesc" style="margin-top:4px">${beach.note}</div>` : '';
  return `<div class="tth">
    <h3 id="tt-name">${beach.name}</h3>
    <div class="ts" id="tt-sub">${cname}</div>
    <div class="tm" id="tt-period">PUBLIC BEACH</div>
  </div>
  <div class="ttb" id="tt-body">
    <div class="ttr">
      <div class="ttstrip" style="background:${scol}"></div>
      <div class="tti">
        <div class="ttln">Status</div>
        <div class="ttrat" style="color:${scol}">${(beach.status || 'open').toUpperCase()}</div>
        <div class="ttdesc">Best season: ${beach.season || 'n/a'}</div>
      </div>
    </div>
    <div class="ttr">
      <div class="ttstrip" style="background:${wqCol}"></div>
      <div class="tti">
        <div class="ttln">Water Quality</div>
        <div class="ttrat" style="color:${wqCol}">${(beach.water || 'good').charAt(0).toUpperCase() + (beach.water || 'good').slice(1)}</div>
        <div class="ttdesc">Facilities: ${fac}</div>
      </div>
    </div>
    <div class="ttr">
      <div class="ttstrip" style="background:#8878c8"></div>
      <div class="tti">
        <div class="ttln">Dress Code</div>
        <div class="ttrat" style="color:#b8a8f8">${dc}</div>
        ${note}
      </div>
    </div>
  </div>`;
}

// ─── Live Overpass Beach Markers ─────────────────────────────────────────────
async function _fetchAndRenderBeaches() {
  if (!map || !activeLayers.has('beaches')) return;
  const zoom = map.getZoom();
  if (zoom < 7) return;

  const bounds = map.getBounds();
  const key    = _bboxKey(bounds);

  if (_beachPoiCache[key]) { _renderBeachCircles(_beachPoiCache[key]); return; }

  const st = document.getElementById('map-status');
  if (st) { st.textContent = '🏖 Loading beach data…'; st.style.display = 'block'; }

  const s = bounds.getSouth().toFixed(4), w = bounds.getWest().toFixed(4);
  const n = bounds.getNorth().toFixed(4), e = bounds.getEast().toFixed(4);
  const bbox  = `${s},${w},${n},${e}`;
  const query = `[out:json][timeout:20];(node["natural"="beach"]["access"!="private"](${bbox});node["leisure"="beach_resort"]["access"!="private"](${bbox});way["natural"="beach"]["access"!="private"](${bbox}););out center 300;`;

  try {
    const res      = await fetch('https://overpass-api.de/api/interpreter?data=' + encodeURIComponent(query));
    if (res.status === 429) throw new Error('Rate limit');
    const data     = await res.json();
    const elements = (data.elements || []).filter(el =>
      (el.lat && el.lon) || (el.center && el.center.lat)
    ).slice(0, 300);
    _beachPoiCache[key] = elements;
    if (activeLayers.has('beaches') && map.getZoom() >= 7) _renderBeachCircles(elements);
    if (st) st.style.display = 'none';
  } catch(err) {
    const msg = err.message === 'Rate limit' ? '⚠ Rate limit: wait a moment and pan to retry' : '⚠ Beach data unavailable';
    if (st) { st.textContent = msg; st.style.display = 'block'; setTimeout(() => { st.style.display = 'none'; }, 4000); }
  }
}

function _renderBeachCircles(elements) {
  _beachPoiMarkers.forEach(m => m.remove());
  _beachPoiMarkers = [];
  const SURF_COL = { sand:'#F4D03F', pebble:'#A9A9A9', gravel:'#A9A9A9', rock:'#808080', shingle:'#A9A9A9' };
  elements.forEach(el => {
    const lat = el.lat || (el.center && el.center.lat);
    const lon = el.lon  || (el.center && el.center.lon);
    if (!lat || !lon) return;
    const t   = el.tags || {};
    const col = SURF_COL[t.surface] || '#2EC4B6';
    const m   = L.circleMarker([lat, lon], {
      pane: 'markersPane', radius: 5, color: '#fff', weight: 0.8,
      fillColor: col, fillOpacity: 0.88,
    });
    m.on('click', ev => {
      _featureClicked = true;
      toggleTooltip('osmbeach:' + (el.id || (lat + ':' + lon)), _buildOsmBeachTooltip(t), ev.originalEvent.clientX, ev.originalEvent.clientY);
      setTimeout(() => { _featureClicked = false; }, 10);
    });
    m.addTo(map);
    _beachPoiMarkers.push(m);
  });
}

function _buildOsmBeachTooltip(t) {
  const row = (lbl, val) => val ? `<div class="ttr"><div class="tti"><div class="ttln">${lbl}</div><div class="ttrat">${_esc(val)}</div></div></div>` : '';  const fields = [
    row('Surface',        t.surface       || ''),
    row('Lifeguard',      t.lifeguard     || ''),
    row('Lifeguard Hours',t['lifeguard:hours'] || ''),
    row('Opening Hours',  t.opening_hours || ''),
    row('Shower',         t.shower        || ''),
    row('Toilets',        t.toilets       || ''),
    row('Fee',            t.fee           || ''),
    row('Charge',         t.charge        || ''),
    row('Access',         t.access        || ''),
    row('Swimming',       t.swimming      || ''),
    _websiteRow(t.website || t['contact:website']),
  ].join('');
  return `<div class="tth">
    <h3 id="tt-name">${_esc(t.name || 'Beach')}</h3>
    <div class="ts" id="tt-sub">${_esc(t['addr:country'] || '')}</div>
    <div class="tm" id="tt-period">PUBLIC BEACH: OSM</div>
  </div><div class="ttb" id="tt-body">${fields || '<div style="color:var(--dim);font-size:8px;padding:4px 0">No additional OSM data for this beach.</div>'}</div>`;
}

// ─── Generic Overpass POI Layer (Camping + Parks) ─────────────────────────────
function _clearPOIMarkers(key) {
  const def = POI_LAYERS[key];
  if (!def) return;
  def.markers.forEach(m => m.remove());
  def.markers = [];
}

// Called when trails tile or parks POI changes state. Shows camping markers
// automatically when trails or parks are active; clears them when neither is
// active and the camping button is not independently on.
function _refreshLinkedCamping() {
  const linked = TRANSPORT_LAYERS.trails.active || POI_LAYERS.parks.active;
  if (linked) {
    // Fetch camping data without requiring the camping button to be toggled on.
    _fetchAndRenderPOI('camping', true);
  } else if (!POI_LAYERS.camping.active) {
    // Neither linked source is on and user has not turned camping on explicitly.
    _clearPOIMarkers('camping');
  }
}

async function _fetchAndRenderPOI(key, forceRender) {
  const def = POI_LAYERS[key];
  // forceRender bypasses the active check: used when a linked layer (trails/parks)
  // auto-activates camping without the camping button being toggled on.
  if (!def || (!def.active && !forceRender) || !map) return;
  const zoom = map.getZoom();
  if (zoom < def.minZoom) { _clearPOIMarkers(key); return; }

  const bounds   = map.getBounds();
  const bboxKey  = _bboxKey(bounds);
  if (def.bboxCache[bboxKey]) { _renderPOICircles(key, def.bboxCache[bboxKey]); return; }

  const st = document.getElementById('map-status');
  if (st) { st.textContent = `${[...def.label][0]} Loading…`; st.style.display = 'block'; }

  const s = bounds.getSouth().toFixed(4), w = bounds.getWest().toFixed(4);
  const n = bounds.getNorth().toFixed(4), e = bounds.getEast().toFixed(4);
  const bbox = `${s},${w},${n},${e}`;

  const query = key === 'camping'
    ? `[out:json][timeout:20];(node["tourism"="camp_site"](${bbox});way["tourism"="camp_site"](${bbox}););out center 200;`
    : key === 'viewpoints'
    ? `[out:json][timeout:20];node["tourism"="viewpoint"](${bbox});out body 300;`
    : key === 'climbing'
    ? `[out:json][timeout:25];(node["sport"="climbing"](${bbox});way["sport"="climbing"](${bbox});node["leisure"="climbing"](${bbox});way["leisure"="climbing"](${bbox}););out center 200;`
    : key === 'hotsprings'
    ? `[out:json][timeout:25];(node["natural"="hot_spring"](${bbox});way["natural"="hot_spring"](${bbox});node["amenity"="spa"]["natural"="hot_spring"](${bbox});node["leisure"="bathing_place"]["natural"="hot_spring"](${bbox}););out center 150;`
    : key === 'airports'
    ? `[out:json][timeout:30];(node["aeroway"="aerodrome"](${bbox});way["aeroway"="aerodrome"](${bbox});relation["aeroway"="aerodrome"](${bbox}););out center 200;`
    : key === 'birdwatching'
    ? `[out:json][timeout:25];(node["leisure"="bird_hide"](${bbox});node["natural"="bird_sanctuary"](${bbox});node["amenity"="wildlife_park"](${bbox}););out center 200;`
    : key === 'surfing'
    ? `[out:json][timeout:25];(node["leisure"="surfing"](${bbox});node["sport"="surfing"](${bbox});way["sport"="surfing"](${bbox}););out center 150;`
    : key === 'diving'
    ? `[out:json][timeout:25];(node["sport"="scuba_diving"](${bbox});node["leisure"="diving"](${bbox});node["sport"="snorkeling"](${bbox}););out center 150;`
    : key === 'attractions'
    ? `[out:json][timeout:30];(node["tourism"="attraction"](${bbox});node["tourism"="museum"](${bbox});node["tourism"="monument"](${bbox});node["tourism"="gallery"](${bbox});node["historic"="monument"](${bbox}););out center 250;`
    : key === 'hospitals'
    ? `[out:json][timeout:25];(node["amenity"="hospital"](${bbox});way["amenity"="hospital"](${bbox}););out center 200;`
    : key === 'toilets'
    ? `[out:json][timeout:25];(node["amenity"="toilets"](${bbox});node["amenity"="shower"](${bbox}););out center 300;`
    : key === 'drinkwater'
    ? `[out:json][timeout:25];(node["amenity"="drinking_water"](${bbox});node["amenity"="water_point"](${bbox}););out center 300;`
    : key === 'wildlife'
    ? `[out:json][timeout:25];(node["natural"="wildlife_crossing"](${bbox});node["leisure"="nature_reserve"](${bbox});node["tourism"="zoo"](${bbox});way["leisure"="nature_reserve"](${bbox}););out center 100;`
    : key === "gasstations"
    ? `[out:json][timeout:25];(node["amenity"="fuel"](${bbox});way["amenity"="fuel"](${bbox}););out center 200;`
    : `[out:json][timeout:25];(node["boundary"="national_park"](${bbox});way["boundary"="national_park"](${bbox});relation["boundary"="national_park"](${bbox});node["leisure"="nature_reserve"](${bbox});way["leisure"="nature_reserve"](${bbox});relation["leisure"="nature_reserve"](${bbox});node["landuse"="forest"]["name"](${bbox});way["landuse"="forest"]["name"](${bbox}););out center 250;`;

  try {
    const res  = await fetch('https://overpass-api.de/api/interpreter?data=' + encodeURIComponent(query));
    if (res.status === 429) throw new Error('Rate limit');
    const data = await res.json();
    const elements = (data.elements || []).filter(el =>
      (el.lat && el.lon) || (el.center && el.center.lat)
    );
    def.bboxCache[bboxKey] = elements;
    if (def.active && map.getZoom() >= def.minZoom) _renderPOICircles(key, elements);
    if (st) st.style.display = 'none';
  } catch(err) {
    const msg = err.message === 'Rate limit' ? `⚠ Rate limit: wait and pan to retry` : `⚠ ${def.label} data unavailable`;
    if (st) { st.textContent = msg; st.style.display = 'block'; setTimeout(() => { st.style.display = 'none'; }, 4000); }
  }
}

function _renderPOICircles(key, elements) {
  _clearPOIMarkers(key);
  const def = POI_LAYERS[key];
  const POI_STYLE = {
    camping:    { color: '#fff',     fillColor: '#22c55e', weight: 0.8,  radius: 6,  fillOpacity: 0.88 },
    viewpoints: { color: '#c4b5fd', fillColor: '#a855f7', weight: 1.5,  radius: 5,  fillOpacity: 0.85 },
    parks:      { color: '#fff',     fillColor: '#15803d', weight: 0.8,  radius: 6,  fillOpacity: 0.88 },
    climbing:   { color: '#fff',     fillColor: '#f97316', weight: 1.0,  radius: 6,  fillOpacity: 0.90 },
    hotsprings: { color: '#fff',     fillColor: '#e11d48', weight: 1.0,  radius: 6,  fillOpacity: 0.90 },
    airports:     { color: '#fff',     fillColor: '#0ea5e9', weight: 1.2,  radius: 7,  fillOpacity: 0.92 },
    birdwatching: { color:'#fff', fillColor:'#14b8a6', weight:1.0, radius:5, fillOpacity:0.90 },
    surfing:      { color:'#fff', fillColor:'#0284c7', weight:1.0, radius:6, fillOpacity:0.90 },
    diving:       { color:'#fff', fillColor:'#0891b2', weight:1.0, radius:6, fillOpacity:0.90 },
    attractions:  { color:'#fff', fillColor:'#f59e0b', weight:1.2, radius:7, fillOpacity:0.92 },
    hospitals:  { color:"#fff", fillColor:"#ef4444", weight:1.5, radius:7,  fillOpacity:0.95 },
    toilets:    { color:"#fff", fillColor:"#6366f1", weight:1.0, radius:5,  fillOpacity:0.90 },
    drinkwater: { color:"#fff", fillColor:"#22d3ee", weight:1.0, radius:5,  fillOpacity:0.90 },
    wildlife:   { color:"#fff", fillColor:"#22c55e", weight:1.0, radius:6,  fillOpacity:0.90 },
    gasstations: { color:"#fff", fillColor:"#f97316", weight:1.0, radius:5, fillOpacity:0.90 },
  };
  const s = POI_STYLE[key] || POI_STYLE.parks;
  elements.forEach(el => {
    const lat = el.lat || (el.center && el.center.lat);
    const lon = el.lon  || (el.center && el.center.lon);
    if (!lat || !lon) return;
    const t = el.tags || {};
    // Airports: skip very small private airstrips with no name
    if (key === 'airports' && !t.name && !t.iata) return;
    const m = L.circleMarker([lat, lon], {
      pane: 'markersPane',
      radius: s.radius, fillOpacity: s.fillOpacity,
      color: s.color, fillColor: s.fillColor, weight: s.weight,
    });
    m.on('click', ev => {
      _featureClicked = true;
      const ttKey = key + ':' + (el.id || (lat + ':' + lon));
      const html = key === 'camping'    ? _buildCampingTooltip(t)
                 : key === 'viewpoints' ? _buildViewpointTooltip(t)
                 : key === 'climbing'   ? _buildClimbingTooltip(t)
                 : key === 'hotsprings' ? _buildHotspringTooltip(t)
                 : key === 'airports'      ? _buildAirportTooltip(t)
                 : key === 'birdwatching' ? _buildBirdwatchingTooltip(t)
                 : key === 'surfing'      ? _buildSurfingTooltip(t)
                 : key === 'diving'       ? _buildDivingTooltip(t)
                 : key === 'attractions'  ? _buildAttractionsTooltip(t)
                 : key === 'hospitals'   ? _buildHospitalsTooltip(t)
                 : key === 'toilets'     ? _buildToiletsTooltip(t)
                 : key === 'drinkwater'  ? _buildDrinkwaterTooltip(t)
                 : key === 'wildlife'    ? _buildWildlifeTooltip(t)
                 : key === "gasstations" ? _buildGasstationsTooltip(t)
                 : _buildParkTooltip(t);
      toggleTooltip(ttKey, html, ev.originalEvent.clientX, ev.originalEvent.clientY);
      setTimeout(() => { _featureClicked = false; }, 10);
    });
    m.addTo(map);
    def.markers.push(m);
  });
}

function _buildCampingTooltip(t) {
  const row = (lbl, val) => val ? `<div class="ttr"><div class="tti"><div class="ttln">${lbl}</div><div class="ttrat">${_esc(val)}</div></div></div>` : '';  const fields = [
    row('Fee',           t.fee            || ''),
    row('Charge',        t.charge         || ''),
    row('Opening Hours', t.opening_hours  || ''),
    row('Capacity',      t.capacity       || ''),
    row('Tents',         t.tents          || ''),
    row('Caravans',      t.caravans       || ''),
    row('Cabins',        t.cabins         || ''),
    row('Electricity',   t.electricity    || ''),
    row('Shower',        t.shower         || ''),
    row('Toilets',       t.toilets        || ''),
    row('Dogs',          t.dog || t.dogs  || ''),
    _websiteRow(t.website || t['contact:website']),
  ].join('');
  return `<div class="tth">
    <h3 id="tt-name">${_esc(t.name || 'Camp Site')}</h3>
    <div class="ts" id="tt-sub">${_esc(t.operator || '')}</div>
    <div class="tm" id="tt-period">CAMPING: OSM</div>
  </div><div class="ttb" id="tt-body">${fields || '<div style="color:var(--dim);font-size:8px;padding:4px 0">No additional OSM data for this campsite.</div>'}</div>`;
}

function _buildParkTooltip(t) {
  const row = (lbl, val) => val ? `<div class="ttr"><div class="tti"><div class="ttln">${lbl}</div><div class="ttrat">${_esc(val)}</div></div></div>` : '';  const kind = t['boundary'] === 'national_park' ? 'National Park'
             : t['leisure']  === 'nature_reserve' ? 'Nature Reserve' : 'Forest / Protected Area';
  const fields = [
    row('Type',             t.protection_title || kind),
    row('Protect Class',    t.protect_class     || ''),
    row('Operator',         t.operator          || ''),
    row('IUCN Category',    t['iucn_level']     || ''),
    _websiteRow(t.website || t['contact:website']),
  ].join('');
  return `<div class="tth">
    <h3 id="tt-name">${_esc(t.name || 'Protected Area')}</h3>
    <div class="ts" id="tt-sub">${_esc(t.operator || '')}</div>
    <div class="tm" id="tt-period">${_esc(kind.toUpperCase())}: OSM</div>
  </div><div class="ttb" id="tt-body">${fields || '<div style="color:var(--dim);font-size:8px;padding:4px 0">No additional OSM data for this area.</div>'}</div>`;
}

function _buildViewpointTooltip(t) {
  const row = (lbl, val) =>
    val
      ? `<div class="ttr"><div class="tti"><div class="ttln">${lbl}</div><div class="ttrat">${_esc(val)}</div></div></div>`
      : '';
  const elevLabel = t.ele ? `${parseFloat(t.ele).toLocaleString()} m` : '';

  let dirLabel = '';
  if (t.direction) {
    const deg = parseFloat(t.direction);
    if (!isNaN(deg)) {
      const dirs = ['N','NE','E','SE','S','SW','W','NW'];
      dirLabel = dirs[Math.round(deg / 45) % 8] + ` (${Math.round(deg)}°)`;
    } else {
      dirLabel = t.direction;
    }
  }

  const fields = [
    row('Description', t.description        || t['description:en'] || ''),
    row('Elevation',   elevLabel),
    row('Direction',   dirLabel),
    row('Surface',     t.surface            || ''),
    row('Access',      t.access             || ''),
    row('Operator',    t.operator           || ''),
    _websiteRow(t.website || t['contact:website']),
  ].join('');

  return `<div class="tth">
    <h3 id="tt-name">${_esc(t.name || 'Viewpoint')}</h3>
    <div class="ts" id="tt-sub">${_esc(t['addr:city'] || t.loc_name || '')}</div>
    <div class="tm" id="tt-period">VIEWPOINT: OSM</div>
  </div>
  <div class="ttb" id="tt-body">
    ${fields || '<div style="color:var(--dim);font-size:8px;padding:4px 0">No additional OSM data for this viewpoint.</div>'}
  </div>`;
}

function _buildClimbingTooltip(t) {
  const row = (lbl, val) => val ? `<div class="ttr"><div class="tti"><div class="ttln">${lbl}</div><div class="ttrat">${_esc(val)}</div></div></div>` : '';  const fields = [
    row('Type',         t['climbing:type']   || t['sport:climbing'] || ''),
    row('Rock Type',    t['climbing:rock']   || ''),
    row('Grade',        t['climbing:grade:french'] || t['climbing:difficulty'] || ''),
    row('Routes',       t['climbing:routes'] || ''),
    row('Height',       t['climbing:length'] ? t['climbing:length'] + ' m' : ''),
    row('Bolted',       t['climbing:bolted'] || ''),
    row('Rappel',       t['climbing:rappel'] || ''),
    row('Access',       t.access             || ''),
    row('Fee',          t.fee                || ''),
    _websiteRow(t.website || t['contact:website']),
  ].join('');
  return `<div class="tth">
    <h3 id="tt-name">${_esc(t.name || 'Climbing Area')}</h3>
    <div class="ts" id="tt-sub">${_esc(t.operator || t['addr:city'] || '')}</div>
    <div class="tm" id="tt-period">🧗 ROCK CLIMBING: OSM</div>
  </div><div class="ttb" id="tt-body">${fields || '<div style="color:var(--dim);font-size:8px;padding:4px 0">No additional OSM data for this site.</div>'}</div>`;
}

function _buildHotspringTooltip(t) {
  const row = (lbl, val) => val ? `<div class="ttr"><div class="tti"><div class="ttln">${lbl}</div><div class="ttrat">${_esc(val)}</div></div></div>` : '';  const fields = [
    row('Temperature',  (t.temperature != null && t.temperature !== '') ? ((typeof _tempUnit !== 'undefined' && _tempUnit === 'F') ? (Math.round(Number(t.temperature) * 9 / 5 + 32) + '°F') : (t.temperature + '°C')) : ''),
    row('pH',           t['hot_spring:ph'] || ''),
    row('Opening Hours',t.opening_hours    || ''),
    row('Fee',          t.fee              || ''),
    row('Facilities',   t['leisure']       || ''),
    row('Swimming',     t['bathing']       || ''),
    row('Access',       t.access          || ''),
    _websiteRow(t.website || t['contact:website']),
  ].join('');
  return `<div class="tth">
    <h3 id="tt-name">${_esc(t.name || 'Hot Spring')}</h3>
    <div class="ts" id="tt-sub">${_esc(t.operator || t['addr:city'] || '')}</div>
    <div class="tm" id="tt-period">♨ HOT SPRING: OSM</div>
  </div><div class="ttb" id="tt-body">${fields || '<div style="color:var(--dim);font-size:8px;padding:4px 0">No additional OSM data for this spring.</div>'}</div>`;
}

function _buildAirportTooltip(t) {
  const row = (lbl, val) => val ? `<div class="ttr"><div class="tti"><div class="ttln">${lbl}</div><div class="ttrat">${_esc(val)}</div></div></div>` : '';  const type = t['aeroway:type'] || t.aerodrome || 'aerodrome';
  const typeLabel = type === 'international' ? 'International' : type === 'regional' ? 'Regional' : type === 'military' ? 'Military' : type.charAt(0).toUpperCase() + type.slice(1);
  const fields = [
    row('IATA Code',    t.iata             || ''),
    row('ICAO Code',    t.icao             || ''),
    row('Type',         typeLabel          || ''),
    row('Operator',     t.operator         || ''),
    row('Runways',      t['aeroway:runways']|| ''),
    row('Elevation',    t.ele ? t.ele + ' m' : ''),
    _websiteRow(t.website || t['contact:website']),
  ].join('');
  return `<div class="tth">
    <h3 id="tt-name">${_esc(t.name || 'Airport')}</h3>
    <div class="ts" id="tt-sub">${t.iata ? '✈ ' + _esc(t.iata) : ''} ${_esc(t['addr:city'] || '')}</div>
    <div class="tm" id="tt-period">AIRPORT: OSM</div>
  </div><div class="ttb" id="tt-body">${fields || '<div style="color:var(--dim);font-size:8px;padding:4px 0">No additional OSM data for this airport.</div>'}</div>`;
}

function _buildBirdwatchingTooltip(t) {
  const row = (lbl, val) => val ? `<div class="ttr"><div class="tti"><div class="ttln">${lbl}</div><div class="ttrat">${_esc(val)}</div></div></div>` : '';
  const fields = [row('Species',t['species']||t['bird_species']||''),row('Habitat',t['habitat']||t['natural']||''),row('Access',t.access||''),row('Fee',t.fee||''),row('Hours',t['opening_hours']||'')].join('');
  return `<div class="tth"><h3 id="tt-name">${_esc(t.name||'Bird Watching Site')}</h3><div class="ts" id="tt-sub">${_esc(t.operator||t['addr:city']||'')}</div><div class="tm" id="tt-period">🐦 BIRD WATCHING: OSM</div></div><div class="ttb" id="tt-body">${fields||'<div style="color:var(--dim);font-size:8px;padding:4px 0">No additional data for this site.</div>'}</div>`;
}
function _buildSurfingTooltip(t) {
  const row = (lbl, val) => val ? `<div class="ttr"><div class="tti"><div class="ttln">${lbl}</div><div class="ttrat">${_esc(val)}</div></div></div>` : '';
  const fields = [row('Break Type',t['surfing:break_type']||t['wave_type']||''),row('Difficulty',t['surfing:difficulty']||t['difficulty']||''),row('Best Season',t['surfing:season']||t['opening_hours']||''),row('Access',t.access||''),row('Fee',t.fee||'')].join('');
  return `<div class="tth"><h3 id="tt-name">${_esc(t.name||'Surf Spot')}</h3><div class="ts" id="tt-sub">${_esc(t.operator||t['addr:city']||'')}</div><div class="tm" id="tt-period">🏄 SURF SPOT: OSM</div></div><div class="ttb" id="tt-body">${fields||'<div style="color:var(--dim);font-size:8px;padding:4px 0">No additional data.</div>'}</div>`;
}
function _buildDivingTooltip(t) {
  const row = (lbl, val) => val ? `<div class="ttr"><div class="tti"><div class="ttln">${lbl}</div><div class="ttrat">${_esc(val)}</div></div></div>` : '';
  const fields = [row('Sport',t.sport||t.leisure||''),row('Depth',t['diving:depth']||t['max_depth']||''),row('Visibility',t['diving:visibility']||''),row('Cert.',t['diving:certification']||''),row('Access',t.access||''),row('Fee',t.fee||'')].join('');
  return `<div class="tth"><h3 id="tt-name">${_esc(t.name||'Dive Site')}</h3><div class="ts" id="tt-sub">${_esc(t.operator||t['addr:city']||'')}</div><div class="tm" id="tt-period">🤿 DIVE / SNORKEL: OSM</div></div><div class="ttb" id="tt-body">${fields||'<div style="color:var(--dim);font-size:8px;padding:4px 0">No additional data.</div>'}</div>`;
}
function _buildAttractionsTooltip(t) {
  const row = (lbl, val) => val ? `<div class="ttr"><div class="tti"><div class="ttln">${lbl}</div><div class="ttrat">${_esc(val)}</div></div></div>` : '';  const fields = [row('Type',t.tourism||t.historic||''),row('Hours',t.opening_hours||''),row('Fee',t.fee||''),_websiteRow(t.website||t['contact:website'])].join('');
  return `<div class="tth"><h3 id="tt-name">${_esc(t.name||'Attraction')}</h3><div class="ts" id="tt-sub">${_esc(t.operator||t['addr:city']||'')}</div><div class="tm" id="tt-period">⭐ ATTRACTION: OSM</div></div><div class="ttb" id="tt-body">${fields||'<div style="color:var(--dim);font-size:8px;padding:4px 0">No additional data.</div>'}</div>`;
}

function _buildHospitalsTooltip(t) {
  var r = function(l,v){return v?'<div style="font-size:8px;color:var(--dim);margin-top:2px"><span style="color:rgba(255,255,255,0.5)">'+_esc(l)+': </span>'+_esc(v)+'</div>':'';}
  return '<div style="padding:4px 0">'+r('Type',t.emergency||t.health_facility_type||'Hospital')+r('Beds',t.beds)+r('Phone',t['contact:phone']||t.phone)+r('Emergency',t.emergency)+'</div>';
}
function _buildToiletsTooltip(t) {
  var r = function(l,v){return v?'<div style="font-size:8px;color:var(--dim);margin-top:2px"><span style="color:rgba(255,255,255,0.5)">'+_esc(l)+': </span>'+_esc(v)+'</div>':'';}
  return '<div style="padding:4px 0">'+r('Access',t.access)+r('Fee',t.fee)+r('Unisex',t.unisex)+r('Wheelchair',t.wheelchair)+r('Showers',t.shower)+'</div>';
}
function _buildDrinkwaterTooltip(t) {
  var r = function(l,v){return v?'<div style="font-size:8px;color:var(--dim);margin-top:2px"><span style="color:rgba(255,255,255,0.5)">'+_esc(l)+': </span>'+_esc(v)+'</div>':'';}
  return '<div style="padding:4px 0">'+r('Access',t.access)+r('Seasonal',t.seasonal)+r('Fee',t.fee)+'<div style="font-size:8px;color:#22d3ee;margin-top:3px">💧 Safe drinking water</div></div>';
}
function _buildWildlifeTooltip(t) {
  var r = function(l,v){return v?'<div style="font-size:8px;color:var(--dim);margin-top:2px"><span style="color:rgba(255,255,255,0.5)">'+_esc(l)+': </span>'+_esc(v)+'</div>':'';}
  return '<div style="padding:4px 0">'+r('Species',t.species||t.animal)+r('Type',t.leisure||t.natural)+r('Access',t.access)+r('Website',t.website)+'</div>';
}
function _buildGasstationsTooltip(t) {
  var r = function(l,v){return v?'<div style="font-size:8px;color:var(--dim);margin-top:2px"><span style="color:rgba(255,255,255,0.5)">'+_esc(l)+': </span>'+_esc(v)+'</div>':'';}
  return '<div style="padding:4px 0">'+r('Brand',t.brand||t.operator)+r('Fuel',t.fuel||t['fuel:diesel']||'')+r('24h',t.opening_hours)+r('Shop',t.shop)+'</div>';
}

// ── Tip calculator maths (Gate 4). Pure, so scripts/test_tip_calc.py can run it. ──
// "18-20%" gives {lo:18, hi:20}; "12%" gives {lo:12, hi:12}; text with no percentage gives null.
function naTipRange(text) {
  const t = String(text == null ? '' : text);
  let m = t.match(/(\d+(?:\.\d+)?)\s*[-\u2013]\s*(\d+(?:\.\d+)?)\s*%/);
  if (m) return { lo: parseFloat(m[1]), hi: parseFloat(m[2]) };
  m = t.match(/(\d+(?:\.\d+)?)\s*%/);
  return m ? { lo: parseFloat(m[1]), hi: parseFloat(m[1]) } : null;
}
// Whole minor units (cents), halves rounded up, so 6.825 is 6.83 and never 6.82 through float noise.
function naTipCalc(bill, lo, hi) {
  if (!(bill > 0) || !(lo >= 0) || !(hi >= lo)) return null;
  const cents = pct => Math.round(bill * pct + 1e-9);
  const min = cents(lo), typ = cents((lo + hi) / 2), max = cents(hi);
  const f = c => (c / 100).toFixed(2);
  return { min: f(min), typical: f(typ), generous: f(max), total: f(Math.round(bill * 100) + typ) };
}

function _buildTippingTooltip(iso2) {
  if (typeof CD_TIPPING === "undefined" || CD_TIPPING[iso2] == null) return "";
  var v = CD_TIPPING[iso2];
  var labels = ["No tipping expected","Tipping optional","Tipping appreciated (10-15%)","Tipping expected (15-20%+)"];
  var notes = [
    "Tipping is not customary here. Simply paying the bill is correct etiquette. Do not tip.",
    "Rounding up or leaving small change is appreciated but never required.",
    "A 10-15% tip is appreciated in restaurants and for personal services.",
    "Server wages depend on tips. 18-20% is standard; 15% is the minimum considered polite."
  ];

  // Dot indicator
  var dots = "";
  for (var d = 0; d < 4; d++) { dots += d <= v ? "●" : "○"; }

  // Compact header
  var header = '<div class="tt-tip-header">'
    + '<span class="tt-tip-label">' + _esc(labels[v]) + '</span>'
    + '<span class="tt-tip-dots">' + _esc(dots) + '</span>'
    + '</div>';

  // ── Rich panel when TIPPING_DETAIL_DATA is available ───────────────────────
  if (typeof TIPPING_DETAIL_DATA !== "undefined" && TIPPING_DETAIL_DATA[iso2] != null) {
    var detail = TIPPING_DETAIL_DATA[iso2];

    // Industry icon map
    var iconMap = {
      restaurant:   "restaurant",
      cafe:         "cafe",
      bar:          "bar",
      taxi:         "taxi",
      hotel_porter: "hotel",
      housekeeping: "bed",
      spa:          "spa",
      haircut:      "scissors",
      tour_guide:   "backpack",
      delivery:     "package"
    };
    var industryLabels = {
      restaurant:   "Restaurant",
      cafe:         "Cafe",
      bar:          "Bar",
      taxi:         "Taxi / Ride",
      hotel_porter: "Hotel Porter",
      housekeeping: "Housekeeping",
      spa:          "Spa",
      haircut:      "Haircut",
      tour_guide:   "Tour Guide",
      delivery:     "Delivery"
    };
    var industryOrder = ["restaurant","cafe","bar","taxi","hotel_porter","housekeeping","spa","haircut","tour_guide","delivery"];

    // Build 2-col grid rows
    var gridCells = "";
    var industries = (detail && typeof detail.industries === "object" && detail.industries !== null) ? detail.industries : {};
    for (var k = 0; k < industryOrder.length; k++) {
      var key = industryOrder[k];
      var icon = iconMap[key] || key;
      var lbl  = industryLabels[key] || key;
      var tipVal = "";
      if (industries[key] != null) {
        var ind = industries[key];
        if (typeof ind === "object" && ind !== null) {
          if (ind.tip != null)    tipVal = ind.tip;
          else if (ind.amount != null) tipVal = ind.amount;
          else if (ind.pct != null) tipVal = ind.pct;
        } else {
          tipVal = String(ind);
        }
      } else {
        tipVal = "n/a";
      }
      gridCells += '<div class="tt-tip-industry-cell">'
        + '<span class="tt-tip-ind-icon">' + _esc(icon) + '</span>'
        + '<span class="tt-tip-ind-name">' + _esc(lbl) + '</span>'
        + '<span class="tt-tip-ind-val">' + _esc(String(tipVal)) + '</span>'
        + '</div>';
    }

    var industryGrid = '<div class="tt-tip-industry-grid">' + gridCells + '</div>';

    // Service charge notice
    var scNotice = "";
    if (detail && detail.serviceCharge === true) {
      scNotice = '<div class="tt-tip-sc-notice">'
        + '<span class="tt-tip-sc-icon">!</span>'
        + '<span class="tt-tip-sc-text">Service charge may be included: check before tipping.</span>'
        + '</div>';
    }

    // Quick tip box
    var quickTipBox = "";
    var quickTipText = (detail && typeof detail.quickTip === "string" && detail.quickTip) ? detail.quickTip : "";
    if (quickTipText) {
      quickTipBox = '<div class="tt-tip-quicktip">' + _esc(quickTipText) + '</div>';
    }

    // Tip calculator: uses restaurant tip pct if available
    var calcPct = 0;
    if (industries.restaurant != null && typeof industries.restaurant === "object" && industries.restaurant !== null) {
      var rval = industries.restaurant.tip || industries.restaurant.pct || industries.restaurant.amount || "";
      var match = String(rval).match(/(\d+)/);
      if (match) calcPct = parseInt(match[1], 10);
    }
    if (!calcPct && v === 3) calcPct = 18;
    else if (!calcPct && v === 2) calcPct = 12;
    else if (!calcPct && v === 1) calcPct = 5;

    var calcRange = naTipRange(industries.restaurant && industries.restaurant.tip) || { lo: calcPct, hi: calcPct };
    var calcId = "tc-result-" + iso2.replace(/[^a-zA-Z0-9]/g, "_");
    var calcCur = (typeof CURRENCY !== "undefined" && CURRENCY[iso2]) ? CURRENCY[iso2] : "";
    var calculator = '<div class="tt-tip-calc">'
      + '<span class="tt-tip-calc-label">Tip calc (' + (calcRange.lo === calcRange.hi ? calcRange.lo : calcRange.lo + '-' + calcRange.hi) + '%)' + (calcCur ? ' in ' + _esc(calcCur) : '') + ':</span>'
      + '<input class="tt-tip-calc-input" type="number" min="0" step="0.01" placeholder="Bill amount"'
      + ' data-na-input="tipcalc" data-na-target="' + calcId + '" data-na-lo="' + calcRange.lo + '" data-na-hi="' + calcRange.hi + '"'
      + ' data-na-cur="' + _esc(calcCur) + '">'
      + '<span class="tt-tip-calc-result" id="' + calcId + '"></span>'
      + '</div>';

    var tier = (typeof naTipTier === "function") ? naTipTier(v, detail.serviceCharge === true, iso2) : null;
    if (tier == null) {
      return '<div class="tt-section">' + header + industryGrid + scNotice + quickTipBox + calculator + '</div>';
    }
    // R6: 7-tier strip, then collapsible sections (see app-14-tipping.js).
    return '<div class="tt-section">'
      + header
      + naTipLegendHtml(tier)
      + naTipSection("Who to tip and how much", industryGrid + scNotice + quickTipBox, true)
      + naTipSection("What not to do", naTipDontsHtml(tier), false)
      + naTipSection("Tip calculator", calculator, false)
      + '</div>';
  }

  // ── Fallback: original minimal display ─────────────────────────────────────
  var industries_fallback = [
    ["🍽", "Restaurants",    ["Not expected","Round up","10-15%","18-20%"]],
    ["🚕", "Taxis / Rides",  ["Not expected","Round up","10%","15-20%"]],
    ["🏨", "Hotels",         ["Not expected","€1-2/bag optional","$1-2/bag","$2-5/bag"]],
    ["💆", "Spas / Haircuts",["Not expected","5-10% optional","15%","20%"]],
    ["🗺", "Tour Guides",    ["Not expected","€5-10 optional","$5-10/day","$10-20/day"]]
  ];
  var gridRows = "";
  for (var i = 0; i < industries_fallback.length; i++) {
    var row = industries_fallback[i];
    gridRows += '<div style="display:flex;align-items:center;justify-content:space-between;padding:2px 0;">'
      + '<span style="font-size:7.5px;color:rgba(255,255,255,0.65);">' + _esc(row[0]) + " " + _esc(row[1]) + '</span>'
      + '<span style="font-size:7.5px;font-weight:600;color:var(--sand);text-align:right;">' + _esc(row[2][v]) + '</span>'
      + '</div>';
  }
  var grid = "";
  if (typeof activeLayers !== "undefined" && activeLayers.has("tipping")) {
    grid = '<div style="margin:4px 0;padding:5px 7px;background:rgba(201,168,76,0.04);border:1px solid rgba(201,168,76,0.10);border-radius:4px;">'
      + gridRows
      + '</div>';
  }
  var note = '<p class="tt-note">' + _esc(notes[v]) + '</p>';
  var tierF = (typeof naTipTier === "function") ? naTipTier(v, false, iso2) : null;
  if (tierF != null) {
    return '<div class="tt-section">' + header + naTipLegendHtml(tierF)
      + naTipSection("Who to tip and how much", grid + note, true)
      + naTipSection("What not to do", naTipDontsHtml(tierF), false) + '</div>';
  }
  return '<div class="tt-section">' + header + grid + note + '</div>';
}


// ─── Country Intelligence (AI) ───────────────────────────────────────────────

var _intelCache = {};

async function _getCountryIntelligence(iso2, countryName) {
  if (_intelCache[iso2]) return _intelCache[iso2];
  var cached = NA_SS.getItem("na_intel_" + iso2);
  if (cached) { try { var r = JSON.parse(cached); _intelCache[iso2]=r; return r; } catch(e){} }
  var apiKey = NA_SS.getItem("na_api_key");
  if (!apiKey) return null;
  try {
    var resp = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
        "anthropic-dangerous-direct-browser-access": "true"
      },
      body: JSON.stringify({
        model: "claude-haiku-4-5",
        max_tokens: 600,
        system: "You are a travel intelligence analyst. Be factual, neutral, and apolitical: do not take sides on disputed territories, sovereignty claims, or political conflicts: describe any contested topic in neutral terms. Never invent emergency numbers, visa rules, prices, or safety ratings; if unsure, stay general. Respond ONLY with a JSON object, no markdown fences.",
        messages: [{ role: "user", content: "Travel intelligence brief for " + countryName + " (ISO: " + iso2 + "). Return JSON with keys: origin (2 sentences on how/when the nation formed and what shapes it today), character (2 sentences on national identity and what surprises visitors), complexity (1 honest sentence about a tension a visitor should know), bestFor (array of 3 strings: what this country is uniquely best for), notKnown (1 sentence on what locals are proud of that outsiders rarely know)." }]
      })
    });
    if (!resp.ok) return null;
    var data = await resp.json();
    var text = data.content && data.content[0] && data.content[0].text;
    if (!text) return null;
    var json = JSON.parse(text.replace(/^```json\n?/,"").replace(/\n?```$/,""));
    _intelCache[iso2] = json;
    NA_SS.setItem("na_intel_" + iso2, JSON.stringify(json));
    return json;
  } catch(e) { return null; }
}

// Render a country intelligence brief. Prefers the static, pre-generated
// dataset (COUNTRY_INTEL) so it works for everyone: offline, instantly, with no
// API key. If a personal key is configured, a fresh live brief replaces it.
function _renderIntelHTML(intel, containerEl, isLive) {
  if (!intel || !containerEl) return;
  var h = '<div class="intel-panel">';
  if (isLive) h += '<div class="intel-ai-badge" style="display:inline-block;font-size:6.5px;letter-spacing:0.6px;text-transform:uppercase;color:#c9a84c;border:1px solid rgba(201,168,76,0.4);border-radius:3px;padding:1px 5px;margin-bottom:6px">✨ AI-generated · unverified</div>';
  if (intel.origin)     h += '<div class="intel-sect"><div class="intel-lbl">' + _esc(_t('intel.origin')) + '</div><p>' + _esc(intel.origin) + '</p></div>';
  if (intel.character)  h += '<div class="intel-sect"><div class="intel-lbl">' + _esc(_t('intel.character')) + '</div><p>' + _esc(intel.character) + '</p></div>';
  if (intel.bestFor && intel.bestFor.length) {
    h += '<div class="intel-sect"><div class="intel-lbl">' + _esc(_t('intel.bestFor')) + '</div><ul>';
    intel.bestFor.forEach(function (b) { h += '<li>' + _esc(b) + '</li>'; });
    h += '</ul></div>';
  }
  if (intel.notKnown)   h += '<div class="intel-sect"><div class="intel-lbl">' + _esc(_t('intel.notKnown')) + '</div><p>' + _esc(intel.notKnown) + '</p></div>';
  if (intel.complexity) h += '<div class="intel-sect intel-cx"><div class="intel-lbl">' + _esc(_t('intel.complexity')) + '</div><p>' + _esc(intel.complexity) + '</p></div>';
  containerEl.innerHTML = h + '</div>';
}

function _renderCountryIntel(iso2, countryName, containerEl) {
  if (!containerEl) return;
  var stat = (typeof COUNTRY_INTEL !== 'undefined' && COUNTRY_INTEL[iso2]) ? COUNTRY_INTEL[iso2] : null;
  // Table not loaded yet (data-detail.js arrives after boot): keep "loading"; _naDetailArrived refills.
  var pending = (typeof COUNTRY_INTEL === 'undefined');
  if (stat) {
    _renderIntelHTML(stat, containerEl);
  } else {
    containerEl.innerHTML = '<div class="intel-loading">' + _esc(_t('common.loading')) + '</div>';
  }
  // Optional live enhancement when a personal API key is configured in session.
  var apiKey = null;
  try { apiKey = NA_SS.getItem('na_api_key'); } catch (_e) {}
  if (apiKey) {
    _getCountryIntelligence(iso2, countryName).then(function (live) {
      if (live) _renderIntelHTML(live, containerEl, true);
      else if (!stat && !pending) containerEl.innerHTML = '<div class="intel-error">' + _esc(_t('common.noData')) + '</div>';
    });
  } else if (!stat && !pending) {
    containerEl.innerHTML = '<div class="intel-error">' + _esc(_t('common.noData')) + '</div>';
  }
}

// ─── Rail Stop Markers ────────────────────────────────────────────────────────
// Renders individual station/halt/stop dots when the Rail layer is active.
// Visible at zoom ≥ 7; cleared when rail is deactivated or zoom drops below 7.

function _clearRailStops() {
  _railStopMarkers.forEach(m => m.remove());
  _railStopMarkers = [];
}

async function _fetchAndRenderRailStops() {
  if (!TRANSPORT_LAYERS.rail.active || !map) return;
  const zoom = map.getZoom();
  if (zoom < 7) { _clearRailStops(); return; }

  const bounds  = map.getBounds();
  const bboxKey = _bboxKey(bounds);
  if (_railStopCache[bboxKey]) { _renderRailStopDots(_railStopCache[bboxKey]); return; }

  const s = bounds.getSouth().toFixed(4), w = bounds.getWest().toFixed(4);
  const n = bounds.getNorth().toFixed(4), e = bounds.getEast().toFixed(4);
  const query = `[out:json][timeout:15];node["railway"~"station|halt|stop"]["name"](${s},${w},${n},${e});out body 250;`;

  try {
    const res = await fetch('https://overpass-api.de/api/interpreter?data=' + encodeURIComponent(query));
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    const els = data.elements || [];
    _railStopCache[bboxKey] = els;
    if (TRANSPORT_LAYERS.rail.active && map.getZoom() >= 7) _renderRailStopDots(els);
  } catch (err) {
    console.warn('Rail stop fetch error:', err.message);
  }
}

function _renderRailStopDots(elements) {
  _clearRailStops();
  elements.forEach(el => {
    if (!el.lat || !el.lon) return;
    const t   = el.tags || {};
    const rw  = t.railway || 'stop';
    const r   = rw === 'station' ? 7 : rw === 'halt' ? 5 : 4;
    const col = rw === 'station' ? '#3b82f6' : rw === 'halt' ? '#60a5fa' : '#93c5fd';
    const m   = L.circleMarker([el.lat, el.lon], {
      pane: 'markersPane', radius: r,
      color: '#fff', weight: 1.5,
      fillColor: col, fillOpacity: 0.92,
    });
    m.on('click', ev => {
      _featureClicked = true;
      _ttX = ev.originalEvent.clientX; _ttY = ev.originalEvent.clientY;
      toggleTooltip('railstop:' + el.id, _buildRailStopTooltip(t), _ttX, _ttY);
      setTimeout(() => { _featureClicked = false; }, 10);
    });
    m.addTo(map);
    _railStopMarkers.push(m);
  });
}

function _buildRailStopTooltip(t) {
  const row  = (lbl, val) => val ? `<div class="ttr"><div class="tti"><div class="ttln">${lbl}</div><div class="ttrat">${_esc(val)}</div></div></div>` : '';
  const type = (t.railway || 'stop').replace(/_/g, ' ');
  const fields = [
    row('Type',       type),
    row('Operator',   t.operator   || ''),
    row('Lines',      t.line       || ''),
    row('Network',    t.network    || ''),
    row('Platforms',  t.platforms  || ''),
    row('Wheelchair', t.wheelchair || ''),
    row('Ref',        t.ref        || ''),
    row('Note',       t.note       || ''),
  ].join('');
  return `<div class="tth">
    <h3>🚉 ${_esc(t.name || t['name:en'] || 'Station')}</h3>
    <div class="ts">${_esc(type.toUpperCase())}</div>
    <div class="tm">RAIL STOP: OSM</div>
  </div><div class="ttb">${fields || '<div style="color:#888;font-size:9px;padding:4px 0">No additional data for this stop.</div>'}</div>`;
}

// ─── Park Border Vectors ──────────────────────────────────────────────────────
// Fetches national park and nature reserve boundaries from Overpass and renders
// them as green polylines on the satellite basemap. Replaces the NatGeo tile.

function _clearParkBorders() {
  _parkBorderLines.forEach(l => l.remove());
  _parkBorderLines = [];
}

async function _fetchAndRenderParkBorders() {
  if (!TRANSPORT_LAYERS.natparks.active || !map) return;
  const zoom = map.getZoom();
  if (zoom < 5) { _clearParkBorders(); return; }

  const bounds  = map.getBounds();
  const bboxKey = _bboxKey(bounds);
  if (_parkBorderCache[bboxKey]) { _renderParkBorderVectors(_parkBorderCache[bboxKey]); return; }

  const st = document.getElementById('map-status');
  if (st) { st.textContent = '🌲 Loading park boundaries…'; st.style.display = 'block'; }

  const s = bounds.getSouth().toFixed(4), w = bounds.getWest().toFixed(4);
  const n = bounds.getNorth().toFixed(4), e = bounds.getEast().toFixed(4);
  // National parks in OSM are primarily relations (multipolygon boundary).
  // "(._;>;)" recursively expands relations → member ways → nodes so Overpass
  // returns full geometry.  We then filter to way elements which carry coordinates.
  const query = `[out:json][timeout:35];(relation["boundary"="national_park"](${s},${w},${n},${e});relation["leisure"="nature_reserve"](${s},${w},${n},${e});way["boundary"="national_park"](${s},${w},${n},${e});way["leisure"="nature_reserve"](${s},${w},${n},${e}););(._;>;);out geom qt 300;`;

  try {
    const res  = await fetch('https://overpass-api.de/api/interpreter?data=' + encodeURIComponent(query));
    if (res.status === 429) throw new Error('Rate limit');
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    const els  = (data.elements || []).filter(el => el.geometry && el.geometry.length > 1);
    _parkBorderCache[bboxKey] = els;
    if (TRANSPORT_LAYERS.natparks.active) _renderParkBorderVectors(els);
    if (st) st.style.display = 'none';
  } catch (err) {
    const msg = err.message === 'Rate limit' ? '⚠ Rate limit: wait and pan to retry' : '⚠ Park boundary data unavailable';
    if (st) { st.textContent = msg; st.style.display = 'block'; setTimeout(() => { st.style.display = 'none'; }, 4000); }
  }
}

function _renderParkBorderVectors(elements) {
  _clearParkBorders();
  elements.forEach(el => {
    if (!el.geometry || el.geometry.length < 2) return;
    const coords = el.geometry.map(pt => [pt.lat, pt.lon]);
    const t      = el.tags || {};
    const kind   = t['boundary'] === 'national_park' ? 'National Park'
                 : t['leisure']  === 'nature_reserve' ? 'Nature Reserve' : 'Protected Area';
    const l = L.polyline(coords, {
      pane:      'parkPane',
      color:     '#22c55e',
      weight:    2.2,
      opacity:   0.85,
      dashArray: null,
    });
    l.on('click', ev => {
      _featureClicked = true;
      _ttX = ev.originalEvent.clientX; _ttY = ev.originalEvent.clientY;
      toggleTooltip('parkborder:' + el.id, _buildParkTooltip(t), _ttX, _ttY);
      setTimeout(() => { _featureClicked = false; }, 10);
    });
    l.addTo(map);
    _parkBorderLines.push(l);
  });
}

// ─── Vector Road Overlay ──────────────────────────────────────────────────────
// Roads are fetched from Overpass and rendered as colored polylines.
// Highway type determines color; every segment is clickable.

const HW_COLOR = {
  motorway:'#ef4444', trunk:'#f97316', primary:'#eab308',
  secondary:'#84cc16', tertiary:'#22c55e',
  residential:'#94a3b8', service:'#64748b', unclassified:'#94a3b8',
  living_street:'#64748b', cycleway:'#38bdf8', pedestrian:'#c084fc',
};

function _clearRoads() {
  _roadLines.forEach(l => l.remove());
  _roadLines = [];
}

async function _fetchAndRenderRoads() {
  if (!TRANSPORT_LAYERS.roads.active || !map) return;
  const zoom = map.getZoom();
  if (zoom < 9) {
    _clearRoads();
    const st = document.getElementById('map-status');
    if (st) {
      st.textContent = '🛣 Zoom in further (level 9+) to render road vectors';
      st.style.display = 'block';
      setTimeout(() => { st.style.display = 'none'; }, 5000);
    }
    return;
  }

  if (_roadDebounce) clearTimeout(_roadDebounce);
  _roadDebounce = setTimeout(async () => {
    if (!TRANSPORT_LAYERS.roads.active || !map) return;
    const bounds  = map.getBounds();
    const bboxKey = _bboxKey(bounds);
    if (_roadCache[bboxKey]) { _renderRoadVectors(_roadCache[bboxKey]); return; }

    const st = document.getElementById('map-status');
    if (st) { st.textContent = '🛣 Loading roads…'; st.style.display = 'block'; }

    const s = bounds.getSouth().toFixed(4), w = bounds.getWest().toFixed(4);
    const n = bounds.getNorth().toFixed(4), e = bounds.getEast().toFixed(4);
    // At lower zoom show only major roads; at higher zoom add residential/service.
    const hwFilter = zoom >= 13
      ? '"highway"~"motorway|trunk|primary|secondary|tertiary|residential|living_street|pedestrian|cycleway"'
      : '"highway"~"motorway|trunk|primary|secondary|tertiary"';
    const query = `[out:json][timeout:30];way[${hwFilter}](${s},${w},${n},${e});out geom qt 500;`;
    try {
      const res  = await fetch('https://overpass-api.de/api/interpreter?data=' + encodeURIComponent(query));
      if (res.status === 429) throw new Error('Rate limit');
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      const ways = (data.elements || []).filter(el => el.geometry && el.geometry.length > 1);
      _roadCache[bboxKey] = ways;
      if (TRANSPORT_LAYERS.roads.active) _renderRoadVectors(ways);
      if (st) st.style.display = 'none';
    } catch (err) {
      const msg = err.message === 'Rate limit' ? '⚠ Rate limit: wait a moment and pan' : '⚠ Roads data unavailable';
      if (st) { st.textContent = msg; st.style.display = 'block'; setTimeout(() => { st.style.display = 'none'; }, 4000); }
    }
  }, 350);
}

function _renderRoadVectors(ways) {
  _clearRoads();
  if (!TRANSPORT_LAYERS.roads.active || !map) return;
  ways.forEach(el => {
    if (!el.geometry || el.geometry.length < 2) return;
    const t     = el.tags || {};
    const hw    = t.highway || 'unclassified';
    const color = HW_COLOR[hw] || '#94a3b8';
    const weight = hw === 'motorway' ? 4 : hw === 'trunk' ? 3.5 : hw === 'primary' ? 3
                 : hw === 'secondary' ? 2.5 : hw === 'tertiary' ? 2 : 1.5;
    const coords = el.geometry.map(pt => [pt.lat, pt.lon]);
    const l = L.polyline(coords, {
      pane:    'transportPane',
      color,
      weight,
      opacity: 0.85,
      smoothFactor: 1.2,
    });
    l.on('click', ev => {
      _featureClicked = true;
      const name  = _esc(t.name || t['name:en'] || t.ref || hw.replace(/_/g, ' '));
      const ref   = t.ref   ? ` · Ref: ${_esc(t.ref)}` : '';
      const spd   = t.maxspeed ? ` · Max ${_esc(t.maxspeed)}` : '';
      const surf  = t.surface ? ` · ${_esc(t.surface)}` : '';
      const lanes = t.lanes  ? ` · ${_esc(t.lanes)} lanes` : '';
      const from  = t.from || (coords[0] ? `${coords[0][0].toFixed(4)}, ${coords[0][1].toFixed(4)}` : '');
      const to    = t.to   || (coords[coords.length-1] ? `${coords[coords.length-1][0].toFixed(4)}, ${coords[coords.length-1][1].toFixed(4)}` : '');
      const html  = `<div class="tth">
        <h3 id="tt-name">${name}</h3>
        <div class="ts" id="tt-sub">${_esc(hw.replace(/_/g,' ').toUpperCase())}${ref}</div>
        <div class="tm" id="tt-period">ROAD: OSM</div>
      </div><div class="ttb" id="tt-body">
        <div class="ttr"><div class="ttstrip" style="background:${color}"></div><div class="tti">
          <div class="ttln">ROUTE</div>
          <div class="ttrat" style="color:${color}">${name}</div>
          <div class="ttdesc">${from ? 'From: ' + _esc(from) : ''}${to ? ' → To: ' + _esc(to) : ''}${spd}${surf}${lanes}</div>
        </div></div>
      </div>`;
      toggleTooltip('road:' + el.id, html, ev.originalEvent.clientX, ev.originalEvent.clientY);
      setTimeout(() => { _featureClicked = false; }, 10);
    });
    l.addTo(map);
    _roadLines.push(l);
  });
}

