'use strict';

// ─── Safe storage ─────────────────────────────────────────────────────────────
// Merely READING window.localStorage throws a SecurityError in Safari with all cookies blocked,
// in locked-down in-app browsers (WebViews), in sandboxed frames and under some enterprise
// profiles; writes throw QuotaExceededError when storage is full. An unguarded read during boot
// aborted the whole script and left a blank page. Every storage call goes through these shims.
// A value is held in memory only when the real store refuses it, so preferences still work for
// the rest of the visit and the app always boots.
function na_makeStore(kind) {
  var mem = {};
  function backing() { try { return window[kind]; } catch (e) { return null; } }
  return {
    getItem: function (k) {
      if (Object.prototype.hasOwnProperty.call(mem, k)) return mem[k];
      try { var s = backing(); if (s) return s.getItem(k); } catch (e) {}
      return null;
    },
    setItem: function (k, v) {
      v = String(v);
      try { var s = backing(); if (s) { s.setItem(k, v); delete mem[k]; return; } } catch (e) {}
      mem[k] = v;
    },
    removeItem: function (k) {
      delete mem[k];
      try { var s = backing(); if (s) s.removeItem(k); } catch (e) {}
    },
  };
}
var NA_LS = na_makeStore('localStorage');
var NA_SS = na_makeStore('sessionStorage');

// AbortSignal.timeout() is missing before Safari 16 / Chrome 103; calling it throws TypeError and
// the feature that needed it fails. This falls back to an AbortController and a timer.
function na_timeoutSignal(ms) {
  if (typeof AbortSignal !== 'undefined' && AbortSignal.timeout) return AbortSignal.timeout(ms);
  var c = new AbortController();
  setTimeout(function () { c.abort(); }, ms);
  return c.signal;
}

// ─── State ────────────────────────────────────────────────────────────────────
let activeMonth    = new Date().getMonth();
let selectedMonths = new Set([new Date().getMonth()]);
let yearMode       = false;
let activeLayers   = new Set();   // default: clean map: user activates layers themselves
let showBorders    = false;
let showPolitical  = true;   // country borders + territory overlays on by default
let map            = null;
let cityMarkers    = [];
let borderMarkers    = [];
let _borderPoiMarkers  = [];   // live Overpass border crossing markers
let _borderPoiCache    = {};   // bboxKey → OSM elements
let _borderDebounce    = null;
let beachMarkers     = [];
let _beachPoiMarkers = [];    // live Overpass beach circleMarkers (zoom ≥ 7)
let _beachPoiCache   = {};    // bboxKey → OSM elements array (avoids re-querying)
let _beachDebounce   = null;

// Rail stop markers (rendered when rail layer is active at zoom ≥ 7)
let _railStopMarkers  = [];
let _railStopCache    = {};
let _railStopDebounce = null;

// Park border polylines (vector rendering replacing the NatGeo tile for natparks)
let _parkBorderLines    = [];
let _parkBorderCache    = {};
let _parkBorderDebounce = null;

// Road vector polylines (Overpass-fetched, replaces HOT tile overlay)
let _roadLines    = [];
let _roadCache    = {};
let _roadDebounce = null;

// Holiday markers (rendered from static COUNTRY_HOLIDAYS data)
let _holidayMarkers = [];

// ─── Visit counting and the Visitors layer: configuration ───────────────────────────────────────
// NA_ANALYTICS_SITE is the ONLY switch for visit counting. Leave it empty and the page makes no
// analytics request of any kind. To switch counting on, set it to the site code of the analytics
// account (for GoatCounter, the "name" in https://name.goatcounter.com). The site code is not a
// secret; the API key is, and never belongs in this file. Steps: docs/visitors-layer.md. The script
// loads after boot, never when Do Not Track is on.
const NA_ANALYTICS_SITE = 'nomadicalmanac';
// The count script is a pinned copy served from this site (same origin), not from the vendor host.
// Its SHA-256 is recorded in docs/visitors-layer.md and checked by scripts/test_count_js_pin.py.
// Do not edit lib/count.js by hand; the update procedure is in the same document.
const NA_ANALYTICS_SRC  = './lib/count.js';
// Countries with fewer visits than this are never drawn, whatever the data file says. The file is
// filtered at generation too (scripts/update_visitors.py, MIN_FLOOR); this is the second, independent
// check, and scripts/test_update_visitors.py fails if the two numbers ever differ. The count is a
// visit count, not a head count, and the data file's history is public, so the floor is 10 and the
// updater also publishes every count rounded down to a multiple of 5.
const NA_VISITORS_FLOOR = 10;
// Region level (visits by state or province): ON (slice G). This is the master switch.
// While it is false, no region data is read from data/visitors.json, no region pin, legend row or
// text is created, and no request beyond today's is made; the Visitors layer then behaves exactly as
// it did before region existed (scripts/test_visitor_regions_off.py proves that path by setting this
// constant to false in a temporary copy). While it is true, a region pin appears only when the data
// file holds a region at or above NA_VISITORS_REGION_FLOOR whose country is itself published; with
// no `regions` in the file the layer looks and requests exactly as before. Region is more granular
// than country and so more sensitive. The owner reported on 2026-11-11 that Omri Siri signed off on
// region reporting (owner's statement, not verified, not legal advice). The privacy notice names
// region while this is true and must keep matching what is collected. Record and steps:
// docs/visitors-layer.md, section "Region level".
const NA_VISITORS_REGIONS = true;
// Regions with fewer visits than this are never drawn, whatever the data file says. It is higher
// than the country floor on purpose: a region is a smaller group than a country, so the same count
// points at fewer people. The file may raise it (minRegionVisits), never lower it, and it is never
// below the effective country floor. scripts/update_visitors.py (MIN_REGION_FLOOR) writes with the
// same number; a test fails if the two differ.
const NA_VISITORS_REGION_FLOOR = 25;
// Visitors layer state. It is deliberately NOT part of activeLayers: it is a pin overlay with no
// 0-3 score, and activeLayers drives the choropleth, the glyph chips and the Combined View.
// state: idle -> loading -> ready | empty | error. The data file is fetched only once the layer is
// first switched on. regions / regionMarkers / regionData stay empty while NA_VISITORS_REGIONS is
// false (regionData: idle -> loading | failed, for the lazy admin-1 polygons that give region centres).
let _naVisitors = { active: false, state: 'idle', rows: [], updated: '', markers: [], json: null,
                    regions: [], regionMarkers: [], regionData: 'idle' };

// Click-toggle tooltip: tracks which feature's popup is currently open.
// Clicking the same feature again closes the tooltip (toggle behavior).
let _activeTooltipKey = null;
let _tempUnit         = NA_LS.getItem('na_temp') || 'C';   // 'C' or 'F': persisted
var _distUnit         = NA_LS.getItem('na_dist') || 'km';  // 'km' or 'mi': persisted
var _elevUnit         = NA_LS.getItem('na_elev') || 'm';   // 'm' or 'ft': persisted
var _rainUnit         = NA_LS.getItem('na_rain') || 'mm';  // 'mm' or 'in': persisted
// Mirror unit prefs onto window so functions that read window._tempUnit (e.g. the
// climate wheel) stay in sync with the lexically-scoped globals.
if (typeof window !== 'undefined') { window._tempUnit = _tempUnit; window._distUnit = _distUnit; window._elevUnit = _elevUnit; window._rainUnit = _rainUnit; }
var _mapStyle         = NA_LS.getItem('na_mapstyle') || 'satellite'; // basemap style
var _dateFormat       = NA_LS.getItem('na_datefmt') || 'DMY'; // 'DMY' or 'MDY'
var _clockFormat      = NA_LS.getItem('na_clockfmt') || '24h'; // '24h' or '12h'
var _basemapLayer     = null;  // reference to the current basemap tile layer
var _basemapUserPinned = false; // true once the traveller explicitly picks a basemap; then the Day/Night theme stops auto-swapping satellite <-> night-lights
var _naBootstrapping  = true;  // true during initial boot: the theme must NOT auto-swap the satellite basemap on first load (the site opens on satellite + the day/light default). Cleared once boot completes; later theme toggles then sync normally.
var _labelLayer       = null;  // reference to the place-labels overlay tile layer
var _labelsOn         = (NA_LS.getItem('na_labels') !== '0'); // place labels visible?
let climateZoneLayer  = null;
let _elevationTileLayer = null;
let _climateRenderer  = null;
let geojsonLayer     = null;
let borderLinesLayer     = null;
let territoryLayerGroup  = null;
let _geoData       = null;   // cached choropleth GeoJSON for border-lines reuse
let countryNames   = {};
let tooltipVisible   = false;
let _featureClicked    = false;   // prevents map-click from dismissing tooltip when a feature was just clicked
let _admin1Visible     = false;   // tracks whether admin-1 layer is currently on the map (zoom ≥ 5)
let selectedNationality = null;   // ISO-2 passport code chosen in the nationality selector
let selectedNationality2 = null;  // optional second passport (R7): each country shows the better of the two

