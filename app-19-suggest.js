// ─── Suggestions: Surprise me, Similar countries, Best countries for, Best this month (NA-E1) ───
// One rule for all four. A country is suggested only when its safety and its cost are rated and every
// layer in the question is rated too: a missing rating is "unknown", never "good". That also keeps out
// the places where nobody lives (Antarctica and the like), because they hold no ratings at all.
// scripts/test_suggestions.py runs the rule on the real tables; scripts/smoke/suggestions.py drives the controls.

const NA_SUG_DEFAULT = ['safety', 'cost', 'weather'];
// The layers whose rating changes with the month. The test derives this list from the data again.
const NA_SUG_MONTHLY = ['weather', 'beaches', 'crowds'];
const NA_SUG_PASSPORT = ['visa', 'strength'];   // unknown for every country until a passport is chosen
const NA_SUG_SIMILAR = ['safety', 'cost', 'weather', 'internet', 'english', 'healthcare', 'tapwater', 'airquality', 'scam'];
const NA_SUG_MIN_SHARED = 4;

// ── 1. The rule: no page, no globals written. rate(iso2, layer) gives 0 (best) to 3 (worst), or null. ──

// The ratings of one country, or null when safety, cost or one of the asked layers is unknown.
function naSugRatings(iso2, keys, rate) {
  const out = {};
  for (const k of ['safety', 'cost'].concat(keys)) {
    const r = rate(iso2, k);
    if (r === null || r === undefined || isNaN(r)) return null;
    out[k] = r;
  }
  return out;
}

// Layers with no rating anywhere (visa without a passport) cannot be part of a question.
function naSugUsable(keys, isos, rate) {
  const used = keys.filter(k => isos.some(i => rate(i, k) !== null));
  return { used: used, dropped: keys.filter(k => used.indexOf(k) < 0) };
}

// Best first: no weak point beats a low total, then the total, then the name. limit: worst level allowed per layer.
function naSugRank(isos, keys, rate, nameOf, limit) {
  const rows = [];
  isos.forEach(iso2 => {
    const r = naSugRatings(iso2, keys, rate);
    if (!r || (limit && keys.some(k => r[k] > limit[k]))) return;
    const v = keys.map(k => r[k]);
    rows.push({ iso2: iso2, r: r, worst: Math.max.apply(null, v), sum: v.reduce((a, b) => a + b, 0), name: nameOf(iso2) });
  });
  return rows.sort((a, b) => a.worst - b.worst || a.sum - b.sum || a.name.localeCompare(b.name));
}

// Equal rows form one group, so a tie is never shown as an order. Whole groups, until `least` rows are in.
function naSugGroups(rows, least) {
  const groups = [];
  let n = 0;
  for (const row of rows) {
    const last = groups[groups.length - 1];
    if (last && last[0].worst === row.worst && last[0].sum === row.sum) { last.push(row); n++; continue; }
    if (n >= least) break;
    groups.push([row]); n++;
  }
  return groups;
}

// Nearest ratings, compared only where both countries are rated: the mean squared difference.
// A candidate shares all the target's ratings but one, so a thinly rated country is not "near" by luck.
function naSugSimilar(iso2, isos, rate, nameOf, count) {
  const mine = NA_SUG_SIMILAR.filter(k => rate(iso2, k) !== null);
  const need = Math.max(NA_SUG_MIN_SHARED, mine.length - 1);
  if (mine.length < NA_SUG_MIN_SHARED) return [];
  const rows = [];
  isos.forEach(code => {
    if (code === iso2 || !naSugRatings(code, [], rate)) return;
    const both = mine.filter(k => rate(code, k) !== null);
    if (both.length < need) return;
    const d = both.reduce((s, k) => s + Math.pow(rate(iso2, k) - rate(code, k), 2), 0) / both.length;
    rows.push({ iso2: code, dist: d, shared: both, name: nameOf(code) });
  });
  rows.sort((a, b) => a.dist - b.dist || b.shared.length - a.shared.length || a.name.localeCompare(b.name));
  return rows.slice(0, count);
}

