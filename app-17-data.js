// Your own data stays yours (NA-UPD1): persistent storage, export and import of trip pins, journal,
// visited countries and the wish list (the last two since NA-E2).
//
// Loaded after app-16-facts.js as part of the one shared-global program. Three parts:
//  1. naPersistOnce(): after the first successful save of a pin or a note, ask the browser once not to
//     evict this site's storage (navigator.storage.persist). Never at load, never blocks the save, and
//     the answer is remembered through NA_LS under 'na_persist'.
//  2. Pure functions naDataBuild / naDataParse / naDataMerge: no DOM, no storage, so they can be run
//     by scripts/test_data_export.py. The file format is {app, format, release, exported, pins, journal,
//     visited, wishlist}. The last two are optional: a file from an older release has none, and an older
//     release ignores them, so the format number stays 1.
//  3. naDataMountUI(): two buttons in the Trip Planner panel. Export builds a file on the device and
//     sends nothing anywhere. Import reads a file, checks every field and MERGES: nothing existing is
//     deleted, and a note that differs is replaced only when the person chooses so.
// Relies on _validatePin and _validLatLng (app-02-map.js), NA_LS and the marks (app.js), _t.

var NA_DATA_APP = 'nomadic-almanac';
var NA_DATA_FORMAT = 1;
var NA_DATA_MAX_BYTES = 512 * 1024;   // an export of 50 pins and 250 notes is far below this
var NA_DATA_MAX_PINS_IN_FILE = 200;
var NA_DATA_MAX_NOTES_IN_FILE = 300;
var NA_DATA_MAX_MARKS_IN_FILE = 300;  // per list; there are fewer than 250 country codes
var NA_DATA_MAX_PINS = 50;            // same cap as _mergeLinkPins
var NA_DATA_NOTE_MAX = 2000;          // same cap as _saveNote

// ── 1. Persistent storage ────────────────────────────────────────────────────────────────────────
function naPersistOnce() {
  try {
    if (NA_LS.getItem('na_persist')) return;          // asked before: never ask twice
    NA_LS.setItem('na_persist', 'asked');
    if (!(navigator.storage && typeof navigator.storage.persist === 'function')) { NA_LS.setItem('na_persist', 'unsupported'); return; }
    // Off the save path: the save has already happened and nothing waits for the answer.
    setTimeout(function () {
      try {
        const r = navigator.storage.persist();
        if (r && typeof r.then === 'function') {
          r.then(function (granted) {
            try { NA_LS.setItem('na_persist', granted ? 'granted' : 'denied'); } catch (_e) {}
          }, function () {});
        }
      } catch (_e) {}
    }, 0);
  } catch (_e) {}
}

// ── 2. Format, parse, merge (pure) ───────────────────────────────────────────────────────────────
function _naDataClean(s, max) {
  // Control characters out (new lines and tabs stay); the text is only ever shown through textContent
  // or _esc, so markup in a note is displayed as text and never runs.
  return String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').slice(0, max);
}

// Country codes out of a list, each once. Anything else in the list is left out.
function _naDataCodes(list) {
  return Array.from(new Set((Array.isArray(list) ? list : []).filter(function (c) { return typeof c === 'string' && /^[A-Z]{2}$/.test(c); })));
}

function naDataBuild(pins, journal, release, visited, wishlist) {
  const outPins = [];
  (Array.isArray(pins) ? pins : []).forEach(function (p) { const v = _validatePin(p); if (v) outPins.push(v); });
  const outJournal = {};
  Object.keys(journal && typeof journal === 'object' ? journal : {}).forEach(function (k) {
    if (/^[A-Z]{2}$/.test(k) && typeof journal[k] === 'string' && journal[k].trim()) outJournal[k] = _naDataClean(journal[k], NA_DATA_NOTE_MAX);
  });
  return {
    app: NA_DATA_APP, format: NA_DATA_FORMAT, release: typeof release === 'number' ? release : 0,
    exported: new Date().toISOString().slice(0, 10), pins: outPins, journal: outJournal,
    visited: _naDataCodes(visited), wishlist: _naDataCodes(wishlist),
  };
}