// Admin-1 sub-national choropleth
let _admin1GeoData    = null;
let admin1ChoroLayer  = null;
let _admin1Loading    = false;       // guards the lazy (first-province-zoom) fetch of the large admin-1 geojson
let _coveredByAdmin1  = new Set();   // ISO-2 codes present in admin-1 data
let _admin1NameCache  = {};          // admin-1 code → display name (for admin-2 tooltips)

// Admin-2 county/municipality choropleth (zoom ≥ 6, on-demand per country)
// GeoJSON files self-hosted in data/admin2/ (geoBoundaries CC-BY 4.0)
let _admin2Layers    = {};   // iso2 → L.GeoJSON layer instance
let _admin2Cache     = {};   // iso2 → FeatureCollection | null (null = in-flight fetch)
let _coveredByAdmin2 = new Set();  // iso2 codes with admin-2 layer currently on map

// City-derived sub-national climate (and other per-city layer) values, computed by
// point-in-polygon assignment of CITIES to admin features. A county/province with no
// explicit CD_A2/CD_A1 entry for a layer falls back to these BEFORE the coarser
// state/country value, so an area's colour reflects the real climate of the cities
// inside it rather than the blanket national figure.
const _DERIVABLE_FIELDS = ['weather','family','solo','remote','corrupt','health','crowds','disaster','lgbtq','beaches','road','vaccines'];
let _admin1CityData = {};   // admin-1 subCode -> { field:[12] }
let _admin2CityData = {};   // admin-2 shapeID -> { field:[12] }

// Transport tile layers: config + runtime state bundled per layer
const TRANSPORT_LAYERS = {
  roads: {
    label: 'Roads',
    // Vector overlay: road geometries fetched from Overpass, rendered as colored
    // L.polylines on transportPane.  No tile download: fully transparent, every
    // segment is individually clickable.  Requires zoom ≥ 9.
    vector: true,
    url: null, opts: {},
    layer: null, active: false,
  },
  rail: {
    label: 'Rail & Transit',
    url: 'https://{s}.tiles.openrailwaymap.org/standard/{z}/{x}/{y}.png',
    opts: { subdomains: 'abc', maxZoom: 19, opacity: 0.88,
            attribution: '&copy; <a href="https://openrailwaymap.org">OpenRailwayMap</a> &copy; <a href="https://osm.org/copyright">OSM</a>' },
    layer: null, active: false,
  },
  trails: {
    label: 'Hiking Trails',
    url: 'https://tile.waymarkedtrails.org/hiking/{z}/{x}/{y}.png',
    opts: { maxZoom: 19, opacity: 0.85,
            attribution: '&copy; <a href="https://hiking.waymarkedtrails.org">Waymarked Trails</a> &copy; <a href="https://osm.org/copyright">OSM</a>' },
    layer: null, active: false,
  },
  maritime: {
    label: 'Maritime',
    url: 'https://t{s}.openseamap.org/seamark/{z}/{x}/{y}.png',
    opts: { subdomains: '123', maxZoom: 18, opacity: 0.85,
            attribution: '&copy; <a href="https://openseamap.org">OpenSeaMap</a>' },
    layer: null, active: false,
  },
  wildfires: {
    label: 'Wildfires',
    // NASA GIBS WMTS: public endpoint, no API key required.
    // Layer: VIIRS_SNPP_Thermal_Anomalies_375m_All (Suomi NPP satellite thermal anomalies).
    // TileMatrixSet: GoogleMapsCompatible_Level8 (max zoom 8).
    // 404 on a tile = no hotspot detected there: Leaflet skips silently.
    // URL is computed at activation using yesterday's date for full tile coverage.
    url: null,   // computed at activation in buildTransportButtons()
    wms: false,
    opts: { maxZoom: 18, maxNativeZoom: 8, opacity: 0.9,
            attribution: 'NASA GIBS · VIIRS SNPP Thermal Anomalies 375m' },
    layer: null, active: false,
  },
  natparks: {
    label: 'Parks',
    // Vector rendering: green polygon borders fetched from Overpass (boundary=national_park
    // + leisure=nature_reserve). The NatGeo tile overlay has been replaced so the basemap
    // satellite imagery remains visible, only the park boundaries are drawn on top.
    vector: true,   // signals _fetchAndRenderParkBorders() instead of L.tileLayer()
    url: null, opts: {},
    layer: null, active: false,
  },
};

// POI layers: Overpass-queried point markers; separate from TRANSPORT_LAYERS
// (which are tile-based) because POI layers re-query on every map moveend.
const POI_LAYERS = {
  camping: {
    label: 'Camping',
    active: false, minZoom: 7, markers: [], bboxCache: {}, debounce: null,
  },
  parks: {
    label: 'Parks & Forests',
    active: false, minZoom: 6, markers: [], bboxCache: {}, debounce: null,
  },
  holidays: {
    label: 'Events & Holidays',
    active: false, minZoom: 2,
    markers: [], bboxCache: {}, debounce: null,
  },
  viewpoints: {
    label: 'Viewpoints',
    active: false, minZoom: 7, markers: [], bboxCache: {}, debounce: null,
  },
  climbing: {
    label: 'Rock Climbing',
    active: false, minZoom: 7, markers: [], bboxCache: {}, debounce: null,
  },
  hotsprings: {
    label: 'Hot Springs',
    active: false, minZoom: 6, markers: [], bboxCache: {}, debounce: null,
  },
  airports: {
    label: 'Airports',
    active: false, minZoom: 4, markers: [], bboxCache: {}, debounce: null,
  },
  birdwatching: { label: 'Bird Watching', active: false, minZoom: 7, markers: [], bboxCache: {}, debounce: null },
  surfing:      { label: 'Surf Spots',    active: false, minZoom: 6, markers: [], bboxCache: {}, debounce: null },
  diving:       { label: 'Dive & Snorkel', active: false, minZoom: 6, markers: [], bboxCache: {}, debounce: null },
  attractions:  { label: 'Attractions',   active: false, minZoom: 5, markers: [], bboxCache: {}, debounce: null },
  hospitals:    { label: "Hospitals",         active: false, minZoom: 8,  markers: [], bboxCache: {}, debounce: null },
  toilets:      { label: "Toilets & Showers", active: false, minZoom: 14, markers: [], bboxCache: {}, debounce: null },
  drinkwater:   { label: "Drinking Water",    active: false, minZoom: 13, markers: [], bboxCache: {}, debounce: null },
  wildlife:     { label: "Wildlife & Nature", active: false, minZoom: 7,  markers: [], bboxCache: {}, debounce: null },
  gasstations:  { label: "Gas Stations",       active: false, minZoom: 10, markers: [], bboxCache: {}, debounce: null },
};

const GEOGRAPHIC_LAYERS = new Set(['weather','beaches','health','disaster','crowds','cost','safety','internet','visa','strength','kids','cannabis','nomad','english','healthcare','tapwater','airquality','femalesafety','nightlife','scam','malaria','tipping','parks']);
const BEACH_STATUS_COL  = { open:'#06b6d4', seasonal:'#f59e0b', restricted:'#8b5cf6', closed:'#ef4444' };

// Works with Natural Earth (ISO_A2), lowercase (iso_a2), or geo-countries (ISO3166-1-Alpha-2).
// Natural Earth codes France/Norway/Kosovo/Taiwan as "-99" (or "CN-TW"); without a name
// fallback those four real countries never resolve, so they neither colour nor open a
// dossier even though their data exists. Genuine code-less territories (sovereign bases,
// glaciers, Bir Tawil, …) stay unresolved on purpose.
const _NE_ISO2_BY_NAME = { 'France': 'FR', 'Norway': 'NO', 'Kosovo': 'XK', 'Taiwan': 'TW' };
const getIso2 = p => {
  if (!p) return '';
  const c = p.ISO_A2 || p.iso_a2 || p['ISO3166-1-Alpha-2'] || '';
  if (c === '-99' || c.length !== 2) {
    const n = p.name || p.NAME || p.ADMIN || p.admin || '';
    if (_NE_ISO2_BY_NAME[n]) return _NE_ISO2_BY_NAME[n];
  }
  return c;
};