// ── 2. The page ──

function naSugIsos() {
  const seen = new Set();
  if (typeof _geoData === 'undefined' || !_geoData || !_geoData.features) return [];
  _geoData.features.forEach(f => { const i = getIso2(f.properties); if (/^[A-Z]{2}$/.test(i || '')) seen.add(i); });
  return Array.from(seen);
}
function naSugName(iso2) { return naLocalCountry(iso2) || countryNames[iso2] || COUNTRY_NAMES[iso2] || iso2; }
function naSugActive() { return Array.from(activeLayers).filter(k => GEOGRAPHIC_LAYERS.has(k)); }

// The time in the question, in the reader's language. Empty when the answer is the same all year.
function naSugPeriod(keys) {
  if (!keys.some(k => NA_SUG_MONTHLY.indexOf(k) >= 0)) return '';
  if (yearMode) return _t('best.avg');
  const months = selectedMonths.size > 1 ? Array.from(selectedMonths).sort((a, b) => a - b) : [activeMonth];
  const form = months.length > 1 ? 'short' : 'long';
  return months.map(m => {
    try { return new Intl.DateTimeFormat(_lang, { month: form, timeZone: 'UTC' }).format(new Date(Date.UTC(2026, m, 15))); }
    catch (_e) { return MONTHS_F[m]; }
  }).join(', ');
}

// "Safety: Lower concern · Cost: Budget · Weather: Excellent (December)": the very words of the map key.
function naSugReason(r, keys) {
  const when = naSugPeriod(keys);
  return keys.map(k => {
    const words = LAYER_LABELS[k] || (LAYERS[k] && LAYERS[k].levels) || [];
    return _layerName(k) + ': ' + (words[r[k]] || r[k]) + (when && NA_SUG_MONTHLY.indexOf(k) >= 0 ? ' (' + when + ')' : '');
  }).join(' · ');
}
function naSugDropped(keys) {
  return keys.length && !selectedNationality && keys.every(k => NA_SUG_PASSPORT.indexOf(k) >= 0)
    ? _t('sug.needPass').replace('{l}', keys.map(_layerName).join(', ')) : '';
}

// Opens the country. A second press on the country already open must not close it (toggleTooltip would).
function naSugOpen(iso2) {
  const tt = document.getElementById('tt');
  if (_activeTooltipKey === 'country:' + iso2 && tt && tt.style.display !== 'none') {
    const c = COUNTRY_CENTERS[iso2];
    if (c && map) map.flyTo(c, 5, { duration: 1.0 });
    tt.focus();
    return;
  }
  na_openCountryDossier(iso2);
}

const _naSugSeen = [];   // the last places drawn, so that pressing again shows somewhere new
function _surpriseMe() {
  const isos = naSugIsos();
  if (!isos.length) { showToast(_t('sug.loading')); return; }
  const ask = naSugUsable(naSugActive(), isos, countryLayerRating);
  // Safety is always part of a surprise: nobody asked for this country by name.
  const keys = ask.used.length ? ['safety'].concat(ask.used.filter(k => k !== 'safety')) : NA_SUG_DEFAULT;
  const limit = {};
  keys.forEach(k => { limit[k] = 1; });
  const rows = naSugRank(isos, keys, countryLayerRating, naSugName, limit);
  if (!rows.length) { showToast(_t('sug.none'), 6000); return; }
  const fresh = rows.filter(x => _naSugSeen.indexOf(x.iso2) < 0 && _activeTooltipKey !== 'country:' + x.iso2);
  const from = fresh.length ? fresh : rows;
  const pick = from[Math.floor(Math.random() * from.length)];
  _naSugSeen.push(pick.iso2);
  if (_naSugSeen.length > 10) _naSugSeen.shift();
  naSugOpen(pick.iso2);
  const note = naSugDropped(ask.dropped);
  showToast(_countryFlag(pick.iso2) + ' ' + pick.name + '. ' + naSugReason(pick.r, keys) + ' (ESTIMATED)' + (note ? '. ' + note : ''), 9000);
}