// Returns {ok:true, pins, journal, visited, wishlist, skipped} or {ok:false, code}. Codes: tooBig, notJson, notOurs,
// newer, tooMany, nothing. Never throws.
function naDataParse(text) {
  try {
    if (typeof text !== 'string') return { ok: false, code: 'notJson' };
    if (text.length > NA_DATA_MAX_BYTES) return { ok: false, code: 'tooBig' };
    let o;
    try { o = JSON.parse(text); } catch (_e) { return { ok: false, code: 'notJson' }; }
    if (!o || typeof o !== 'object' || Array.isArray(o) || o.app !== NA_DATA_APP || typeof o.format !== 'number' || o.format !== Math.floor(o.format) || o.format < 1) {
      return { ok: false, code: 'notOurs' };
    }
    if (o.format > NA_DATA_FORMAT) return { ok: false, code: 'newer' };
    const rawPins = o.pins === undefined ? [] : o.pins;
    const rawJournal = o.journal === undefined ? {} : o.journal;
    if (!Array.isArray(rawPins) || !rawJournal || typeof rawJournal !== 'object' || Array.isArray(rawJournal)) return { ok: false, code: 'notOurs' };
    const rawVisited = o.visited === undefined ? [] : o.visited;
    const rawWish = o.wishlist === undefined ? [] : o.wishlist;
    if (!Array.isArray(rawVisited) || !Array.isArray(rawWish)) return { ok: false, code: 'notOurs' };
    const keys = Object.keys(rawJournal);
    if (rawPins.length > NA_DATA_MAX_PINS_IN_FILE || keys.length > NA_DATA_MAX_NOTES_IN_FILE ||
        rawVisited.length > NA_DATA_MAX_MARKS_IN_FILE || rawWish.length > NA_DATA_MAX_MARKS_IN_FILE) return { ok: false, code: 'tooMany' };
    let skipped = 0;
    const pins = [];
    rawPins.forEach(function (p) {
      // The id in the file is not trusted: only its shape is checked, and a fresh one is given on merge.
      const shaped = (p && typeof p === 'object') ? { id: 'tp_0', lat: p.lat, lng: p.lng, name: p.name, iso2: p.iso2 } : null;
      const v = shaped && typeof shaped.name === 'string' ? _validatePin({ id: shaped.id, lat: shaped.lat, lng: shaped.lng, name: _naDataClean(shaped.name, 120), iso2: shaped.iso2 }) : null;
      if (v) pins.push(v); else skipped++;
    });
    const journal = {};
    keys.forEach(function (k) {
      const t = (typeof rawJournal[k] === 'string') ? _naDataClean(rawJournal[k], NA_DATA_NOTE_MAX).trim() : '';
      if (/^[A-Z]{2}$/.test(k) && t) journal[k] = t; else skipped++;
    });
    const visited = _naDataCodes(rawVisited), wishlist = _naDataCodes(rawWish);
    skipped += rawVisited.length - visited.length + rawWish.length - wishlist.length;
    if (!pins.length && !Object.keys(journal).length && !visited.length && !wishlist.length) return { ok: false, code: 'nothing' };
    return { ok: true, pins: pins, journal: journal, visited: visited, wishlist: wishlist, skipped: skipped };
  } catch (_e) { return { ok: false, code: 'notJson' }; }
}

// Adds what is new. curPins and curJournal are not changed; the merged copies are returned.
// Conflicts are notes that exist on both sides with different text: they are listed, never applied.
function naDataMerge(curPins, curJournal, parsed, nowMs) {
  const key = function (lat, lng, name) { return Math.round(lat * 1000) + ',' + Math.round(lng * 1000) + ',' + String(name).slice(0, 40); };
  const pins = curPins.slice();
  const have = new Set(pins.map(function (p) { return key(p.lat, p.lng, p.name); }));
  const ids = new Set(pins.map(function (p) { return p.id; }));
  let addedPins = 0, dupPins = 0, cappedPins = 0;
  parsed.pins.forEach(function (p) {
    const name = p.name.trim() ? p.name : 'Pin ' + (pins.length + 1);
    const k = key(p.lat, p.lng, name);
    if (have.has(k)) { dupPins++; return; }
    if (pins.length >= NA_DATA_MAX_PINS) { cappedPins++; return; }
    let n = pins.length, id = 'tp_' + nowMs + '_' + n;
    while (ids.has(id)) { n++; id = 'tp_' + nowMs + '_' + n; }
    ids.add(id); have.add(k);
    const np = { id: id, lat: p.lat, lng: p.lng, name: name };
    if (p.iso2) np.iso2 = p.iso2;
    pins.push(np); addedPins++;
  });
  const journal = {};
  Object.keys(curJournal).forEach(function (k) { journal[k] = curJournal[k]; });
  let addedNotes = 0, sameNotes = 0;
  const conflicts = [];
  Object.keys(parsed.journal).forEach(function (k) {
    const mine = typeof journal[k] === 'string' ? journal[k].trim() : '';
    if (!mine) { journal[k] = parsed.journal[k]; addedNotes++; }
    else if (mine === parsed.journal[k]) sameNotes++;
    else conflicts.push(k);
  });
  return { pins: pins, journal: journal, addedPins: addedPins, dupPins: dupPins, cappedPins: cappedPins, addedNotes: addedNotes, sameNotes: sameNotes, conflicts: conflicts };
}

