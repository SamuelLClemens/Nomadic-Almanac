'use strict';

// ─── Transport Layer Buttons (single dropdown) ────────────────────────────────
let timezoneLayer     = null;   // UTC meridian line labels overlay
let timezoneChoroLayer = null;  // country choropleth colored by UTC offset
let _tzActive          = false; // module-scope flag; read by updateLegend / syncTransportBtn

// Maps UTC offset [-12, +14] to a distinct HSL hue.
// 9 highly saturated, perceptually distinct base colors.
// Adjacent UTC offsets (±1h) always fall in different palette slots because
// (offset+12) % 9 steps by 1 each hour: the cycle length (9) is > 1.
// This guarantees no two neighboring zones share the same hue.
const TZ_PALETTE = [
  '#ef4444', // 0  vivid red
  '#f97316', // 1  orange
  '#eab308', // 2  amber
  '#22c55e', // 3  green
  '#06b6d4', // 4  cyan
  '#3b82f6', // 5  blue
  '#a855f7', // 6  purple
  '#ec4899', // 7  pink/magenta
  '#84cc16', // 8  lime
];
function tzOffsetColor(offset) {
  if (offset === null || offset === undefined) return '#1e1b14';
  const idx = ((Math.round(offset) + 12) % 9 + 9) % 9;
  return TZ_PALETTE[idx];
}

function toggleTimezoneLayer(active) {
  _tzActive = active;

  // ── Country choropleth: color each country by its UTC offset ──────────────
  if (timezoneChoroLayer) { timezoneChoroLayer.remove(); timezoneChoroLayer = null; }
  if (active && _geoData) {
    timezoneChoroLayer = L.geoJSON(_geoData, {
      pane: 'choroplethPane',
      interactive: false,   // clicks pass through to geojsonLayer below
      style: feature => {
        const iso2   = getIso2(feature.properties);
        const offset = (typeof CD_TIMEZONE !== 'undefined' && CD_TIMEZONE[iso2] !== undefined)
                       ? CD_TIMEZONE[iso2] : null;
        return {
          fillColor:   tzOffsetColor(offset),
          fillOpacity: 0.75,
          color:       'rgba(255,255,255,0.15)',
          weight:      0.4,
        };
      },
    }).addTo(map);
  }

  // ── UTC meridian lines + labels (subtle, on labelPane) ───────────────────
  if (timezoneLayer) { timezoneLayer.remove(); timezoneLayer = null; }
  if (!active || !map) { updateLegend(); return; }
  const g = L.layerGroup();
  for (let lng = -165; lng <= 180; lng += 15) {
    const h   = Math.round(lng / 15);
    const lbl = h === 0 ? 'UTC' : `UTC${h > 0 ? '+' : ''}${h}`;
    L.polyline([[-80, lng], [83, lng]], {
      color: 'rgba(201,168,76,0.18)', weight: 1,
      dashArray: '4,8', interactive: false, pane: 'labelPane',
    }).addTo(g);
    L.marker([76, lng - 7.5], {
      icon: L.divIcon({
        html: `<div data-nas="color:var(--tx-goldq);font-size:12px;font-family:'IBM Plex Mono',monospace;white-space:nowrap;transform:translateX(-50%);text-shadow:0 1px 3px rgba(0,0,0,.9);pointer-events:none">${lbl}</div>`,
        className: '', iconAnchor: [0, 0],
      }),
      interactive: false, pane: 'labelPane',
    }).addTo(g);
  }
  g.addTo(map);
  timezoneLayer = g;
  updateLegend();
}

// Terrain (Gate 10) lives in app-11-terrain.js: modes, point elevation, profile, peaks, trenches.
function toggleElevationLayer(active) {
  if (typeof naTerrainSet === 'function') naTerrainSet(!!active);
}

function syncTransportBtn() {
  const btn = document.getElementById('btn-transport-menu');
  if (btn) {
    const anyTransportOn = Object.values(TRANSPORT_LAYERS).some(d => d.active) || _tzActive;
    btn.classList.toggle('has-active', anyTransportOn);
  }
  const exploreBtn = document.getElementById('btn-explore-menu');
  if (exploreBtn) {
    const anyPOIOn = Object.values(POI_LAYERS).some(d => d.active);
    exploreBtn.classList.toggle('has-active', anyPOIOn);
  }
}

// Helper: create a scrollable dropdown panel attached to document.body
function _makeDropdown(id) {
  const dd = document.createElement('div');
  dd.id = id;
  dd.className = 'cat-dropdown';
  dd.style.cssText = [
    'position:fixed;z-index:1600;background:var(--panel);border:1px solid var(--b2)',
    'border-radius:10px;padding:10px;display:none;flex-direction:column;gap:4px',
    'min-width:210px;max-width:260px;box-shadow:0 10px 36px rgba(0,0,0,.88)',
    '-webkit-backdrop-filter:blur(20px);backdrop-filter:blur(20px);max-height:80vh;overflow-y:auto',
    'scrollbar-width:thin;scrollbar-color:rgba(201,168,76,0.3) transparent',
  ].join(';');
  document.body.appendChild(dd);
  return dd;
}

function _openDropdown(dd, btn) {
  const isOpen = dd.style.display === 'flex';
  document.querySelectorAll('.cat-dropdown').forEach(d => { d.style.display = 'none'; });
  if (!isOpen) {
    dd.style.display = 'flex';
    const r = btn.getBoundingClientRect();
    const availH = window.innerHeight - r.bottom - 10;
    dd.style.maxHeight = Math.min(availH, window.innerHeight * 0.8) + 'px';
    dd.style.top  = (r.bottom + 5) + 'px';
    dd.style.left = Math.min(r.left, window.innerWidth - 220) + 'px';
  }
}

