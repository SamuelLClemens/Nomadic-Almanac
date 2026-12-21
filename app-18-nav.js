// No dead ends (NA-T2): open panels, the Back button, focus, and a search that forgives spelling.
//
// Loaded after app-17-data.js as part of the one shared-global program. Two parts:
//  1. Panels. naNavScan() keeps _navStack, the open panels, newest last. It is fed by a MutationObserver, so
//     every existing open and close function works as before. Escape and Back both call naNavCloseTop().
//     Each open panel has one history entry, so Back closes the newest panel instead of leaving the site.
//     The entry is taken away again when the panel is closed by hand. When a panel closes and the focus
//     would be lost, it goes back to the control that opened the panel.
//     The welcome card is left out on purpose: a first visitor must be able to go Back at once.
//  2. Search. naSearchMatches() and naSearchNear() read the country, layer, province and city tables. No DOM,
//     no storage: scripts/test_no_dead_ends.py runs them.

// ── 1. Panels ───────────────────────────────────────────────────────────────────────────────────────
function _navEl(id) { return document.getElementById(id); }
function _navShown(id) { var e = _navEl(id); return !!e && !e.hidden && getComputedStyle(e).display !== 'none'; }
function _navHasOpen(id) { var e = _navEl(id); return !!e && e.classList.contains('open'); }

var NA_PANELS = [
  { id: 'trip-panel',        open: _navHasOpen, close: function () { _navEl('trip-panel').classList.remove('open'); _syncNavActive('journey'); _syncNavActive('planner'); } },
  { id: 'compare-panel',     open: _navHasOpen, close: function () { closeComparePanel(); _syncNavActive('compare'); } },
  { id: 'tt',                open: _navShown,   close: function () { hideTooltip(); } },
  { id: 'best-for-x-panel',  open: _navShown,   close: function () { _navEl('best-for-x-panel').style.display = 'none'; } },
  { id: 'na-header-months',  open: _navHasOpen, close: function () { _navEl('na-header-months').classList.remove('open'); var b = _navEl('na-month-pill'); if (b) b.setAttribute('aria-expanded', 'false'); } },
  { id: 'na-more-sheet',     open: _navShown,   close: function () { na_closeMoreSheet(); } },
  { id: 'na-layers-sheet',   open: _navShown,   close: function () { na_closeLayersSheet(); } },
  { id: 'na-prefs-sheet',    open: _navShown,   close: function () { na_closePrefsSheet(); } },
  { id: 'na-search-overlay', open: _navShown,   close: function () { na_closeSearch(); } },
  { id: 'na-help-overlay',   open: _navShown,   close: function () { na_closeHelp(); } },
  { id: 'na-tour-overlay',   open: _navShown,   close: function () { endTour(); } },
];
var NA_FOCUSABLE = 'a[href], button, input, select, textarea, summary, [tabindex]';
var _navStack = [];        // ids of the open panels, newest last
var _navOpener = {};       // panel id -> the control that opened it
var _navTrail = [];        // the last controls used: { el, panel }
var _navObserver = null;
var _navDepth = 0;         // how many of our entries lie under this one; kept in history.state.na
var _navTaking = false;    // an entry is being taken away by naNavSync, not by the visitor
var _navSkip = null;       // address whose hashchange belongs to our own step back

function _navPanelOf(el) {
  for (var i = 0; i < NA_PANELS.length; i++) {
    var p = _navEl(NA_PANELS[i].id);
    if (p && p.contains(el)) return NA_PANELS[i].id;
  }
  return null;
}

function _navUsable(el) {
  if (!el || el === document.body || !el.isConnected || el.disabled) return false;
  var r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden';
}

// Remember each control that was focused or pressed (Safari does not focus a pressed button).
function _navNote(e) {
  var el = e.target && e.target.closest ? e.target.closest(NA_FOCUSABLE) : null;
  if (!el || el.closest('#onboarding-hint')) return;
  var last = _navTrail[_navTrail.length - 1];
  if (last && last.el === el) return;
  _navTrail.push({ el: el, panel: _navPanelOf(el) });
  if (_navTrail.length > 8) _navTrail.shift();
}

// The control that opened a panel. A control inside a panel that has closed since (a search result) hands
// over to the opener of that panel.
function _navFindOpener(id) {
  for (var i = _navTrail.length - 1; i >= 0; i--) {
    var t = _navTrail[i];
    if (t.panel === id) continue;
    if (t.panel && _navStack.indexOf(t.panel) < 0) return _navOpener[t.panel] || null;
    return t.el;
  }
  return null;
}