// Marks: the union of both sides. Nothing is taken away and the given list is not changed.
function naDataMergeMarks(current, fromFile) {
  const have = new Set(current);
  const added = fromFile.filter(function (c) { return !have.has(c); });
  return { list: Array.from(current).concat(added), added: added, same: fromFile.length - added.length };
}

// ── 3. The panel ─────────────────────────────────────────────────────────────────────────────────
function _naDataSay(msg) {
  const el = document.getElementById('na-data-msg');
  if (el) { el.textContent = msg; el.classList.toggle('on', !!msg); }
}

function _naDataMarks(key, visited, wishlist) {
  return visited + wishlist ? ' ' + _t(key).replace('{v}', visited).replace('{w}', wishlist) : '';
}

function naDataExport() {
  try {
    const data = naDataBuild(_tripPins, _getJournal(), typeof window.NA_RELEASE === 'number' ? window.NA_RELEASE : 0, Array.from(_visitedSet), Array.from(_wishlist));
    if (!data.pins.length && !Object.keys(data.journal).length && !data.visited.length && !data.wishlist.length) { _naDataSay(_t('data.nothing')); return; }
    const blob = new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'nomadic-almanac-data-' + data.exported + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { try { URL.revokeObjectURL(url); } catch (_e) {} }, 4000);
    _naDataSay(_t('data.exported').replace('{p}', data.pins.length).replace('{n}', Object.keys(data.journal).length) +
      _naDataMarks('data.marksSaved', data.visited.length, data.wishlist.length));
  } catch (_e) { _naDataSay(_t('data.exportFail')); }
}

function naDataApply(parsed) {
  const m = naDataMerge(_tripPins, _getJournal(), parsed, Date.now());
  if (m.addedPins) {
    _tripPins = m.pins;
    _saveTripPins();
    if (typeof _renderAllTripPins === 'function') _renderAllTripPins();
    if (typeof _updateTripPlannerPanel === 'function') _updateTripPlannerPanel();
  }
  if (m.addedNotes) _saveJournal(m.journal);
  const seen = naDataMergeMarks(_visitedSet, parsed.visited), wish = naDataMergeMarks(_wishlist, parsed.wishlist);
  if (seen.added.length) {
    _visitedSet = new Set(seen.list);
    _persistVisited();
    updateLegend();
    if (typeof renderChoropleth === 'function') renderChoropleth();
    document.querySelectorAll('[data-na-act="toggleVisited"]').forEach(function (b) { _renderVisitedControl(b.dataset.naArg, b); });
  }
  if (wish.added.length) {
    _wishlist = new Set(wish.list);
    _saveWishlist();
    wish.added.forEach(_updateWishlistUI);
  }
  const already = m.dupPins + m.sameNotes + seen.same + wish.same;
  const base = _t('data.imported').replace('{p}', m.addedPins).replace('{n}', m.addedNotes) +
    _naDataMarks('data.marksAdded', seen.added.length, wish.added.length) +
    (already ? ' ' + _t('data.already').replace('{d}', already) : '') +
    (m.cappedPins ? ' ' + _t('data.capped').replace('{c}', m.cappedPins).replace('{max}', NA_DATA_MAX_PINS) : '');
  _naDataSay(base);
  if (m.conflicts.length) _naDataAsk(m.conflicts, parsed);
}