function buildTransportButtons() {
  const container = document.getElementById('transport');

  // ── Transport dropdown ─────────────────────────────────────────────────────
  const transpBtn = document.createElement('button');
  transpBtn.id = 'btn-transport-menu';
  transpBtn.className = 'cat-btn';
  naChipFill(transpBtn, 'car', 'Transport', '', true);

  const transpDd = _makeDropdown('transport-dropdown');

  const transpLabel = document.createElement('div');
  transpLabel.className = 'more-dropdown-label';
  transpLabel.textContent = 'Transport Layers';
  transpDd.appendChild(transpLabel);

  // Build a toggle button for a TRANSPORT_LAYERS tile/vector overlay. Reused by the
  // Explore dropdown for the nature/hazard overlays (national-park borders, wildfires)
  // that were previously, incorrectly, filed under "Transport".
  function mkTransportBtn(key) {
    const def = TRANSPORT_LAYERS[key];
    const btn = document.createElement('button');
    btn.id = `btn-t-${key}`;
    btn.className = 'lb';
    naChipFill(btn, NA_ICON_FOR[key] || 'pin', def.label, 'lb-name');
    btn.classList.toggle('on', def.active);
    btn.addEventListener('click', () => {
      def.active = !def.active;
      btn.classList.toggle('on', def.active);
      if (def.active) {
        if (key === 'roads') {
          _fetchAndRenderRoads();
          const st = document.getElementById('map-status');
          if (st && map && map.getZoom() < 9) { st.textContent = '🛣 Roads: zoom to level 9+ to render colored road vectors. Click any road for name and type.'; st.style.display='block'; setTimeout(()=>{st.style.display='none';},7000); }
        } else if (def.vector) {
          _fetchAndRenderParkBorders();
        } else {
          if (!def.layer) {
            if (key === 'wildfires') {
              // NASA GIBS WMTS: VIIRS Suomi-NPP thermal anomaly detections.
              // Layer name changed from retired VIIRS_SNPP_Fires_375m to current
              // VIIRS_SNPP_Thermal_Anomalies_375m_All (verified 2026-06-02 via GetCapabilities).
              // TileMatrixSet for this layer is GoogleMapsCompatible_Level8 (max zoom 8).
              // 404 responses are expected for tiles with no fire detections: Leaflet
              // silently skips missing tiles, so the overlay remains transparent over
              // calm areas and only lights up red where hotspots are detected.
              const d  = new Date(); d.setUTCDate(d.getUTCDate() - 1);
              const ds = d.toISOString().slice(0, 10);
              def.url  = `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_SNPP_Thermal_Anomalies_375m_All/default/${ds}/GoogleMapsCompatible_Level8/{z}/{y}/{x}.png`;
            }
            def.layer = L.tileLayer(def.url, { pane: 'transportPane', ...def.opts });
          }
          def.layer.addTo(map);
        }
        if (key === 'maritime') {
          const st = document.getElementById('map-status');
          if (st) { st.textContent = '⚓ Maritime: zoom into coastlines and port areas to see navigation buoys, lights, shipping lanes and harbour marks.'; st.style.display='block'; setTimeout(()=>{st.style.display='none';},8000); }
        }
        if (key === 'wildfires') {
          const st = document.getElementById('map-status');
          if (st) { st.textContent = '🔥 Wildfires: showing NASA VIIRS thermal anomaly detections from yesterday. Tiles only appear where active hotspots were detected.'; st.style.display='block'; setTimeout(()=>{st.style.display='none';},8000); }
        }
        if (key === 'natparks') {
          const st = document.getElementById('map-status');
          if (st) { st.textContent = '🌲 Parks: zoom in to zoom level 5+ to see national park and nature reserve boundaries.'; st.style.display='block'; setTimeout(()=>{st.style.display='none';},6000); }
        }
        if (key === 'rail') _fetchAndRenderRailStops();
        if (key === 'trails') _refreshLinkedCamping();
      } else {
        if (key === 'roads') {
          _clearRoads();
        } else if (def.vector) {
          _clearParkBorders();
        } else if (def.layer) {
          def.layer.remove();
        }
        if (key === 'rail') { _clearRailStops(); _railStopCache = {}; }
        if (key === 'trails') _refreshLinkedCamping();
      }
      syncTransportBtn();
      updateLegend();
    });
    return btn;
  }

  // Transport dropdown lists only genuine getting-around layers.
  ['roads','rail','trails','maritime'].forEach(key => transpDd.appendChild(mkTransportBtn(key)));

  // Timezone overlay toggle
  const tzSep = document.createElement('div');
  tzSep.className = 'more-dropdown-label';
  tzSep.style.marginTop = '6px';
  tzSep.textContent = 'Map Overlays';
  transpDd.appendChild(tzSep);

  const tzBtn = document.createElement('button');
  tzBtn.id = 'btn-timezone-overlay';
  tzBtn.className = 'lb';
  naChipFill(tzBtn, 'clock', 'Timezones', 'lb-name');
  tzBtn.addEventListener('click', () => {
    toggleTimezoneLayer(!_tzActive);
    tzBtn.classList.toggle('on', _tzActive);
    syncTransportBtn();
  });
  transpDd.appendChild(tzBtn);

  transpBtn.addEventListener('click', e => {
    e.stopPropagation();
    _openDropdown(transpDd, transpBtn);
  });
  container.appendChild(transpBtn);

  // ── Explore dropdown (separate from transport) ─────────────────────────────
  const exploreBtn = document.createElement('button');
  exploreBtn.id = 'btn-explore-menu';
  exploreBtn.className = 'cat-btn';
  naChipFill(exploreBtn, 'search', 'Explore', '', true);

  const exploreDd = _makeDropdown('explore-dropdown');

  // Group layers by theme. POI point-layers plus the nature/hazard tile overlays
  // (national-park borders, wildfires) that were wrongly filed under "Transport"
  // now live here, where they belong.
  const EXPLORE_GROUPS = [
    { label: 'Nature',                poi: ['parks','camping','viewpoints','hotsprings','birdwatching','toilets','drinkwater','wildlife'], overlays: ['natparks'] },
    { label: 'Adventure',             poi: ['climbing','surfing','diving'], overlays: [] },
    { label: 'Travel Info',           poi: ['holidays','airports','attractions','hospitals','gasstations'], overlays: [] },
    { label: 'Environment & Hazards', poi: [], overlays: ['wildfires'] },
  ];

  EXPLORE_GROUPS.forEach(group => {
    const sep = document.createElement('div');
    sep.className = 'more-dropdown-label';
    sep.textContent = group.label;
    exploreDd.appendChild(sep);

    group.poi.forEach(key => {
      const def = POI_LAYERS[key];
      if (!def) return;
      const pbtn = document.createElement('button');
      pbtn.id = `btn-poi-${key}`;
      pbtn.className = 'lb';
      naChipFill(pbtn, NA_ICON_FOR[key] || 'pin', def.label, 'lb-name');
      pbtn.classList.toggle('on', def.active);
      pbtn.addEventListener('click', () => {
        def.active = !def.active;
        pbtn.classList.toggle('on', def.active);
        if (key === 'holidays') {
          if (def.active) _renderHolidayMarkers();
          else _clearHolidayMarkers();
          syncTransportBtn();
          updateLegend();
          return;
        }
        if (def.active) {
          _fetchAndRenderPOI(key);
          if (key === 'parks') _refreshLinkedCamping();
        } else {
          _clearPOIMarkers(key);
          if (key === 'parks') _refreshLinkedCamping();
        }
        syncTransportBtn();
        updateLegend();
      });
      exploreDd.appendChild(pbtn);
    });

    // Nature/hazard tile overlays that belong in this group (not "Transport").
    group.overlays.forEach(key => {
      if (TRANSPORT_LAYERS[key]) exploreDd.appendChild(mkTransportBtn(key));
    });
  });

  exploreBtn.addEventListener('click', e => {
    e.stopPropagation();
    _openDropdown(exploreDd, exploreBtn);
  });
  container.appendChild(exploreBtn);
}

// ─── Rating Helpers ───────────────────────────────────────────────────────────
// Safety map ramp (Gate 6): blue to amber, never red. Used only when Safety is the sole active layer.
const NA_SAF_RAMP = NA_TOKEN_RAMP('--na-rate-saf-', ['#2B6CB0', '#9CC9EA', '#F0C05A', '#A8610A']);
// Honest labels (NA-T3): a fact with no three recorded sources is marked ESTIMATED where it is shown.
// naEst() is the line under a block; naEstRows() adds it only when layer rows were built.
const NA_EST_CHIP = '<span class="na-est-chip">ESTIMATED</span>';
function naEst(text) { return '<div class="na-est"><b>ESTIMATED</b>: ' + (text || 'not yet checked against three sources.') + '</div>'; }
function naEstRows(html) { return html.indexOf('class="ttr"') >= 0 ? html + naEst() : html; }
// Weather is on, but this place has no climate record and no other row: say so, never a heading with nothing under it.
function naNoWeatherRow(html) { return activeLayers.has('weather') && html.indexOf('class="ttr"') < 0; }

// A map colour used as TEXT: mixed into the panel ink, so it stays readable in both themes. Goes right after "color:".
function naInk(c) { return 'var(--tx-sand);color:color-mix(in srgb,' + c + ' 35%,var(--tx-sand))'; }
function naRamp() { return (activeLayers.size === 1 && activeLayers.has('safety')) ? NA_SAF_RAMP : RC; }
function getRating(arr) {
  if (!arr) return null;
  if (yearMode) return Math.round(arr.reduce((a, b) => a + b, 0) / 12);
  if (selectedMonths.size === 1) return arr[activeMonth];
  let sum = 0;
  selectedMonths.forEach(m => sum += arr[m]);
  return Math.round(sum / selectedMonths.size);
}

// Per-layer rating for a single country (0=best … 3=worst, null if no data for
// that layer). SINGLE SOURCE OF TRUTH: getCountryRating aggregates these with
// worst-case (Math.max), and the multi-layer glyph overlay renders one chip per
// layer from the very same values, so the choropleth fill and the glyph chips
// can never disagree.
function countryLayerRating(iso2, lk) {
  if (lk === 'weather') return getRating(naWeatherYear(iso2));   // the calculation of the country panel (app-07-sections.js)
  const d = CD[iso2];
  // Scalar tables are the primary source; fall back to 12-month CD arrays so
  // countries with array data but no scalar entry still get a rating.
  if (lk === 'cost') {
    if (typeof CD_COST !== 'undefined' && CD_COST[iso2] != null) return CD_COST[iso2];
    return d && d.cost != null ? getRating(d.cost) : null;
  }
  if (lk === 'safety') {
    if (typeof CD_SAFETY !== 'undefined' && CD_SAFETY[iso2] != null) return CD_SAFETY[iso2];
    return d && d.safety != null ? getRating(d.safety) : null;
  }
  if (lk === 'internet') {
    if (typeof CD_INTERNET !== 'undefined' && CD_INTERNET[iso2] != null) return CD_INTERNET[iso2];
    return d && d.remote != null ? getRating(d.remote) : null;  // remote work quality as proxy
  }
  if (lk === 'kids') {
    if (typeof CD_KIDS !== 'undefined' && CD_KIDS[iso2] != null) return CD_KIDS[iso2];
    return d && d.family != null ? getRating(d.family) : null;  // family rating as proxy
  }
  if (lk === 'cannabis') {
    if (typeof CD_CANNABIS !== 'undefined' && CD_CANNABIS[iso2] != null) return CD_CANNABIS[iso2];
    return null;
  }
  if (lk === 'nomad') {
    if (typeof CD_NOMAD !== 'undefined' && CD_NOMAD[iso2] != null) return CD_NOMAD[iso2];
    return null;
  }
  if (lk === 'english') { if (typeof CD_ENGLISH !== 'undefined' && CD_ENGLISH[iso2] != null) return CD_ENGLISH[iso2]; return null; }
  if (lk === 'healthcare') { if (typeof CD_HEALTHCARE !== 'undefined' && CD_HEALTHCARE[iso2] != null) return CD_HEALTHCARE[iso2]; return null; }
  if (lk === 'tapwater') { if (typeof CD_TAPWATER !== 'undefined' && CD_TAPWATER[iso2] != null) return CD_TAPWATER[iso2]; return null; }
  if (lk === 'airquality') { if (typeof CD_AIRQUALITY !== 'undefined' && CD_AIRQUALITY[iso2] != null) return CD_AIRQUALITY[iso2]; return null; }
  if (lk === 'femalesafety') { if (typeof CD_FEMALE_SAFETY !== 'undefined' && CD_FEMALE_SAFETY[iso2] != null) return CD_FEMALE_SAFETY[iso2]; return null; }
  if (lk === 'nightlife') { if (typeof CD_NIGHTLIFE !== 'undefined' && CD_NIGHTLIFE[iso2] != null) return CD_NIGHTLIFE[iso2]; return null; }
  if (lk === 'scam') { if (typeof CD_SCAM !== 'undefined' && CD_SCAM[iso2] != null) return CD_SCAM[iso2]; return null; }
  if (lk === 'malaria') { if (typeof CD_MALARIA !== 'undefined' && CD_MALARIA[iso2] != null) return CD_MALARIA[iso2]; return null; }
  if (lk === 'tipping') {
    if (typeof CD_TIPPING !== 'undefined' && CD_TIPPING[iso2] != null) return CD_TIPPING[iso2];
    return null;
  }
  if (lk === 'parks')    { if (typeof CD_PARKS !== 'undefined' && CD_PARKS[iso2] != null) return CD_PARKS[iso2]; return null; }
  if (lk === 'visa')     return selectedNationality ? getVisaRating(iso2, naEffectivePassport(iso2)) : null;
  if (lk === 'strength') return selectedNationality ? getStrengthRating(iso2) : null;
  const arr = d ? d[lk] : null;
  return arr != null ? getRating(arr) : null;
}