function naNavScan() {
  var closed = null, before = _navStack.join();
  NA_PANELS.forEach(function (p) {
    var el = _navEl(p.id), at = _navStack.indexOf(p.id);
    if (el && _navObserver && !el._naWatched) {   // help, tour and the finder are built on first use
      el._naWatched = true;
      _navObserver.observe(el, { attributes: true, attributeFilter: ['hidden', 'style', 'class'] });
    }
    if (at >= 0 && !p.open(p.id)) { _navStack.splice(at, 1); closed = p.id; }
  });
  NA_PANELS.forEach(function (p) {
    if (_navStack.indexOf(p.id) >= 0 || !p.open(p.id)) return;
    _navOpener[p.id] = _navFindOpener(p.id);
    _navStack.push(p.id);
  });
  if (closed) _navReturnFocus(closed);
  if (_navStack.join() !== before) naNavSync();
}

// Only when the focus is lost: on the bare page, or on something that is no longer on screen.
function _navReturnFocus(id) {
  if (_navUsable(document.activeElement)) return;
  var top = _navStack[_navStack.length - 1], el = _navOpener[id];
  // A sheet or window covers the page, so the focus must stay inside it. The country, compare and trip
  // panels stand beside the map: there the opener is still in reach.
  if (top && /^na-/.test(top)) {
    var box = _navEl(top);
    if (!_navUsable(el) || !box.contains(el)) {
      el = [].filter.call(box.querySelectorAll(NA_FOCUSABLE), _navUsable)[0] || (box.matches('[tabindex]') ? box : el);
    }
  }
  if (!_navUsable(el)) el = _navEl('na-search-btn');
  if (_navUsable(el)) { try { el.focus({ preventScroll: true }); } catch (_) {} }
}

// The welcome and return cards hold the focus and then go away: hand it to the map, the main content.
function naNavCardGone(card) {
  var t = _navEl('map');
  if (t && card.contains(document.activeElement)) t.focus({ preventScroll: true });
}

function naNavCloseTop() {
  naNavScan();
  var id = _navStack[_navStack.length - 1];
  if (!id) return false;
  NA_PANELS.filter(function (p) { return p.id === id; })[0].close();
  naNavScan();
  return _navStack.indexOf(id) < 0;   // false when it would not close: the loop in _navOnPop then stops
}

// One history entry per open panel. Never add one before the visitor has used the page: a browser may skip
// such an entry, so a panel that came with the link waits for the first press.
function naNavSync() {
  var want = _navStack.length;
  if (_navTaking || want === _navDepth) return;
  if (want < _navDepth) {
    _navTaking = true;
    history.go(want - _navDepth);
    return;
  }
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
  if (!_navDepth) history.replaceState({ na: 0 }, '', location.href);
  while (_navDepth < want) history.pushState({ na: ++_navDepth }, '', location.href);
}

// The entry we came back to still carries an old address. Keep what is on screen and write it there.
function _navKeepView() {
  _navSkip = location.href;
  setTimeout(function () { _navSkip = null; }, 400);
  updateURLState();
}

// Read by the hashchange listener in app-07-sections.js: true for a change made by a step between our entries.
function naNavSkipHash(e) {
  if (!_navSkip || e.newURL !== _navSkip) return false;
  _navSkip = null;
  return true;
}

function _navOnPop(e) {
  var taking = _navTaking, was = _navDepth, at = e.state ? e.state.na : null;
  _navTaking = false;
  if (typeof at !== 'number') { _navDepth = 0; naNavSync(); return; }   // a typed or pasted address
  _navDepth = at;
  if (at === was && !taking) return;
  _navKeepView();
  if (!taking && at < was) {
    if (!_navStack.length) { history.back(); return; }   // left over from a reload: the visitor wants to leave
    while (_navStack.length > at && naNavCloseTop()) { /* closes the newest panel */ }
  }
  naNavSync();   // Forward onto an old entry has nothing to show: steps back again
}

// Escape closes the newest panel. Help and the tour handle their own keys and mark the event as used. In a
// text field of the trip planner the first Escape only leaves the field, so typed text is never swept away.
function _navOnKey(e) {
  if (e.key !== 'Escape' || e.defaultPrevented) return;
  if (typeof _placingPin !== 'undefined' && _placingPin) return;   // Escape leaves pin placing (app-02-map.js)
  var a = document.activeElement;
  if (a && a.closest && a.closest('#trip-panel') && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) { a.blur(); return; }
  naNavCloseTop();
}

