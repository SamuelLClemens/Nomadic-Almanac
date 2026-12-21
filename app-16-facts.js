'use strict';

// ─── Country facts from open data (R8) ───────────────────────────────────────
// Area and internet domain come from data/facts.json (Wikidata, CC0), loaded once on
// first use. The dossier shows "loading" until it lands, then fills every open value. A row without a value
// goes away and its name joins one sentence at the end ("Not recorded yet: ..."). National day and the UNESCO
// site count have no open source in the file yet, so they are in that sentence for every country.
// Every figure is labelled ESTIMATED: Wikidata statements, not checked against a second source.

let naFactsState = 'idle', naFactsData = null;

// Pure: area in km2 as text for the dossier ("643,801 km2", "0.44 km2"). null for no value.
// NA-PURE-START
function naFactsArea(a) {
  if (typeof a !== 'number' || !(a > 0)) return null;
  return (a < 100 ? String(a) : Math.round(a).toLocaleString('en-US')) + ' km²';
}
// NA-PURE-END

// One sentence for everything a section has no record of (NA-E3). Never a good value, never an empty row.
// english: the health and safety sections stay English until a person signs a translation.
function naMissing(list, english) {
  const l = list.filter(Boolean);
  if (!l.length) return '';
  const t = english ? _I18N.en['ans.missing'] : _t('ans.missing');
  return '<div class="na-missing">' + _esc(t.replace('{l}', l.join(', '))) + '</div>';
}

const NA_FACTS_ROWS = [['a', naIcon('ruler', 18), 'Area'], ['t', naIcon('globe', 18), 'Internet domain']];

// null: no record. 'loading': the file is on its way.
function naFactsValue(iso2, key) {
  if (naFactsState === 'idle' || naFactsState === 'loading') return 'loading';
  const r = naFactsData && naFactsData[iso2];
  if (!r || r[key] == null) return null;
  return key === 'a' ? naFactsArea(r.a) : _esc(String(r[key]));
}

// What the "At a glance" grid has no record of. Empty while the file loads, so nothing is called missing too early.
function naFactsMissing(iso2) {
  if (naFactsState !== 'ready') return '';
  const F = (typeof COUNTRY_FACTS !== 'undefined' && COUNTRY_FACTS[iso2]) || {};
  return naMissing(NA_FACTS_ROWS.filter(function (r) { return naFactsValue(iso2, r[0]) === null; }).map(function (r) { return r[2]; })
    .concat(F.plugs && F.plugs.length ? [] : ['Plug types'], ['National day', 'UNESCO sites']));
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
        const v = naFactsValue(el.getAttribute('data-na-iso'), el.getAttribute('data-na-key'));
        if (v === null) el.closest('.na-fact').remove(); else el.innerHTML = v;
      });
      document.querySelectorAll('.na-facts-miss').forEach(function (el) { el.innerHTML = naFactsMissing(el.getAttribute('data-na-iso')); });
    });
}

// The rows for the "At a glance" grid that come from the file. Keys: a area, t domain. No government row: the raw Wikidata labels were dropped (2026-12-19).
function naFactsRows(iso2) {
  if (naFactsState === 'idle') naFactsLoad();
  const id = _esc(iso2);
  return NA_FACTS_ROWS.map(function (r) {
    const v = naFactsValue(iso2, r[0]);
    return v === null ? '' : '<div class="na-fact"><span class="na-fact-ico">' + r[1] + '</span><span class="na-fact-body"><span class="na-fact-label">' + r[2] + '</span>' +
      '<span class="na-fact-val na-facts-val" data-na-iso="' + id + '" data-na-key="' + r[0] + '">' + v + '</span></span></div>';
  }).join('');
}

