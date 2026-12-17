'use strict';

// ─── Boot ─────────────────────────────────────────────────────────────────────
(async () => {
  try {

  // Verify Leaflet loaded: most common silent failure point
  if (typeof L === 'undefined') throw new Error('Leaflet did not load. Check network / ad-blocker.');

  loadState();        // restore month, layers, nationality from localStorage
  _loadTripPins();    // initialise _tripPins before initURLState may append URL pins
  _loadWishlist();    // restore wishlist (bucket list) from localStorage
  initURLState();     // URL hash overrides month + layer if present
  initMap();
  if (_pendingView) {
    // Defer to a macrotask so the restore lands AFTER Leaflet applies its constructor
    // center/zoom on first layout (a synchronous setView here is clobbered by it).
    const _pv = _pendingView; _pendingView = null;
    setTimeout(function() {
      if (map) { map.invalidateSize(); map.setView(_pv.center, _pv.zoom, { animate: false }); }
    }, 0);
  }
  buildMonthSelector();
  buildLayerButtons();
  syncCatButtons();       // highlight category buttons for any layers restored from localStorage
  buildTransportButtons();
  buildUnitButtons();     // distance / currency / language toggle buttons
  updateLegend();
  updateBadge();

  // Dismiss overlay as soon as the map container + controls are ready.
  // Tile basemap appears immediately; choropleth loads in the background below.
  dismissOverlay();

  await initChoropleth();
  // If the timezone choropleth was toggled before _geoData arrived, rebuild it now.
  if (_tzActive) toggleTimezoneLayer(true);
  initPoliticalLayers();
  initClimateZones();
  refresh();
  map.on('zoom', onZoom);
  initTransportClickHandlers();
  initPOILayers();
  // Admin-1 (provinces) is lazy-loaded on first zoom >= 5 to keep ~39 MB off the
  // initial load. This call only triggers the fetch if a restored/deep-linked
  // view already starts at province zoom; otherwise it is a no-op until zoom-in.
  onZoomAdmin1();
  initSearch();
  initNationalitySelector();
  initVisaPassportGroup();
  initLegendCollapsible();
  initBestPanelToggle();
  updateBestPanel();
  showOnboardingHint();
  if (typeof showReturnCard === 'function') showReturnCard();
  renderComparePanel();
  _naApplyPendingCountry();   // #country=XX[&panel=open] deep link, now that the map and tables exist
  updateZoomAnnotation();
  initTopbarToggle();
  initTripPlanner();

  } catch (err) {
    console.error('[Nomadic Almanac] Boot error:', err);
    showBootError(err.message || String(err));
  }
})();


// ═══════════════════════════════════════════════════════════════════════════
// UI MASTER BUILD v2: NAVIGATION & PANEL MODULE
// Self-contained. Initialised by navInit() called after the map is ready.
// All functions are prefixed na_ to avoid collisions with existing globals.
// ═══════════════════════════════════════════════════════════════════════════

// ── Toast notification system ─────────────────────────────────────────────
function na_toast(message, durationMs) {
  var dur = durationMs || 2500;
  var container = document.getElementById('na-toast-container');
  if (!container) return;

  // Remove any existing toast immediately
  var existing = container.querySelector('.na-toast');
  if (existing) existing.remove();

  var el = document.createElement('div');
  el.className = 'na-toast';
  el.setAttribute('role', 'status');
  el.textContent = message;
  container.appendChild(el);

  var timer = setTimeout(function() {
    el.classList.add('dismissing');
    setTimeout(function() { if (el.parentNode) el.parentNode.removeChild(el); }, 300);
  }, dur);

  el.addEventListener('click', function() {
    clearTimeout(timer);
    el.classList.add('dismissing');
    setTimeout(function() { if (el.parentNode) el.parentNode.removeChild(el); }, 300);
  });
}

// ── Theme system ──────────────────────────────────────────────────────────
// Day / Night identity. Three modes:
//   'light', day chart (forced),  'dark', night chart (forced),
//   'auto' : the almanac's sun-aware identity: follows the visitor's local
//             clock and flips the chart between day and night at dawn/dusk,
//             even while the app stays open.
var _naThemeMode = 'auto';   // user's chosen mode: 'light' | 'dark' | 'auto'
var _naEffective = 'dark';   // theme currently applied to the document
var _naAutoTimer = null;
var _naThemeFocusBound = false;

// Resolve 'auto' to a concrete theme from the local hour. Day = 06:00–17:59.
// No geolocation needed: the device clock is already local to the traveller.
function _naResolveAuto() {
  var h = new Date().getHours();
  return (h >= 6 && h < 18) ? 'light' : 'dark';
}

// Reflect the current mode + effective state on the document and the header
// button (title/aria announce the next action; data-* hooks let CSS respond).
function _naUpdateThemeBtn() {
  document.documentElement.setAttribute('data-daynight', _naEffective);
  document.documentElement.setAttribute('data-thememode', _naThemeMode);
  var btn = document.getElementById('na-theme-btn');
  if (!btn) return;
  var label = _naThemeMode === 'auto'
    ? 'Theme: Auto: follows your local sun (now ' + (_naEffective === 'light' ? 'day' : 'night') + '). Click for Day.'
    : _naThemeMode === 'light'
      ? 'Theme: Day chart. Click for Night.'
      : 'Theme: Night chart. Click for Auto.';
  btn.setAttribute('title', label);
  btn.setAttribute('aria-label', label);
  // Emoji glyph reflects the current mode: ☀️ day, 🌙 night, 🌗 sun-aware auto.
  var emoji = _naThemeMode === 'light' ? '☀️' : _naThemeMode === 'dark' ? '🌙' : '🌗';
  btn.innerHTML = '<span aria-hidden="true" data-nas="font-size:18px;line-height:1">' + emoji + '</span>';
}

// Apply only the effective theme to the document (shared by setMode + auto-tick).
function _naApplyEffective(effective) {
  _naEffective = effective;
  // removeAttribute for dark (default) keeps [data-theme="light"] clean and
  // leaves the HTML element free of a spurious empty attribute.
  if (effective === 'light') document.documentElement.setAttribute('data-theme', 'light');
  else document.documentElement.removeAttribute('data-theme');
  _naSyncBasemapToTheme();
}

// Night identity shows the planet from space at night (NASA Black Marble city
// lights); day shows satellite imagery, with the city markers riding on top in
// both. Only ever swaps those two default views, and never once the traveller
// has pinned a basemap explicitly (Street / Terrain / Satellite are respected).
function _naSyncBasemapToTheme() {
  if (_naBootstrapping) return;   // first load opens on satellite even under the dark default
  if (_basemapUserPinned) return;
  if (typeof na_setBasemap !== 'function' || !map || !window._BASEMAP_CONFIGS) return;
  if (_naEffective === 'dark') {
    if (_mapStyle === 'satellite' || _mapStyle === 'dark') na_setBasemap('nightlights');
  } else {
    if (_mapStyle === 'nightlights') na_setBasemap('satellite');
  }
}

function na_applyTheme(mode) {
  if (mode !== 'light' && mode !== 'dark' && mode !== 'auto') mode = 'auto';
  _naThemeMode = mode;
  _naApplyEffective(mode === 'auto' ? _naResolveAuto() : mode);
  try { NA_LS.setItem('na_theme', mode); } catch(e) {}
  _naUpdateThemeBtn();
  _naStartAutoWatch();
}

// While in auto mode, re-resolve every 10 minutes so the chart flips at
// dawn/dusk without a reload. Inert (and cleared) in the forced modes.
function _naStartAutoWatch() {
  if (_naAutoTimer) { clearInterval(_naAutoTimer); _naAutoTimer = null; }
  if (_naThemeMode !== 'auto') return;
  _naAutoTimer = setInterval(_naAutoReResolve, 600000);
}
function _naAutoReResolve() {
  if (_naThemeMode !== 'auto') return;
  var want = _naResolveAuto();
  if (want === _naEffective) return;
  _naApplyEffective(want);
  _naUpdateThemeBtn();
}