function na_initNav() {
  _navDepth = (history.state && history.state.na) || 0;
  _navObserver = new MutationObserver(naNavScan);
  _navObserver.observe(document.body, { childList: true });
  document.addEventListener('focusin', _navNote, true);
  document.addEventListener('pointerdown', _navNote, true);
  // After a press: the page now counts as used, so a panel that came with the link gets its guard.
  ['pointerup', 'keyup'].forEach(function (t) { document.addEventListener(t, function () { if (_navStack.length) naNavSync(); }, true); });
  document.addEventListener('keydown', _navOnKey);
  window.addEventListener('popstate', _navOnPop);
  // The skip link. Following its address would count as a new link and reset the map, so move the focus only.
  var skip = _navEl('na-skip');
  if (skip) skip.addEventListener('click', function (e) {
    e.preventDefault();
    var t = _navEl('map');   // Leaflet makes it focusable: the arrow keys then move the map
    if (t) t.focus({ preventScroll: true });
  });
  naNavScan();
}

// ── 2. Search ───────────────────────────────────────────────────────────────────────────────────────
// Other names people type for a country. Keys are folded with naFold.
var NA_COUNTRY_ALIASES = {
  'usa': 'US', 'us': 'US', 'america': 'US', 'uk': 'GB', 'england': 'GB', 'scotland': 'GB', 'wales': 'GB',
  'great britain': 'GB', 'britain': 'GB', 'northern ireland': 'GB', 'uae': 'AE', 'emirates': 'AE', 'dubai': 'AE',
  'holland': 'NL', 'burma': 'MM', 'czech republic': 'CZ', 'cote d ivoire': 'CI', 'swaziland': 'SZ',
  'macedonia': 'MK', 'cape verde': 'CV', 'timor leste': 'TL', 'drc': 'CD', 'turkiye': 'TR', 'ceylon': 'LK',
  'siam': 'TH', 'persia': 'IR', 'korea': 'KR',
};

// Lower case, no accents, punctuation as spaces: "Cote d'Ivoire" and the accented spelling are the same.
var _NA_ACCENTS = new RegExp('[' + String.fromCharCode(0x300) + '-' + String.fromCharCode(0x36f) + ']', 'g');
function naFold(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(_NA_ACCENTS, '')
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ').trim();
}

var _naFolded = Object.create(null);
function _naKey(name) { return _naFolded[name] || (_naFolded[name] = naFold(name)); }

// Number of single-letter slips between two words (a swap of two neighbours counts as one). Stops at max + 1.
function naSlips(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  var before = [], prev = [], i, j;
  for (j = 0; j <= b.length; j++) prev[j] = j;
  for (i = 1; i <= a.length; i++) {
    var row = [i], least = i;
    for (j = 1; j <= b.length; j++) {
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], before[j - 2] + 1);
      if (row[j] < least) least = row[j];
    }
    if (least > max) return max + 1;
    before = prev; prev = row;
  }
  return prev[b.length];
}

// The country's name in the language on screen, so "Alemania" finds Germany. Empty when the browser has none.
var _naRegionNames = null, _naRegionLang = '';
function naLocalCountry(iso2) {
  if (typeof Intl === 'undefined' || !Intl.DisplayNames || _lang === 'en') return '';
  try {
    if (_naRegionLang !== _lang) { _naRegionNames = new Intl.DisplayNames([_lang], { type: 'region', fallback: 'none' }); _naRegionLang = _lang; }
    return _naRegionNames.of(iso2) || '';
  } catch (_) { return ''; }
}

// 0 the whole name, 1 its start, 2 the start of a later word, 3 inside a word, 9 not at all.
function _naNameRank(name, q) {
  var at = name.indexOf(q);
  if (at < 0) return 9;
  if (name === q) return 0;
  return at === 0 ? 1 : (name.indexOf(' ' + q) >= 0 ? 2 : 3);
}

function _naCountryLabel(iso2) {
  var local = naLocalCountry(iso2), name = countryNames[iso2];
  return local && naFold(local) !== naFold(name) ? local + ' (' + name + ')' : name;
}