// The last row of the country panel.
function naSimilarHtml(iso2) {
  const rows = naSugSimilar(iso2, naSugIsos(), countryLayerRating, naSugName, 5);
  if (!rows.length) return '';
  return '<div class="na-sim"><h4>' + _esc(_t('sug.similar')) + ' ' + NA_EST_CHIP + '</h4><div class="na-sim-row">' +
    rows.map(s => '<button type="button" class="na-sim-btn" data-na-act="openSuggested" data-na-arg="' + _esc(s.iso2) + '">' +
      _countryFlag(s.iso2) + ' ' + _esc(s.name) + '</button>').join('') +
    '</div><p>' + _esc(_t('sug.simNote')) + '</p></div>';
}

// One row of a list: flag, name and the reason underneath. It opens the country.
function naSugRow(row, keys, colour) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'na-sug-row';
  b.dataset.naAct = 'openSuggested';
  b.dataset.naArg = row.iso2;
  if (colour) {
    const s = document.createElement('span');
    s.className = 'best-swatch';
    s.style.background = colour;
    b.appendChild(s);
  }
  const t = document.createElement('span'), why = document.createElement('small');
  t.textContent = _countryFlag(row.iso2) + ' ' + row.name;
  why.textContent = naSugReason(row.r, keys);
  t.appendChild(why);
  b.appendChild(t);
  b.addEventListener('mouseenter', () => highlightCountry(row.iso2));
  b.addEventListener('mouseleave', () => unhighlightCountry(row.iso2));
  return b;
}
function naSugLine(tag, text) { const e = document.createElement(tag); e.className = 'na-sug-line'; e.textContent = text; return e; }

// ── Best countries for … ──
const NA_BFX_LAYERS = ['weather', 'safety', 'cost', 'internet', 'english', 'healthcare', 'tapwater', 'airquality', 'femalesafety',
  'nightlife', 'scam', 'malaria', 'lgbtq', 'nomad', 'cannabis', 'kids', 'beaches'];

function _initBestForXPanel() {
  const old = document.getElementById('best-for-x-panel');
  if (old && old.dataset.lang === _lang) return;
  if (old) old.remove();   // built in another language
  const panel = document.createElement('div');
  panel.id = 'best-for-x-panel';
  panel.dataset.lang = _lang;
  panel.style.display = 'none';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-labelledby', 'bfx-title');
  let html = '<div id="bfx-head"><h3 id="bfx-title">' + _esc(_t('bfx.title')) + '</h3>' +
    '<button type="button" id="bfx-close" data-na-act="closeBestForX" aria-label="' + _esc(_t('common.close')) + '">✕</button></div>' +
    '<p>' + _esc(_t('bfx.hint')) + '</p>';
  for (let i = 0; i < 3; i++) {
    const pick = _t('bfx.pick').replace('{n}', i + 1);
    html += '<div class="bfx-row"><select id="bfx-layer-' + i + '" aria-label="' + _esc(pick) + '"><option value="">' + _esc(pick) + '</option>' +
      NA_BFX_LAYERS.map(k => '<option value="' + k + '">' + LAYERS[k].emoji + ' ' + _esc(_layerName(k)) + '</option>').join('') + '</select>' +
      '<select id="bfx-max-' + i + '" aria-label="' + _esc(pick + ': ' + _t('bfx.level')) + '">' +
      [0, 1, 2, 3].map(v => '<option value="' + v + '"' + (v === 1 ? ' selected' : '') + '>' + _esc(_t('bfx.lim' + v)) + '</option>').join('') + '</select></div>';
  }
  html += '<button type="button" id="bfx-run">' + _esc(_t('bfx.run')) + '</button><div id="bfx-results" role="region" aria-live="polite"></div>';
  panel.innerHTML = html;
  document.body.appendChild(panel);
  document.getElementById('bfx-run').addEventListener('click', _runBestForX);
}