// An unknown visa stays unknown on its own. Beside other rated layers it counts as before NA-VISA1
// (required: visa 2, strength 3), so it never raises a combined rating or score.
function naUnknownVisaFloor(lk, iso2) {
  if ((lk !== 'visa' && lk !== 'strength') || !selectedNationality) return null;
  if (naVisaIsSelf(iso2, naEffectivePassport(iso2))) return null;
  return lk === 'visa' ? 2 : 3;
}
// ratings[i] belongs to layers[i]. Returns the known ratings plus the floors, or [] when nothing is known.
function naWithVisaFloor(layers, ratings, iso2) {
  const known = ratings.filter(v => v !== null);
  if (!known.length) return known;
  return known.concat(layers.filter((lk, i) => ratings[i] === null).map(lk => naUnknownVisaFloor(lk, iso2)).filter(v => v !== null));
}

function getCountryRating(iso2) {
  const layers = [...activeLayers];
  if (layers.length === 0) return null;
  // Do NOT pre-bail when CD[iso2] is absent: scalar tables (CD_COST, CD_SAFETY,
  // CD_PARKS, …) cover many countries that have no full CD entry. countryLayerRating
  // null-guards each layer individually, so array-only layers still return null here.
  const ratings = naWithVisaFloor(layers, layers.map(lk => countryLayerRating(iso2, lk)), iso2);
  if (ratings.length === 0) return null;
  // Worst-case aggregation: show the most severe rating across all active layers.
  return Math.max(...ratings);
}

// CD_A1 lookup honouring CD_A1_ALIAS: Natural Earth's iso_3166_2 codes follow
// different subdivision conventions than the CD_A1 keys for several countries
// (Chinese letter codes vs GB/T numeric, Spanish provinces vs communities,
// French departments vs regions, Italian provinces vs regions, GB districts vs
// home nations, plus legacy single codes). Without the alias those ~485
// features silently fell back to city-derived/country values and a quarter of
// the curated CD_A1 entries never painted.
function _cdA1(code) {
  if (!code || typeof CD_A1 === 'undefined') return null;
  if (CD_A1[code]) return CD_A1[code];
  const a = (typeof CD_A1_ALIAS !== 'undefined') ? CD_A1_ALIAS[code] : null;
  return a ? (CD_A1[a] || null) : null;
}

// Like getCountryRating but checks CD_A1[subCode] first for province-specific
// data, then falls back to CD[parentIso2] for any layer not overridden.
// Uses worst-case aggregation (Math.max): same rationale as getCountryRating.
function getAdmin1Rating(subCode, parentIso2) {
  const d1 = subCode ? _cdA1(subCode) : null;
  const d2 = CD[parentIso2];
  if (!d1 && !d2) return null;
  const layers = [...activeLayers];
  if (layers.length === 0) return null;
  const ratings = naWithVisaFloor(layers, layers.map(lk => {
    // Explicit CD_A1 overrides outrank the country scalar tables: a province
    // entry only carries a layer when it meaningfully differs from the parent
    // (e.g. Sulu safety:3 inside an otherwise-moderate Philippines).
    const _ov = v => Array.isArray(v) ? getRating(v) : v;
    if (lk === 'cost') {
      if (d1 && d1.cost != null) return _ov(d1.cost);
      if (typeof CD_COST !== 'undefined' && CD_COST[parentIso2] != null) return CD_COST[parentIso2];
      return d2 && d2.cost != null ? getRating(d2.cost) : null;
    }
    if (lk === 'safety') {
      if (d1 && d1.safety != null) return _ov(d1.safety);
      if (typeof CD_SAFETY !== 'undefined' && CD_SAFETY[parentIso2] != null) return CD_SAFETY[parentIso2];
      return d2 && d2.safety != null ? getRating(d2.safety) : null;
    }
    if (lk === 'internet') {
      if (d1 && d1.remote != null) return _ov(d1.remote);
      if (typeof CD_INTERNET !== 'undefined' && CD_INTERNET[parentIso2] != null) return CD_INTERNET[parentIso2];
      return d2 && d2.remote != null ? getRating(d2.remote) : null;
    }
    if (lk === 'kids') {
      if (d1 && d1.family != null) return _ov(d1.family);
      if (typeof CD_KIDS !== 'undefined' && CD_KIDS[parentIso2] != null) return CD_KIDS[parentIso2];
      return d2 && d2.family != null ? getRating(d2.family) : null;
    }
    if (lk === 'cannabis') {
      if (d1 && d1.cannabis != null) return d1.cannabis;          // state-level override (e.g. US state laws)
      if (typeof CD_CANNABIS !== 'undefined' && CD_CANNABIS[parentIso2] != null) return CD_CANNABIS[parentIso2];
      return null;
    }
    if (lk === 'nomad') {
      if (typeof CD_NOMAD !== 'undefined' && CD_NOMAD[parentIso2] != null) return CD_NOMAD[parentIso2];
      return null;
    }
    if (lk === 'english') { if (typeof CD_ENGLISH !== 'undefined' && CD_ENGLISH[parentIso2] != null) return CD_ENGLISH[parentIso2]; return null; }
    if (lk === 'healthcare') { if (typeof CD_HEALTHCARE !== 'undefined' && CD_HEALTHCARE[parentIso2] != null) return CD_HEALTHCARE[parentIso2]; return null; }
    if (lk === 'tapwater') { if (typeof CD_TAPWATER !== 'undefined' && CD_TAPWATER[parentIso2] != null) return CD_TAPWATER[parentIso2]; return null; }
    if (lk === 'airquality') { if (typeof CD_AIRQUALITY !== 'undefined' && CD_AIRQUALITY[parentIso2] != null) return CD_AIRQUALITY[parentIso2]; return null; }
    if (lk === 'femalesafety') { if (typeof CD_FEMALE_SAFETY !== 'undefined' && CD_FEMALE_SAFETY[parentIso2] != null) return CD_FEMALE_SAFETY[parentIso2]; return null; }
    if (lk === 'nightlife') { if (typeof CD_NIGHTLIFE !== 'undefined' && CD_NIGHTLIFE[parentIso2] != null) return CD_NIGHTLIFE[parentIso2]; return null; }
    if (lk === 'scam') { if (typeof CD_SCAM !== 'undefined' && CD_SCAM[parentIso2] != null) return CD_SCAM[parentIso2]; return null; }
    if (lk === 'malaria') { if (typeof CD_MALARIA !== 'undefined' && CD_MALARIA[parentIso2] != null) return CD_MALARIA[parentIso2]; return null; }
    if (lk === 'tipping') {
      if (d1 && d1.tipping != null) return d1.tipping;
      if (typeof CD_TIPPING !== 'undefined' && CD_TIPPING[parentIso2] != null) return CD_TIPPING[parentIso2];
      return null;
    }
    if (lk === 'parks')    { if (typeof CD_PARKS !== 'undefined' && CD_PARKS[parentIso2] != null) return CD_PARKS[parentIso2]; return null; }
    if (lk === 'visa')     return selectedNationality ? getVisaRating(parentIso2, naEffectivePassport(parentIso2)) : null;
    if (lk === 'strength') return selectedNationality ? getStrengthRating(parentIso2) : null;
    const derivedA1 = subCode ? _admin1CityData[subCode] : null;
    const arr = (d1 && d1[lk]) || (derivedA1 && derivedA1[lk]) || (d2 && d2[lk]);
    return arr != null ? getRating(arr) : null;
  }), parentIso2);
  if (ratings.length === 0) return null;
  return Math.max(...ratings);
}