// Rounds map bounds to 2 dp (~1 km precision) and returns a cache key string.
// Used by POI layers to avoid re-querying Overpass on tiny pans.
function _bboxKey(b) {
  return [b.getSouth(), b.getWest(), b.getNorth(), b.getEast()]
    .map(v => Math.round(v * 100) / 100).join(',');
}

// Returns parent-country ISO-2 for a Natural Earth admin-1 feature.
// iso_a2 is the direct field; iso_3166_2 split is the fallback.
const getAdmin1Iso2 = p => {
  if (!p) return '';
  const a = p.iso_a2 || '';
  if (a && a !== '-99' && a !== '-1') return a;
  const s = p.iso_3166_2 || '';
  if (s && s !== '-99') {
    const c = s.split('-')[0];
    if (c && c.length === 2) return c;
  }
  return '';
};

// Returns the full ISO 3166-2 subdivision code (e.g. 'CN-11', 'US-AK') for
// sub-national data lookup in CD_A1.
const getAdmin1Code = p => {
  if (!p) return '';
  const s = p.iso_3166_2 || '';
  return (s && s !== '-99' && s !== '-1') ? s : '';
};

// ── City-derived sub-national climate helpers ───────────────────────────────
// Ray-casting point-in-polygon so an admin feature can borrow the real climate
// (and other per-city layer values) of the cities that fall inside it.
function _pointInRing(lng, lat, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], yi = ring[i][1], xj = ring[j][0], yj = ring[j][1];
    if (((yi > lat) !== (yj > lat)) &&
        (lng < (xj - xi) * (lat - yi) / ((yj - yi) || 1e-12) + xi)) inside = !inside;
  }
  return inside;
}
function _pointInGeometry(lng, lat, geom) {
  if (!geom) return false;
  if (geom.type === 'Polygon') return _pointInRing(lng, lat, geom.coordinates[0]);
  if (geom.type === 'MultiPolygon') {
    for (const poly of geom.coordinates) if (_pointInRing(lng, lat, poly[0])) return true;
  }
  return false;
}
function _geomBBox(geom) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  const scan = ring => { for (const pt of ring) {
    if (pt[0] < minX) minX = pt[0]; if (pt[0] > maxX) maxX = pt[0];
    if (pt[1] < minY) minY = pt[1]; if (pt[1] > maxY) maxY = pt[1];
  } };
  if (!geom) return null;
  if (geom.type === 'Polygon') geom.coordinates.forEach(scan);
  else if (geom.type === 'MultiPolygon') geom.coordinates.forEach(p => p.forEach(scan));
  return [minX, minY, maxX, maxY];
}
// Assign each city to the admin feature that contains it and average the per-city
// monthly layer arrays into store[code]. A bounding-box pre-reject keeps this fast
// even for thousands of counties. Runs once per admin layer load.
function _deriveCityClimate(features, getCode, isoOf, cities, store) {
  if (!features || !cities || !cities.length) return;
  const byIso = {};
  features.forEach(f => {
    const iso = isoOf(f); if (!iso) return;
    if (!f._naBBox) f._naBBox = _geomBBox(f.geometry);
    (byIso[iso] = byIso[iso] || []).push(f);
  });
  const acc = {};
  cities.forEach(c => {
    if (!c || !c.data) return;
    const feats = byIso[c.country]; if (!feats) return;
    let code = null;
    for (let i = 0; i < feats.length; i++) {
      const b = feats[i]._naBBox;
      if (b && (c.lng < b[0] || c.lng > b[2] || c.lat < b[1] || c.lat > b[3])) continue;
      if (_pointInGeometry(c.lng, c.lat, feats[i].geometry)) { code = getCode(feats[i]); break; }
    }
    if (!code) return;
    let a = acc[code]; if (!a) a = acc[code] = { n: 0 };
    a.n++;
    _DERIVABLE_FIELDS.forEach(fl => {
      const arr = c.data[fl]; if (!arr || arr.length < 12) return;
      if (!a[fl]) a[fl] = [0,0,0,0,0,0,0,0,0,0,0,0];
      for (let m = 0; m < 12; m++) a[fl][m] += (arr[m] || 0);
    });
  });
  Object.keys(acc).forEach(code => {
    const a = acc[code], out = {};
    _DERIVABLE_FIELDS.forEach(fl => { if (a[fl]) out[fl] = a[fl].map(s => Math.round(s / a.n)); });
    if (Object.keys(out).length) store[code] = out;
  });
}

// Leaflet makes a marker a keyboard stop (tabindex 0, role button) but gives a divIcon no name, so
// a screen reader announced only "button". This puts the name on the element once it exists; the
// element is reused by setIcon, so the name stays.
function _naLabelMarker(marker, label) {
  const text = String(label || '').slice(0, 120);
  if (!text) return marker;
  const set = () => { const el = marker.getElement && marker.getElement(); if (el) el.setAttribute('aria-label', text); };
  marker.on('add', set);
  set();
  return marker;
}

// A passport code from a link or from storage is used only when it is one the app offers. Anything
// else (a typo, an old code, text put into a link by someone else) is ignored.
function _naKnownNationality(code) {
  return typeof code === 'string' && /^[A-Z]{2}$/.test(code) && typeof PASSPORT_NATIONALITIES !== 'undefined' &&
    Object.prototype.hasOwnProperty.call(PASSPORT_NATIONALITIES, code);
}

// A stored value that is not a JSON array of strings (a half-written or hand-edited entry) must not
// stop the boot: this line runs at load, before anything else can catch the error.
let _visitedSet = new Set((() => {
  try {
    const v = JSON.parse(NA_LS.getItem('na_visited') || '[]');
    return Array.isArray(v) ? v.filter(c => typeof c === 'string' && c.length <= 8) : [];
  } catch (_) { return []; }
})());

function _persistVisited() {
  try {
    NA_LS.setItem('na_visited', JSON.stringify([..._visitedSet]));
  } catch (_) { /* quota or private mode: silently ignore */ }
}

function markVisited(iso2, quiet) {
  if (!iso2 || iso2 === '-99') return;
  _visitedSet.add(iso2);
  _persistVisited();
  updateLegend();
  if (typeof naMineChanged === 'function') naMineChanged(iso2, true, quiet);
}

function unmarkVisited(iso2, quiet) {
  if (!iso2) return;
  _visitedSet.delete(iso2);
  _persistVisited();
  updateLegend();
  if (typeof naMineChanged === 'function') naMineChanged(iso2, false, quiet);
}

// Flip visited state and re-render the dossier button in place so the action is
// reversible (the previous control was a one-way latch with no way to undo).
function toggleVisited(iso2, btn) {
  if (!iso2 || iso2 === '-99') return;
  if (_visitedSet.has(iso2)) { unmarkVisited(iso2); } else { markVisited(iso2); }
  if (btn) _renderVisitedControl(iso2, btn);
}

// Render the visited toggle into the given <button>, reflecting current state.
function _renderVisitedControl(iso2, btn) {
  const on = isVisited(iso2);
  btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  btn.style.cssText = on
    ? 'width:100%;margin-top:8px;padding:5px;background:rgba(34,197,94,0.16);border:1px solid rgba(34,197,94,0.45);border-radius:5px;color:var(--tx-good);font-size:12px;cursor:pointer;font-family:var(--fm);letter-spacing:0.6px'
    : 'width:100%;margin-top:8px;padding:5px;background:rgba(34,197,94,0.08);border:1px solid rgba(34,197,94,0.25);border-radius:5px;color:var(--tx-good);font-size:12px;cursor:pointer;font-family:var(--fm);letter-spacing:0.6px';
  btn.innerHTML = on
    ? '&#x2713; VISITED: TAP TO UNMARK'
    : '+ MARK AS VISITED';
}

function isVisited(iso2) {
  return _visitedSet.has(iso2);
}

// ─── Wishlist / Bucket List ───────────────────────────────────────────────────
// Stores ISO2 codes the user has heart-listed, persisted to localStorage.
var _wishlist = new Set();