function na_initTheme() {
  var stored = null;
  try { stored = NA_LS.getItem('na_theme'); } catch(e) {}
  // New visitors open in DARK menus (the satellite map still loads first via the
  // _naBootstrapping guard, so only the chrome is dark). Returning users keep
  // whatever they last chose (light / dark / auto).
  na_applyTheme(stored === 'light' || stored === 'dark' || stored === 'auto' ? stored : 'dark');
  // Re-check when the tab regains focus (e.g., left open past dusk).
  if (!_naThemeFocusBound) {
    _naThemeFocusBound = true;
    document.addEventListener('visibilitychange', function () { if (!document.hidden) _naAutoReResolve(); });
    window.addEventListener('focus', _naAutoReResolve);
  }
}

// Header button + 'T' shortcut cycle the modes: Auto → Day → Night → Auto.
function na_toggleTheme() {
  var next = _naThemeMode === 'auto' ? 'light' : _naThemeMode === 'light' ? 'dark' : 'auto';
  na_applyTheme(next);
  var msg = next === 'auto'
    ? 'Auto: chart follows your local sun (now ' + (_naEffective === 'light' ? 'day' : 'night') + ').'
    : next === 'light' ? 'Day chart.' : 'Night chart.';
  na_toast(msg);
}

// ── Sidebar accordion ─────────────────────────────────────────────────────
function na_initAccordion() {
  var triggers = document.querySelectorAll('.na-accordion-trigger');
  triggers.forEach(function(trigger) {
    trigger.addEventListener('click', function() {
      var id = trigger.getAttribute('aria-controls');
      if (!id) return;
      var body = document.getElementById(id);
      if (!body) return;
      var isOpen = trigger.getAttribute('aria-expanded') === 'true';
      trigger.setAttribute('aria-expanded', isOpen ? 'false' : 'true');
      body.setAttribute('aria-hidden', isOpen ? 'true' : 'false');
      body.classList.toggle('open', !isOpen);
      // Persist in sessionStorage
      try { NA_SS.setItem('na_accordion_' + id, isOpen ? '0' : '1'); } catch(e) {}
    });

    // Restore state: layers accordion defaults to open; others default to closed
    var id = trigger.getAttribute('aria-controls');
    var saved = null;
    try { saved = NA_SS.getItem('na_accordion_' + id); } catch(e) {}
    var defaultOpen = (id === 'na-layers-list'); // layers always start open unless user closed it
    var shouldOpen = (saved === '1') || (saved === null && defaultOpen);
    if (shouldOpen) {
      trigger.setAttribute('aria-expanded', 'true');
      var body = document.getElementById(id);
      if (body) { body.setAttribute('aria-hidden', 'false'); body.classList.add('open'); }
    } else if (saved === '0' && defaultOpen) {
      // User explicitly closed the layers accordion: respect that
      trigger.setAttribute('aria-expanded', 'false');
      var body = document.getElementById(id);
      if (body) { body.setAttribute('aria-hidden', 'true'); body.classList.remove('open'); }
    }
  });
}

// ── Layer navigation items (sidebar + bottom sheet) ───────────────────────
// Generate the sidebar accordion AND the mobile layers sheet from the full LAYERS
// set so every intelligence layer is reachable on every breakpoint (previously
// both surfaces hard-coded only 8 of 31, and the topbar pills are hidden on desktop).
// Ordered: primary keys, then category groups, then any remaining layers (incl. the
// elevation tile overlay). Items route through toggleLayer() via na_initLayerItems().
function na_populateLayerSurfaces() {
  if (typeof LAYERS === 'undefined') return;
  var seen = {}, ordered = [];
  function add(k) { if (k && LAYERS[k] && !seen[k]) { seen[k] = 1; ordered.push(k); } }
  (typeof PRIMARY_LAYER_KEYS !== 'undefined' ? PRIMARY_LAYER_KEYS : []).forEach(add);
  (typeof CAT_GROUPS !== 'undefined' ? CAT_GROUPS : []).forEach(function (g) { (g.keys || []).forEach(add); });
  Object.keys(LAYERS).forEach(add);

  function buildItem(k, cls, labelCls) {
    var L = LAYERS[k];
    var b = document.createElement('button');
    b.className = cls;
    b.setAttribute('data-layer', k);
    b.setAttribute('aria-label', _layerName(k));
    b.setAttribute('data-i18n-aria', 'layer.' + k);
    var em = document.createElement('span');
    em.className = 'na-layer-emoji';
    em.setAttribute('aria-hidden', 'true');
    em.textContent = L.emoji || '•';
    var nm = document.createElement('span');
    if (labelCls) nm.className = labelCls;
    nm.setAttribute('data-i18n', 'layer.' + k);
    nm.textContent = _layerName(k);
    b.appendChild(em);
    b.appendChild(nm);
    return b;
  }

  var grid = document.getElementById('na-sheet-grid');
  if (grid) { grid.textContent = ''; ordered.forEach(function (k) { grid.appendChild(buildItem(k, 'na-sheet-item', null)); }); }

  var list = document.getElementById('na-layers-list');
  if (list) { list.textContent = ''; ordered.forEach(function (k) { list.appendChild(buildItem(k, 'na-nav-item na-layer-item', 'na-nav-item-label')); }); }
  na_buildPersonaRow();
}

// "Who's travelling?" persona presets: one tap activates a curated layer basket,
// giving the clean-open map an on-ramp. Only keys present in LAYERS are applied.
var NA_PERSONAS = [
  { id: 'solo',   label: 'Solo',   emoji: '🎒', layers: ['safety', 'cost', 'solo', 'nightlife', 'english'] },
  { id: 'couple', label: 'Couple', emoji: '💞', layers: ['weather', 'safety', 'beaches', 'cost', 'nightlife'] },
  { id: 'family', label: 'Family', emoji: '👪', layers: ['family', 'safety', 'healthcare', 'malaria', 'weather'] },
  { id: 'nomad',  label: 'Nomad',  emoji: '💻', layers: ['cost', 'internet', 'safety', 'visa', 'english'] },
];
function na_applyPersona(id) {
  var p = NA_PERSONAS.find(function (x) { return x.id === id; });
  if (!p || typeof activeLayers === 'undefined' || typeof LAYERS === 'undefined') return;
  activeLayers.clear();
  var on = [];
  p.layers.forEach(function (k) { if (LAYERS[k]) { activeLayers.add(k); on.push(k); } });
  if (typeof refresh === 'function') refresh();
  if (typeof updateURLState === 'function') updateURLState();
  if (typeof saveState === 'function') saveState();
  if (typeof na_closeLayersSheet === 'function') na_closeLayersSheet();
  if (typeof na_toast === 'function') na_toast(p.emoji + ' ' + p.label + ' view: ' + on.length + ' layers on', 2600);
}
function na_buildPersonaRow() {
  var panel = document.getElementById('na-sheet-panel');
  var grid = document.getElementById('na-sheet-grid');
  if (!panel || !grid || document.getElementById('na-persona-row')) return;
  var row = document.createElement('div');
  row.id = 'na-persona-row';
  var lbl = document.createElement('div');
  lbl.className = 'na-persona-label';
  lbl.textContent = "Who's travelling?";
  row.appendChild(lbl);
  var btns = document.createElement('div');
  btns.className = 'na-persona-btns';
  NA_PERSONAS.forEach(function (p) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'na-persona-btn';
    b.setAttribute('data-persona', p.id);
    b.setAttribute('aria-label', p.label + ' traveller preset');
    b.innerHTML = '<span class="na-persona-emoji" aria-hidden="true">' + p.emoji + '</span>' + p.label;
    b.addEventListener('click', function () { na_applyPersona(p.id); });
    btns.appendChild(b);
  });
  row.appendChild(btns);
  panel.insertBefore(row, grid);
}

function na_initLayerItems() {
  var items = document.querySelectorAll('.na-layer-item, .na-sheet-item');
  items.forEach(function(item) {
    var layerKey = item.getAttribute('data-layer');
    if (!layerKey) return;
    item.addEventListener('click', function() {
      // Delegate to existing toggleLayer() function in app.js
      if (typeof toggleLayer === 'function') {
        toggleLayer(layerKey);
      } else {
        // Fallback: click the existing layer button if it exists
        var lb = document.querySelector('.lb[data-key="' + layerKey + '"]');
        if (lb) lb.click();
      }
      na_updateLayerActiveStates();
      // Close bottom sheet if open
      na_closeLayersSheet();
    });
  });
}