// ─── Style ────────────────────────────────────────────────────────────────────
// Returns true when the selected passport nationality is explicitly banned from
// entering iso2 (VISA_DATA entry type === 'banned').  Used by getCountryStyle
// to render entry-denied countries with a distinct black + red-border visual so
// they are unmistakable at world zoom, not just dark red like "visa required."
// Charcoal fill for entry-denied countries (Gate 2 spec); the dashed red border keeps them unmistakable.
const NA_BANNED_FILL = '#3a3f44';
// No-data hatch (R4): the SVG pattern #na-hatch is defined in index.html. Leaflet writes fillColor straight
// into the path's fill attribute, so a url() reference paints the pattern on the map itself.
const NA_HATCH_FILL = 'url(#na-hatch)';
function isBannedEntry(iso2) {
  if (!selectedNationality) return false;
  if (!(activeLayers.has('visa') || activeLayers.has('strength'))) return false;
  const pp = naEffectivePassport(iso2);
  if (iso2 === pp) return false;
  const dest = typeof VISA_DATA !== 'undefined' ? VISA_DATA[iso2] : null;
  if (!dest) return false;
  const entry = dest[pp];
  return entry && entry.t === 'banned';
}

// The map draws French Guiana and Mayotte inside France, and the malaria lists rate them apart from it (NA-T1b).
// Without this the France colour would say "no risk" there. [region code, CD_MALARIA key, name, point inside]
const NA_OVERSEAS = { FR: [['FR-GF', 'GF', 'French Guiana', [-53, 4]], ['FR-YT', 'YT', 'Mayotte', [45, -13]]] };
function naOverseasRating(iso2, subCode, r) {
  const o = activeLayers.has('malaria') && (NA_OVERSEAS[iso2] || []).find(x => x[0] === subCode);
  return o && CD_MALARIA[o[1]] != null ? Math.max(r === null ? 0 : r, CD_MALARIA[o[1]]) : r;
}
// 'French Guiana: Risk in Some Areas. Mayotte: Very Low or Local (ESTIMATED).' or '' for other countries.
function naOverseasMalariaText(iso2) {
  return (NA_OVERSEAS[iso2] || []).map(o => o[2] + ': ' + LAYER_LABELS.malaria[CD_MALARIA[o[1]]] +
    (MALARIA_BASIS.estimated.split(' ').includes(o[1]) ? ' (ESTIMATED).' : '.')).join(' ');
}
const naSubOf = layer => (layer.feature && layer.feature.naSub) || '';
// One map shape per rated region: the polygons within 5 degrees of the point leave the country's shape.
function naSplitOverseas(features) {
  return features.flatMap(f => {
    const regions = NA_OVERSEAS[getIso2(f.properties)];
    if (!regions || f.geometry.type !== 'MultiPolygon') return [f];
    let rest = f.geometry.coordinates;
    const out = regions.map(o => {
      const near = p => Math.abs(p[0][0][0] - o[3][0]) < 5 && Math.abs(p[0][0][1] - o[3][1]) < 5;
      const own = rest.filter(near);
      rest = rest.filter(p => !near(p));
      return { type: 'Feature', properties: f.properties, naSub: o[0], geometry: { type: 'MultiPolygon', coordinates: own } };
    }).filter(x => x.geometry.coordinates.length);
    return [{ ...f, geometry: { type: 'MultiPolygon', coordinates: rest } }, ...out];
  });
}

// NA-E4: a visited country keeps its normal fill and gains a green outline (not a fill, so the
// layer colours stay readable). Banned-entry dashes and the hidden admin-1 case are left as they are.
function getCountryStyle(iso2, hover, subCode) {
  const st = _naCountryStyleBase(iso2, hover, subCode);
  if (!st || st.weight === 0 || st.dashArray || typeof _visitedSet === 'undefined' || !_visitedSet.has(iso2)) return st;
  return Object.assign({}, st, { color: hover ? '#9be7b4' : '#4ade80', weight: Math.max(st.weight || 0, 2.2) });
}

function _naCountryStyleBase(iso2, hover, subCode) {
  // Hide countries represented in the admin-1 layer ONLY when admin-1 is visible
  if (_admin1Visible && _coveredByAdmin1.has(iso2)) {
    return { fillColor: 'transparent', fillOpacity: 0, color: 'transparent', weight: 0 };
  }
  if (activeLayers.size === 0) {
    return { fillColor: '#000', fillOpacity: 0, color: 'rgba(201,168,76,0.04)', weight: 0.3 };
  }

  // Banned entry: charcoal fill + red dashed border: visually unmistakable
  if (isBannedEntry(iso2)) {
    return {
      fillColor:   NA_BANNED_FILL,
      fillOpacity: hover ? 0.97 : 0.92,
      color:       hover ? '#ff4444' : '#cc2222',
      weight:      hover ? 2.5 : 1.8,
      dashArray:   '5,3',
    };
  }

  // Visa layer (sole active layer): colour by actual entry TYPE so VOA / e-Visa / ETA /
  // embassy read as distinct hues. Gated to size===1 so Combined View is unaffected.
  if (activeLayers.has('visa') && activeLayers.size === 1 && selectedNationality) {
    const ppv = naEffectivePassport(iso2);
    const vc = visaTypeColor(iso2, ppv);
    if (vc) {
      return { fillColor: vc, fillOpacity: hover ? 0.9 : 0.74,
               color: hover ? 'rgba(232,213,163,0.65)' : 'rgba(255,255,255,0.30)', weight: hover ? 2.5 : 0.65 };
    }
    if (iso2 !== ppv) {
      // No visa data for this destination → terra incognita (faint, hatched border).
      return { fillColor: NA_HATCH_FILL, fillOpacity: hover ? 0.8 : 0.55,
               color: 'rgba(201,168,76,0.18)', weight: 0.4, dashArray: '2,3' };
    }
  }

  const r = naOverseasRating(iso2, subCode, getCountryRating(iso2));
  const fc = r !== null ? naRamp()[Math.min(3, Math.max(0, r))] : NA_HATCH_FILL;
  // Multi-layer mode: the per-layer glyph chips carry the detail, so the
  // worst-case choropleth fill drops to a faint summary wash beneath them.
  const multi = activeLayers.size >= 2;
  const fo = r !== null
    ? (multi ? (hover ? 0.46 : 0.30) : (hover ? 0.88 : 0.72))
    : (activeLayers.size > 0 ? (hover ? 0.8 : 0.55) : 0);
  return {
    fillColor: fc,
    fillOpacity: fo,
    color: hover ? 'rgba(232,213,163,0.65)' : 'rgba(255,255,255,0.30)',
    weight: hover ? 2.5 : 0.65,
  };
}

// Style for admin-1 (province/state) choropleth features.
// Uses province-specific data from CD_A1[subCode] when available,
// falling back to parent country CD[iso2] for any missing layers.
function getAdmin1Style(iso2, subCode, hover) {
  if (activeLayers.size === 0) {
    return { fillColor: '#000', fillOpacity: 0, color: 'rgba(255,255,255,0.07)', weight: 0.2 };
  }
  if (isBannedEntry(iso2)) {
    return {
      fillColor:   NA_BANNED_FILL,
      fillOpacity: hover ? 0.97 : 0.90,
      color:       hover ? '#ff4444' : '#cc2222',
      weight:      hover ? 2.0 : 1.5,
      dashArray:   '5,3',
    };
  }
  const r = naOverseasRating(iso2, subCode, getAdmin1Rating(subCode, iso2));
  const fc = r !== null ? naRamp()[Math.min(3, Math.max(0, r))] : NA_HATCH_FILL;
  const multi = activeLayers.size >= 2;
  const fo = r !== null
    ? (multi ? (hover ? 0.46 : 0.30) : (hover ? 0.88 : 0.72))
    : (activeLayers.size > 0 ? (hover ? 0.7 : 0.45) : 0);
  return {
    fillColor: fc,
    fillOpacity: fo,
    color: hover ? 'rgba(232,213,163,0.40)' : 'rgba(255,255,255,0.20)',
    weight: hover ? 2.5 : 0.35,
  };
}

