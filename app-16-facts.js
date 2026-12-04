'use strict';

// ─── Country facts from open data (R8) ───────────────────────────────────────
// Area, internet domain and form of government come from data/facts.json (Wikidata, CC0), loaded once on
// first use. The dossier shows "loading" until it lands, then fills every open value. National day and the
// UNESCO site count have no open source in the file yet, so they say "Data not available" for every country.
// Every figure is labelled ESTIMATED: Wikidata statements, not checked against a second source.

let naFactsState = 'idle', naFactsData = null;

// Pure: area in km2 as text for the dossier ("643,801 km2", "0.44 km2"). null for no value.
// NA-PURE-START
function naFactsArea(a) {
  if (typeof a !== 'number' || !(a > 0)) return null;
  return (a < 100 ? String(a) : Math.round(a).toLocaleString('en-US')) + ' km²';
}
// NA-PURE-END

function naFactsValue(iso2, key) {
  if (naFactsState === 'idle' || naFactsState === 'loading') return 'loading';
  const r = naFactsData && naFactsData[iso2];
  if (!r || r[key] == null) return 'Data not available';
  return key === 'a' ? (naFactsArea(r.a) || 'Data not available') : _esc(String(r[key]));
}

function naFactsLoad() {
  if (naFactsState !== 'idle') return;
  naFactsState = 'loading';
  fetch('data/facts.json', { credentials: 'omit' })
    .then(function (res) { if (!res.ok) throw new Error('HTTP ' + res.status); return res.json(); })
    .then(function (j) { naFactsData = (j && j.data) || {}; naFactsState = 'ready'; })
    .catch(function () { naFactsData = {}; naFactsState = 'ready'; })
    .then(function () {
      document.querySelectorAll('.na-facts-val').forEach(function (el) {
        el.innerHTML = naFactsValue(el.getAttribute('data-na-iso'), el.getAttribute('data-na-key'));
      });
    });
}

// Five rows for the "At a glance" grid. Keys: a area, t domain, g government; day and unesco are never filled yet.
function naFactsRows(iso2) {
  if (naFactsState === 'idle') naFactsLoad();
  const id = _esc(iso2);
  const row = (ico, label, key, text) =>
    '<div class="na-fact"><span class="na-fact-ico">' + ico + '</span><span class="na-fact-body"><span class="na-fact-label">' + _esc(label) + '</span>' +
    '<span class="na-fact-val na-facts-val" data-na-iso="' + id + '" data-na-key="' + key + '">' + text + '</span></span></div>';
  return row('📏', 'Area', 'a', naFactsValue(iso2, 'a')) +
    row('🏛', 'Government', 'g', naFactsValue(iso2, 'g')) +
    row('🌐', 'Internet domain', 't', naFactsValue(iso2, 't')) +
    row('🎆', 'National day', 'day', 'Data not available') +
    row('🏺', 'UNESCO sites', 'unesco', 'Data not available');
}