function _loadWishlist() {
  try { var d = JSON.parse(NA_LS.getItem('na_wishlist')||'[]'); if (Array.isArray(d)) _wishlist = new Set(d); } catch(e){}
}

function _saveWishlist() {
  try { NA_LS.setItem('na_wishlist', JSON.stringify(Array.from(_wishlist))); } catch(e){}
}

function _toggleWishlist(iso2) {
  if (!iso2) return;
  if (_wishlist.has(iso2)) { _wishlist.delete(iso2); } else { _wishlist.add(iso2); }
  _saveWishlist();
  _updateWishlistUI(iso2);
  if (typeof showToast === 'function') showToast(_wishlist.has(iso2) ? '♥ Added to wishlist' : 'Removed from wishlist');
}

function _updateWishlistUI(iso2) {
  var btn = document.getElementById('btn-wishlist-' + iso2);
  if (btn) { btn.textContent = _wishlist.has(iso2) ? '♥' : '♡'; btn.classList.toggle('on', _wishlist.has(iso2)); btn.setAttribute('aria-pressed', _wishlist.has(iso2) ? 'true' : 'false'); }
}

// ─── Trip Share Card ──────────────────────────────────────────────────────────
function _shareTrip() {
  if (!_tripPins || _tripPins.length === 0) { showToast('Add some trip pins first!'); return; }
  var lines = ['🗺 My Nomadic Almanac Trip Plan', ''];
  _tripPins.forEach(function(pin, i) {
    var flag = typeof _countryFlag === 'function' ? _countryFlag(pin.iso2 || '') : '';
    var name = pin.name || pin.iso2 || ('Pin ' + (i+1));
    var cd = (typeof COST_DETAILS !== 'undefined' && pin.iso2) ? COST_DETAILS[pin.iso2] : null;
    var budget = cd ? ('~$' + Math.round((cd.hostel||25)+(cd.meal||8)*3+(cd.transport||5)) + '/day') : '';
    lines.push((i+1) + '. ' + flag + ' ' + name + (budget ? ' (' + budget + ')' : ''));
  });
  lines.push('');
  var totalKm = 0;
  for (var i=1;i<_tripPins.length;i++) {
    if (typeof _haversineKm === 'function') totalKm += _haversineKm(_tripPins[i-1].lat,_tripPins[i-1].lng,_tripPins[i].lat,_tripPins[i].lng);
  }
  if (totalKm > 0) lines.push('Total route distance: ' + _dist(totalKm));
  lines.push('Planned with Nomadic Almanac: https://nomadicalmanac.com/');
  var text = lines.join('\n');
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(function(){showToast('📋 Trip copied to clipboard!');}).catch(function(){_fallbackShare(text);});
  } else { _fallbackShare(text); }
}

function _fallbackShare(text) {
  var el = document.createElement('textarea');
  el.value = text;
  el.style.cssText = 'position:fixed;left:-9999px';
  document.body.appendChild(el);
  el.select();
  document.execCommand('copy');
  document.body.removeChild(el);
  showToast('📋 Trip copied to clipboard!');
}

// ─── Trip Planning Pins ───────────────────────────────────────────────────────
// User-placed named pins stored in localStorage. Each pin: {id, lat, lng, name}.
let _tripPins  = [];
let _tripPinMarkers = {};   // id → Leaflet marker
let _placingPin = false;    // true while the user is clicking to place a new pin

// Returns the flag emoji for a 2-letter ISO country code (Unicode regional indicators)
function _countryFlag(iso2) {
  if (!iso2 || iso2.length !== 2) return '';
  var o = 127397;
  return String.fromCodePoint(iso2.toUpperCase().charCodeAt(0)+o, iso2.toUpperCase().charCodeAt(1)+o);
}

// ─── Currency / distance / language globals ───────────────────────────────────
var _currCode = NA_LS.getItem('na_curr') || 'USD';
// Static FX snapshot: units of each currency per 1 USD. Self-hosted (no live
// API / external runtime dependency). Refresh at deploy time and bump the date.
var _RATES_AS_OF = 'June 2026';
var _RATES = {
  USD:{rate:1,     sym:'$',   name:'US Dollar'},
  EUR:{rate:0.92,  sym:'€',   name:'Euro'},
  GBP:{rate:0.79,  sym:'£',   name:'Pound Sterling'},
  JPY:{rate:149,   sym:'¥',   name:'Japanese Yen'},
  CNY:{rate:7.2,   sym:'¥',   name:'Chinese Yuan'},
  INR:{rate:83,    sym:'₹',   name:'Indian Rupee'},
  AUD:{rate:1.54,  sym:'A$',  name:'Australian Dollar'},
  CAD:{rate:1.37,  sym:'C$',  name:'Canadian Dollar'},
  CHF:{rate:0.90,  sym:'CHF', name:'Swiss Franc'},
  SGD:{rate:1.35,  sym:'S$',  name:'Singapore Dollar'},
  HKD:{rate:7.8,   sym:'HK$', name:'Hong Kong Dollar'},
  NZD:{rate:1.65,  sym:'NZ$', name:'New Zealand Dollar'},
  THB:{rate:35,    sym:'฿',   name:'Thai Baht'},
  MXN:{rate:17.5,  sym:'MX$', name:'Mexican Peso'},
  BRL:{rate:5.0,   sym:'R$',  name:'Brazilian Real'},
  ZAR:{rate:18.5,  sym:'R',   name:'South African Rand'},
  RUB:{rate:92,    sym:'₽',   name:'Russian Ruble'},
  KRW:{rate:1330,  sym:'₩',   name:'South Korean Won'},
  AED:{rate:3.67,  sym:'AED', name:'UAE Dirham'},
  SAR:{rate:3.75,  sym:'SAR', name:'Saudi Riyal'},
  TRY:{rate:32,    sym:'₺',   name:'Turkish Lira'},
  IDR:{rate:15800, sym:'Rp',  name:'Indonesian Rupiah'},
  MYR:{rate:4.7,   sym:'RM',  name:'Malaysian Ringgit'},
  PHP:{rate:57,    sym:'₱',   name:'Philippine Peso'},
  VND:{rate:24500, sym:'₫',   name:'Vietnamese Dong'},
  SEK:{rate:10.6,  sym:'kr',  name:'Swedish Krona'},
  NOK:{rate:10.7,  sym:'kr',  name:'Norwegian Krone'},
  DKK:{rate:6.9,   sym:'kr',  name:'Danish Krone'},
  PLN:{rate:4.0,   sym:'zł',  name:'Polish Zloty'},
  CZK:{rate:23,    sym:'Kč',  name:'Czech Koruna'},
  HUF:{rate:360,   sym:'Ft',  name:'Hungarian Forint'},
  ILS:{rate:3.7,   sym:'₪',   name:'Israeli Shekel'},
  EGP:{rate:48,    sym:'E£',  name:'Egyptian Pound'},
  NGN:{rate:1500,  sym:'₦',   name:'Nigerian Naira'},
  KES:{rate:130,   sym:'KSh', name:'Kenyan Shilling'},
  MAD:{rate:10,    sym:'DH',  name:'Moroccan Dirham'},
  ARS:{rate:900,   sym:'AR$', name:'Argentine Peso'},
  CLP:{rate:950,   sym:'CLP$',name:'Chilean Peso'},
  COP:{rate:4000,  sym:'CO$', name:'Colombian Peso'},
  PEN:{rate:3.7,   sym:'S/',  name:'Peruvian Sol'},
  TWD:{rate:32,    sym:'NT$', name:'Taiwan Dollar'},
};
// Short popular list for the legacy cycle button; the full picker uses _RATES.
var _CURR_KEYS = ['USD','EUR','GBP','JPY','CNY','AUD','CAD','CHF','INR','BRL','MXN','SGD'];

// Map of locale region (ISO country) → default currency for first-visit detection.
var _REGION_CURR = {
  US:'USD', GB:'GBP', IE:'EUR', FR:'EUR', DE:'EUR', ES:'EUR', IT:'EUR', PT:'EUR', NL:'EUR', BE:'EUR', AT:'EUR', GR:'EUR', FI:'EUR',
  JP:'JPY', CN:'CNY', IN:'INR', AU:'AUD', CA:'CAD', CH:'CHF', SG:'SGD', HK:'HKD', NZ:'NZD', TH:'THB', MX:'MXN', BR:'BRL',
  ZA:'ZAR', RU:'RUB', KR:'KRW', AE:'AED', SA:'SAR', TR:'TRY', ID:'IDR', MY:'MYR', PH:'PHP', VN:'VND', SE:'SEK', NO:'NOK',
  DK:'DKK', PL:'PLN', CZ:'CZK', HU:'HUF', IL:'ILS', EG:'EGP', NG:'NGN', KE:'KES', MA:'MAD', AR:'ARS', CL:'CLP', CO:'COP', PE:'PEN', TW:'TWD',
};