// ─── Admin-2 (county/municipality) rating and style ──────────────────────────
// Three-level fallback: CD_A2[shapeID] → CD_A1[admin1Code] → CD[iso2].
// Uses the same worst-case (Math.max) aggregation as admin-1.
function getAdmin2Rating(shapeID, parentAdmin1Code, parentIso2) {
  const d2 = (typeof CD_A2 !== 'undefined' && shapeID) ? CD_A2[shapeID] : null;   // data-admin2.js may not have arrived yet
  const d1 = parentAdmin1Code ? _cdA1(parentAdmin1Code) : null;
  const d0 = CD[parentIso2];
  if (!d2 && !d1 && !d0) return null;
  const layers = [...activeLayers];
  if (layers.length === 0) return null;
  const ratings = naWithVisaFloor(layers, layers.map(lk => {
    // Explicit sub-national overrides (admin-2, then admin-1) outrank the
    // country scalar tables; CD arrays remain the broad-coverage fallback.
    const _ov2 = f => {
      const v = (d2 && d2[f] != null) ? d2[f] : (d1 && d1[f] != null) ? d1[f] : null;
      return v == null ? null : Array.isArray(v) ? getRating(v) : v;
    };
    if (lk === 'cost') {
      const ov = _ov2('cost'); if (ov != null) return ov;
      if (typeof CD_COST !== 'undefined' && CD_COST[parentIso2] != null) return CD_COST[parentIso2];
      return d0 && d0.cost != null ? getRating(d0.cost) : null;
    }
    if (lk === 'safety') {
      const ov = _ov2('safety'); if (ov != null) return ov;
      if (typeof CD_SAFETY !== 'undefined' && CD_SAFETY[parentIso2] != null) return CD_SAFETY[parentIso2];
      return d0 && d0.safety != null ? getRating(d0.safety) : null;
    }
    if (lk === 'internet') {
      const ov = _ov2('remote'); if (ov != null) return ov;
      if (typeof CD_INTERNET !== 'undefined' && CD_INTERNET[parentIso2] != null) return CD_INTERNET[parentIso2];
      return d0 && d0.remote != null ? getRating(d0.remote) : null;
    }
    if (lk === 'kids') {
      const ov = _ov2('family'); if (ov != null) return ov;
      if (typeof CD_KIDS !== 'undefined' && CD_KIDS[parentIso2] != null) return CD_KIDS[parentIso2];
      return d0 && d0.family != null ? getRating(d0.family) : null;
    }
    if (lk === 'parks')    { if (typeof CD_PARKS !== 'undefined' && CD_PARKS[parentIso2] != null) return CD_PARKS[parentIso2]; return null; }
    if (lk === 'visa')     return selectedNationality ? getVisaRating(parentIso2, naEffectivePassport(parentIso2)) : null;
    if (lk === 'strength') return selectedNationality ? getStrengthRating(parentIso2) : null;
    const derivedA2 = shapeID ? _admin2CityData[shapeID] : null;
    const arr = (d2 && d2[lk]) || (derivedA2 && derivedA2[lk]) || (d1 && d1[lk]) || (d0 && d0[lk]);
    return arr != null ? getRating(arr) : null;
  }), parentIso2);
  if (ratings.length === 0) return null;
  return Math.max(...ratings);
}

function getAdmin2Style(shapeID, parentAdmin1Code, iso2, hover) {
  if (activeLayers.size === 0) {
    return { fillColor: '#000', fillOpacity: 0, color: 'rgba(255,255,255,0.05)', weight: 0.15 };
  }
  const r = getAdmin2Rating(shapeID, parentAdmin1Code, iso2);
  const fc = r !== null ? naRamp()[Math.min(3, Math.max(0, r))] : RC_NODATA;
  const fo = r !== null ? (hover ? 0.88 : 0.72) : (activeLayers.size > 0 ? 0.16 : 0);
  return {
    fillColor: fc,
    fillOpacity: fo,
    // County borders are lighter/thinner than province borders (0.35/0.9) so
    // province lines remain visually dominant at intermediate zoom levels.
    color: hover ? 'rgba(232,213,163,0.30)' : 'rgba(255,255,255,0.12)',
    weight: hover ? 2.5 : 0.22,
  };
}

// ─── Canvas Markers ───────────────────────────────────────────────────────────
// Marker-icon cache: visual signature -> shared L.divIcon. The expensive part of a
// marker is the per-call canvas draw + synchronous toDataURL() PNG encode; many
// cities share the same layer/rating/size, so caching turns ~290 encodes per
// refresh into a handful: the single biggest win for layer/month/passport speed.
var _markerIconCache = {};

// Visa and strength depend on the passport, so the city table's fixed value is never used. null: no answer.
function naCityRating(city, lk) {
  if (lk === 'visa' || lk === 'strength') return countryLayerRating(city.country, lk);
  return getRating(city.data[lk]) ?? null;   // no record is unknown, never a rating
}

function makeMarkerIcon(city, zoom) {
  const la = [...activeLayers];
  const n = la.length;
  // n === 0 (no active layer) is intentional: draw a neutral "discovery" dot so
  // notable cities are visible on the clean satellite map before a layer is chosen.

  // Dots shrink as the user zooms in: a city fills a screen at zoom 12+ so
  // a large dot would obscure it.  At world zoom dots are larger so they are
  // easy to find and click.  Radii are 25% smaller than the original ramp
  // (8/7/6/5/4 → 6/5/4.5/4/3) for a lighter, less cluttered map.
  const SZ = zoom >= 12 ? 3 : zoom >= 10 ? 4 : zoom >= 8 ? 4.5 : zoom >= 6 ? 5 : 6;
  const D = SZ * 2;
  const lw = SZ <= 4 ? 1 : 1.5;  // thinner stroke on small markers

  // Compute the rating(s) once and build a cache signature. getRating is cheap;
  // the encode is not, so we key on everything that changes the pixels.
  const ratings = la.map(lk => naCityRating(city, lk));
  const plain = n === 0 || (n === 1 && ratings[0] === null);   // no layer, or no answer: the neutral dot
  let sig;
  if (plain) {
    sig = 'n0:' + SZ;
  } else if (n === 1) {
    sig = 'n1:' + la[0] + ':' + ratings[0] + ':' + SZ;
  } else {
    sig = 'nN:' + la.join(',') + ':' + ratings.join(',') + ':' + SZ;
  }
  const hit = _markerIconCache[sig];
  if (hit) return hit;

  const cv = document.createElement('canvas');
  cv.width = D; cv.height = D;
  const ctx = cv.getContext('2d');
  const cx = SZ, cy = SZ, r = SZ - lw;

  if (plain) {
    // Clean-open discovery marker: a luminous parchment dot with a gold ring
    // and a dark pip, so it reads as a place pin without implying any score.
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(232,213,163,0.82)'; ctx.fill();
    ctx.strokeStyle = 'rgba(201,168,76,0.9)'; ctx.lineWidth = lw; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, Math.max(1, r * 0.34), 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(14,11,6,0.5)'; ctx.fill();
  } else if (n === 1) {
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = RC[Math.min(3, ratings[0])]; ctx.fill();
    ctx.strokeStyle = 'rgba(201,168,76,0.75)'; ctx.lineWidth = lw; ctx.stroke();
    // Second cue besides colour (NA-10): a dark centre that shrinks as the rating rises, none at the top.
    const pip = [0.55, 0.38, 0.2, 0][Math.min(3, ratings[0])];
    if (pip > 0 && SZ >= 4) {
      ctx.beginPath(); ctx.arc(cx, cy, Math.max(1, r * pip), 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(14,11,6,0.62)'; ctx.fill();
    }
  } else {
    const slice = (Math.PI * 2) / n;
    ratings.forEach((v, i) => {
      const s = slice * i - Math.PI / 2;
      ctx.beginPath(); ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, s, s + slice); ctx.closePath();
      ctx.fillStyle = v === null ? RC_NODATA : RC[Math.min(3, v)]; ctx.fill();
      ctx.strokeStyle = 'rgba(14,11,6,0.4)'; ctx.lineWidth = 0.5; ctx.stroke();
    });
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(201,168,76,0.70)'; ctx.lineWidth = lw; ctx.stroke();
  }

  // toDataURL() encodes the drawn pixels as a PNG data URI used in an <img>.
  const icon = L.divIcon({ html: `<img src="${cv.toDataURL()}" alt="" width="${D}" height="${D}" data-nas="display:block">`, className: '', iconSize: [D, D], iconAnchor: [SZ, SZ] });
  // Bound the cache so long sessions across many month/layer combos can't grow it forever.
  if (Object.keys(_markerIconCache).length > 2400) _markerIconCache = {};
  _markerIconCache[sig] = icon;
  return icon;
}

function makeBorderIcon(bc, zoom) {
  const col = { open: '#22d3ee', restricted: '#f59e0b', closed: '#ef4444' }[bc.status];
  const sz = zoom >= 9 ? 9 : zoom >= 7 ? 7 : zoom >= 5 ? 6 : 5;
  const D = sz * 2;
  const cv = document.createElement('canvas');
  cv.width = D; cv.height = D;
  const ctx = cv.getContext('2d');
  const c = sz;
  ctx.beginPath();
  ctx.moveTo(c, 1); ctx.lineTo(D - 1, c); ctx.lineTo(c, D - 1); ctx.lineTo(1, c);
  ctx.closePath();
  ctx.fillStyle = col; ctx.globalAlpha = 0.88; ctx.fill();
  ctx.strokeStyle = 'rgba(232,213,163,0.85)'; ctx.lineWidth = 1.2;
  ctx.globalAlpha = 1; ctx.stroke();
  if (bc.status === 'closed') {
    const x = Math.max(3, sz - 3);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(c - x, c - x); ctx.lineTo(c + x, c + x);
    ctx.moveTo(c + x, c - x); ctx.lineTo(c - x, c + x); ctx.stroke();
  }
  return L.divIcon({ html: `<img src="${cv.toDataURL()}" alt="" width="${D}" height="${D}" data-nas="display:block">`, className: '', iconSize: [D, D], iconAnchor: [sz, sz] });
}