// Keep sidebar / sheet layer item visual states in sync with activeLayers
function na_updateLayerActiveStates() {
  var items = document.querySelectorAll('.na-layer-item, .na-sheet-item');
  items.forEach(function(item) {
    var layerKey = item.getAttribute('data-layer');
    if (!layerKey) return;
    var on = (typeof activeLayers !== 'undefined') && _naLayerOn(layerKey);
    item.classList.toggle('active', on);
    item.classList.toggle('layer-active', on);
    item.setAttribute('aria-pressed', on ? 'true' : 'false');
  });

  // Keep the topbar layer pills + category buttons in sync too, so every layer
  // surface reflects activeLayers no matter how it changed (pill, sidebar, sheet,
  // persona preset, or URL restore), not just clicks routed through a pill.
  document.querySelectorAll('.lb[data-key]').forEach(function(b) {
    var on = (typeof activeLayers !== 'undefined') && activeLayers.has(b.dataset.key);
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
  if (typeof syncCatButtons === 'function') syncCatButtons();

  // Update active badge on bottom nav layers button
  var badge = document.getElementById('na-active-badge');
  if (badge) {
    var activeList = [];
    if (typeof activeLayers !== 'undefined') {
      activeLayers.forEach(function(k) { activeList.push(k.toUpperCase().slice(0,4)); });
      if (_naVisitors.active) activeList.push('VISI');
    }
    if (activeList.length > 0) {
      // One layer: show its abbreviation; multiple: show the count.
      badge.textContent = activeList.length === 1 ? activeList[0] : String(activeList.length);
      badge.hidden = false;
    } else {
      badge.hidden = true;
    }
  }
}

// ── Non-layer nav items ───────────────────────────────────────────────────
// Is the panel associated with a nav item currently open/visible?
function _navIsOpen(nav) {
  if (nav === 'bestmonth') { var l = document.getElementById('best-panel-list'); return !!(l && l.classList.contains('open')); }
  if (nav === 'planner' || nav === 'journey') { var p = document.getElementById('trip-panel'); return !!(p && p.classList.contains('open')); }
  if (nav === 'compare') { var c = document.getElementById('compare-panel'); return !!(c && c.classList.contains('open')); }
  if (nav === 'visa') { var a = document.activeElement; return !!(a && (a.id === 'passport-select' || (a.closest && a.closest('#na-sidebar-passport')))); }
  return false;
}
// Reflect a nav's open/closed state on every matching item (sidebar + bottom nav).
function _syncNavActive(nav) {
  var open = _navIsOpen(nav);
  document.querySelectorAll('[data-nav="' + nav + '"]').forEach(function (b) {
    b.classList.toggle('active', open);
    if (open) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
  });
}

function na_initNavItems() {
  var items = document.querySelectorAll('.na-nav-item:not(.na-layer-item), .na-bottom-item');
  var TOGGLE = ['bestmonth', 'visa', 'planner', 'journey', 'compare'];
  items.forEach(function (item) {
    var nav = item.getAttribute('data-nav');
    if (!nav) return;
    item.addEventListener('click', function () {
      // For toggle navs, a second click on an already-open panel minimises it.
      var wasOpen = (TOGGLE.indexOf(nav) >= 0) ? _navIsOpen(nav) : false;
      switch (nav) {
        case 'worldmap':
          if (typeof map !== 'undefined' && map) map.setView([20, 0], 2);
          break;
        case 'bestmonth':
          var bestToggle = document.getElementById('best-toggle');
          if (bestToggle) bestToggle.click();   // toggles list + arms/clears auto-minimise
          break;
        case 'visa':
          var ps = document.querySelector('#na-sidebar-passport select') || document.getElementById('passport-select');
          if (wasOpen) { if (ps) ps.blur(); }
          else if (ps) { ps.focus(); ps.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
          break;
        case 'planner':
        case 'journey':
          var panel = document.getElementById('trip-panel');
          if (panel) panel.classList.toggle('open', !wasOpen);
          break;
        case 'compare':
          if (wasOpen) closeComparePanel(); else openComparePanel();
          break;
        case 'layers':
          na_openLayersSheet();
          break;
        case 'more':
          na_openMoreSheet();
          break;
        case 'preferences':
          na_openPrefsSheet();
          break;
        default:
          break;
      }
      // Active state: toggle navs mirror their panel's open state across all
      // matching items; transient navs (worldmap/layers/preferences) just highlight.
      if (TOGGLE.indexOf(nav) >= 0) {
        _syncNavActive(nav);
      } else {
        document.querySelectorAll('.na-bottom-item, .na-nav-item:not(.na-layer-item)').forEach(function (b) {
          if (TOGGLE.indexOf(b.getAttribute('data-nav')) < 0) b.classList.remove('active');
        });
        item.classList.add('active');
      }
    });
  });
}

// ── Mobile layers bottom sheet ────────────────────────────────────────────
function na_openLayersSheet() {
  var sheet = document.getElementById('na-layers-sheet');
  var btn   = document.getElementById('na-layers-toggle');
  if (!sheet) return;
  sheet.hidden = false;
  if (btn) btn.setAttribute('aria-expanded', 'true');
  var hbtn = document.getElementById('na-layers-btn');
  if (hbtn) hbtn.setAttribute('aria-expanded', 'true');
  // Focus trap: first focusable element in sheet
  setTimeout(function() {
    var first = sheet.querySelector('button, [tabindex="0"]');
    if (first) first.focus();
  }, 50);
  document.body.style.overflow = 'hidden';
}

function na_closeLayersSheet() {
  var sheet = document.getElementById('na-layers-sheet');
  var btn   = document.getElementById('na-layers-toggle');
  if (!sheet) return;
  sheet.hidden = true;
  if (btn) { btn.setAttribute('aria-expanded', 'false'); btn.focus(); }
  var hbtn = document.getElementById('na-layers-btn');
  if (hbtn) hbtn.setAttribute('aria-expanded', 'false');
  document.body.style.overflow = '';
}

function na_initLayersSheet() {
  var sheet = document.getElementById('na-layers-sheet');
  if (!sheet) return;
  var overlay = document.getElementById('na-sheet-overlay');
  if (overlay) {
    overlay.addEventListener('click', na_closeLayersSheet);
  }
  // Swipe down to close
  var panel = document.getElementById('na-sheet-panel');
  if (panel) {
    var startY = 0;
    panel.addEventListener('touchstart', function(e) { startY = e.touches[0].clientY; }, {passive:true});
    panel.addEventListener('touchend', function(e) {
      if (e.changedTouches[0].clientY - startY > 60) na_closeLayersSheet();
    }, {passive:true});
  }
}

// ── Preferences Sheet ─────────────────────────────────────────────────────
// One place builds a basemap tile layer, so the first paint and every later switch agree on
// zoom limits and subdomains.
function na_newBasemapLayer(bc) {
  return L.tileLayer(bc.url, {
    attribution:   bc.attribution,
    maxZoom:       bc.maxZoom       || 19,
    maxNativeZoom: bc.maxNativeZoom || bc.maxZoom || 19,
    subdomains:    bc.subdomains    || 'abc',
    errorTileUrl:  '',
  });
}

// (Re)build the place-labels overlay for the active basemap. Styles that print their own
// names (Streets, Terrain) have no overlay, so _labelLayer is null for them.
function na_applyLabelLayer() {
  if (!map) return;
  if (_labelLayer && map.hasLayer(_labelLayer)) map.removeLayer(_labelLayer);
  _labelLayer = null;
  var cfg = (window._BASEMAP_CONFIGS || {})[_mapStyle];
  var lc  = cfg && cfg.labels;
  if (lc) {
    _labelLayer = L.tileLayer(lc.url, {
      maxZoom: 19, maxNativeZoom: lc.maxNativeZoom || 19,
      opacity: lc.opacity || 0.85, pane: 'labelPane', errorTileUrl: '',
    });
    if (_labelsOn) _labelLayer.addTo(map);
  }
}

// Every tile provider can rate-limit, change its terms or go down (CARTO just did), and a blank map
// with no explanation breaks the STATIC SITE RUNTIME DEPENDENCY RULE: external data must never fail
// silently. If a basemap has failed 6 tiles and NEVER delivered one, switch once to a different
// provider (satellite is Esri, so its fallback is Terrain; every other style falls back to
// satellite). A flaky connection that still lands some tiles never triggers it, offline is not a
// provider fault, and only ONE automatic switch is allowed per visit so two dead providers cannot
// ping-pong. The switch is not saved: people return to their own choice once the provider recovers.
var _basemapAutoFell = false;
function na_watchBasemap(layer, style) {
  var errs = 0, loaded = 0;
  layer.on('tileload', function () { loaded++; });
  layer.on('tileerror', function () {
    if (_mapStyle !== style || navigator.onLine === false || _basemapAutoFell || loaded > 0) return;
    if (++errs < 6) return;
    _basemapAutoFell = true;
    var next = (style === 'satellite') ? 'terrain' : 'satellite';
    if (typeof na_toast === 'function') na_toast('That map style is unavailable right now, so the map switched to ' + (next === 'terrain' ? 'Terrain' : 'Satellite') + '.', 4500);
    na_setBasemap(next, { transient: true });
  });
}

function na_setBasemap(style, opts) {
  var configs = window._BASEMAP_CONFIGS;
  if (!configs || !configs[style] || !map) return;
  var bc = configs[style];
  // Recreate the tile layer rather than setUrl(): subdomains, maxZoom and maxNativeZoom
  // differ per style, and setUrl() leaves those stale. Recreating guarantees correct tiles.
  if (_basemapLayer) map.removeLayer(_basemapLayer);
  _basemapLayer = na_newBasemapLayer(bc).addTo(map);
  na_watchBasemap(_basemapLayer, style);
  _mapStyle = style;
  if (!(opts && opts.transient)) NA_LS.setItem('na_mapstyle', style);
  na_applyLabelLayer();
  na_updateAttribution();
  na_syncPrefsUI();
}

// Compose the attribution from the active basemap + the labels overlay (when on)
// + the persistent geoBoundaries admin-2 credit, so switching basemaps never drops
// a required licence credit (Esri / OpenTopoMap / NASA GIBS / geoBoundaries each require it).
function na_updateAttribution() {
  if (!map || !map.attributionControl) return;
  var configs = window._BASEMAP_CONFIGS || {};
  var parts = [];
  if (configs[_mapStyle] && configs[_mapStyle].attribution) parts.push(configs[_mapStyle].attribution);
  var lbl = configs[_mapStyle] && configs[_mapStyle].labels;
  var baseCredit = (configs[_mapStyle] && configs[_mapStyle].attribution) || '';
  if (_labelsOn && _labelLayer && lbl && baseCredit.indexOf(lbl.holder) === -1) parts.push(lbl.credit);
  parts.push('Admin-2: <a href="https://www.geoboundaries.org">geoBoundaries</a> (CC-BY 4.0)');
  map.attributionControl.getContainer().innerHTML = parts.join(' &nbsp;|&nbsp; ');
}

// Toggle the place-labels overlay independently of the basemap.
function na_toggleLabels(on) {
  _labelsOn = (typeof on === 'boolean') ? on : !_labelsOn;
  if (_labelLayer && map) {
    if (_labelsOn) { if (!map.hasLayer(_labelLayer)) _labelLayer.addTo(map); }
    else if (map.hasLayer(_labelLayer)) map.removeLayer(_labelLayer);
  }
  NA_LS.setItem('na_labels', _labelsOn ? '1' : '0');
  na_updateAttribution();
  na_syncPrefsUI();
}

// Build the visible on-map basemap switcher (Street/Satellite/Terrain/Dark) plus
// a Labels toggle: the Google-Maps-style control the product calls for.
// Standalone preferences launcher: a single gear button at the bottom-right of
// the map, where the basemap options used to live. Clicking it opens the full
// Preferences panel (map view, labels, and units): the same panel reachable from
// the left sidebar's Preferences item. The old always-expanded basemap/labels
// switcher was folded into Preferences (Map Style + Place Labels rows).
function na_initPrefsLauncher() {
  // The floating gear was a third, redundant route to Preferences. Preferences
  // is now a single icon in the bottom menu (Settings). We no longer create the
  // gear; we only keep the attribution refresh that used to run here. If a stale
  // gear exists in the DOM (e.g. cached markup), remove it.
  var stale = document.getElementById('na-prefs-launcher');
  if (stale && stale.parentNode) stale.parentNode.removeChild(stale);
  na_updateAttribution();
}

function na_openPrefsSheet(where) {
  var sheet = document.getElementById('na-prefs-sheet');
  if (!sheet) return;
  sheet.hidden = false;
  na_syncPrefsUI();
  document.body.style.overflow = 'hidden';
  setTimeout(function() {
    // where === 'privacy' (the welcome card's Privacy link): land on the notice and its switch.
    var first = (where === 'privacy' && sheet.querySelector('#pref-optout .pref-opt')) || sheet.querySelector('.pref-opt');
    if (first) first.focus();
    if (where === 'privacy') {
      var row = document.getElementById('pref-privacy-row');
      if (row && row.scrollIntoView) row.scrollIntoView({ block: 'center' });
    }
  }, 50);
}

function na_closePrefsSheet() {
  var sheet = document.getElementById('na-prefs-sheet');
  if (!sheet) return;
  sheet.hidden = true;
  document.body.style.overflow = '';
}

// Refresh active states on all pref-opt buttons to match current values.
function na_syncPrefsUI() {
  var map_pref = {
    'pref-temp':       _tempUnit,
    'pref-dist':       _distUnit,
    'pref-basemap':    _mapStyle,
    'more-basemap':    _mapStyle,
    'pref-dateformat': _dateFormat,
    'pref-clock':      _clockFormat,
    'pref-labels':     (_labelsOn ? 'on' : 'off'),
    'pref-palette':    (window._naPalette === 'cvd' ? 'cvd' : 'classic'),
    'pref-theme':      (typeof _naThemeMode !== 'undefined' ? _naThemeMode : 'auto'),
    'pref-optout':     (_naOptedOut() ? 'on' : 'off'),
  };
  Object.keys(map_pref).forEach(function(id) {
    var grp = document.getElementById(id);
    if (!grp) return;
    var val = map_pref[id];
    grp.querySelectorAll('.pref-opt').forEach(function(btn) {
      var on = btn.dataset.val === val;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  });
  // A browser that already sends Do Not Track or Global Privacy Control is not counted whatever the
  // switch says; show that, so an "Off" switch is not read as "you are being counted".
  var sig = document.getElementById('pref-optout-signal');
  if (sig) sig.hidden = !_naDoNotTrack();
  // Streets and Terrain print their own place names, so the Place Labels control has nothing
  // to switch there. Say so instead of leaving a button that silently does nothing.
  var lblGrp = document.getElementById('pref-labels');
  if (lblGrp) {
    var cfg = (window._BASEMAP_CONFIGS || {})[_mapStyle];
    var baked = !!(cfg && !cfg.labels);
    lblGrp.querySelectorAll('.pref-opt').forEach(function(btn) {
      btn.disabled = baked;
      btn.title = baked ? 'This map style already shows place names' : '';
    });
  }
}

function na_initPrefsSheet() {
  var sheet = document.getElementById('na-prefs-sheet');
  if (!sheet) return;

  // Overlay click to close
  var overlay = document.getElementById('na-prefs-overlay');
  if (overlay) overlay.addEventListener('click', na_closePrefsSheet);

  // Swipe-down to close
  var panel = document.getElementById('na-prefs-panel');
  if (panel) {
    var startY = 0;
    panel.addEventListener('touchstart', function(e) { startY = e.touches[0].clientY; }, {passive:true});
    panel.addEventListener('touchend', function(e) {
      if (e.changedTouches[0].clientY - startY > 60) na_closePrefsSheet();
    }, {passive:true});
  }

  // Wire all pref-opt buttons
  sheet.querySelectorAll('.pref-opt').forEach(function(btn) {
    btn.addEventListener('click', function() {
      var grp = btn.closest('.pref-toggle-group');
      if (!grp) return;
      var id  = grp.id;
      var val = btn.dataset.val;

      if (id === 'pref-temp') {
        if (_tempUnit !== val) toggleTempUnit();
        // sync prefs panel btn to the in-page toggle (in case user flipped it there)
      } else if (id === 'pref-dist') {
        if (_distUnit !== val) {
          _distUnit = val;
          NA_LS.setItem('na_dist', _distUnit);
          var distBtn = document.getElementById('btn-dist-unit');
          if (distBtn) distBtn.textContent = _distUnit === 'km' ? 'km' : 'mi';
        }
      } else if (id === 'pref-basemap') {
        _basemapUserPinned = true;   // explicit pick: stop theme-driven basemap swaps
        na_setBasemap(val);
      } else if (id === 'pref-dateformat') {
        _dateFormat = val;
        NA_LS.setItem('na_datefmt', _dateFormat);
      } else if (id === 'pref-clock') {
        _clockFormat = val;
        NA_LS.setItem('na_clockfmt', _clockFormat);
      } else if (id === 'pref-labels') {
        na_toggleLabels(val === 'on');
      } else if (id === 'pref-palette') {
        na_setRatingPalette(val);
      } else if (id === 'pref-theme') {
        if (typeof na_applyTheme === 'function') na_applyTheme(val);
      } else if (id === 'pref-optout') {
        _naSetOptOut(val === 'on');   // takes effect from the next page load; no request is made now
      }
      na_syncPrefsUI();
    });
  });

  // Guided tour launcher (not a toggle-group: handled separately).
  var tourBtn = document.getElementById('na-prefs-tour');
  if (tourBtn) tourBtn.addEventListener('click', function () {
    na_closePrefsSheet();
    if (typeof startTour === 'function') setTimeout(startTour, 280);
  });

  var tutBtn = document.getElementById('na-prefs-tutorial');
  if (tutBtn) tutBtn.addEventListener('click', function () {
    na_closePrefsSheet();
    if (typeof na_openTutorial === 'function') setTimeout(na_openTutorial, 200);
  });
  var faqBtn = document.getElementById('na-prefs-faq');
  if (faqBtn) faqBtn.addEventListener('click', function () {
    na_closePrefsSheet();
    if (typeof na_openFaq === 'function') setTimeout(na_openFaq, 200);
  });

  // Build the language + currency pickers and the FX "as of" note.
  var langWrap = document.getElementById('pref-lang-picker');
  if (langWrap) { langWrap.innerHTML = na_buildLangPicker(); na_wireLangPicker(langWrap); }
  var currWrap = document.getElementById('pref-curr-picker');
  if (currWrap) { currWrap.innerHTML = na_buildCurrencyPicker(); na_wireCurrencyPicker(currWrap); }
  var currNote = document.getElementById('pref-curr-note');
  if (currNote) currNote.textContent = 'Rates as of ' + (typeof _RATES_AS_OF !== 'undefined' ? _RATES_AS_OF : '');

  na_syncPrefsUI();
}

// ── Mobile "More" sheet ────────────────────────────────────────────────────
// The bottom nav can only hold a few items, so passport, Best-This-Month,
// Compare and the basemap switch, which on desktop live in the sidebar/topbar,
// get a discoverable mobile home here.
function na_openMoreSheet() {
  var sheet = document.getElementById('na-more-sheet');
  if (!sheet) return;
  sheet.hidden = false;
  na_syncPrefsUI();   // also reflects the more-basemap group
  document.body.style.overflow = 'hidden';
  var nb = document.querySelector('#na-bottom-nav [data-nav="more"]');
  if (nb) nb.setAttribute('aria-expanded', 'true');
  setTimeout(function () {
    var sel = document.querySelector('#na-more-passport select');
    if (sel) sel.focus();
  }, 50);
}

function na_closeMoreSheet() {
  var sheet = document.getElementById('na-more-sheet');
  if (!sheet) return;
  sheet.hidden = true;
  document.body.style.overflow = '';
  var nb = document.querySelector('#na-bottom-nav [data-nav="more"]');
  if (nb) {
    nb.setAttribute('aria-expanded', 'false');
    // Return focus to the trigger so keyboard focus is not orphaned on the
    // now-hidden sheet (WCAG 2.4.3), matching the layers sheet.
    try { nb.focus(); } catch (_) {}
  }
}

function na_initMoreSheet() {
  var sheet = document.getElementById('na-more-sheet');
  if (!sheet) return;

  var overlay = document.getElementById('na-more-overlay');
  if (overlay) overlay.addEventListener('click', na_closeMoreSheet);

  // Swipe-down to close (mirror of the prefs sheet behaviour).
  var panel = document.getElementById('na-more-panel');
  if (panel) {
    var startY = 0;
    panel.addEventListener('touchstart', function (e) { startY = e.touches[0].clientY; }, { passive: true });
    panel.addEventListener('touchend', function (e) {
      if (e.changedTouches[0].clientY - startY > 60) na_closeMoreSheet();
    }, { passive: true });
  }

  // Escape closes the sheet.
  sheet.addEventListener('keydown', function (e) { if (e.key === 'Escape') na_closeMoreSheet(); });

  // Passport selector: built from the data (not cloneNode) so it works even if
  // the original selector has not populated yet. Drives the canonical
  // #passport-select so all the existing visa logic runs unchanged.
  var holder = document.getElementById('na-more-passport');
  var origSelect = document.getElementById('passport-select');
  if (holder && !document.getElementById('na-more-passport-select')) {
    var sel = document.createElement('select');
    sel.id = 'na-more-passport-select';
    sel.setAttribute('aria-label', 'Select your nationality for visa requirements');
    var ph = document.createElement('option');
    ph.value = ''; ph.textContent = '🌍 Nationality…';
    sel.appendChild(ph);
    if (typeof PASSPORT_NATIONALITIES !== 'undefined') {
      Object.keys(PASSPORT_NATIONALITIES).forEach(function (code) {
        var opt = document.createElement('option');
        opt.value = code; opt.textContent = PASSPORT_NATIONALITIES[code];
        sel.appendChild(opt);
      });
    }
    sel.value = (origSelect && origSelect.value) || (typeof selectedNationality !== 'undefined' && selectedNationality) || '';
    sel.addEventListener('change', function () {
      if (origSelect) { origSelect.value = sel.value; origSelect.dispatchEvent(new Event('change', { bubbles: true })); }
    });
    holder.appendChild(sel);
    // Keep in sync when nationality changes elsewhere.
    if (origSelect) origSelect.addEventListener('change', function () { sel.value = origSelect.value; });
  }

  // Best This Month → reveal the ranked list (open-only), then close the sheet.
  var bestBtn = document.getElementById('na-more-best');
  if (bestBtn) bestBtn.addEventListener('click', function () {
    na_closeMoreSheet();
    var t = document.getElementById('best-toggle');
    var l = document.getElementById('best-panel-list');
    if (t && l && !l.classList.contains('open')) t.click();   // click only when closed, so it opens
    if (typeof _syncNavActive === 'function') _syncNavActive('bestmonth');
  });

  // Compare Countries → open the compare panel.
  var cmpBtn = document.getElementById('na-more-compare');
  if (cmpBtn) cmpBtn.addEventListener('click', function () {
    na_closeMoreSheet();
    if (typeof openComparePanel === 'function') openComparePanel();
    if (typeof _syncNavActive === 'function') _syncNavActive('compare');
  });

  // Basemap switch: shares na_setBasemap with the Preferences sheet.
  var bmGroup = document.getElementById('more-basemap');
  if (bmGroup) bmGroup.querySelectorAll('.pref-opt').forEach(function (btn) {
    btn.addEventListener('click', function () {
      _basemapUserPinned = true;
      na_setBasemap(btn.dataset.val);
      na_syncPrefsUI();
    });
  });
}

// ── Global search overlay ─────────────────────────────────────────────────
// Fly to a country and open its dossier, mirroring a map click but reachable from
// the keyboard (search results). Moves focus into the dossier for accessibility.
// noFly: opened from a province/county tooltip while the traveller is already
// looking at the country: keep their view instead of yanking out to zoom 5.
function na_openCountryDossier(iso2, noFly) {
  if (!iso2 || typeof buildCountryTooltip !== 'function' || typeof toggleTooltip !== 'function') return;
  var center = (typeof COUNTRY_CENTERS !== 'undefined' && COUNTRY_CENTERS[iso2]) || null;
  if (!noFly && center && map) map.flyTo(center, 5, { duration: 1.0 });
  var html = buildCountryTooltip(iso2);
  if (!html) return;
  // No click coordinates from search: anchor the dossier over the map.
  toggleTooltip('country:' + iso2, html, Math.round(window.innerWidth * 0.5), Math.round(window.innerHeight * 0.4));
  if (center && typeof _injectWeatherRow === 'function') { try { _injectWeatherRow(iso2, center[0], center[1]); } catch (e) {} }
  var ic = document.getElementById('intel-' + iso2);
  if (ic && typeof _renderCountryIntel === 'function') {
    _renderCountryIntel(iso2, (typeof countryNames !== 'undefined' && countryNames[iso2]) || iso2, ic);
  }
  var tt = document.getElementById('tt');
  if (tt) { tt.setAttribute('tabindex', '-1'); setTimeout(function () { try { tt.focus(); } catch (e) {} }, 80); }
}

// Fly to a rated province/state found via search. Zoom 6 puts the admin-1
// (and, where available, county) layers on screen: the zoom change triggers
// their lazy loads, so the traveller lands on the painted province and can
// click it for details or jump on to the full country guide.
function na_openProvince(prov) {
  if (!prov || !map) return;
  map.flyTo(prov.center, 6, { duration: 1.2 });
}

// Fly to a city and open its tooltip. Used by the global search so the tour's
// promise of "jump to any country, city, or layer" is actually fulfilled.
function na_openCity(city) {
  if (!city || typeof buildCityTooltip !== 'function' || typeof toggleTooltip !== 'function') return;
  if (map) map.flyTo([city.lat, city.lng], Math.max(map.getZoom(), 6), { duration: 1.0 });
  var html = buildCityTooltip(city);
  if (!html) return;
  // No click coordinates from search: anchor the tooltip over the map.
  toggleTooltip('city:' + city.name + ':' + city.lat, html, Math.round(window.innerWidth * 0.5), Math.round(window.innerHeight * 0.4));
  var tt = document.getElementById('tt');
  if (tt) { tt.setAttribute('tabindex', '-1'); setTimeout(function () { try { tt.focus(); } catch (e) {} }, 80); }
}

function na_openSearch() {
  var overlay = document.getElementById('na-search-overlay');
  var input   = document.getElementById('na-search-input');
  if (!overlay) return;
  overlay.hidden = false;
  if (input) input.focus();
  document.body.style.overflow = 'hidden';
}

function na_closeSearch() {
  var overlay = document.getElementById('na-search-overlay');
  if (!overlay) return;
  overlay.hidden = true;
  document.body.style.overflow = '';
}

function na_initSearch() {
  var backdrop = document.getElementById('na-search-backdrop');
  var input    = document.getElementById('na-search-input');
  var results  = document.getElementById('na-search-results');

  if (backdrop) backdrop.addEventListener('click', na_closeSearch);

  if (input && results) {
    // Accessible combobox + listbox: keyboard users can arrow through results and
    // press Enter to open a country dossier or toggle a layer (WCAG 2.1.1 / 4.1.2).
    results.setAttribute('role', 'listbox');
    results.setAttribute('aria-label', 'Search results');
    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-autocomplete', 'list');
    input.setAttribute('aria-expanded', 'false');
    input.setAttribute('aria-controls', results.id || 'na-search-results');

    var _srActive = -1;
    function _srOptions() { return Array.prototype.slice.call(results.querySelectorAll('.na-search-result')); }
    function _srHighlight(idx) {
      var opts = _srOptions();
      if (!opts.length) { _srActive = -1; input.removeAttribute('aria-activedescendant'); return; }
      idx = Math.max(0, Math.min(idx, opts.length - 1));
      _srActive = idx;
      opts.forEach(function (o, i) {
        var on = i === idx;
        o.classList.toggle('active', on);
        o.setAttribute('aria-selected', on ? 'true' : 'false');
        if (on) { input.setAttribute('aria-activedescendant', o.id); o.scrollIntoView({ block: 'nearest' }); }
      });
    }
    function _srActivate(m) {
      na_closeSearch();
      if (m.type === 'layer') {
        if (typeof toggleLayer === 'function') toggleLayer(m.key);
        na_updateLayerActiveStates();
      } else if (m.type === 'country') {
        na_openCountryDossier(m.key);   // fly to + open dossier (keyboard-reachable)
      } else if (m.type === 'city') {
        na_openCity(m.city);            // fly to + open the city tooltip
      } else if (m.type === 'province') {
        na_openProvince(m.prov);        // fly to the rated province/state
      }
    }

    input.addEventListener('input', function() {
      var q = input.value.trim().toLowerCase();
      _srActive = -1; input.removeAttribute('aria-activedescendant');
      if (q.length < 2) { results.innerHTML = ''; input.setAttribute('aria-expanded', 'false'); return; }

      var matches = [];
      // Search country names from existing countryNames object
      if (typeof countryNames === 'object') {
        Object.keys(countryNames).forEach(function(iso2) {
          var name = countryNames[iso2] || '';
          if (name.toLowerCase().indexOf(q) !== -1) {
            matches.push({ type: 'country', label: name, key: iso2 });
          }
        });
      }
      // Search layer names from existing LAYERS object
      if (typeof LAYERS === 'object') {
        Object.keys(LAYERS).forEach(function(k) {
          var lbl = (LAYERS[k].label || k).toLowerCase();
          if (lbl.indexOf(q) !== -1) {
            matches.push({ type: 'layer', label: LAYERS[k].label || k, key: k });
          }
        });
      }
      // Search rated provinces/states (Bali, Tuscany, Palawan…) via the static
      // ADMIN1_SEARCH index, so search needs neither the lazy admin-1 geojson
      // nor a zoomed-in map.
      if (typeof ADMIN1_SEARCH !== 'undefined') {
        var _provHits = 0;
        for (var pk in ADMIN1_SEARCH) {
          if (_provHits >= 8) break;
          var pv = ADMIN1_SEARCH[pk];
          if (pv.n.toLowerCase().indexOf(q) !== -1 ||
              (pv.a && pv.a.toLowerCase().indexOf(q) !== -1)) {
            var _pcn = (typeof countryNames === 'object' && countryNames[pk.slice(0, 2)]) || pk.slice(0, 2);
            matches.push({ type: 'province', label: pv.n + ', ' + _pcn, prov: { code: pk, name: pv.n, center: pv.c } });
            _provHits++;
          }
        }
      }
      // Search cities (notable places): fulfils the tour's "jump to any city".
      // Cap before render to keep the list responsive on the full CITIES array.
      if (!_naCitiesDone) { _naSearchStale = true; _naEnsureCities(); }   // re-run when the table lands
      if (typeof CITIES !== 'undefined' && Array.isArray(CITIES)) {
        var _cityHits = 0;
        for (var ci = 0; ci < CITIES.length && _cityHits < 12; ci++) {
          var cc = CITIES[ci];
          if (!cc || !cc.name) continue;
          if (cc.name.toLowerCase().indexOf(q) !== -1) {
            var _cn = (typeof countryNames === 'object' && cc.country && countryNames[cc.country]) || cc.country || '';
            matches.push({ type: 'city', label: cc.name + (_cn ? ', ' + _cn : ''), city: cc });
            _cityHits++;
          }
        }
      }

      // Render top 8 matches: use DOM creation, never innerHTML, for any
      // string that might derive from data sources (defense in depth).
      results.innerHTML = '';
      matches.slice(0, 8).forEach(function(m, i) {
        var el = document.createElement('div');
        el.className = 'na-search-result';
        el.id = 'na-sr-opt-' + i;
        el.setAttribute('role', 'option');
        el.setAttribute('aria-selected', 'false');
        el._match = m;
        var typeSpan = document.createElement('span');
        typeSpan.className = 'na-search-result-type';
        typeSpan.textContent = m.type;
        var labelSpan = document.createElement('span');
        labelSpan.textContent = m.label;
        el.appendChild(typeSpan);
        el.appendChild(labelSpan);
        el.addEventListener('click', function() { _srActivate(m); });
        el.addEventListener('mousemove', function() { _srHighlight(i); });
        results.appendChild(el);
      });
      input.setAttribute('aria-expanded', matches.length ? 'true' : 'false');
      if (matches.length === 0) {
        results.innerHTML = '<div class="terra-incognita">Terra Incognita</div>';
        input.setAttribute('aria-expanded', 'false');
      }
    });

    input.addEventListener('keydown', function(e) {
      var opts = _srOptions();
      if (e.key === 'ArrowDown')      { if (opts.length) { e.preventDefault(); _srHighlight(_srActive < 0 ? 0 : _srActive + 1); } }
      else if (e.key === 'ArrowUp')   { if (opts.length) { e.preventDefault(); _srHighlight(_srActive < 0 ? 0 : _srActive - 1); } }
      else if (e.key === 'Home')      { if (opts.length) { e.preventDefault(); _srHighlight(0); } }
      else if (e.key === 'End')       { if (opts.length) { e.preventDefault(); _srHighlight(opts.length - 1); } }
      else if (e.key === 'Enter')     {
        var pick = (_srActive >= 0 && opts[_srActive]) ? opts[_srActive] : opts[0];
        if (pick && pick._match) { e.preventDefault(); _srActivate(pick._match); }
      }
    });
  }

  // Header search button
  var btn = document.getElementById('na-search-btn');
  if (btn) btn.addEventListener('click', na_openSearch);

  // Surface the criteria-finder + Surprise Me on mobile: the inline #search-wrap
  // (which hosts those buttons) is hidden < 540px, so add the triggers into the
  // full-screen search overlay, which is the mobile discovery surface.
  var sPanel = document.getElementById('na-search-panel');
  var sResults = document.getElementById('na-search-results');
  if (sPanel && sResults && !document.getElementById('na-search-quick')) {
    var qa = document.createElement('div');
    qa.id = 'na-search-quick';
    var b1 = document.createElement('button');
    b1.type = 'button'; b1.className = 'na-search-quick-btn';
    b1.textContent = '🎯 Best countries for…';
    b1.addEventListener('click', function () { na_closeSearch(); if (typeof _toggleBestForXPanel === 'function') _toggleBestForXPanel(); });
    var b2 = document.createElement('button');
    b2.type = 'button'; b2.className = 'na-search-quick-btn';
    b2.textContent = '🎲 Surprise me';
    b2.addEventListener('click', function () { na_closeSearch(); if (typeof _surpriseMe === 'function') _surpriseMe(); });
    qa.appendChild(b1); qa.appendChild(b2);
    sPanel.insertBefore(qa, sResults);
  }
}

// ── Keyboard navigation ───────────────────────────────────────────────────
// Trap Tab focus within whichever aria-modal sheet is open (search / layers / prefs)
// so keyboard users cannot tab out into the page behind the modal (WCAG 2.4.3).
function na_initFocusTraps() {
  function openModalPanel() {
    var s = document.getElementById('na-search-overlay');
    if (s && !s.hidden) return document.getElementById('na-search-panel') || s;
    var l = document.getElementById('na-layers-sheet');
    if (l && !l.hidden) return document.getElementById('na-sheet-panel') || l;
    var p = document.getElementById('na-prefs-sheet');
    if (p && !p.hidden) return document.getElementById('na-prefs-panel') || p;
    var m = document.getElementById('na-more-sheet');
    if (m && !m.hidden) return document.getElementById('na-more-panel') || m;
    return null;
  }
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Tab') return;
    var modal = openModalPanel();
    if (!modal) return;
    var sel = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    var f = [].filter.call(modal.querySelectorAll(sel), function (el) { return el.offsetParent !== null; });
    if (!f.length) return;
    var first = f[0], last = f[f.length - 1];
    if (!modal.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
    else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
}

function na_initKeyboard() {
  document.addEventListener('keydown', function(e) {
    // Cmd/Ctrl+K: command palette (search), from anywhere including inputs.
    if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K')) {
      e.preventDefault();
      na_openSearch();
      return;
    }
    // '/' opens search from anywhere
    if (e.key === '/' && !e.ctrlKey && !e.metaKey) {
      var active = document.activeElement;
      var tag = active ? active.tagName : '';
      if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
        e.preventDefault();
        na_openSearch();
        return;
      }
    }
    // 'T' toggles theme
    if (e.key === 'T' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      var active = document.activeElement;
      var tag = active ? active.tagName : '';
      if (tag !== 'INPUT' && tag !== 'TEXTAREA') {
        na_toggleTheme();
      }
    }
    // Escape closes any open overlay (search → sheet → compare → tooltip)
    if (e.key === 'Escape') {
      var searchOverlay = document.getElementById('na-search-overlay');
      if (searchOverlay && !searchOverlay.hidden) { na_closeSearch(); return; }
      var sheet = document.getElementById('na-layers-sheet');
      if (sheet && !sheet.hidden) { na_closeLayersSheet(); return; }
      var prefsSheet = document.getElementById('na-prefs-sheet');
      if (prefsSheet && !prefsSheet.hidden) { na_closePrefsSheet(); return; }
      var moreSheet = document.getElementById('na-more-sheet');
      if (moreSheet && !moreSheet.hidden) { na_closeMoreSheet(); return; }
      var compare = document.getElementById('compare-panel');
      if (compare && compare.classList.contains('open')) {
        compare.classList.remove('open');
        compare.style.display = 'none';
        return;
      }
    }
    // Digit keys 1-8: quick-activate intelligence layers in order
    var layerOrder = ['safety','cost','weather','health','tipping','english','elevation','nomad'];
    var digit = parseInt(e.key, 10);
    if (!isNaN(digit) && digit >= 1 && digit <= 8 && !e.ctrlKey && !e.metaKey) {
      var active = document.activeElement;
      var tag = active ? active.tagName : '';
      if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
        var lk = layerOrder[digit - 1];
        if (lk && typeof toggleLayer === 'function') {
          toggleLayer(lk);
          na_updateLayerActiveStates();
          na_toast('Layer: ' + lk.charAt(0).toUpperCase() + lk.slice(1));
        }
      }
    }
  });

  // Sidebar keyboard: arrow up/down navigates between nav items
  var sidebar = document.getElementById('na-sidebar');
  if (sidebar) {
    sidebar.addEventListener('keydown', function(e) {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      var items = Array.from(sidebar.querySelectorAll('.na-nav-item:not([disabled])'));
      var idx = items.indexOf(document.activeElement);
      if (idx === -1) return;
      e.preventDefault();
      var next = e.key === 'ArrowDown' ? Math.min(idx + 1, items.length - 1) : Math.max(idx - 1, 0);
      items[next].focus();
    });
  }
}

// ── Header action buttons ─────────────────────────────────────────────────
function na_initHeaderActions() {
  var themeBtn = document.getElementById('na-theme-btn');
  if (themeBtn) themeBtn.addEventListener('click', na_toggleTheme);

  var layersBtn = document.getElementById('na-layers-btn');
  if (layersBtn) layersBtn.addEventListener('click', function () {
    if (typeof na_openLayersSheet === 'function') na_openLayersSheet();
  });

  var shareBtn = document.getElementById('na-share-btn');
  if (shareBtn) {
    shareBtn.addEventListener('click', function() {
      if (typeof updateURLState === 'function') updateURLState();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(window.location.href)
          .then(function() { na_toast('Copied to chart.'); })
          .catch(function() { na_toast('Copy failed: try manually.'); });
      } else {
        na_toast('Share: ' + window.location.href);
      }
    });
  }
}

// ── Sidebar sidebar-passport mirror (desktop) ─────────────────────────────
function na_initSidebarMirrors() {
  // Mirror passport selector into sidebar. Build the options straight from the data
  // (NOT cloneNode of #passport-select) so it never depends on whether
  // initNationalitySelector() has already populated the original: that timing gap
  // previously left the sidebar selector with only its placeholder, so choosing a
  // nationality there did nothing.
  var sidebarPassport = document.getElementById('na-sidebar-passport');
  var origSelect = document.getElementById('passport-select');
  if (sidebarPassport && origSelect && !document.getElementById('na-sidebar-passport-select')) {
    var cloneSelect = document.createElement('select');
    cloneSelect.id = 'na-sidebar-passport-select';
    cloneSelect.className = origSelect.className;
    cloneSelect.setAttribute('aria-label', 'Select your nationality for visa requirements');
    var ph = document.createElement('option');
    ph.value = ''; ph.textContent = '🌍 Nationality…';
    cloneSelect.appendChild(ph);
    if (typeof PASSPORT_NATIONALITIES !== 'undefined') {
      Object.keys(PASSPORT_NATIONALITIES).forEach(function(code) {
        var opt = document.createElement('option');
        opt.value = code; opt.textContent = PASSPORT_NATIONALITIES[code];
        cloneSelect.appendChild(opt);
      });
    }
    cloneSelect.value = origSelect.value || (typeof selectedNationality !== 'undefined' && selectedNationality) || '';
    cloneSelect.addEventListener('change', function() {
      origSelect.value = cloneSelect.value;
      origSelect.dispatchEvent(new Event('change', {bubbles:true}));
    });
    sidebarPassport.appendChild(cloneSelect);
    // Keep the sidebar selector in sync when the nationality changes elsewhere.
    origSelect.addEventListener('change', function() {
      cloneSelect.value = origSelect.value;
    });
  }
}

// ── Page Visibility API: pause/resume logo animations ─────────────────────
function na_initPageVisibility() {
  var animatedEls = null;

  function getAnimated() {
    if (!animatedEls) {
      animatedEls = document.querySelectorAll(
        '.naml-cring, .naml-needle, .naml-ship, .naml-sail, .naml-wv, .naml-drg, .naml-dtail, .naml-fire, .naml-fglow'
      );
    }
    return animatedEls;
  }

  document.addEventListener('visibilitychange', function() {
    var els = getAnimated();
    var state = document.hidden ? 'paused' : 'running';
    els.forEach(function(el) {
      el.style.animationPlayState = state;
    });
  });
}

// ── will-change cleanup (perf: remove after animations settle) ────────────
function na_cleanWillChange() {
  setTimeout(function() {
    var needle = document.querySelector('.naml-needle');
    if (needle) needle.style.willChange = 'auto';
  }, 3000);
}

// ── URL hash state extension for nav ─────────────────────────────────────
// Reads 'nav=' param from hash on load; writes it on state changes.
// Integrates with existing updateURLState() and initURLState().
function na_patchURLState() {
  // Extend existing updateURLState to also write nav state
  if (typeof updateURLState === 'function') {
    var _origUpdateURLState = updateURLState;
    window.updateURLState = function() {
      _origUpdateURLState.apply(this, arguments);
      // The existing function writes to window.location.hash; we just let it run.
    };
  }

  // Read nav param on load
  try {
    var hash = window.location.hash.replace(/^#/, '');
    var params = new URLSearchParams(hash);
    var navParam = params.get('nav');
    if (navParam === 'layers') {
      // Open the layers accordion if layers nav was active
      var acc = document.getElementById('na-layers-list');
      var trigger = document.querySelector('[aria-controls="na-layers-list"]');
      if (acc && trigger) {
        acc.classList.add('open');
        acc.setAttribute('aria-hidden', 'false');
        trigger.setAttribute('aria-expanded', 'true');
      }
    }
  } catch(e) {}
}

// ── Logo hover: re-trigger needle settle ─────────────────────────────────
function na_initLogoHover() {
  var needle = document.querySelector('.naml-needle');
  var logo   = document.getElementById('na-logo');
  if (!needle || !logo) return;

  logo.addEventListener('mouseenter', function() {
    // Remove the ongoing seek animation, reapply settle from a random offset
    needle.style.animation = 'none';
    // Force reflow
    void needle.offsetHeight;
    needle.style.animation = 'namlSettle 2.4s cubic-bezier(0.34,1.2,0.64,1) forwards, namlSeek 8s ease-in-out 2.4s infinite';
  });
}

// ── Leaflet map resize on sidebar expand/collapse ─────────────────────────
// At the laptop breakpoint (1024–1279px) the sidebar expands on hover,
// changing the width of #na-main and therefore the Leaflet map container.
// Leaflet must be told about the resize after the CSS transition completes
// or tiles along the newly-revealed edge will not render.
function na_initMapResize() {
  var sidebar = document.getElementById('na-sidebar');
  if (!sidebar) return;
  sidebar.addEventListener('transitionend', function(e) {
    if (e.propertyName !== 'width') return;
    if (window.naMap && typeof window.naMap.invalidateSize === 'function') {
      window.naMap.invalidateSize({ animate: false });
    }
  });
}

// ── Click-to-collapse sidebar (desktop) ───────────────────────────────────
// The sidebar logo doubles as a collapse toggle: click (or Enter/Space) shrinks
// the sidebar to an icon rail and the map + legend reclaim the space. State is
// persisted so returning desktop users keep their preferred layout.
function na_initSidebarCollapse() {
  var sidebar = document.getElementById('na-sidebar');
  var logo    = document.getElementById('na-sidebar-logo');
  if (!sidebar || !logo) return;

  function apply(collapsed, persist) {
    sidebar.classList.toggle('collapsed', collapsed);
    logo.setAttribute('aria-pressed', collapsed ? 'true' : 'false');
    logo.setAttribute('title', collapsed ? 'Expand sidebar' : 'Collapse sidebar');
    logo.setAttribute('aria-label', collapsed ? 'Nomadic Almanac: expand navigation sidebar' : 'Nomadic Almanac: collapse navigation sidebar');
    if (persist) { try { NA_LS.setItem('na_sidebar_collapsed', collapsed ? '1' : '0'); } catch (e) {} }
    // Tell Leaflet about the new map width once the width transition settles
    // (na_initMapResize also catches transitionend; this is a belt-and-braces).
    if (map) setTimeout(function () { try { map.invalidateSize({ animate: false }); } catch (e) {} }, 320);
  }

  logo.setAttribute('role', 'button');
  logo.setAttribute('tabindex', '0');
  logo.addEventListener('click', function () { apply(!sidebar.classList.contains('collapsed'), true); });
  logo.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); apply(!sidebar.classList.contains('collapsed'), true); }
  });

  // The persistent top-header brand also collapses/expands the left sidebar, so
  // the logo behaves consistently with the mobile-style top + bottom chrome.
  var headerLogo = document.getElementById('na-header-logo');
  if (headerLogo) {
    headerLogo.setAttribute('role', 'button');
    headerLogo.setAttribute('tabindex', '0');
    headerLogo.setAttribute('aria-label', 'Nomadic Almanac: collapse or expand the navigation sidebar');
    headerLogo.style.cursor = 'pointer';
    headerLogo.addEventListener('click', function () { apply(!sidebar.classList.contains('collapsed'), true); });
    headerLogo.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); apply(!sidebar.classList.contains('collapsed'), true); }
    });
  }

  var saved = null;
  try { saved = NA_LS.getItem('na_sidebar_collapsed'); } catch (e) {}
  apply(saved === '1', false);
}