// ─── Tap water, told once (NA-E3) ────────────────────────────────────────────
// Two records exist: the note of the country file and the rating of the map layer. Both are shown in one
// block. Where they disagree, the block says so and gives the more careful advice.
const NA_TW_LABELS = ['Drinkable', 'Generally safe', 'Treat or buy bottled', 'Unsafe: bottled only'];
const NA_TW_AGREE = { safe: [0, 1], caution: [1, 2], unsafe: [2, 3] };
function naTapWaterHtml(iso2) {
  const E = typeof COUNTRY_EXTRA !== 'undefined' && COUNTRY_EXTRA[iso2] && COUNTRY_EXTRA[iso2].tapWater;
  const map = (typeof CD_TAPWATER !== 'undefined' && CD_TAPWATER[iso2] != null) ? Math.min(3, Math.max(0, CD_TAPWATER[iso2])) : null;
  if (!E || !E.status) return '';
  const st = E.status;
  const cls = st === 'safe' ? 'tw-safe' : (st === 'caution' ? 'tw-caution' : 'tw-unsafe');
  const ico = st === 'safe' ? '✓' : (st === 'caution' ? '!' : '✕');
  const differ = map !== null && (NA_TW_AGREE[st] || [2, 3]).indexOf(map) < 0;
  const more = (map === null ? '' : ' Rating on this map: ' + NA_TW_LABELS[map] + '.') +
    (differ ? ' The two records differ. Take the more careful one.' : '') +
    (map !== null && map >= 2 ? ' Drink bottled or purified water only.' : '');
  return '<div class="na-extra-tap ' + cls + '"><span class="na-extra-ico" aria-hidden="true">' + naIcon('drop', 18) + '</span>' +
    '<div class="na-extra-tc"><div class="na-extra-h">' + _esc(_t('doss.tapwater')) +
    ' <span class="tw-badge">' + ico + ' ' + _esc(st) + '</span></div>' +
    '<div class="na-extra-p">' + _esc((E.note || '') + more) + '</div></div></div>';
}

// ─── The traveller's answer first (NA-E3) ────────────────────────────────────
// Five short lines on top of the country: when, cost, entry, safety, health. Each line is a button that
// opens its section. A line repeats what its section says and never adds a claim. Nothing recorded is
// said in words, never shown as a good value. The safety line carries no value: it is a jump only until
// the owner signs its wording (decision D5).
const NA_ANS = [['when', 'ans.when', 'doss.climate'], ['cost', 'ans.cost', 'doss.cost'], ['entry', 'ans.entry', 'doss.visa'],
  ['safety', 'doss.safety', 'doss.safety'], ['health', 'doss.health', 'doss.health']];

function naMonthShort(m) {
  try { return new Intl.DateTimeFormat(_lang, { month: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, m, 15))); }
  catch (e) { return MONTHS_F[m].slice(0, 3); }
}
// Pure: the runs of "best" months around the year, as [first, last] pairs. November to February is one run.
// NA-PURE-START
function naBestRuns(ratings) {
  const is = function (i) { return ratings[(i + 12) % 12] === 'best'; };
  const runs = [];
  for (let i = 0; i < 12; i++) {
    if (!is(i) || is(i - 1)) continue;
    let j = i;
    while (is(j + 1) && j - i < 11) j++;
    runs.push([i, j % 12]);
  }
  return runs;
}
// NA-PURE-END