// ─── Political Borders & Territory Overlays ───────────────────────────────────
function getTerritoryStyle(props, hover) {
  if (props.type === 'territory') {
    const r = getCountryRating(props.id);
    const fc = r !== null ? naRamp()[Math.min(3, r)] : '#5a4a20';
    return {
      fillColor: fc,
      fillOpacity: r !== null ? (hover ? 0.88 : 0.72) : 0.18,
      color: hover ? 'rgba(232,213,163,0.7)' : 'rgba(232,213,163,0.55)',
      weight: hover ? 1.5 : 1.0,
    };
  }
  if (props.type === 'contested') {
    // Show full data-driven fill; dotted border is the only visual distinction from sovereign states
    const r = getCountryRating(props.id);
    const fc = r !== null ? naRamp()[Math.min(3, r)] : '#5a4a20';
    return {
      fillColor: fc,
      fillOpacity: r !== null ? (hover ? 0.88 : 0.72) : 0.15,
      color: hover ? 'rgba(232,213,163,0.70)' : 'rgba(232,213,163,0.55)',
      weight: hover ? 1.6 : 1.2,
      dashArray: '5,4',
    };
  }
  if (props.type === 'admin') {
    const r = getCountryRating(props.adminIso);
    const fc = r !== null ? naRamp()[Math.min(3, r)] : 'transparent';
    return {
      fillColor: fc,
      fillOpacity: r !== null ? (hover ? 0.88 : 0.72) : 0,
      color: hover ? 'rgba(232,213,163,0.6)' : 'rgba(232,213,163,0.35)',
      weight: hover ? 1.2 : 0.8,
      dashArray: '3,3',
    };
  }
  return { fillOpacity: 0, weight: 0 };
}

function buildTerritoryTooltip(id, name, type, adminIso) {
  const sub = { territory: 'TERRITORY', contested: 'DISPUTED TERRITORY', admin: 'ADMINISTERED TERRITORY' }[type] || 'TERRITORY';
  const note = type === 'contested' ? '<div data-nas="font-size:12px;color:var(--tx-soft);margin-top:3px;letter-spacing:.5px">Data reflects general regional conditions</div>' : '';
  const dataId = CD[id] ? id : (adminIso && CD[adminIso] ? adminIso : null);
  const found = dataId ? naEstRows(buildLayerRows(CD[dataId], {iso2: dataId})) : '';
  const rows = dataId
    ? (naNoWeatherRow(found) ? naMissing([_t('doss.layers')]) : found)
    : '<div data-nas="color:var(--tx-soft);font-size:12px;padding:4px 0">Contested: no unified travel data available.</div>';
  return `<div class="tth">
    <h3 id="tt-name">${name}</h3>
    <div class="ts" id="tt-sub">${sub}</div>
    <div class="tm" id="tt-period">${periodLabel()}</div>
    ${note}
  </div><div class="ttb" id="tt-body">${rows}</div>`;
}

function initPoliticalLayers() {
  if (!_geoData) return;

  // Country border lines: lines only, not interactive. Created empty and filled in slices below,
  // so the 250 extra polygons never run as one long task (see _naAddFeaturesSliced).
  borderLinesLayer = L.geoJSON(null, {
    pane: 'politicalPane',
    interactive: false,
    style: () => ({ fill: false, color: 'rgba(255,255,255,0.35)', weight: 0.90 }),
  });

  // Territory polygons: Gaza, West Bank, Golan Heights
  const features = TERRITORIES.map(t => ({
    type: 'Feature',
    properties: { id: t.id, name: t.name, type: t.type, adminIso: t.adminIso || null },
    geometry: t.geometry,
  }));

  territoryLayerGroup = L.geoJSON({ type: 'FeatureCollection', features }, {
    pane: 'politicalPane',
    style: feature => getTerritoryStyle(feature.properties, false),
    onEachFeature: (feature, layer) => {
      const p = feature.properties;
      layer.on('mouseover', () => {
        layer.setStyle(getTerritoryStyle(p, true));
      });
      layer.on('mouseout', () => {
        layer.setStyle(getTerritoryStyle(p, false));
      });
      layer.on('click', e => {
        if (_placingPin) return;   // yield to trip-pin placement
        _featureClicked = true;
        toggleTooltip('territory:' + p.id, buildTerritoryTooltip(p.id, p.name, p.type, p.adminIso), e.originalEvent.clientX, e.originalEvent.clientY);
        setTimeout(() => { _featureClicked = false; }, 10);
      });
    },
  });

  if (showPolitical) {
    borderLinesLayer.addTo(map);
    territoryLayerGroup.addTo(map);
  }

  // Build the border lines in the background. They are decoration (not click targets), so boot
  // does not wait for them. Their paths land after the territory polygons in the SVG, which would
  // draw the lines over the territory fills; once the last one exists, restore the original
  // stacking (territories on top, exactly as when the lines were built first).
  _naAddFeaturesSliced(borderLinesLayer, _geoData.features).then(function () {
    if (map && map.hasLayer(territoryLayerGroup)) territoryLayerGroup.eachLayer(function (l) { l.bringToFront(); });
  }).catch(function (e) { console.warn('Border lines unavailable:', e && e.message); });
}

function renderPoliticalLayers() {
  if (!borderLinesLayer || !territoryLayerGroup) return;
  if (showPolitical) {
    if (!map.hasLayer(borderLinesLayer)) borderLinesLayer.addTo(map);
    if (!map.hasLayer(territoryLayerGroup)) territoryLayerGroup.addTo(map);
    // Re-style territories when active layers change
    territoryLayerGroup.eachLayer(layer => {
      if (layer.feature) layer.setStyle(getTerritoryStyle(layer.feature.properties, false));
    });
  } else {
    if (map.hasLayer(borderLinesLayer)) borderLinesLayer.remove();
    if (map.hasLayer(territoryLayerGroup)) territoryLayerGroup.remove();
  }
}

// ─── Time-slicing helpers (first-load main-thread cost) ───────────────────────
// The country GeoJSON is about 190 000 vertices. Parsing it and building two Leaflet polygon layers
// from it (the choropleth and the political borders) used to run as ONE task: about 0.6 s on a
// laptop and 1.5 to 2.3 s on a phone-class CPU, during which taps, scrolling and tile painting all
// waited. The helpers below cut that work into slices of a few milliseconds. The end state is
// identical (same features, same order, same styles); only the moment each polygon appears differs.

// Let the browser run input, paint and tile decoding, then resume. scheduler.yield() keeps the
// continuation's priority where supported. The fallback is a posted message rather than
// setTimeout(0): timers are clamped to 4 ms once nested, and to 1 s in a background tab, which
// would stretch the build out; a posted message is neither.
function _naYield() {
  if (typeof scheduler !== 'undefined' && scheduler && typeof scheduler.yield === 'function') return scheduler.yield();
  return new Promise(function (resolve) {
    if (typeof MessageChannel === 'function') {
      var ch = new MessageChannel();
      ch.port1.onmessage = function () { ch.port1.onmessage = null; resolve(); };
      ch.port2.postMessage(0);
    } else {
      setTimeout(resolve, 0);
    }
  });
}
const NA_SLICE_MS = 10;   // work budget per slice: well under the 50 ms long-task threshold

// Add GeoJSON features to a layer group one at a time, yielding whenever a slice has used its budget.
// Behaves like L.geoJSON(featureCollection) followed by addTo(map), except that the group may
// already be on the map: addData() adds each new polygon to the map itself.
async function _naAddFeaturesSliced(group, features) {
  var t0 = performance.now();
  for (var i = 0; i < features.length; i++) {
    group.addData(features[i]);
    if (performance.now() - t0 > NA_SLICE_MS) { await _naYield(); t0 = performance.now(); }
  }
}

// Parse a GeoJSON FeatureCollection response without one long task. res.json() parses the whole
// 3.5 MB body at once. This reads the text, splits it at the feature boundaries and parses a few
// features per slice, producing the same object. Anything unexpected (other formatting, a split
// inside a string, a parse error) falls back to one plain JSON.parse of the whole text, so the
// result can never differ from res.json().
async function _naParseFeatureCollection(res) {
  var text = await res.text();
  var HEAD = '{"type":"FeatureCollection","features":[';
  var TAIL = ']}';
  var SEP  = '},{"type":"Feature"';
  if (text.startsWith(HEAD) && text.endsWith(TAIL)) {
    try {
      var features = [];
      var end = text.length - TAIL.length;
      var pos = HEAD.length;
      var t0 = performance.now();
      while (pos < end) {
        var next = text.indexOf(SEP, pos);
        var last = next === -1 || next >= end;
        features.push(JSON.parse(text.slice(pos, last ? end : next + 1)));
        if (last) break;
        pos = next + 2;
        if (performance.now() - t0 > NA_SLICE_MS) { await _naYield(); t0 = performance.now(); }
      }
      if (features.length) return { type: 'FeatureCollection', features: features };
    } catch (e) { /* fall through to the whole-document parse */ }
  }
  return JSON.parse(text);
}