function na_detectDefaultCurrency() {
  try {
    var loc = navigator.language || 'en-US';
    var region = (String(loc).split('-')[1] || '').toUpperCase();
    if (region && _REGION_CURR[region]) return _REGION_CURR[region];
  } catch (_e) {}
  return 'USD';
}
// First visit (no stored choice): default to the locale's currency.
try { if (!NA_LS.getItem('na_curr')) _currCode = na_detectDefaultCurrency(); } catch (_e) {}
if (!_RATES[_currCode]) _currCode = 'USD';

function na_setCurrency(code) {
  if (!_RATES[code]) code = 'USD';
  _currCode = code;
  try { NA_LS.setItem('na_curr', code); } catch (_e) {}
  var btn = document.getElementById('btn-currency'); if (btn) btn.textContent = code;
  document.querySelectorAll('.na-curr-opt').forEach(function (b) { b.classList.toggle('active', b.dataset.curr === code); });
  document.querySelectorAll('.na-curr-current').forEach(function (el) { el.textContent = code; });
  if (typeof _rerenderActiveDossier === 'function') { try { _rerenderActiveDossier(); } catch (_e) {} }
}

function na_buildCurrencyPicker() {
  var html = '<div class="na-curr-picker" role="group" aria-label="Choose currency">';
  Object.keys(_RATES).forEach(function (c) {
    var r = _RATES[c];
    html += '<button type="button" class="na-curr-opt' + (c === _currCode ? ' active' : '') + '" data-curr="' + c + '" title="' + r.name + '">' +
            '<span class="na-curr-code">' + c + '</span><span class="na-curr-sym">' + r.sym + '</span></button>';
  });
  return html + '</div>';
}

function na_wireCurrencyPicker(root) {
  (root || document).querySelectorAll('.na-curr-opt').forEach(function (b) {
    if (b._naCurrWired) return; b._naCurrWired = true;
    b.addEventListener('click', function (e) { e.stopPropagation(); na_setCurrency(b.dataset.curr); });
  });
}

function _money(usdAmount) {
  if (usdAmount == null || isNaN(usdAmount)) return '';
  var c = _RATES[_currCode] || _RATES.USD;
  var v = Math.round(usdAmount * c.rate);
  return c.sym + v.toLocaleString();
}

// Compact money for tight UI (e.g. budget tier cards). Large-denomination
// currencies (IDR, VND, KRW…) are abbreviated so they fit a narrow column.
function _moneyCompact(usdAmount) {
  if (usdAmount == null || isNaN(usdAmount)) return '';
  var c = _RATES[_currCode] || _RATES.USD;
  var v = Math.round(usdAmount * c.rate);
  var s;
  if (v >= 1000000) s = (v / 1000000).toFixed(v >= 10000000 ? 0 : 1).replace(/\.0$/, '') + 'M';
  else if (v >= 10000) s = Math.round(v / 1000) + 'k';
  else s = v.toLocaleString();
  return c.sym + s;
}

function _cycleCurrency() {
  var idx = _CURR_KEYS.indexOf(_currCode);
  if (idx < 0) idx = 0;
  na_setCurrency(_CURR_KEYS[(idx + 1) % _CURR_KEYS.length]);
}

var _lang = NA_LS.getItem('na_lang') || 'en';
var _STRINGS = {
  en: { weather:'Weather', safety:'Safety', cost:'Cost', internet:'Internet', visa:'Visa Access', english:'English Proficiency', healthcare:'Healthcare', tapwater:'Tap Water', nightlife:'Nightlife', scam:'Scam Risk', malaria:'Malaria Risk', compare:'Compare', journal:'Journal', packing:'Packing List', wishlist:'Wishlist', share:'Share Trip', tipping:'Tipping', noTipping:'No Tipping', tipOptional:'Tip Optional', tipAppreciated:'Tip Appreciated', tipExpected:'Tipping Expected', countryIntel:'Country Intelligence', origin:'Origin', character:'Character', complexity:'Honest Complexity', bestFor:'Best For', notKnown:'What Locals Know', loading:'Loading', noData:'No Data', layers:'Layers', filters:'Filters', compare2:'Compare', share2:'Share', save:'Save', close:'Close', search:'Search', language:'Language', currency:'Currency', units:'Units', darkMode:'Dark Mode', about:'About' },
  es: { weather:'Clima', safety:'Seguridad', cost:'Costo', internet:'Internet', visa:'Visa', english:'Inglés', healthcare:'Salud', tapwater:'Agua Potable', nightlife:'Vida Nocturna', scam:'Riesgo de Estafa', malaria:'Riesgo de Malaria', compare:'Comparar', journal:'Diario', packing:'Lista de Equipaje', wishlist:'Lista de Deseos', share:'Compartir', tipping:'Propinas', noTipping:'Sin propinas', tipOptional:'Propina opcional', tipAppreciated:'Propina apreciada', tipExpected:'Propina esperada', countryIntel:'Inteligencia del pais', origin:'Origen', character:'Caracter', complexity:'Complejidad honesta', bestFor:'Mejor para', notKnown:'Lo que saben los locales', loading:'Cargando', noData:'Sin datos', layers:'Capas', filters:'Filtros', compare2:'Comparar', share2:'Compartir', save:'Guardar', close:'Cerrar', search:'Buscar', language:'Idioma', currency:'Moneda', units:'Unidades', darkMode:'Modo oscuro', about:'Acerca de' },
  fr: { weather:'Météo', safety:'Sécurité', cost:'Coût', internet:'Internet', visa:'Visa', english:'Anglais', healthcare:'Santé', tapwater:'Eau Potable', nightlife:'Vie Nocturne', scam:"Risque d'arnaque", malaria:'Risque de Malaria', compare:'Comparer', journal:'Journal', packing:'Liste de Bagages', wishlist:'Souhaitlist', share:'Partager', tipping:'Pourboire', noTipping:'Sans pourboire', tipOptional:'Pourboire optionnel', tipAppreciated:'Pourboire apprecie', tipExpected:'Pourboire attendu', countryIntel:'Intelligence pays', origin:'Origine', character:'Caractere', complexity:'Complexite honnete', bestFor:'Ideal pour', notKnown:'Ce que savent les locaux', loading:'Chargement', noData:'Pas de donnees', layers:'Couches', filters:'Filtres', compare2:'Comparer', share2:'Partager', save:'Enregistrer', close:'Fermer', search:'Rechercher', language:'Langue', currency:'Devise', units:'Unites', darkMode:'Mode sombre', about:'A propos' },
  de: { weather:'Wetter', safety:'Sicherheit', cost:'Kosten', internet:'Internet', visa:'Visum', english:'Englischkenntnisse', healthcare:'Gesundheit', tapwater:'Trinkwasser', nightlife:'Nachtleben', scam:'Betrugsrisiko', malaria:'Malariarisiko', compare:'Vergleichen', journal:'Tagebuch', packing:'Packliste', wishlist:'Wunschliste', share:'Teilen', tipping:'Trinkgeld', noTipping:'Kein Trinkgeld', tipOptional:'Trinkgeld optional', tipAppreciated:'Trinkgeld willkommen', tipExpected:'Trinkgeld erwartet', countryIntel:'Laenderintelligenz', origin:'Herkunft', character:'Charakter', complexity:'Ehrliche Komplexitaet', bestFor:'Am besten fuer', notKnown:'Was Einheimische wissen', loading:'Laden', noData:'Keine Daten', layers:'Ebenen', filters:'Filter', compare2:'Vergleichen', share2:'Teilen', save:'Speichern', close:'Schliessen', search:'Suchen', language:'Sprache', currency:'Waehrung', units:'Einheiten', darkMode:'Dunkler Modus', about:'Ueber' },
};
var _LANG_KEYS = ['en','es','fr','de'];

function _t(key) {
  var strings = _STRINGS[_lang] || _STRINGS.en;
  return strings[key] || (_STRINGS.en[key]) || key;
}