// Notes that differ: the person decides. The default is to keep their own.
function _naDataAsk(conflicts, parsed) {
  const box = document.getElementById('na-data-ask');
  if (!box) return;
  box.textContent = '';
  const q = document.createElement('div');
  q.textContent = _t('data.differ').replace('{c}', conflicts.length);
  const keep = document.createElement('button');
  keep.type = 'button'; keep.className = 'trip-action-btn na-data-btn'; keep.textContent = _t('data.keepMine');
  const use = document.createElement('button');
  use.type = 'button'; use.className = 'trip-action-btn na-data-btn'; use.textContent = _t('data.useFile');
  keep.addEventListener('click', function () { box.textContent = ''; box.classList.remove('on'); });
  use.addEventListener('click', function () {
    const j = _getJournal();
    conflicts.forEach(function (k) { j[k] = parsed.journal[k]; });
    _saveJournal(j);
    box.textContent = ''; box.classList.remove('on');
    _naDataSay(_t('data.replaced').replace('{c}', conflicts.length));
  });
  box.appendChild(q); box.appendChild(keep); box.appendChild(use);
  box.classList.add('on');
}

function naDataImportFile(file) {
  _naDataSay('');
  const ask = document.getElementById('na-data-ask'); if (ask) { ask.textContent = ''; ask.classList.remove('on'); }
  if (!file) return;
  if (file.size > NA_DATA_MAX_BYTES) { _naDataSay(_t('data.err.tooBig')); return; }
  const done = function (text) {
    const r = naDataParse(text);
    if (!r.ok) { _naDataSay(_t('data.err.' + r.code)); return; }
    naDataApply(r);
  };
  try {
    const fr = new FileReader();
    fr.onload = function () { done(String(fr.result || '')); };
    fr.onerror = function () { _naDataSay(_t('data.err.notJson')); };
    fr.readAsText(file);
  } catch (_e) { _naDataSay(_t('data.err.notJson')); }
}

function naDataMountUI() {
  const panel = document.getElementById('trip-panel');
  if (!panel || document.getElementById('na-data-box')) return;
  const box = document.createElement('div');
  box.id = 'na-data-box';
  const title = document.createElement('div');
  title.className = 'na-data-title'; title.textContent = _t('data.title');
  const row = document.createElement('div');
  row.className = 'na-data-row';
  const ex = document.createElement('button');
  ex.type = 'button'; ex.id = 'btn-data-export'; ex.className = 'trip-action-btn na-data-btn'; ex.textContent = _t('data.export');
  const im = document.createElement('button');
  im.type = 'button'; im.id = 'btn-data-import'; im.className = 'trip-action-btn na-data-btn'; im.textContent = _t('data.import');
  const fi = document.createElement('input');
  fi.type = 'file'; fi.id = 'na-data-file'; fi.accept = '.json,application/json'; fi.hidden = true;
  const msg = document.createElement('div');
  msg.id = 'na-data-msg'; msg.setAttribute('role', 'status');
  const ask = document.createElement('div');
  ask.id = 'na-data-ask';
  ex.addEventListener('click', naDataExport);
  im.addEventListener('click', function () { fi.value = ''; fi.click(); });
  fi.addEventListener('change', function () { naDataImportFile(fi.files && fi.files[0]); });
  row.appendChild(ex); row.appendChild(im);
  box.appendChild(title); box.appendChild(row); box.appendChild(fi); box.appendChild(msg); box.appendChild(ask);
  const hint = document.getElementById('trip-hint');
  if (hint && hint.parentNode === panel) panel.insertBefore(box, hint); else panel.appendChild(box);
}

// ─── NA-E4: my countries ─────────────────────────────────────────────────────
// Visited countries are outlined on the map (getCountryStyle), every mark or removal says so in a
// short message with Undo, and the legend line opens a list where each country can be removed.
// Everything stays on the device (NA_LS key na_visited, through _persistVisited).
var _naMineTimer = null, _naMineOpener = null;

function _naMineName(c) { return (typeof countryNames !== 'undefined' && countryNames[c]) || c; }