// Countries whose name, local name or alias contains the text, best match first.
function naCountryMatches(text) {
  var q = naFold(text), hits = [];
  if (!q) return hits;
  Object.keys(countryNames).forEach(function (iso2) {
    var r = Math.min(_naNameRank(_naKey(countryNames[iso2]), q), _naNameRank(_naKey(naLocalCountry(iso2)), q));
    if (NA_COUNTRY_ALIASES[q] === iso2) r = -1;
    if (r < 9) hits.push({ type: 'country', label: _naCountryLabel(iso2), key: iso2, rank: r });
  });
  return hits.sort(function (a, b) { return a.rank - b.rank || a.label.localeCompare(b.label); });
}

function _naProvince(code) {
  var p = ADMIN1_SEARCH[code], c = code.slice(0, 2);
  return { type: 'province', label: p.n + ', ' + (countryNames[c] || c), prov: { code: code, name: p.n, center: p.c } };
}
function _naCity(c) {
  var cn = (c.country && countryNames[c.country]) || c.country || '';
  return { type: 'city', label: c.name + (cn ? ', ' + cn : ''), city: c };
}

// Everything that contains the text: countries, layers, then up to 8 rated provinces and 12 cities.
function naSearchMatches(text) {
  var q = naFold(text), out = naCountryMatches(text), hits = [];
  if (!q) return out;
  Object.keys(LAYERS).forEach(function (k) {
    var label = LAYERS[k].label || k, local = typeof _layerName === 'function' ? _layerName(k) : label;
    if (naFold(label).indexOf(q) >= 0 || naFold(local).indexOf(q) >= 0) out.push({ type: 'layer', label: local, key: k });
  });
  function add(limit) {
    hits.sort(function (a, b) { return a.rank - b.rank; });
    hits.slice(0, limit).forEach(function (h) { out.push(h.make()); });
    hits = [];
  }
  if (typeof ADMIN1_SEARCH !== 'undefined') {
    Object.keys(ADMIN1_SEARCH).forEach(function (code) {
      var p = ADMIN1_SEARCH[code], r = Math.min(_naNameRank(_naKey(p.n), q), p.a ? _naNameRank(_naKey(p.a), q) : 9);
      if (r < 9) hits.push({ rank: r, make: function () { return _naProvince(code); } });
    });
    add(8);
  }
  if (typeof CITIES !== 'undefined' && Array.isArray(CITIES)) {
    CITIES.forEach(function (c) {
      var r = c && c.name ? _naNameRank(_naKey(c.name), q) : 9;
      if (r < 9) hits.push({ rank: r, make: function () { return _naCity(c); } });
    });
    add(12);
  }
  return out;
}

// The nearest names when nothing contains the text: at most one slip in three letters, three in all. Countries
// come before provinces and cities at the same distance. Up to five.
function naSearchNear(text) {
  var q = naFold(text), max = Math.min(3, Math.floor(q.length / 3)), found = [], seen = {};
  if (!max) return [];
  function look(name, order, make) {
    var f = _naKey(name), d = naSlips(q, f, max);
    if (d > max && f.indexOf(' ') > 0) {          // "Zeeland" for New Zealand: compare with each long word
      f.split(' ').forEach(function (w) { if (w.length > 4) d = Math.min(d, naSlips(q, w, max - 1) + 0.5); });
    }
    if (d <= max) found.push({ d: d + (f[0] === q[0] ? 0 : 0.4), order: order, make: make });
  }
  Object.keys(countryNames).forEach(function (iso2) {
    var make = function () { return { type: 'country', label: _naCountryLabel(iso2), key: iso2 }; };
    look(countryNames[iso2], 0, make);
    var local = naLocalCountry(iso2);
    if (local) look(local, 0, make);
  });
  Object.keys(LAYERS).forEach(function (k) {
    look(LAYERS[k].label || k, 1, function () { return { type: 'layer', label: typeof _layerName === 'function' ? _layerName(k) : k, key: k }; });
  });
  if (typeof ADMIN1_SEARCH !== 'undefined') Object.keys(ADMIN1_SEARCH).forEach(function (code) { look(ADMIN1_SEARCH[code].n, 2, function () { return _naProvince(code); }); });
  if (typeof CITIES !== 'undefined' && Array.isArray(CITIES)) CITIES.forEach(function (c) { if (c && c.name) look(c.name, 3, function () { return _naCity(c); }); });
  found.sort(function (a, b) { return a.d - b.d || a.order - b.order; });
  var out = [];
  for (var i = 0; i < found.length && out.length < 5; i++) {
    if (found[i].d > found[0].d + 1) break;
    var m = found[i].make();
    if (seen[m.type + m.label]) continue;
    seen[m.type + m.label] = 1;
    out.push(m);
  }
  return out;
}