// ─── Choropleth ───────────────────────────────────────────────────────────────
async function initChoropleth() {
  let data;
  // Declared outside the try so the catch can clear them. Cleared only on success, the 5 s
  // "Loading map data" timer used to fire AFTER a failed fetch and overwrite the "Country data
  // unavailable" message with a loading message that never resolved.
  let timeout = null, slowTimer = null;
  try {
    // Self-hosted in data/countries.geojson: eliminates external CDN dependency.
    // Abort after 60 s (generous for slow 3G connections).
    // Show a status message after 5 s so users know why the map has no colours.
    const ctrl    = new AbortController();
    timeout = setTimeout(() => ctrl.abort(), 60000);
    slowTimer = setTimeout(() => {
      const st = document.getElementById('map-status');
      if (st) { st.textContent = '⏳ Loading map data… This may take a moment on slower connections.'; st.style.display = 'block'; }
    }, 5000);
    const res = await fetch('data/countries.geojson', { signal: ctrl.signal });
    clearTimeout(timeout);
    clearTimeout(slowTimer);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    data = await _naParseFeatureCollection(res);
  } catch (e) {
    clearTimeout(timeout);
    clearTimeout(slowTimer);
    console.warn('Country GeoJSON unavailable: map will render without choropleth:', e.message);
    const st = document.getElementById('map-status');
    if (st) { st.textContent = '⚠ Country data unavailable: check your connection and reload.'; st.style.display = 'block'; }
    _naCountriesSettled();
    return;
  }
  _geoData = data;  // cache for border-lines layer

  data.features.forEach(f => {
    const iso2 = getIso2(f.properties);
    const name = f.properties.ADMIN || f.properties.name || '';
    if (iso2 && iso2 !== '-99') countryNames[iso2] = name;
  });

  // Built empty and already on the map, then filled in slices (see _naAddFeaturesSliced). Each
  // polygon's style is computed as it is created, so layers toggled mid-build are honoured, and
  // renderChoropleth() (called by refresh()) restyles whatever exists at that moment.
  geojsonLayer = L.geoJSON(null, {
    pane: 'choroplethPane',
    style: feature => {
      const iso2 = getIso2(feature.properties);
      return getCountryStyle(iso2, false, feature.naSub);
    },
    onEachFeature: (feature, layer) => {
      const iso2 = getIso2(feature.properties);
      if (!iso2 || iso2 === '-99') return;

      layer.on('mouseover', e => {
        layer.setStyle(getCountryStyle(iso2, true, naSubOf(layer)));
        if (typeof naHoverShow === 'function') naHoverShow(iso2, e.originalEvent);   // R3 hover card
      });
      layer.on('mousemove', e => { if (typeof naHoverMove === 'function') naHoverMove(e.originalEvent); });
      layer.on('mouseout', () => {
        layer.setStyle(getCountryStyle(iso2, false, naSubOf(layer)));
        if (typeof naHoverHide === 'function') naHoverHide();
      });
      layer.on('click', e => {
        if (_placingPin) return;   // yield to trip-pin placement
        if (typeof naHoverHide === 'function') naHoverHide();
        _featureClicked = true;
        const html = buildCountryTooltip(iso2);
        if (html) {
          toggleTooltip('country:' + iso2, html, e.originalEvent.clientX, e.originalEvent.clientY);
          var center = (typeof COUNTRY_CENTERS !== 'undefined' && COUNTRY_CENTERS[iso2]);
          if (center) _injectWeatherRow(iso2, center[0], center[1]);
          var _ic = document.getElementById("intel-" + iso2);
          if (_ic) _renderCountryIntel(iso2, countryNames[iso2] || iso2, _ic);
        }
        setTimeout(() => { _featureClicked = false; }, 10);
      });
    },
  }).addTo(map);
  await _naAddFeaturesSliced(geojsonLayer, naSplitOverseas(data.features));
  _naCountriesSettled();
}

function renderChoropleth() {
  if (!geojsonLayer) return;
  geojsonLayer.eachLayer(layer => {
    const iso2 = layer.feature && getIso2(layer.feature.properties);
    if (iso2 && iso2 !== '-99') layer.setStyle(getCountryStyle(iso2, false, naSubOf(layer)));
  });
}

// Restyle memo: setStyle on an SVG path rewrites DOM attributes, and a full
// admin-1 + admin-2 pass touches up to ~5 700 paths (~140 ms per month click).
// Two cuts keep that off the hot path: skip features outside the padded
// viewport (off-screen paths go stale and are repainted by the debounced
// moveend handler when panned into view), and skip features whose computed
// style is unchanged (the per-layer _naStyleKey memo).
function _pathStyleKey(st) {
  return st.fillColor + '|' + st.fillOpacity + '|' + st.color + '|' + st.weight + '|' + (st.dashArray || '');
}
function _setPathStyle(layer, st) {
  const key = _pathStyleKey(st);
  if (layer._naStyleKey === key) return;
  layer._naStyleKey = key;
  layer.setStyle(st);
}

// Re-apply admin-1 styles when active layers or month selection changes
function renderAdmin1Styles() {
  if (!admin1ChoroLayer) return;
  const vb = map ? map.getBounds().pad(0.5) : null;
  admin1ChoroLayer.eachLayer(layer => {
    if (!layer.feature) return;
    if (vb) { try { if (!vb.intersects(layer.getBounds())) return; } catch (_e) {} }
    const p = layer.feature.properties;
    const iso2 = getAdmin1Iso2(p);
    const subCode = getAdmin1Code(p);
    if (iso2) _setPathStyle(layer, getAdmin1Style(iso2, subCode, false));
  });
}

function renderAdmin2Styles() {
  const vb = map ? map.getBounds().pad(0.5) : null;
  Object.entries(_admin2Layers).forEach(([iso2, layer]) => {
    if (!layer) return;
    layer.eachLayer(sublayer => {
      if (!sublayer.feature) return;
      if (vb) { try { if (!vb.intersects(sublayer.getBounds())) return; } catch (_e) {} }
      const shapeID  = sublayer.feature.properties.shapeID;
      const parentA1 = (typeof CD_A2_PARENT !== 'undefined' && CD_A2_PARENT[shapeID]) || null;
      _setPathStyle(sublayer, getAdmin2Style(shapeID, parentA1, iso2, false));
    });
  });
}

// Loads Natural Earth 10 m admin-1 GeoJSON and creates the sub-national choropleth.
// Runs after initChoropleth so _geoData / geojsonLayer already exist.
async function initAdmin1Choropleth() {
  // Self-hosted first (data/admin1.geojson), one pinned fallback (a fixed Natural Earth commit; the jsDelivr copy is refused above 20 MB, so it was dropped).
  // Each attempt aborts after 20 s so a hanging connection cannot block forever.
  const ADMIN1_URLS = [
    'data/admin1.geojson',
    'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/ca96624a56bd078437bca8184e78163e5039ad19/geojson/ne_10m_admin_1_states_provinces.geojson',
  ];
  try {
    let res, lastErr;
    for (const url of ADMIN1_URLS) {
      try {
        const ctrl = new AbortController();
        const tid  = setTimeout(() => ctrl.abort(), 20000);
        res = await fetch(url, { signal: ctrl.signal });
        clearTimeout(tid);
        if (res.ok) break;
        lastErr = new Error('HTTP ' + res.status + ' from ' + url);
      } catch (e) { lastErr = e; }
    }
    if (!res || !res.ok) throw lastErr || new Error('All admin-1 sources failed');
    _admin1GeoData = await res.json();

    // IMPORTANT: only suppress the country-level choropleth polygon for countries
    // that have *explicit* province/state entries in CD_A1.  The Natural Earth
    // admin-1 file covers ~230 countries, if we add all of them to
    // _coveredByAdmin1 the country layer becomes entirely transparent and the map
    // renders as large flat colour blobs (province borders at 0.22 px are
    // invisible at low zoom).  We want province-level detail only where we have
    // actual sub-national data (CN, IN, US, AU, RU, BR, CA, …).
    const cd_a1_countries = new Set(Object.keys(CD_A1).map(k => k.split('-')[0]));
    _admin1GeoData.features.forEach(f => {
      const iso2    = getAdmin1Iso2(f.properties);
      const subCode = getAdmin1Code(f.properties);
      if (iso2 && cd_a1_countries.has(iso2)) _coveredByAdmin1.add(iso2);
      // Build name lookup used by admin-2 tooltips to show "California" not "US-CA"
      if (subCode && f.properties.name) _admin1NameCache[subCode] = f.properties.name;
    });

    // Filter to only the provinces of countries with CD_A1 data.  This reduces
    // the feature set from ~4 600 to ~150, dramatically improving render performance
    // and ensuring the admin-1 layer does not intercept mouse events for countries
    // that still rely on the country-level choropleth.
    const filteredFeatures = _admin1GeoData.features.filter(f => {
      const iso2 = getAdmin1Iso2(f.properties);
      return iso2 && _coveredByAdmin1.has(iso2);
    });

    // Borrow real climate from the cities inside each province (used only where
    // CD_A1 has no explicit value for a layer). Computed once, before first paint, so it waits for
    // the city table (data-cities.js loads after boot; normally it is long since there).
    await _naWhenCities();
    try {
      const a1cities = (typeof CITIES !== 'undefined')
        ? CITIES.filter(c => c && _coveredByAdmin1.has(c.country)) : [];
      _deriveCityClimate(filteredFeatures, f => getAdmin1Code(f.properties),
        f => getAdmin1Iso2(f.properties), a1cities, _admin1CityData);
    } catch (e) { console.warn('admin1 city-climate derive failed:', e && e.message); }

    admin1ChoroLayer = L.geoJSON({ type: 'FeatureCollection', features: filteredFeatures }, {
      pane: 'choroplethPane',
      style: feature => {
        const p = feature.properties;
        return getAdmin1Style(getAdmin1Iso2(p), getAdmin1Code(p), false);
      },
      onEachFeature: (feature, layer) => {
        const p         = feature.properties;
        const iso2      = getAdmin1Iso2(p);
        const subCode   = getAdmin1Code(p);
        if (!iso2) return;
        const stateName   = p.name  || '';
        const countryName = p.admin || countryNames[iso2] || iso2;

        layer.on('mouseover', () => {
          layer.setStyle(getAdmin1Style(iso2, subCode, true));
        });
        layer.on('mouseout', () => {
          layer.setStyle(getAdmin1Style(iso2, subCode, false));
        });
        layer.on('click', e => {
          if (_placingPin) return;   // yield to trip-pin placement
          _featureClicked = true;
          const html = buildAdmin1Tooltip(iso2, subCode, stateName, countryName);
          if (html) toggleTooltip('admin1:' + subCode, html, e.originalEvent.clientX, e.originalEvent.clientY);
          // No active layers → no province tooltip; the click still deserves an
          // answer, so open the country guide (the country polygon underneath
          // is hidden for CD_A1-covered countries and can never get this click).
          else na_openCountryDossier(iso2, true);
          setTimeout(() => { _featureClicked = false; }, 10);
        });
      },
    }).addTo(map);

    // Apply zoom-based visibility for admin-1 before first render.
    // If we are already at zoom ≥ 5 the layer will show immediately;
    // otherwise it stays hidden and onZoomAdmin1() enables it on first zoom.
    onZoomAdmin1();

    // A view restored directly at county zoom (deep link / saved state) never
    // fires a zoom change, and admin-2 discovery needs admin1ChoroLayer to
    // exist, so evaluate it once here, now that the layer is on the map.
    if (map.getZoom() >= 6) onZoomAdmin2();

  } catch (e) {
    console.warn('Admin-1 choropleth unavailable: falling back to country level:', e.message);
  }
  _naRegionsAdmin1Settled();   // visitor region pins wait for the polygons; a no-op while NA_VISITORS_REGIONS is false
}