// ─── i18n engine (10 curated languages) ──────────────────────────────────────
// The legacy _STRINGS block above is retained but superseded by _I18N below.
// _t(), _cycleLang() and _lang are (re)defined here; function-declaration
// hoisting makes these definitions authoritative throughout the file.
var _LANG_META = {
  en: { flag: '🇺🇸', name: 'English', dir: 'ltr' },  // single English entry; flag follows the detected UK/US spelling
  es: { flag: '🇪🇸', name: 'Español',    dir: 'ltr' },
  fr: { flag: '🇫🇷', name: 'Français',   dir: 'ltr' },
  de: { flag: '🇩🇪', name: 'Deutsch',    dir: 'ltr' },
  pt: { flag: '🇧🇷', name: 'Português',  dir: 'ltr' },
  ar: { flag: '🇸🇦', name: 'العربية',    dir: 'rtl' },
  zh: { flag: '🇨🇳', name: '中文',        dir: 'ltr' },
  hi: { flag: '🇮🇳', name: 'हिन्दी',      dir: 'ltr' },
  ja: { flag: '🇯🇵', name: '日本語',      dir: 'ltr' },
  ru: { flag: '🇷🇺', name: 'Русский',    dir: 'ltr' },
  he:      { flag: '🇮🇱', name: 'עברית',       dir: 'rtl' },
};
_LANG_KEYS = ['en','es','fr','de','pt','ar','zh','hi','ja','ru','he'];

// Master English dictionary. Other languages are curated patches (filled by the
// translation workflow); any missing key falls back to English.
var _I18N = {
  en: {
    'nav.worldMap':'World Map','nav.bestMonth':'Best This Month','nav.passport':'Passport & Visa',
    'nav.planner':'Trip Planner','nav.compare':'Compare Countries','nav.preferences':'Preferences',
    'nav.explore':'Explore','nav.journey':'Journey','nav.layers':'Layers','nav.settings':'Settings','nav.more':'More',
    'group.explore':'Explore','group.journey':'Your Journey','group.intelligence':'Intelligence','group.settings':'Settings',
    'hdr.search':'Search','hdr.theme':'Toggle day/night theme','hdr.share':'Share',
    'welcome.title':'Welcome to the Nomadic Almanac','welcome.body':'Your interactive atlas of where to go and when. Tap any country to open its full travel guide: costs, safety, weather, visas, key phrases and more. Slide through the months to watch the seasons change, and switch on layers to compare the world your way.','welcome.sub':'Tip: zoom in for region and province detail, and pick your passport to colour the map by where you can travel visa-free.','welcome.tour':'Take the guided tour','welcome.explore':'Explore on my own','welcome.language':'Language','welcome.tutorial':'How it works','welcome.faq':'FAQ',
    'prefs.title':'Preferences','prefs.mapView':'Map View','prefs.labels':'Place Labels','prefs.units':'Units','prefs.temp':'Temperature','prefs.dist':'Distance','prefs.elev':'Elevation','prefs.dateFormat':'Date Format','prefs.clock':'Clock','prefs.language':'Language','prefs.currency':'Currency','prefs.theme':'Theme','prefs.tour':'Replay guided tour','prefs.tutorial':'Written tutorial','prefs.faq':'FAQ','prefs.on':'On','prefs.off':'Off','prefs.dark':'Dark','prefs.light':'Light','prefs.palette':'Colour-Blind Palette','prefs.auto':'Auto',
    'bm.satellite':'Satellite','bm.streets':'Streets','bm.dark':'Dark','bm.terrain':'Terrain','bm.night':'Night Lights',
    'doss.glance':'At a Glance','doss.emergency':'Emergency','doss.cost':'Cost of Living','doss.health':'Health','doss.climate':'Climate','doss.safety':'Safety','doss.tipping':'Tipping','doss.visa':'Visa Access','doss.timezone':'Time Zone','doss.holidays':'Holidays & Events','doss.history':'History','doss.phrasebook':'Phrasebook','doss.intel':'Country Intelligence','doss.language':'Language','doss.capital':'Capital','doss.population':'Population','doss.currency':'Currency','doss.languages':'Languages','doss.power':'Power','doss.calling':'Calling Code','doss.driving':'Driving','doss.region':'Region','doss.tapwater':'Tap Water','doss.etiquette':'Etiquette & Customs','doss.transport':'Getting Around','doss.connectivity':'Connectivity','doss.payments':'Money & Payments',
    'common.close':'Close','common.loading':'Loading…','common.noData':'No data','common.more':'Show more','common.less':'Show less','common.search':'Search countries, cities, or layers',
    'intel.title':'Country Intelligence','intel.origin':'Origin','intel.character':'Character','intel.complexity':'Honest Complexity','intel.bestFor':'Best For','intel.notKnown':'What Locals Know',
    'cost.budget':'Budget','cost.mid':'Mid-range','cost.lux':'Luxury','cost.perDay':'per day','cost.dailyBudget':'Daily Budget',
    'doss.journal':'Journal','doss.goodToKnow':'Good to Know','doss.layers':'Layer Readings','doss.expand':'Expand all','doss.collapse':'Collapse all',
    'act.compare':'Compare','act.wishlist':'Wishlist','act.addPin':'Add to trip',
    'data.title':'Your data stays on this device','data.export':'Export my data','data.import':'Import',
    'data.nothing':'Nothing to export yet: add a pin, a note or a country mark first.','data.exported':'Saved a file with {p} pins and {n} notes. It was made on this device and sent nowhere.',
    'data.exportFail':'The file could not be made on this browser.',
    'data.imported':'Added {p} pins and {n} notes. Nothing you had was removed.','data.already':'{d} were already here and were skipped.',
    'data.capped':'{c} pins were not added: the planner holds {max} pins.',
    'data.differ':'{c} notes differ from the ones you already have. Yours are kept unless you choose the file.','data.keepMine':'Keep mine','data.useFile':'Use the file',
    'data.replaced':'Replaced {c} notes with the ones from the file.',
    'data.err.tooBig':'That file is too large to be an export from this app. Nothing was changed.','data.err.notJson':'That file could not be read as an export from this app. Nothing was changed.',
    'data.err.notOurs':'That is not an export from this app. Nothing was changed.','data.err.newer':'That file comes from a newer version of this app. Update the app and try again. Nothing was changed.',
    'data.err.tooMany':'That file holds more pins or notes than this app allows. Nothing was changed.','data.err.nothing':'That file holds no valid pins, notes or country marks. Nothing was changed.',
    'data.marksSaved':'It also holds your country marks: visited {v}, wish list {w}.','data.marksAdded':'Country marks added: visited {v}, wish list {w}.',
    // Suggestions (app-19-suggest.js): here, not in app-10-i18n.js, so a late or missing text file shows English and never a code name.
    'mine.title':'My countries','mine.open':'view list','mine.empty':'No countries marked yet. Open a country and tap Mark as visited.','mine.remove':'Remove','mine.removeAria':'Remove {c} from my countries','mine.undo':'Undo','mine.added':'{c} marked as visited.','mine.removed':'{c} removed from visited.','mine.undone':'Undone.','mine.close':'Close',
    'welcome.lead':'Find where to go this month.','welcome.go':'Show me a country','ret.title':'This month','ret.month':'In {m}, rated well on safety, cost and weather: {c}.','ret.show':'Show me one',
    'sug.surprise':'Surprise me','sug.loading':'The map is still loading. Try again in a moment.','sug.none':'No country scores well on every layer that is switched on. Switch one off and try again.',
    'sug.needPass':'Choose your passport to use: {l}','sug.similar':'Similar countries','sug.simNote':'Compares only ratings that both countries have.','bfx.title':'Best countries for…',
    'bfx.hint':'Choose up to three things. A country without a rating for one of them, or for safety or cost, is left out.','bfx.pick':'Choice {n}','bfx.level':'how strict','bfx.lim0':'Best level','bfx.lim1':'Best two levels',
    'bfx.lim2':'Best three levels','bfx.lim3':'Any level','bfx.run':'Find countries','bfx.need':'Choose at least one thing first.','bfx.none':'No country matches. Allow more levels or choose fewer things.',
    'bfx.count':'Countries that match: {n}','best.for':'Best: {m}','best.all':'all year','best.avg':'year average','best.top':'Top group: {n}','best.next':'Next group: {n}','best.same':'equally good, A to Z',
    // The traveller's answer first (app-16-facts.js).
    'ans.when':'When to go','ans.cost':'Cost','ans.entry':'Entry','ans.pickPass':'Choose your passport','ans.noIdeal':'No ideal month, closest: {m}','ans.none':'Not recorded yet','ans.missing':'Not recorded yet: {l}',
  },
  es:{}, fr:{}, de:{}, pt:{}, ar:{}, zh:{}, hi:{}, ja:{}, ru:{},
  // Single 'English' entry. The 'en' base above is American spelling; the 'en-GB'
  // patch overrides only the interface strings that differ (colour/centre/etc.) and
  // is overlaid by _t() when the detected spelling is British. Guide prose is shared.
  'en-GB': {
    'welcome.sub':'Tip: zoom in for region and province detail, and pick your passport to colour the map by where you can travel visa-free.',
  },
  he: {},
};