// ── Master init ───────────────────────────────────────────────────────────
function navInit() {
  na_initTheme();
  na_populateLayerSurfaces();   // build all-layer sidebar + sheet before wiring clicks
  na_initAccordion();
  na_initLayerItems();
  na_initNavItems();
  na_initLayersSheet();
  na_initPrefsSheet();
  na_initMoreSheet();
  na_initSearch();
  na_initKeyboard();
  na_initFocusTraps();
  na_initHeaderActions();
  na_initSidebarMirrors();
  na_initPageVisibility();
  na_cleanWillChange();
  na_patchURLState();
  na_initLogoHover();
  na_initMapResize();
  na_initSidebarCollapse();
  na_initPrefsLauncher();
  // (Language FAB removed: language lives in Preferences and the welcome card.)

  // Apply the active language to all static chrome (and set <html lang/dir>).
  try { na_setLang(_lang); } catch (_e) {}

  // Layer-state UI is synced event-driven from refresh() (which runs on every
  // layer / month / passport change): no idle polling timer. Initial sync now.
  na_updateLayerActiveStates();

  // Boot is complete. Re-enable theme→basemap coupling so a later Day/Night
  // toggle can swap satellite ↔ night-lights. The first load stays on satellite.
  _naBootstrapping = false;
}

// Call navInit only after every deferred script has run. While deferred scripts run, readyState is already
// 'interactive', so a plain timer here fired before app-10-i18n.js arrived on a slow link and the menus showed
// code names such as "layer.weather". DOMContentLoaded fires after the last deferred script.
if (document.readyState === 'complete') setTimeout(navInit, 200);
else document.addEventListener('DOMContentLoaded', function() { setTimeout(navInit, 200); });