// ─── Admin-2 Choropleth (county/municipality level) ───────────────────────────
// Self-hosted GeoJSON files live in data/admin2/{ISO3}_ADM2_simplified.geojson.
// Files are fetched per-country on demand when the user zooms to level 6+.
// geoBoundaries CC-BY 4.0: see data/admin2/README.md for attribution and
// instructions on downloading/refreshing the source files.

async function loadAdmin2Country(iso2) {
  if (iso2 in _admin2Cache) return;   // already loaded, loading, or failed
  _admin2Cache[iso2] = null;          // sentinel: fetch in-flight

  const iso3 = ISO2_TO_ISO3[iso2];
  if (!iso3) return;

  const statusEl = document.getElementById('map-status');
  if (statusEl) { statusEl.textContent = 'Loading county data…'; statusEl.style.display = 'block'; }

  try {
    const res = await fetch(`data/admin2/${iso3}_ADM2_simplified.geojson`);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const geojson = await res.json();
    // The county climate below derives from the city table (data-cities.js loads after boot):
    // wait for it before publishing the file, so the cache entry still reads as in flight.
    await _naWhenCities();
    _admin2Cache[iso2] = geojson;
    if (statusEl) statusEl.style.display = 'none';

    // Derive county-level climate from the cities inside each county, so a county
    // reflects its own microclimate instead of inheriting the state/country value.
    try {
      const ccCities = (typeof CITIES !== 'undefined') ? CITIES.filter(c => c && c.country === iso2) : [];
      _deriveCityClimate(geojson.features, f => f.properties.shapeID, () => iso2, ccCities, _admin2CityData);
    } catch (e) { console.warn('admin2 city-climate derive failed:', e && e.message); }

    _admin2Layers[iso2] = L.geoJSON(geojson, {
      pane: 'admin2Pane',
      style: feature => {
        const shapeID  = feature.properties.shapeID;
        const parentA1 = (typeof CD_A2_PARENT !== 'undefined' && CD_A2_PARENT[shapeID]) || null;
        return getAdmin2Style(shapeID, parentA1, iso2, false);
      },
      onEachFeature: (feature, layer) => {
        const shapeID  = feature.properties.shapeID;
        const parentA1 = (typeof CD_A2_PARENT !== 'undefined' && CD_A2_PARENT[shapeID]) || null;
        const distName = feature.properties.shapeName || '';

        layer.on('mouseover', () => {
          layer.setStyle(getAdmin2Style(shapeID, parentA1, iso2, true));
        });
        layer.on('mouseout', () => {
          layer.setStyle(getAdmin2Style(shapeID, parentA1, iso2, false));
        });
        layer.on('click', e => {
          if (_placingPin) return;   // yield to trip-pin placement
          _featureClicked = true;
          const stateName   = (parentA1 && _admin1NameCache[parentA1]) || parentA1 || '';
          const countryName = countryNames[iso2] || iso2;
          const html = buildAdmin2Tooltip(shapeID, parentA1, iso2, distName, stateName, countryName);
          if (html) toggleTooltip('admin2:' + shapeID, html, e.originalEvent.clientX, e.originalEvent.clientY);
          // Same fallback as admin-1: with no active layers, a county click
          // opens the country guide instead of doing nothing.
          else na_openCountryDossier(iso2, true);
          setTimeout(() => { _featureClicked = false; }, 10);
        });
      },
    });

    // Only add to map if the user is still at the triggering zoom level
    if (map.getZoom() >= 6) {
      _admin2Layers[iso2].addTo(map);
      _coveredByAdmin2.add(iso2);
    }
  } catch (e) {
    console.warn(`Admin-2 load failed for ${iso2} (${iso3}):`, e.message);
    delete _admin2Cache[iso2];  // allow retry on next zoom event
    if (statusEl) statusEl.style.display = 'none';
  }
}

// Returns a Set of ISO-2 codes for admin-1 countries whose province polygons
// intersect the current map bounds. Used to decide which admin-2 files to load.
function getVisibleAdmin1Countries(bounds) {
  const visible = new Set();
  if (!admin1ChoroLayer) return visible;
  admin1ChoroLayer.eachLayer(sublayer => {
    if (!sublayer.feature) return;
    const iso2 = getAdmin1Iso2(sublayer.feature.properties);
    if (!iso2 || !ISO2_TO_ISO3[iso2]) return;
    try {
      const b = sublayer.getBounds();
      // Antimeridian-spanning features (Alaska 359°, Chukotka 360°) have
      // degenerate world-wide bounds that intersect EVERY viewport, which
      // made the multi-MB USA/RUS county files download on any county zoom
      // anywhere on Earth. Skip them: the US/RU stay discoverable through
      // every one of their other admin-1 features.
      if (b.getEast() - b.getWest() > 180) return;
      if (bounds.intersects(b)) visible.add(iso2);
    } catch (_) { /* feature may not have bounds yet */ }
  });
  return visible;
}

// Lazily inject data-admin2.js (CD_A2 + CD_A2_PARENT, ~0.42 MB gz) the first
// time the county view is actually entered. Injection at runtime guarantees
// data.js's rep()/s12() helpers exist long before this script executes, and
// every access site typeof-guards the tables, so counties simply paint with
// admin-1/country fallback values until the tables land (the file's tail hook
// then repaints). On a load error the guard resets so the next zoom retries.
var _admin2TablesReq = null;
function _ensureAdmin2Tables() {
  if (typeof CD_A2 !== 'undefined' || _admin2TablesReq) return;
  _admin2TablesReq = true;
  var s = document.createElement('script');
  s.src = 'data-admin2.js';
  s.onerror = function () { _admin2TablesReq = null; };
  document.head.appendChild(s);
}

function onZoomAdmin2() {
  const zoom = map.getZoom();

  if (zoom < 6) {
    // Remove all admin-2 layers from map; keep cached GeoJSON for fast restore
    Object.entries(_admin2Layers).forEach(([iso2, layer]) => {
      if (layer && map.hasLayer(layer)) layer.remove();
    });
    _coveredByAdmin2.clear();
    return;
  }
  _ensureAdmin2Tables();

  const bounds  = map.getBounds();
  const visible = getVisibleAdmin1Countries(bounds);

  visible.forEach(iso2 => {
    if (!(iso2 in _admin2Cache)) {
      loadAdmin2Country(iso2);   // async: adds to map when fetch completes
    } else if (_admin2Cache[iso2] && _admin2Layers[iso2] && !map.hasLayer(_admin2Layers[iso2])) {
      _admin2Layers[iso2].addTo(map);
      _coveredByAdmin2.add(iso2);
    }
  });

  // Remove layers for countries panned out of view (bounds memory)
  Object.keys(_admin2Layers).forEach(iso2 => {
    if (!visible.has(iso2) && _admin2Layers[iso2] && map.hasLayer(_admin2Layers[iso2])) {
      _admin2Layers[iso2].remove();
      _coveredByAdmin2.delete(iso2);
    }
  });
}