// Hebrew (he): full curated interface translation. Right-to-left.
Object.assign(_I18N.he, {
  'nav.worldMap':'מפת העולם','nav.bestMonth':'החודש הטוב ביותר','nav.passport':'דרכון וויזה',
  'nav.planner':'מתכנן הטיול','nav.compare':'השוואת מדינות','nav.preferences':'העדפות',
  'nav.explore':'גילוי','nav.journey':'מסע','nav.layers':'שכבות','nav.settings':'הגדרות','nav.more':'עוד',
  'group.explore':'גילוי','group.journey':'המסע שלך','group.intelligence':'מודיעין','group.settings':'הגדרות',
  'hdr.search':'חיפוש','hdr.theme':'מצב יום/לילה','hdr.share':'שיתוף',
  'welcome.title':'ברוכים הבאים אל Nomadic Almanac','welcome.body':'אטלס אינטראקטיבי של לאן לנסוע ומתי. הקישו על כל מדינה כדי לפתוח את מדריך הטיול המלא שלה: עלויות, בטיחות, מזג אוויר, ויזות, ביטויים שימושיים ועוד. החליקו בין החודשים כדי לראות את העונות משתנות, והדליקו שכבות כדי להשוות את העולם בדרך שלכם.','welcome.sub':'טיפ: הגדילו את התצוגה לפרטי אזורים ומחוזות, ובחרו את הדרכון שלכם כדי לצבוע את המפה לפי היעדים שאליהם תוכלו לנסוע ללא ויזה.','welcome.tour':'צאו לסיור מודרך','welcome.explore':'לחקור בעצמי','welcome.language':'שפה','welcome.tutorial':'איך זה עובד','welcome.faq':'שאלות נפוצות',
  'prefs.title':'העדפות','prefs.mapView':'תצוגת מפה','prefs.labels':'תוויות מקומות','prefs.units':'יחידות','prefs.temp':'טמפרטורה','prefs.dist':'מרחק','prefs.elev':'גובה','prefs.dateFormat':'תבנית תאריך','prefs.clock':'שעון','prefs.language':'שפה','prefs.currency':'מטבע','prefs.theme':'ערכת נושא','prefs.tour':'הפעלת הסיור המודרך מחדש','prefs.tutorial':'מדריך כתוב','prefs.faq':'שאלות נפוצות','prefs.on':'פעיל','prefs.off':'כבוי','prefs.dark':'כהה','prefs.light':'בהיר','prefs.auto':'אוטומטי','prefs.palette':'פלטה לעיוורי צבעים',
  'bm.satellite':'לוויין','bm.streets':'רחובות','bm.dark':'כהה','bm.terrain':'שטח','bm.night':'אורות לילה',
  'doss.glance':'במבט חטוף','doss.emergency':'חירום','doss.cost':'יוקר המחיה','doss.health':'בריאות','doss.climate':'אקלים','doss.safety':'בטיחות','doss.tipping':'טיפים','doss.visa':'גישת ויזה','doss.timezone':'אזור זמן','doss.holidays':'חגים ואירועים','doss.history':'היסטוריה','doss.phrasebook':'שיחון','doss.intel':'מודיעין מדינה','doss.language':'שפה','doss.capital':'בירה','doss.population':'אוכלוסייה','doss.currency':'מטבע','doss.languages':'שפות','doss.power':'חשמל','doss.calling':'קידומת חיוג','doss.driving':'נהיגה','doss.region':'אזור','doss.tapwater':'מי ברז','doss.etiquette':'נימוסים ומנהגים','doss.transport':'תחבורה','doss.connectivity':'קישוריות','doss.payments':'כסף ותשלומים',
  'common.close':'סגירה','common.loading':'טוען…','common.noData':'אין נתונים','common.more':'הצג עוד','common.less':'הצג פחות','common.search':'חיפוש מדינות, ערים או שכבות',
  'intel.title':'מודיעין מדינה','intel.origin':'מקור','intel.character':'אופי','intel.complexity':'מורכבות כנה','intel.bestFor':'הכי מתאים ל','intel.notKnown':'מה המקומיים יודעים',
  'cost.budget':'חסכוני','cost.mid':'טווח ביניים','cost.lux':'יוקרה','cost.perDay':'ליום','cost.dailyBudget':'תקציב יומי',
  'doss.journal':'יומן','doss.goodToKnow':'טוב לדעת','doss.layers':'נתוני שכבות','doss.expand':'הרחבת הכול','doss.collapse':'כיווץ הכול',
  'act.compare':'השוואה','act.wishlist':'רשימת משאלות','act.addPin':'הוספה לטיול',
});

// English spelling sub-preference for the single 'English' entry: 'uk' or 'us'.
var _enSpelling = 'us';
try { var _ss = NA_LS.getItem('na_en_spelling'); if (_ss === 'uk' || _ss === 'us') _enSpelling = _ss; } catch (_e) {}

function na_detectDefaultLang() {
  try {
    var navs = navigator.languages || [navigator.language || 'en-US'];
    for (var i = 0; i < navs.length; i++) {
      var full = String(navs[i] || '').toLowerCase();
      var two = full.slice(0, 2);
      if (two === 'en') {
        // Single English entry; British-influenced locales default to UK spelling, else US.
        _enSpelling = /^en-(gb|au|nz|ie|in|za|sg|ng|ke|gh|pk|lk|mt)\b/.test(full) ? 'uk' : 'us';
        return 'en';
      }
      if (two === 'he' || two === 'iw') return 'he';   // 'iw' is the legacy ISO code for Hebrew
      if (_LANG_KEYS.indexOf(two) >= 0) return two;
    }
  } catch (_e) {}
  return 'en';
}

// On first visit (no stored choice) default to the browser locale.
try { if (!NA_LS.getItem('na_lang')) _lang = na_detectDefaultLang(); } catch (_e) {}
if (_lang === 'en-GB') { _enSpelling = 'uk'; _lang = 'en'; }   // legacy split → single English, British spelling
else if (_lang === 'en-US') { _enSpelling = 'us'; _lang = 'en'; }
if (_lang === 'iw') _lang = 'he';                              // legacy ISO code for Hebrew → modern 'he'
if (_LANG_KEYS.indexOf(_lang) < 0) _lang = 'en';               // unknown code → English
if (_LANG_META.en) _LANG_META.en.flag = (_enSpelling === 'uk') ? '🇬🇧' : '🇺🇸';

function _t(key) {
  if (_lang === 'en') {
    if (_enSpelling === 'uk' && _I18N['en-GB'] && _I18N['en-GB'][key] != null) return _I18N['en-GB'][key];
    return _I18N.en[key] || key;
  }
  var s = _I18N[_lang] || _I18N.en;
  return (s && s[key]) || _I18N.en[key] || key;
}