function _runBestForX() {
  const out = document.getElementById('bfx-results'), limit = {}, isos = naSugIsos();
  if (!out) return;
  for (let i = 0; i < 3; i++) {
    const k = document.getElementById('bfx-layer-' + i).value, max = parseInt(document.getElementById('bfx-max-' + i).value, 10);
    if (k) limit[k] = k in limit ? Math.min(limit[k], max) : max;
  }
  const keys = Object.keys(limit);
  out.textContent = '';
  if (!keys.length || !isos.length) { out.appendChild(naSugLine('p', _t(keys.length ? 'sug.loading' : 'bfx.need'))); return; }
  const rows = naSugRank(isos, keys, countryLayerRating, naSugName, limit);
  if (!rows.length) { out.appendChild(naSugLine('p', _t('bfx.none'))); return; }
  out.appendChild(naSugLine('p', _t('bfx.count').replace('{n}', rows.length) + ' (ESTIMATED)'));
  naSugGroups(rows, rows.length).forEach((g, i) => {
    if (i) out.appendChild(document.createElement('hr'));   // a line between levels; inside a level the order is A to Z
    g.forEach(row => out.appendChild(naSugRow(row, keys)));
  });
  const panel = document.getElementById('best-for-x-panel');
  panel.scrollTop = out.offsetTop - document.getElementById('bfx-head').offsetHeight;
}

function _toggleBestForXPanel() {
  const was = document.getElementById('best-for-x-panel');
  const open = !was || was.style.display === 'none';
  _initBestForXPanel();
  const panel = document.getElementById('best-for-x-panel'), bar = document.getElementById('topbar');
  // Under the layer bar, whose height differs by screen width.
  if (open && bar) panel.style.setProperty('--bfx-top', Math.max(96, Math.round(bar.getBoundingClientRect().bottom) + 8) + 'px');
  panel.style.display = open ? 'block' : 'none';
}

// ── Best in the chosen month (inside the map key). Opening and closing: app-07-sections.js. ──
function updateBestPanel() {
  const toggle = document.getElementById('best-toggle'), list = document.getElementById('best-panel-list');
  if (!toggle || !list) return;
  const isos = naSugIsos();
  const ask = naSugUsable(naSugActive(), isos, countryLayerRating);
  list.textContent = '';
  toggle.style.display = naSugActive().length && isos.length ? 'flex' : 'none';
  if (toggle.style.display === 'none') { _setBestOpen(false); return; }
  const when = naSugPeriod(ask.used);
  document.getElementById('best-toggle-label').textContent = _t('best.for').replace('{m}', when || _t('best.all'));
  const note = naSugDropped(ask.dropped);
  if (note) list.appendChild(naSugLine('li', note));
  if (ask.used.length) {
    naSugGroups(naSugRank(isos, ask.used, countryLayerRating, naSugName), 7).forEach((g, i) => {
      list.appendChild(naSugLine('li', _t(i ? 'best.next' : 'best.top').replace('{n}', g.length) + (g.length > 1 ? ' (' + _t('best.same') + ')' : '')));
      g.forEach(row => {
        const li = document.createElement('li');
        li.appendChild(naSugRow(row, ask.used, naRamp()[row.worst]));
        list.appendChild(li);
      });
    });
  }
  autoExpandBestPanel();   // on the first load only, so that the list is found
}
// After a language change: the monthly list, and the finder with its choices kept.
function naSugLanguage() {
  updateBestPanel();
  const panel = document.getElementById('best-for-x-panel');
  if (!panel) return;
  const shown = panel.style.cssText, ran = document.getElementById('bfx-results').childElementCount > 0;
  const was = Array.from(panel.querySelectorAll('select')).map(s => [s.id, s.value]);
  _initBestForXPanel();
  was.forEach(w => { document.getElementById(w[0]).value = w[1]; });
  if (ran) _runBestForX();
  document.getElementById('best-for-x-panel').style.cssText = shown;
}
// The map can be ready before this file has run on a slow connection: app-09-boot.js then skipped the call.
if (naSugIsos().length) updateBestPanel();