function naMineChanged(iso2, marked, quiet) {
  if (typeof renderChoropleth === 'function') renderChoropleth();
  document.querySelectorAll('[data-na-act="toggleVisited"]').forEach(function (b) {
    if (b.dataset.naArg === iso2 && typeof _renderVisitedControl === 'function') _renderVisitedControl(iso2, b);
  });
  if (document.getElementById('na-mine')) _naMineFill();
  if (!quiet) _naMineNotice(iso2, marked);
}

// The message bar: role=status, so the change is spoken as well as shown. Undo reverses the one change.
function _naMineNotice(iso2, marked, undone) {
  var bar = document.getElementById('na-mine-notice');
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'na-mine-notice'; bar.setAttribute('role', 'status'); bar.setAttribute('aria-live', 'polite');
    var tx = document.createElement('span'); tx.className = 'na-mine-text';
    var bt = document.createElement('button'); bt.type = 'button'; bt.className = 'na-mine-undo';
    bar.appendChild(tx); bar.appendChild(bt); document.body.appendChild(bar);
    bt.addEventListener('click', function () {
      var c = bar.dataset.code, was = bar.dataset.marked === '1';
      if (!/^[A-Z]{2}$/.test(c || '')) return;
      if (was) unmarkVisited(c, true); else markVisited(c, true);
      _naMineNotice(c, !was, true);
    });
  }
  var text = bar.firstChild, btn = bar.lastChild;
  bar.dataset.code = iso2; bar.dataset.marked = marked ? '1' : '0';
  text.textContent = undone ? _t('mine.undone') : _t(marked ? 'mine.added' : 'mine.removed').replace('{c}', _naMineName(iso2));
  btn.textContent = _t('mine.undo'); btn.hidden = !!undone;
  bar.classList.add('on');
  clearTimeout(_naMineTimer);
  _naMineTimer = setTimeout(function () { bar.classList.remove('on'); }, undone ? 2500 : 7000);
}

function _naMineFill() {
  var list = document.getElementById('na-mine-list');
  if (!list) return;
  while (list.firstChild) list.removeChild(list.firstChild);
  var codes = Array.from(_visitedSet).filter(function (c) { return /^[A-Z]{2}$/.test(c); })
    .sort(function (a, b) { return _naMineName(a).localeCompare(_naMineName(b)); });
  if (!codes.length) {
    var e = document.createElement('li'); e.className = 'na-mine-empty'; e.textContent = _t('mine.empty'); list.appendChild(e);
    return;
  }
  codes.forEach(function (c) {
    var li = document.createElement('li');
    var nm = document.createElement('span'); nm.textContent = _naMineName(c);
    var rm = document.createElement('button'); rm.type = 'button'; rm.className = 'na-mine-rm';
    rm.addEventListener('click', function () { unmarkVisited(c); });
    rm.setAttribute('aria-label', _t('mine.removeAria').replace('{c}', _naMineName(c)));
    rm.textContent = _t('mine.remove');
    li.appendChild(nm); li.appendChild(rm); list.appendChild(li);
  });
}

function naMineOpen(opener) {
  if (document.getElementById('na-mine')) return;
  _naMineOpener = opener || document.activeElement;
  var box = document.createElement('div');
  box.id = 'na-mine'; box.className = 'glass-panel'; box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', _t('mine.title'));
  var cl = document.createElement('button'); cl.type = 'button'; cl.className = 'na-sheet-close';
  cl.addEventListener('click', naMineClose); cl.setAttribute('aria-label', _t('mine.close'));
  var x = document.createElement('span'); x.setAttribute('aria-hidden', 'true'); x.textContent = '\u2715'; cl.appendChild(x);
  var h = document.createElement('h2'); h.textContent = _t('mine.title');
  var ul = document.createElement('ul'); ul.id = 'na-mine-list';
  box.appendChild(cl); box.appendChild(h); box.appendChild(ul);
  document.body.appendChild(box);
  _naMineFill();
  cl.focus();
}

function naMineClose() {
  var box = document.getElementById('na-mine');
  if (!box) return;
  box.parentNode.removeChild(box);
  if (_naMineOpener && document.contains(_naMineOpener) && _naMineOpener.focus) _naMineOpener.focus();
  _naMineOpener = null;
}
document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape' && document.getElementById('na-mine')) { naMineClose(); e.stopPropagation(); }
}, true);