// Localised layer name / category label (falls back to the English _I18N.en entry,
// then to the raw English name). Used everywhere a layer/category label renders.
function _layerName(key) {
  var t = _t('layer.' + key);
  if (t !== 'layer.' + key) return t;
  return (typeof LAYERS !== 'undefined' && LAYERS[key] && (LAYERS[key].name || LAYERS[key].label)) || key;
}
// Icons (design 3, direction B). One self-hosted sprite in index.html (symbols icon-*), shown inside a small
// gold-ringed medallion. They are decoration: the text label stays, or the button carries an aria-label.
var NA_ICON_OF = {
  weather: 'weather', safety: 'safety', cost: 'cost', family: 'users', solo: 'person', remote: 'laptop', internet: 'signal',
  corrupt: 'bank', health: 'health', crowds: 'eye', disaster: 'volcano', visa: 'visa', strength: 'plane', lgbtq: 'rainbow',
  beaches: 'umbrella', vaccines: 'syringe', road: 'road', events: 'tent', kids: 'smile', parks: 'tree', cannabis: 'leaf',
  tipping: 'tipping', nomad: 'laptop', english: 'globe', healthcare: 'cross', tapwater: 'drop', airquality: 'wind',
  femalesafety: 'person', nightlife: 'cocktail', scam: 'warning', malaria: 'mosquito', elevation: 'terrain', visitors: 'globe',
  roads: 'road', rail: 'train', trails: 'route', maritime: 'anchor', wildfires: 'flame', natparks: 'tree',
  borders: 'visa', political: 'map', timezones: 'clock',
  camping: 'tent', holidays: 'flag', viewpoints: 'camera', climbing: 'peak', hotsprings: 'steam', airports: 'plane',
  birdwatching: 'bird', surfing: 'wave', diving: 'mask', attractions: 'star', hospitals: 'cross', toilets: 'door',
  drinkwater: 'drop', wildlife: 'paw', gasstations: 'pump',
  'health-safety': 'health', lifestyle: 'person', 'local-info': 'info', environment: 'leaf',
  solo_p: 'backpack', couple: 'heart', family_p: 'users', nomad_p: 'laptop'
};
function naIcon(name, size) {
  var s = size || 16;
  return '<svg class="na-ic" width="' + s + '" height="' + s + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="#icon-' + (name || 'dot') + '"/></svg>';
}
// A medallion: the icon in a round, gold-ringed seal. cls picks the size (na-med-s, na-med-l).
function naMed(name, cls) {
  return '<span class="na-med' + (cls ? ' ' + cls : '') + '" aria-hidden="true">' + naIcon(name, 16) + '</span>';
}
function naMedFor(key, cls) { return naMed(NA_ICON_OF[key] || 'dot', cls); }
// DOM form for code that builds elements (the markup is a fixed string built from an icon name in NA_ICON_OF).
function naMedEl(name, cls) {
  var s = document.createElement('span');
  s.className = 'na-med' + (cls ? ' ' + cls : '');
  s.setAttribute('aria-hidden', 'true');
  var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'na-ic'); svg.setAttribute('width', '16'); svg.setAttribute('height', '16');
  svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false');
  var u = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  u.setAttribute('href', '#icon-' + (name || 'dot'));
  svg.appendChild(u); s.appendChild(svg);
  return s;
}
function _catLabel(id) {
  var t = _t('cat.' + id);
  return (t !== 'cat.' + id) ? t : id;
}

// Translate every static element carrying a data-i18n* attribute. A key with no text keeps what the page
// already shows: a visitor never sees a code name.
function na_applyI18n(root) {
  var r = root || document;
  function each(attr, write) {
    r.querySelectorAll('[' + attr + ']').forEach(function (el) {
      var key = el.getAttribute(attr), text = _t(key);
      if (text !== key) write(el, text);
    });
  }
  each('data-i18n', function (el, text) { el.textContent = text; });
  each('data-i18n-title', function (el, text) { el.setAttribute('title', text); });
  each('data-i18n-aria', function (el, text) { el.setAttribute('aria-label', text); });
  each('data-i18n-ph', function (el, text) { el.setAttribute('placeholder', text); });
}

function na_setLang(code) {
  if (code === 'en-GB') { _enSpelling = 'uk'; code = 'en'; }   // accept legacy codes / deep-links
  else if (code === 'en-US') { _enSpelling = 'us'; code = 'en'; }
  if (!_I18N[code]) code = 'en';      // unknown code → English
  _lang = code;
  if (code === 'en' && _LANG_META.en) _LANG_META.en.flag = (_enSpelling === 'uk') ? '🇬🇧' : '🇺🇸';
  try { NA_LS.setItem('na_lang', code); NA_LS.setItem('na_en_spelling', _enSpelling); } catch (_e) {}
  var meta = _LANG_META[code] || _LANG_META.en;
  try {
    document.documentElement.setAttribute('lang', code);
    document.documentElement.setAttribute('dir', meta.dir || 'ltr');
  } catch (_e) {}
  na_applyI18n();
  if (typeof naSugLanguage === 'function') naSugLanguage();   // suggestion lists are built, not marked up
  document.querySelectorAll('.na-lang-current-flag').forEach(function (el) { el.textContent = meta.flag; });
  document.querySelectorAll('.na-lang-current-name').forEach(function (el) { el.textContent = meta.name; });
  // The accessible name must start with the visible text (WCAG 2.5.3): language name first, then the word for "Language".
  document.querySelectorAll('.na-hint-flag-btn').forEach(function (el) { el.setAttribute('aria-label', meta.name + ', ' + _t('welcome.language')); });
  document.querySelectorAll('.na-lang-opt').forEach(function (b) { b.classList.toggle('active', b.dataset.lang === code); });
  if (typeof _rerenderActiveDossier === 'function') { try { _rerenderActiveDossier(); } catch (_e) {} }
}

// Reusable flag picker markup (used on the welcome card and in Preferences).
function na_buildLangPicker() {
  var html = '<div class="na-lang-picker" role="group" aria-label="' + _t('prefs.language') + '">';
  _LANG_KEYS.forEach(function (c) {
    var m = _LANG_META[c];
    html += '<button type="button" class="na-lang-opt' + (c === _lang ? ' active' : '') + '"' + (c === _lang ? ' aria-current="true"' : '') + ' data-lang="' + c + '" lang="' + c + '" title="' + m.name + '">' +
            '<span class="na-lang-flag" aria-hidden="true">' + m.flag + '</span>' +
            '<span class="na-lang-name">' + m.name + '</span></button>';
  });
  return html + '</div>';
}

function na_wireLangPicker(root) {
  (root || document).querySelectorAll('.na-lang-opt').forEach(function (b) {
    if (b._naLangWired) return; b._naLangWired = true;
    b.addEventListener('click', function (e) { e.stopPropagation(); na_setLang(b.dataset.lang); });
  });
}

function _cycleLang() {
  var idx = _LANG_KEYS.indexOf(_lang);
  na_setLang(_LANG_KEYS[(idx + 1) % _LANG_KEYS.length]);
}

// (Floating language FAB removed: language selection lives in Preferences and
// on the welcome card. na_buildLangPicker / na_wireLangPicker remain for those.)

// Distance helper
function _dist(km) {
  if (!km && km !== 0) return '';
  if (_distUnit === 'mi') return Math.round(km * 0.621371).toLocaleString() + ' mi';
  return Math.round(km).toLocaleString() + ' km';
}

function _toggleDistUnit() {
  _distUnit = _distUnit === 'km' ? 'mi' : 'km';
  NA_LS.setItem('na_dist', _distUnit);
  var btn = document.getElementById('btn-dist-unit');
  if (btn) btn.textContent = _distUnit === 'km' ? 'km' : 'mi';
  _buildRoutePanel && _buildRoutePanel();
  if (typeof _updateTripPlannerPanel === 'function') _updateTripPlannerPanel();
}

// HTML escape helper: applied to ALL user-supplied or external-data strings
// before they are interpolated into innerHTML. Prevents stored XSS from pin
// names, OSM tag values, and any other untrusted text.
function _esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Returns the URL only if it is a safe http(s) link, otherwise ''. Blocks
// javascript:/data:/etc. schemes on untrusted OSM `website` tags. Always pair
// with _esc() when interpolating into an href attribute (defends both the
// scheme-execution and the attribute-breakout vectors).
function _safeUrl(u) {
  const s = String(u == null ? '' : u).trim();
  return /^https?:\/\//i.test(s) ? s : '';
}

// Renders a "Website → Open" tooltip row as a real clickable link, or '' when the
// URL is missing/unsafe. The href is scheme-validated (_safeUrl) and attribute-
// escaped (_esc), so, unlike values passed through the escaping row() helper,
// this anchor is intentionally emitted as live HTML and stays clickable.
function _websiteRow(url) {
  const u = _safeUrl(url);
  if (!u) return '';
  return `<div class="ttr"><div class="tti"><div class="ttln">Website</div>` +
         `<div class="ttrat"><a href="${_esc(u)}" target="_blank" rel="noopener noreferrer" data-nas="color:var(--tx-info)">Open &#x2197;</a></div></div></div>`;
}