// Each returns [text, estimated].
function naAnsWhen(iso2) {
  const m = naClimateModel(iso2);
  if (!m) return [_t('ans.none'), false];
  if (m.ratings.every(function (r) { return r === 'best'; })) return [_t('best.for').replace('{m}', _t('best.all')), true];
  const runs = naBestRuns(m.ratings);
  if (!runs.length) return [_t('ans.noIdeal').replace('{m}', naMonthShort(m.best)), true];
  return [_t('best.for').replace('{m}', runs.map(function (r) {
    return naMonthShort(r[0]) + (r[0] === r[1] ? '' : '-' + naMonthShort(r[1]));
  }).join(', ')), true];
}
function naAnsCost(iso2) {
  const d = typeof COST_DETAILS !== 'undefined' && COST_DETAILS[iso2], tier = naCostTierPref();
  const c = d && naCostTier(d, tier);
  return c && c.total > 0 ? [_money(c.total) + ' ' + _t('cost.perDay') + ' · ' + _t('cost.' + tier), true] : [_t('ans.none'), false];
}
function naAnsEntry(iso2) {
  if (!selectedNationality) return [_t('ans.pickPass'), false];
  const pp = naEffectivePassport(iso2);
  if (naVisaIsSelf(iso2, pp)) return ['Your own country or region', false];
  if (typeof VISA_DATA === 'undefined' || !VISA_DATA[iso2]) return [_t('ans.none'), false];
  const e = _resolveVisaEntry(iso2, pp);
  if (!e) return ['Visa likely required: check the embassy', true];
  return [(NA_VISA_TYPES[e.t] || NA_VISA_TYPES.req).label + (e.d > 0 && e.t !== 'banned' ? ', up to ' + e.d + ' days' : ''), true];
}
function naAnsHealth(iso2) {
  const lvl = (typeof CD_MALARIA !== 'undefined' && CD_MALARIA[iso2] != null) ? CD_MALARIA[iso2] : null;
  const mal = lvl === null ? 'Malaria: not recorded yet'
    : ['No malaria risk', 'Malaria: very low or local', 'Malaria: some areas', 'Malaria: most areas'][lvl] + (NA_OVERSEAS[iso2] ? ' (mainland)' : '');
  const est = typeof MALARIA_BASIS !== 'undefined' && MALARIA_BASIS.estimated.split(' ').indexOf(iso2) >= 0;
  if (typeof HEALTH_FACTS === 'undefined') return [mal + '. ' + _t('common.loading'), est];
  const yf = HEALTH_FACTS.ENTRY_DIFFER[iso2] ? 'the lists differ' : HEALTH_FACTS.ENTRY_PART[iso2] ? 'for some arrivals'
    : { all: 'required', none: 'not required', risk: 'if you arrive from a risk country' }[naHealthGroup(HEALTH_FACTS.ENTRY, iso2)] || 'rule not recorded';
  return [mal + '. Yellow fever certificate: ' + yf, est];
}
function naAnsValue(key, iso2) {
  return { when: naAnsWhen, cost: naAnsCost, entry: naAnsEntry, health: naAnsHealth, safety: function () { return ['', false]; } }[key](iso2);
}

function naAnswerHtml(iso2) {
  return '<div class="na-ans" role="group" aria-label="' + _esc(_t('doss.glance')) + '" data-na-iso="' + _esc(iso2) + '">' + NA_ANS.map(function (a) {
    const v = naAnsValue(a[0], iso2);
    return '<button type="button" class="na-ans-row" data-na-act="ansJump" data-na-arg="' + a[2] + '">' +
      '<span class="na-ans-l">' + _esc(_t(a[1])) + '</span>' +
      '<span class="na-ans-v" dir="auto" data-na-key="' + a[0] + '">' + _esc(v[0]) + '</span>' + (v[1] ? NA_EST_CHIP : '') +
      '<svg class="na-ans-x" width="12" height="12" viewBox="0 0 24 24" aria-hidden="true"><polyline points="6,9 12,15 18,9" fill="none" stroke="currentColor" stroke-width="2"/></svg></button>';
  }).join('') + '</div>';
}

// The lines follow a new price level or passport without a rebuild of the panel.
function naAnsRefresh() {
  document.querySelectorAll('#tt .na-ans').forEach(function (box) {
    box.outerHTML = naAnswerHtml(box.getAttribute('data-na-iso'));
  });
}

// Open the section, move only the panel, and put the focus on the section heading.
function naAnsJump(key) {
  const tt = document.getElementById('tt');
  const d = tt && tt.querySelector('details[data-na-sec="' + key + '"]');
  if (!d) return;
  d.open = true;
  tt.scrollTop += d.getBoundingClientRect().top - tt.getBoundingClientRect().top - 8;
  const s = d.querySelector('summary');
  if (s) s.focus({ preventScroll: true });
}

// The passport changed: the lines and the visa section of the open country follow. Scroll and focus stay.
function naPassportChanged() {
  const box = document.querySelector('#tt .na-ans'), d = document.querySelector('#tt details[data-na-sec="doss.visa"]');
  if (!box || !d) return;
  naAnsRefresh();
  const b = d.querySelector('.na-dsec-b'), had = b.contains(document.activeElement);
  b.innerHTML = buildVisaSection(box.getAttribute('data-na-iso'));
  if (had) d.querySelector('summary').focus({ preventScroll: true });
}
