'use strict';

// ─── Enriched country dossier sections (always rendered, layer-independent) ─────
function _fmtPop(n) {
  if (typeof n !== 'number' || !isFinite(n)) return null;
  if (n >= 1e9) return (n / 1e9).toFixed(n >= 1e10 ? 0 : 1).replace(/\.0$/, '') + 'B';
  if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace(/\.0$/, '') + 'M';
  if (n >= 1e3) return Math.round(n / 1e3) + 'K';
  return String(n);
}

// "At a glance" fact grid: capital, population, currency, languages, power,
// calling code, driving side, region. Renders any subset that has data.
function buildCountryFactsSection(iso2) {
  var F   = (typeof COUNTRY_FACTS   !== 'undefined') ? COUNTRY_FACTS[iso2]   : null;
  var cap = (typeof COUNTRY_CAPITALS !== 'undefined') ? COUNTRY_CAPITALS[iso2] : null;
  if (!F && !cap) return '';
  F = F || {};
  function fact(ico, label, val, title) {
    if (val === null || val === undefined || val === '') return '';
    var t = title ? ' title="' + _esc(title) + '"' : '';
    return '<div class="na-fact"' + t + '><span class="na-fact-ico">' + ico + '</span>' +
      '<span class="na-fact-body"><span class="na-fact-label">' + label + '</span>' +
      '<span class="na-fact-val">' + val + '</span></span></div>';
  }
  var popVal = (typeof F.pop === 'number') ? _fmtPop(F.pop) : null;
  var popTitle = (typeof F.pop === 'number') ? (F.pop.toLocaleString() + (F.popYear ? ' (' + F.popYear + ')' : '')) : '';
  var popStr = popVal ? (popVal + (F.popYear ? ' <span class="na-fact-sub">' + F.popYear + '</span>' : '')) : null;
  var curStr = (F.cur && F.cur.code)
    ? (_esc(F.cur.sym || '') + ' ' + _esc(F.cur.code) + (F.cur.name ? ' <span class="na-fact-sub">' + _esc(F.cur.name) + '</span>' : ''))
    : ((typeof CURRENCY !== 'undefined' && CURRENCY[iso2]) ? _esc(CURRENCY[iso2]) : null);
  var langStr  = (F.langs && F.langs.length) ? _esc(F.langs.join(', ')) : null;
  var plugStr  = (F.plugs && F.plugs.length)
    ? ('Type ' + F.plugs.map(_esc).join(' / ') + (F.volt ? ' <span class="na-fact-sub">' + _esc(F.volt) + (F.freq ? ' ' + _esc(F.freq) : '') + '</span>' : ''))
    : null;
  var driveStr = F.drive ? (F.drive === 'left' ? 'Left-hand' : 'Right-hand') : null;
  var callStr  = F.call ? _esc(F.call) : null;
  var grid = fact(naIconHtml('columns'), _esc(_t('doss.capital')), cap ? _esc(cap) : null)
    + fact(naIconHtml('users'), _esc(_t('doss.population')), popStr, popTitle)
    + fact(naIconHtml('cost'), _esc(_t('doss.currency')), curStr)
    + fact(naIconHtml('speech'), _esc(_t('doss.languages')), langStr)
    + fact(naIconHtml('plug'), _esc(_t('doss.power')), plugStr)
    + fact(naIconHtml('phone'), _esc(_t('doss.calling')), callStr)
    + fact(naIconHtml('car'), _esc(_t('doss.driving')), driveStr)
    + fact(naIconHtml('compass'), _esc(_t('doss.region')), F.region ? _esc(F.region) : null);
  // R8: area, government and domain from open data (app-16-facts.js). What is not recorded is one sentence below.
  if (typeof naFactsRows === 'function') grid += naFactsRows(iso2);
  if (!grid) return '';
  return '<div class="na-facts"><div class="na-facts-grid">' + grid + '</div>' +
    '<div class="na-facts-miss" data-na-iso="' + _esc(iso2) + '">' + naFactsMissing(iso2) + '</div>' +
    '<div class="na-fact-sub" data-nas="margin-top:4px;font-size:12px;color:var(--tx-quiet)">All figures here are ESTIMATED: not yet checked against three sources. Area, government and domain: Wikidata (CC0).</div></div>';
}

// Prominent emergency-numbers band (safety-critical, visually distinct).
function buildEmergencySection(iso2) {
  var F = (typeof COUNTRY_FACTS !== 'undefined') ? COUNTRY_FACTS[iso2] : null;
  if (!F || !F.emerg) return '';
  var e = F.emerg, items = [];
  if (e.all)    items.push(['General', e.all]);
  if (e.police) items.push(['Police', e.police]);
  if (e.amb)    items.push(['Ambulance', e.amb]);
  if (e.fire)   items.push(['Fire', e.fire]);
  if (!items.length) return '';
  var chips = items.map(function (it) {
    return '<span class="na-emg-chip"><span class="na-emg-k">' + _esc(it[0]) + '</span><span class="na-emg-n">' + _esc(it[1]) + '</span></span>';
  }).join('');
  return '<div class="na-emergency"><span class="na-emg-ico">' + naIconHtml('sos') + '</span><div class="na-emg-body">' +
    '<div class="na-emg-chips">' + chips + '</div>' +
    '<div class="na-emg-note" data-nas="font-size:12px;color:var(--tx-goldq);margin-top:4px;letter-spacing:0.3px">ESTIMATED: not yet checked against three sources. Confirm locally: emergency numbers can change.</div>' +
    '</div></div>';
}

// Additional traveler dossier content (tap water, etiquette, getting around,
// connectivity, money & payments). Renders only when COUNTRY_EXTRA is present.
function buildExtraSection(iso2) {
  if (typeof COUNTRY_EXTRA === 'undefined' || !COUNTRY_EXTRA[iso2]) return '';
  var E = COUNTRY_EXTRA[iso2];
  var h = '';
  // Tap water is told once, in the health section (naTapWaterHtml, app-16-facts.js).
  function block(key, icon, inner) {
    return '<div class="na-extra-block"><div class="na-extra-h">' + icon + ' ' + _esc(_t(key)) + '</div>' +
           '<div class="na-extra-p">' + inner + '</div></div>';
  }
  var blocks = '';
  if (E.etiquette && E.etiquette.length) {
    blocks += block('doss.etiquette', naIconHtml('handshake'), '<ul class="na-extra-ul">' +
      E.etiquette.map(function (x) { return '<li>' + _esc(x) + '</li>'; }).join('') + '</ul>');
  }
  if (E.transport)     blocks += block('doss.transport', naIconHtml('taxi'), _esc(E.transport));
  if (E.connectivity)  blocks += block('doss.connectivity', naIconHtml('wifi'), _esc(E.connectivity));
  if (E.payments)      blocks += block('doss.payments', naIconHtml('card'), _esc(E.payments));
  if (blocks) h += '<div class="na-extra-grid">' + blocks + '</div>';
  return h ? '<div class="na-extra-wrap">' + h + '</div>' : '';
}

// Resolve a country's primary language to a PHRASES_BY_LANG key.
function _phraseLangFor(iso2) {
  var F = (typeof COUNTRY_FACTS !== 'undefined') ? COUNTRY_FACTS[iso2] : null;
  if (!F || !F.langs || !F.langs.length || typeof PHRASES_BY_LANG === 'undefined') return null;
  var SYN = {
    'Mandarin': 'Mandarin Chinese', 'Chinese': 'Mandarin Chinese', 'Cantonese': 'Mandarin Chinese',
    'Farsi': 'Persian (Farsi)', 'Persian': 'Persian (Farsi)', 'Dari': 'Persian (Farsi)',
    'Tagalog': 'Filipino (Tagalog)', 'Filipino': 'Filipino (Tagalog)',
    'Castilian': 'Spanish', 'Serbian': 'Serbian/Croatian', 'Croatian': 'Serbian/Croatian',
    'Bosnian': 'Serbian/Croatian', 'Montenegrin': 'Serbian/Croatian',
  };
  for (var i = 0; i < F.langs.length; i++) {
    var L = F.langs[i];
    if (PHRASES_BY_LANG[L]) return L;
    if (SYN[L] && PHRASES_BY_LANG[SYN[L]]) return SYN[L];
  }
  return null;
}

// Traveler phrasebook for the country's primary language: 5 essential phrases
// up-front, the rest plus numbers in an expandable section.
function buildPhrasebookSection(iso2) {
  var lang = _phraseLangFor(iso2);
  var P = lang ? PHRASES_BY_LANG[lang] : null;
  if (!P || !P.phrases || !P.phrases.length) return '<div class="na-phrasebook na-ph-nodata">' + naMissing([_t('doss.phrasebook')]) + '</div>';
  function row(p) {
    return '<tr><td class="na-ph-en">' + _esc(p.en || '') + '</td><td class="na-ph-loc">' +
      _esc(p.loc || '') + (p.pron ? ' <span class="na-ph-pron">' + _esc(p.pron) + '</span>' : '') + '</td></tr>';
  }
  var preview = P.phrases.slice(0, 5).map(row).join('');
  var rest    = P.phrases.slice(5).map(row).join('');
  var nums = (P.numbers && P.numbers.length)
    ? '<div class="na-ph-nums-h">Numbers</div><div class="na-ph-nums">' + P.numbers.map(function (n) {
        return '<span class="na-ph-num"><b>' + _esc(String(n.n)) + '</b> ' + _esc(n.loc || '') +
          (n.pron ? ' <span class="na-ph-pron">' + _esc(n.pron) + '</span>' : '') + '</span>';
      }).join('') + '</div>'
    : '';
  var nativeName = P.native ? ' <span class="na-ph-native">' + _esc(P.native) + '</span>' : '';
  return '<div class="na-phrasebook"><div class="na-ph-lang">' + _esc(lang) + nativeName + '</div>' +
    '<table class="na-ph-table"><tbody>' + preview + '</tbody></table>' +
    ((rest || nums)
      ? '<details class="na-ph-more"><summary>More phrases &amp; numbers</summary>' +
        (rest ? '<table class="na-ph-table"><tbody>' + rest + '</tbody></table>' : '') + nums + '</details>'
      : '') +
    '</div>';
}

// Wrap a country-info section in a uniform, collapsible <details> shell with a
// translated header and a chevron. Empty sections render nothing. All sections
// default to open; the user can minimise/maximise each one independently.
// opts.est puts the ESTIMATED chip in the header (sections that carry no label of their own).
// opts.info puts the short informational-only line at the top of the body (visa, health and safety, NA-D1).
function _dsec(titleKey, inner, opts) {
  if (!inner) return '';
  opts = opts || {};
  var open = (opts.open === false) ? '' : ' open';
  var cls = 'na-dsec' + (opts.cls ? ' ' + opts.cls : '');
  return '<details class="' + cls + '" data-na-sec="' + titleKey + '"' + open + '>' +
    '<summary class="na-dsec-h"><span class="na-dsec-t">' + _esc(_t(titleKey)) + '</span>' + (opts.est ? NA_EST_CHIP : '') +
    '<svg class="na-dsec-x" width="12" height="12" viewBox="0 0 24 24" aria-hidden="true"><polyline points="6,9 12,15 18,9" fill="none" stroke="currentColor" stroke-width="2"/></svg>' +
    '</summary><div class="na-dsec-b">' + (opts.info ? '<p class="na-dsec-info">' + _esc(_t('doss.infoOnly')) + '</p>' : '') + inner + '</div></details>';
}

function buildCountryTooltip(iso2) {
  // The prose tables load after boot (data-detail.js). Built before they exist, this dossier lacks
  // the prose: start the load now, and _naDetailArrived rebuilds the open dossier when it lands.
  if (typeof COUNTRY_FACTS === 'undefined') { _naDossierWantsDetail = true; _naEnsureDetail(); }
  // Enriched dossier renders ALWAYS: country facts, history and phrasebook show
  // even with no active layer; only the per-layer rows/sections gate on activeLayers.
  // Robust name: countryNames is missing a few entries (e.g. FR): fall back to
  // COUNTRY_NAMES so the title and Plan/Book links read the real country name.
  const name = countryNames[iso2] || (typeof COUNTRY_NAMES !== 'undefined' && COUNTRY_NAMES[iso2]) || iso2;
  const _cc = (typeof COUNTRY_CENTERS !== 'undefined' && COUNTRY_CENTERS[iso2]) || null;
  const curr = (typeof CURRENCY !== 'undefined' && CURRENCY[iso2]) ? ` <span data-nas="font-size:12px;color:var(--tx-gold);font-weight:400;letter-spacing:0.6px">${CURRENCY[iso2]}</span>` : '';
  // Per-layer rows only when a layer is active; the enriched facts/history/
  // phrasebook below carry the dossier in clean-open (no-layer) mode.
  const layerRows = (activeLayers.size > 0) ? buildLayerRows(CD[iso2] || {}, {iso2}) : '';
  const rows = (activeLayers.size > 0)
    ? ((CD[iso2] && !naNoWeatherRow(layerRows)) || layerRows.indexOf('class="ttr"') >= 0 ? layerRows : naMissing([_t('doss.layers')]))
    : '';
  const costSection    = buildCostDetailsSection(iso2);
  const healthSection  = buildHealthSection(iso2);
  const climateSection = buildClimateWheelSection(iso2);
  const safetySection  = buildSafetySection(iso2);
  const visaSection    = buildVisaSection(iso2);
  const tippingSection  = activeLayers.has('tipping') ? _buildTippingTooltip(iso2) : '';
  const languageSection = buildLanguageSection(iso2);
  const factsSection     = (typeof buildCountryFactsSection === 'function') ? buildCountryFactsSection(iso2) : '';
  const emergencySection = (typeof buildEmergencySection === 'function') ? buildEmergencySection(iso2) : '';
  const historySection   = (typeof buildHistorySection === 'function') ? buildHistorySection(iso2) : '';
  const extraSection      = (typeof buildExtraSection === 'function') ? buildExtraSection(iso2) : '';
  const phrasebookSection = (typeof buildPhrasebookSection === 'function') ? buildPhrasebookSection(iso2) : '';
  const unitToggle = `<button class="na-unit-master" data-na-act="toggleUnits" title="Toggle all units: temperature, distance, elevation">${(typeof _unitsAreImperial === 'function' && _unitsAreImperial()) ? '°F · mi' : '°C · km'}</button>`;
  const tzSection      = buildTimezoneSection(iso2);
  const holSection     = buildHolidaysSection(iso2);
  const journalSection = buildJournalSection(iso2);
  const isPinned    = pinnedCountries.includes(iso2);
  // Action cluster lives at the bottom-right of the dossier header: Compare,
  // Wishlist, and Add-to-trip (drops a trip-planner pin at the country centre).
  const headerActions = `<div class="tt-head-actions">
    <button class="tt-hact tt-pin-btn${isPinned ? ' pinned' : ''}" data-iso2="${iso2}" title="${_esc(_t('act.compare'))}" aria-label="${_esc(_t('act.compare'))}" aria-pressed="${isPinned ? 'true' : 'false'}" data-na-act="togglePin" data-na-arg="${_esc(iso2)}">&#x21C4;</button>
    <button class="tt-hact tt-wish${_wishlist.has(iso2) ? ' on' : ''}" id="btn-wishlist-${iso2}" title="${_esc(_t('act.wishlist'))}" aria-label="${_esc(_t('act.wishlist'))}" aria-pressed="${_wishlist.has(iso2) ? 'true' : 'false'}">${_wishlist.has(iso2) ? '♥' : '♡'}</button>
    <button class="tt-hact" title="${_esc(_t('act.addPin'))}" aria-label="${_esc(_t('act.addPin'))}" data-na-act="addTripPin" data-na-arg="${_esc(iso2)}" data-na-name="${_esc(name || '')}">${naIconHtml('pin')}</button>
  </div>`;
  const pinSection = '';
  const ctx = getActiveContext();
  const ctxLabels = {
    roads:    '🛣 Roads Active: click roads for details',
    rail:     '🚆 Rail Active: click stations for details',
    trails:   '🥾 Trails Active: click trail for info',
    natparks: '🌲 Parks Active: click border for info',
    weather:  '🌤 Weather data shown below',
    cost:     '💰 Cost of living data below',
    safety:   '🛡 Safety index below',
    visa:     '🛂 Visa requirements below',
    internet:    '📶 Connectivity data below',
    english:     '🗣 Language & connectivity data below',
    nomad:       '💻 Digital nomad score below',
    healthcare:  '🏥 Healthcare & health data below',
    tapwater:    '💧 Water safety data below',
    airquality:  '🌬 Air quality data below',
    malaria:     '🦟 Disease risk data below',
  };
  const ctxBand = ctxLabels[ctx] && (ctx !== 'weather' || naWeatherYear(iso2))   // no "shown below" over an empty reading
    ? `<div data-nas="background:rgba(201,168,76,0.08);border-bottom:1px solid rgba(201,168,76,0.12);padding:4px 14px;font-size:12px;color:var(--tx-gold);letter-spacing:0.6px">${ctxLabels[ctx]}</div>`
    : '';
  // Reversible visited toggle: tapping marks the country visited; tapping again
  // unmarks it. State and styling are rendered by _renderVisitedControl.
  const _vOn = isVisited(iso2);
  const visitedBtn = `<button data-na-act="toggleVisited" data-na-arg="${_esc(iso2)}" aria-pressed="${_vOn ? 'true' : 'false'}" data-nas="width:100%;margin-top:8px;padding:5px;background:rgba(34,197,94,${_vOn ? '0.16' : '0.08'});border:1px solid rgba(34,197,94,${_vOn ? '0.45' : '0.25'});border-radius:5px;color:var(--tx-good);font-size:12px;cursor:pointer;font-family:var(--fm);letter-spacing:0.6px">${_vOn ? '&#x2713; VISITED: TAP TO UNMARK' : '+ MARK AS VISITED'}</button>`;
  const flag = getFlag(iso2);
  const scoreChip = buildCompositeScore(CD[iso2] || {}, iso2);
  // Similar countries row
  const similarSection = typeof naSimilarHtml === 'function' ? naSimilarHtml(iso2) : '';   // app-19-suggest.js
  return `<div class="tth">
    ${unitToggle}
    <h3 id="tt-name" aria-level="2">${_countryFlag(iso2) ? _countryFlag(iso2) + ' ' : ''}${_esc(name)}${curr}</h3>
    <div class="ts" id="tt-sub">${iso2}</div>
    <div class="tm" id="tt-period">${periodLabel()}</div>
    ${scoreChip}
    ${headerActions}
    ${visitedBtn}
  </div>${naAnswerHtml(iso2)}${ctxBand}
  <div class="ttb" id="tt-body">${_dsec('doss.glance', factsSection, {est: true})}${_dsec('doss.emergency', emergencySection, {cls:'na-dsec-emg', est: true})}${rows ? _dsec('doss.layers', rows, {est: true}) : ''}${_dsec('doss.cost', costSection)}${_dsec('doss.health', healthSection, {est: true, info: true})}${_dsec('doss.language', languageSection, {est: true})}${_dsec('doss.climate', climateSection)}${_dsec('doss.safety', safetySection, {info: true})}${_dsec('doss.tipping', tippingSection)}${_dsec('doss.visa', visaSection, {info: true})}${_dsec('doss.timezone', tzSection, {est: true})}${_dsec('doss.holidays', holSection, {est: true})}${_dsec('doss.history', historySection)}${_dsec('doss.goodToKnow', extraSection, {est: true})}${_dsec('doss.phrasebook', phrasebookSection, {est: phrasebookSection.indexOf('na-ph-nodata') < 0})}${_dsec('doss.journal', journalSection)}
  ${_dsec('intel.title', '<div id="intel-' + _esc(iso2) + '" class="intel-container"></div>', {cls:'na-dsec-intel', est: typeof COUNTRY_INTEL === 'undefined' || !!COUNTRY_INTEL[iso2]})}
  ${_buildPlanBook(name, _cc && _cc[0], _cc && _cc[1])}
  <p class="na-dossier-foot">${_esc(_t('doss.footer'))}</p>
  </div>${pinSection}${similarSection}`;
}

function buildCityTooltip(city) {
  const cname = countryNames[city.country] || city.country;
  const rows = naEstRows(buildLayerRows(city.data, {iso2: city.country}));
  return `<div class="tth">
    <h3 id="tt-name" aria-level="2">${city.name}</h3>
    <div class="ts" id="tt-sub">${cname}</div>
    <div class="tm" id="tt-period">${periodLabel()}</div>
  </div>
  <div class="ttb" id="tt-body">${rows}${_buildPlanBook(city.name, city.lat, city.lng)}</div>`;
}

function buildBorderTooltip(bc) {
  const fromName = countryNames[bc.from] || bc.from;
  const toName   = countryNames[bc.to]   || bc.to;
  const scls = `tt-status-${bc.status}`;
  const hrs = bc.hours ? `<div class="ttdesc" data-nas="margin-top:4px">Hours: ${_esc(bc.hours)}</div>` : '';
  const note = bc.note ? `<div class="ttdesc" data-nas="margin-top:4px">${_esc(bc.note)}</div>` : '';
  return `<div class="tth">
    <h3 id="tt-name" aria-level="2">${_esc(bc.name)}</h3>
    <div class="ts" id="tt-sub">${_esc(fromName)} / ${_esc(toName)}</div>
    <div class="tm" id="tt-period">BORDER CROSSING, ESTIMATED</div>
  </div>
  <div class="ttb" id="tt-body">
    <div class="ttr">
      <div class="ttstrip" data-nas="background:${{open:'#22d3ee',restricted:'#f59e0b',closed:'#ef4444'}[bc.status]}"></div>
      <div class="tti">
        <div class="ttln">Status</div>
        <div class="ttrat ${scls}">${bc.status.toUpperCase()}</div>
        ${hrs}${note}
      </div>
    </div>
  </div>`;
}

// Clickable path back to the COUNTRY from a sub-national tooltip: once a
// covered country's provinces/counties intercept map clicks, this button is
// how the traveller still reaches the full country guide.
function _countryGuideBtn(iso2, countryName) {
  if (!/^[A-Za-z]{2}$/.test(iso2 || '')) return '';
  const flag = getFlag(iso2);
  return `<button type="button" class="tt-open-country" data-na-act="openCountry" data-na-arg="${iso2}">` +
    `${flag ? flag + ' ' : ''}${_esc(countryName || iso2)} · ${_esc(_t('tt.countryGuide'))} →</button>`;
}

function buildAdmin1Tooltip(iso2, subCode, stateName, countryName) {
  if (activeLayers.size === 0) return null;
  const d1 = subCode ? _cdA1(subCode) : null;
  const d2 = CD[iso2];
  const merged = d1 ? Object.assign({}, d2, d1) : d2;
  const layerRows = merged ? buildLayerRows(merged, {iso2}) : '';
  const rows = merged && !naNoWeatherRow(layerRows)
    ? naEstRows(layerRows)
    : '<div data-nas="color:var(--tx-soft);font-size:12px;padding:4px 0">No travel data available for this region.</div>';
  const _a1Flag = getFlag(iso2);
  return `<div class="tth">
    <h3 id="tt-name" aria-level="2">${_a1Flag ? _a1Flag + ' ' : ''}${stateName || countryName}</h3>
    <div class="ts" id="tt-sub">${stateName ? countryName : iso2}</div>
    <div class="tm" id="tt-period">${periodLabel()}</div>
  </div>
  ${_countryGuideBtn(iso2, countryName)}
  <div class="ttb" id="tt-body">${rows}</div>`;
}

function buildAdmin2Tooltip(shapeID, parentAdmin1Code, iso2, districtName, stateName, countryName) {
  if (activeLayers.size === 0) return null;
  const d2 = (typeof CD_A2 !== 'undefined' && shapeID) ? CD_A2[shapeID] : null;   // data-admin2.js may not have arrived yet
  const d1 = parentAdmin1Code ? _cdA1(parentAdmin1Code) : null;
  const d0 = CD[iso2];
  // Merge with lowest-granularity data first so admin-2 overrides admin-1 overrides country
  const merged = Object.assign({}, d0 || {}, d1 || {}, d2 || {});
  const hasData = Object.keys(merged).some(k => Array.isArray(merged[k]));
  const layerRows = hasData ? buildLayerRows(merged, { iso2 }) : '';
  const rows = hasData && !naNoWeatherRow(layerRows)
    ? naEstRows(layerRows)
    : '<div data-nas="color:var(--tx-soft);font-size:12px;padding:4px 0">No travel data available for this district.</div>';
  const sub = [districtName ? (stateName || null) : null, countryName].filter(Boolean).join(' · ');
  const _a2Flag = getFlag(iso2);
  return `<div class="tth">
    <h3 id="tt-name" aria-level="2">${_a2Flag ? _a2Flag + ' ' : ''}${districtName || stateName || countryName}</h3>
    <div class="ts" id="tt-sub">${sub}</div>
    <div class="tm" id="tt-period">${periodLabel()}</div>
  </div>
  ${_countryGuideBtn(iso2, countryName)}
  <div class="ttb" id="tt-body">${rows}</div>`;
}

// ─── Legend ───────────────────────────────────────────────────────────────────
function updateLegend() {
  const legend = document.getElementById('legend');
  const body   = document.getElementById('legend-body');
  const active = [...activeLayers];
  const anyTransport = Object.values(TRANSPORT_LAYERS).some(d => d.active);

  const anyPOI = Object.values(POI_LAYERS).some(d => d.active);
  if (active.length === 0 && !showBorders && !anyTransport && !_tzActive && !anyPOI && !_naVisitors.active) {
    legend.style.display = 'none';
    return;
  }
  legend.style.display = 'block';

  // Update legend title + sync layer picker + sync category buttons
  const geoLayers = active.filter(k => LAYERS[k] && GEOGRAPHIC_LAYERS.has(k));
  const layerBtn  = document.getElementById('legend-layer-btn');
  const h4        = document.getElementById('legend-title');
  const titleText = geoLayers.length === 1
    ? LAYERS[geoLayers[0]].emoji + '  ' + _layerName(geoLayers[0]).toUpperCase()
    : geoLayers.length > 1 ? '⊕  COMBINED VIEW' : 'FIELD GUIDE';

  if (layerBtn) {
    layerBtn.textContent = titleText;
  } else if (h4) {
    const firstText = [...h4.childNodes].find(n => n.nodeType === 3);
    if (firstText) firstText.textContent = titleText;
    else h4.insertBefore(document.createTextNode(titleText), h4.firstChild);
  }
  document.querySelectorAll('.llp-item').forEach(item => {
    item.classList.toggle('active', _naLayerOn(item.dataset.key));
  });
  syncCatButtons();

  let html = '';
  // Combined View: explain the on-map enamel chips so the multi-layer glyphs are
  // discoverable, then a decode key mapping each chip's emoji to its layer.
  if (geoLayers.length > 1) {
    const cvdOn = (typeof window !== 'undefined' && window._naPalette === 'cvd');
    html += `<div class="legend-glyph-hint" data-nas="font-size:12px;line-height:1.35;color:var(--na-text-secondary,#a89060);padding:2px 0 6px;letter-spacing:.2px">Each country shows one chip per layer: the chip colour is that layer's score (green → red)${cvdOn ? `, and the corner number is the tier (1 best → 4 worst)` : ``}. Zoom in to reveal them.</div>`;
    html += `<div class="legend-decode-key" data-nas="display:flex;flex-wrap:wrap;gap:4px 8px;padding:0 0 8px;margin-bottom:6px;border-bottom:1px solid rgba(201,168,76,0.10)">`;
    geoLayers.forEach(k => {
      const lyr = LAYERS[k] || {};
      const sym = lyr.emoji || lyr.icon || '•';
      html += `<span data-nas="display:inline-flex;align-items:center;gap:3px;font-size:12px;color:var(--na-text-secondary,#a89060)"><span data-nas="font-size:12px">${sym}</span><span>${_layerName(k)}</span></span>`;
    });
    html += `</div>`;
  }
  active.forEach(key => {
    const layer = LAYERS[key];
    // Visa (sole geo layer, passport chosen): show the 5-tier entry-type legend
    // that matches the choropleth, instead of the collapsed 4-bucket ramp.
    if (key === 'visa' && geoLayers.length === 1 && selectedNationality) {
      html += `<div class="ll">`;
      VISA_LEGEND_ROWS.forEach(row => {
        html += `<div class="lr"><div class="lsw" data-nas="background:${VISA_TYPE_COLORS[row.t]}"></div><span class="llabel">${row.label}</span></div>`;
      });
      html += `<div class="lr"><div class="lsw na-hatch" data-nas="background:repeating-linear-gradient(45deg,#B0BEC5 0 2px,transparent 2px 5px);opacity:.75"></div><span class="llabel" data-nas="color:var(--tx-soft)">No data</span></div>`;
      const fr = naVisaFreshness(VISA_VERIFIED, Date.now());
      html += `<div class="lr na-visa-global" data-state="${fr.state}"><span class="llabel" data-nas="color:var(--tx-gold)">Visa data: ${fr.label}${fr.state === 'estimated' ? ' (no source date)' : ''}</span></div>`;
      html += `</div>`;
      return;
    }
    // Use LAYER_LABELS for display text where available
    const lyrLabels = (typeof LAYER_LABELS !== 'undefined' && LAYER_LABELS[key]) || layer.levels;
    // Tile-overlay layers (e.g. elevation/terrain) have no 0–3 score ramp, so
    // `levels` is undefined. Show a single descriptive row instead of crashing
    // updateLegend(), which previously aborted the whole refresh() (no markers,
    // no overlay) the moment such a layer became active.
    if (!lyrLabels) {
      const nm = (typeof LAYERS !== 'undefined' && LAYERS[key]) ? _layerName(key) : ((layer && (layer.name || layer.label)) || key);
      html += `<div class="ll"><div class="lr"><span class="llabel">${nm}: map overlay</span></div></div>`;
      return;
    }
    html += `<div class="ll">`;
    lyrLabels.forEach((lbl, i) => {
      html += `<div class="lr">
        <div class="lsw" data-nas="background:${(key === 'safety' && activeLayers.size === 1) ? NA_SAF_RAMP[i] : RC2[i]}"></div>
        <span class="llabel">${lbl}</span>
      </div>`;
    });
    html += `<div class="lr">
        <div class="lsw na-hatch" data-nas="background:repeating-linear-gradient(45deg,#B0BEC5 0 2px,transparent 2px 5px);opacity:.75"></div>
        <span class="llabel" data-nas="color:var(--tx-soft)">No data</span>
      </div>`;
    html += `</div>`;
  });
  if (active.length) html += naEst('these levels are not yet checked against three sources.');

  if (activeLayers.has('visa') || activeLayers.has('strength')) {
    const nat = selectedNationality || '';
    const opts = (typeof PASSPORT_NATIONALITIES !== 'undefined')
      ? Object.entries(PASSPORT_NATIONALITIES).map(([c, l]) =>
          '<option value="' + c + '"' + (c === nat ? ' selected' : '') + '>' + l + '</option>')
        .join('')
      : '';
    html += '<div class="ll" id="legend-nat-wrap">'
      + '<div class="ll-name">YOUR PASSPORT</div>'
      + '<select id="legend-passport-sel" data-nas="width:100%;margin-top:4px;background:rgba(201,168,76,0.06);border:1px solid rgba(201,168,76,0.22);border-radius:5px;color:var(--tx-gold);font-family:var(--fm);font-size:12px;padding:4px 6px;cursor:pointer;outline:none">'
      + '<option value="">Select nationality…</option>'
      + opts
      + '</select>'
      + (typeof naPassport2LegendHtml === 'function' ? naPassport2LegendHtml() : '');
    // Banned-entry swatch, only shown when a nationality with banned countries is selected
    const hasBanned = selectedNationality && typeof VISA_DATA !== 'undefined' &&
      Object.values(VISA_DATA).some(d => d[selectedNationality] && d[selectedNationality].t === 'banned');
    if (hasBanned) {
      html += `<div class="lr" data-nas="margin-top:6px;padding-top:5px;border-top:1px solid rgba(201,168,76,0.08)">
        <div class="lsw" data-nas="background:${NA_BANNED_FILL};border:1.5px dashed #cc2222;border-radius:2px"></div>
        <span class="llabel" data-nas="color:var(--tx-bad)">Entry Denied: passport not accepted</span>
      </div>`;
    }
    html += '</div>';
  }

  if (activeLayers.has('beaches')) {
    const beachZoom = map ? map.getZoom() : 0;
    if (beachZoom >= 7) {
      // Live Overpass beach markers: colored by sand/pebble/rock surface
      html += `<div class="ll">
        <div class="ll-name">Beach Locations (Live OSM)</div>
        <div class="lr"><div class="lsw" data-nas="background:#F4D03F;border-radius:50%"></div><span class="llabel">Sandy beach</span></div>
        <div class="lr"><div class="lsw" data-nas="background:#A9A9A9;border-radius:50%"></div><span class="llabel">Pebble / Gravel / Shingle</span></div>
        <div class="lr"><div class="lsw" data-nas="background:#808080;border-radius:50%"></div><span class="llabel">Rock</span></div>
        <div class="lr"><div class="lsw" data-nas="background:#2EC4B6;border-radius:50%"></div><span class="llabel">Other / Unknown surface</span></div>
      </div>`;
    } else if (typeof BEACHES !== 'undefined' && BEACHES.length) {
      // Static curated beach icons for world-zoom overview
      html += `<div class="ll">
        <div class="ll-name">Beach Markers</div>
        <div class="lr"><div class="lsw" data-nas="background:#06b6d4;border-radius:50%"></div><span class="llabel">Open / Year-round</span></div>
        <div class="lr"><div class="lsw" data-nas="background:#f59e0b;border-radius:50%"></div><span class="llabel">Seasonal</span></div>
        <div class="lr"><div class="lsw" data-nas="background:#8b5cf6;border-radius:50%"></div><span class="llabel">Restricted</span></div>
        <div class="lr"><div class="lsw" data-nas="background:#ef4444;border-radius:50%"></div><span class="llabel">Closed</span></div>
        <div data-nas="font-size:12px;color:var(--tx-quiet);margin-top:4px">Zoom in for live worldwide beach data</div>
      </div>`;
    }
  }

  if (showBorders) {
    html += `<div class="ll">
      <div class="ll-name">Border Crossings</div>
      <div class="lr"><div class="lsw-diamond" data-nas="background:#22d3ee"></div><span class="llabel">Open</span></div>
      <div class="lr"><div class="lsw-diamond" data-nas="background:#f59e0b"></div><span class="llabel">Restricted</span></div>
      <div class="lr"><div class="lsw-diamond" data-nas="background:#ef4444"></div><span class="llabel">Closed</span></div>
    </div>`;
  }

  if (anyTransport) {
    const TSWATCH = {
      roads:    { color: '#aaaaaa', label: 'Roads & Paths',    note: 'all classes' },
      rail:     { color: '#4466cc', label: 'Rail & Transit',   note: 'train · metro · tram · cable car' },
      trails:   { color: '#44aa66', label: 'Hiking Trails',    note: 'marked routes' },
      maritime: { color: '#22aabb', label: 'Maritime',         note: 'ferries · sea routes' },
      wildfires:{ color: '#ef4444', label: 'Active Wildfires', note: 'NASA VIIRS thermal anomalies · yesterday' },
      natparks: { color: '#22c55e', label: 'National Parks / Reserves', note: 'green border polygons · OSM' },
    };
    html += `<div class="ll"><div class="ll-name">Transport Layers</div>`;
    Object.entries(TRANSPORT_LAYERS).forEach(([key, def]) => {
      if (!def.active) return;
      const s = TSWATCH[key];
      if (!s) return;
      if (def.vector) {
        // natparks: show a line swatch (polygon border)
        html += `<div class="lr">
          <div class="lsw-line" data-nas="background:${s.color}"></div>
          <div><span class="llabel">${s.label}</span><span class="llabel-note">${s.note}</span></div>
        </div>`;
      } else {
        html += `<div class="lr">
          <div class="lsw-line" data-nas="background:${s.color}"></div>
          <div><span class="llabel">${s.label}</span><span class="llabel-note">${s.note}</span></div>
        </div>`;
      }
      // Rail: show stop dot legend entry when zoom ≥ 7
      if (key === 'rail' && map && map.getZoom() >= 7) {
        html += `<div class="lr">
          <div class="lsw" data-nas="background:#3b82f6;border-radius:50%"></div>
          <span class="llabel">Station / stop dots</span>
        </div>`;
      }
    });
    html += `</div>`;
  }

  // ── Timezone choropleth legend ─────────────────────────────────────────────
  // The timezone layer uses 9 categorical colors cycling every 9 UTC hours so
  // adjacent zones always differ. Each swatch shows the UTC offsets it covers.
  if (_tzActive) {
    const TZ_GROUPS = [
      { color: TZ_PALETTE[0], offsets: '−12 · −3 · +6'  },
      { color: TZ_PALETTE[1], offsets: '−11 · −2 · +7'  },
      { color: TZ_PALETTE[2], offsets: '−10 · −1 · +8'  },
      { color: TZ_PALETTE[3], offsets:  '−9 ·  0 · +9'  },
      { color: TZ_PALETTE[4], offsets:  '−8 · +1 · +10' },
      { color: TZ_PALETTE[5], offsets:  '−7 · +2 · +11' },
      { color: TZ_PALETTE[6], offsets:  '−6 · +3 · +12' },
      { color: TZ_PALETTE[7], offsets:  '−5 · +4 · +13' },
      { color: TZ_PALETTE[8], offsets:  '−4 · +5 · +14' },
    ];
    const swatchItems = TZ_GROUPS.map(g =>
      `<div data-nas="display:flex;align-items:center;gap:4px;min-width:0">
        <div data-nas="width:11px;height:11px;border-radius:2px;flex-shrink:0;background:${g.color};box-shadow:0 0 0 1px rgba(255,255,255,0.15)"></div>
        <span data-nas="font-size:12px;color:var(--tx-quiet);white-space:nowrap;letter-spacing:0.3px">UTC ${g.offsets}</span>
      </div>`
    ).join('');
    html += `<div class="ll">
      <div class="ll-name">Timezones <span data-nas="font-weight:400;opacity:0.55">(9-color cycle · UTC offset)</span></div>
      <div data-nas="display:grid;grid-template-columns:repeat(3,1fr);gap:4px 6px;margin-top:5px">
        ${swatchItems}
      </div>
    </div>`;
  }

  // ── POI layer legend entries ────────────────────────────────────────────────
  const POI_META = {
    camping:    { color:'#22c55e', label:'Camp Sites',               note:'OSM tourism=camp_site' },
    parks:      { color:'#15803d', label:'Parks & Forests',          note:'OSM national_park · nature_reserve · forest' },
    viewpoints: { color:'#a855f7', label:'Viewpoints / Photo Spots', note:'OSM tourism=viewpoint' },
    climbing:   { color:'#f97316', label:'Rock Climbing',            note:'OSM sport=climbing' },
    hotsprings: { color:'#e11d48', label:'Hot Springs',              note:'OSM natural=hot_spring' },
    airports:     { color:'#0ea5e9', label:'Airports',                 note:'OSM aeroway=aerodrome' },
    birdwatching: { color:'#14b8a6', label:'Bird Watching',  note:'OSM leisure=bird_hide' },
    surfing:      { color:'#0284c7', label:'Surf Spots',      note:'OSM sport=surfing' },
    diving:       { color:'#0891b2', label:'Dive & Snorkel',  note:'OSM sport=scuba_diving' },
    attractions:  { color:'#f59e0b', label:'Attractions',     note:'OSM tourism=attraction · museum · monument' },
  };
  Object.entries(POI_LAYERS).forEach(([key, def]) => {
    if (!def.active) return;
    const m = POI_META[key]; if (!m) return;
    html += `<div class="ll">
      <div class="ll-name">${m.label}</div>
      <div class="lr">
        <div class="lsw" data-nas="background:${m.color};border-radius:50%"></div>
        <div><span class="llabel">${m.label}</span><span class="llabel-note">${m.note}</span></div>
      </div>
    </div>`;
  });
  if (POI_LAYERS.holidays && POI_LAYERS.holidays.active) {
    html += `<div class="ll">
      <div class="ll-name">Holidays</div>
      <div class="lr"><div class="lsw" data-nas="background:#f59e0b;border-radius:50%"></div><span class="llabel">Holiday markers (active month)</span></div>
    </div>`;
  }

  if (_naVisitors.active) html += _naVisitorsLegendHtml();

  if (_visitedSet.size > 0) {
    const vc = _visitedSet.size;
    html += `<div class="ll" data-nas="text-align:center;padding-top:4px;border-top:1px solid rgba(34,197,94,0.15)">
      <button type="button" class="na-mine-open" data-na-act="openMine">&#x2713; ${vc} COUNTR${vc === 1 ? 'Y' : 'IES'} VISITED &middot; ${_esc(_t('mine.open'))}</button>
    </div>`;
  }

  body.innerHTML = html;

  const legendSel2 = document.getElementById('legend-passport2-sel');
  if (legendSel2) {
    legendSel2.addEventListener('change', () => {
      selectedNationality2 = naPassport2Valid(legendSel2.value) ? legendSel2.value : null;
      refresh(); updateURLState(); saveState(); naPassportChanged();
    });
  }
  const legendSel = document.getElementById('legend-passport-sel');
  if (legendSel) {
    legendSel.addEventListener('change', () => {
      selectedNationality = legendSel.value || null;
      if (selectedNationality && selectedNationality === selectedNationality2) selectedNationality2 = null;
      if (!selectedNationality) selectedNationality2 = null;
      if (selectedNationality && !activeLayers.has('visa')) {
        activeLayers.add('visa');
        document.querySelectorAll('.lb[data-key="visa"]').forEach(b => b.classList.add('on'));
      }
      const topSel = document.getElementById('passport-select');
      if (topSel) topSel.value = selectedNationality || '';
      refresh(); updateURLState(); saveState(); naPassportChanged();
    });
  }
}

function updateBadge() {
  syncMonthButtons();
}

// ─── Refresh ──────────────────────────────────────────────────────────────────
function refresh() {
  // Guard: called from setMonth() which runs before initMap() in the boot
  // sequence. All rendering functions below require a live Leaflet map instance.
  if (!map) return;
  updateLegend();
  updateBadge();
  if (pinnedCountries.length > 0) renderComparePanel();
  if (_naOpenCompare) { _naOpenCompare = false; if (typeof openComparePanel === 'function') openComparePanel(); }
  renderChoropleth();
  renderAdmin1Styles();
  renderAdmin2Styles();
  if (climateZoneLayer) {
    const hasGeoLayer = [...activeLayers].some(lk => GEOGRAPHIC_LAYERS.has(lk));
    if (hasGeoLayer) {
      climateZoneLayer.setStyle(f => styleClimateZone(f.properties));
      if (!map.hasLayer(climateZoneLayer)) climateZoneLayer.addTo(map);
      // Soft-focus blur on climatePane only: choroplethPane country borders stay crisp
      const cp = map.getPane('climatePane');
      if (cp) cp.style.filter = 'blur(4px)';
    } else {
      if (map.hasLayer(climateZoneLayer)) climateZoneLayer.remove();
    }
  }
  toggleElevationLayer(activeLayers.has('elevation'));
  renderCityMarkers();
  renderLayerGlyphs();
  renderBorderMarkers();
  renderBeachMarkers();
  renderPoliticalLayers();
  if (typeof updateBestPanel === 'function') updateBestPanel();
  renderEventMarkers();
  _naVisitorsRender();
  // Keep the sidebar/sheet layer-item active states in sync without idle polling.
  if (typeof na_updateLayerActiveStates === 'function') na_updateLayerActiveStates();
  // Re-evaluate the live crime overlay (no-op unless Safety is active and zoomed in).
  if (typeof _renderLiveCrime === 'function') _renderLiveCrime();
}

// Update the legend zoom annotation note based on the current zoom level and
// which sub-national layers are active.
function updateZoomAnnotation() {
  const note = document.getElementById('legend-zoom-note');
  if (!note) return;
  const z = map ? map.getZoom() : 0;
  if (z >= 6 && _coveredByAdmin2.size > 0) {
    note.textContent = 'Showing county-level data';
    note.style.display = 'block';
  } else if (z >= 5 && admin1ChoroLayer && _admin1Visible) {
    note.textContent = 'Showing province-level data';
    note.style.display = 'block';
  } else {
    note.style.display = 'none';
  }
}

// Re-render markers and update layer visibility on every zoom change.
let _zoomTimer = null;
function onZoom() {
  clearTimeout(_zoomTimer);
  _zoomTimer = setTimeout(() => {
    renderCityMarkers();
    renderLayerGlyphs();
    renderBorderMarkers();
    renderBeachMarkers();
    renderEventMarkers();
    onZoomAdmin1();
    onZoomAdmin2();
    updateZoomAnnotation();
    // Re-evaluate POI layer visibility thresholds on zoom change.
    Object.keys(POI_LAYERS).forEach(key => {
      const def = POI_LAYERS[key];
      const linkedActive = key === 'camping' && (TRANSPORT_LAYERS.trails.active || POI_LAYERS.parks.active);
      if (!def.active && !linkedActive) return;
      // Holidays use static data, not Overpass: route to its own renderer.
      if (key === 'holidays') { _renderHolidayMarkers(); return; }
      if (map.getZoom() >= def.minZoom) _fetchAndRenderPOI(key, linkedActive);
      else _clearPOIMarkers(key);
    });
    // Rail stop dots: re-evaluate on zoom change.
    if (TRANSPORT_LAYERS.rail.active) {
      if (map.getZoom() >= 7) _fetchAndRenderRailStops();
      else _clearRailStops();
    }
    // Road vectors: re-evaluate on zoom change.
    if (TRANSPORT_LAYERS.roads.active) _fetchAndRenderRoads();
    // Park border vectors: re-evaluate on zoom change.
    if (TRANSPORT_LAYERS.natparks.active) {
      if (map.getZoom() >= 5) _fetchAndRenderParkBorders();
      else _clearParkBorders();
    }
    // Update beach legend when crossing the zoom-7 threshold.
    if (activeLayers.has('beaches')) updateLegend();
    // NYC precinct crime sublayer: re-evaluate on zoom change.
    _renderNYCCrime();
  }, 150);
}

// ─── Transport Layer Feature Click ───────────────────────────────────────────
// When a transport tile layer is active, clicking the map queries OSM/Overpass
// for features near the click point and displays a rich tooltip.

function buildTransportWaitTooltip(name, emoji) {
  return `<div class="tth">
    <h3>${emoji} ${name}</h3>
    <div class="ts">QUERYING NEARBY FEATURES</div>
    <div class="tm">Fetching OpenStreetMap data…</div>
  </div><div class="ttb"><div data-nas="color:var(--tx-quiet);font-size:12px;padding:4px 0">Please wait: this may take a few seconds.</div></div>`;
}

async function fetchTrailInfo(lat, lng) {
  try {
    const d = 0.045; // ~5 km radius
    const bbox = `${lat - d},${lng - d},${lat + d},${lng + d}`;
    const query = `[out:json][timeout:12];(relation["route"~"hiking|foot|mtb"](${bbox});way["highway"~"path|footway|track"]["name"](around:400,${lat},${lng}););out body;`;
    const res = await fetch('https://overpass-api.de/api/interpreter?data=' + encodeURIComponent(query));
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();

    const routes = (data.elements || []).filter(e => e.type === 'relation');
    const paths  = (data.elements || []).filter(e => e.type === 'way');

    if (routes.length === 0 && paths.length === 0) {
      return `<div class="tth"><h3>🥾 No Named Trails Found</h3><div class="ts">HIKING</div>
        <div class="tm">Try clicking directly on a highlighted trail</div></div>
        <div class="ttb"><div data-nas="color:var(--tx-quiet);font-size:12px">No named hiking routes within 5 km. The tile overlay shows all mapped paths; only named OSM routes return data here.</div></div>`;
    }

    const routeRows = routes.slice(0, 4).map(r => {
      const t    = r.tags || {};
      const name = _esc(t.name || t.ref || 'Unnamed Route');
      // Distance: OSM stores in km; convert + compute walking time at avg 4 km/h
      const rawKm  = parseFloat(t.distance || t.length || 0);
      const distKm = rawKm > 0 ? rawKm : null;
      const distMi = distKm ? (distKm * 0.621371).toFixed(1) : null;
      const walkMin = distKm ? Math.round((distKm / 4) * 60) : null;  // 4 km/h average
      const walkHr  = walkMin ? (walkMin >= 60 ? `${Math.floor(walkMin/60)}h ${walkMin%60}m` : `${walkMin} min`) : null;
      const distStr = distKm ? `${distKm.toFixed(1)} km (${distMi} mi) · ~${walkHr} walking` : '';
      const diff  = t['sac_scale'] ? _esc(t['sac_scale'].replace(/_/g, ' ')) : '';
      const net   = t.network ? _esc(t.network.toUpperCase()) : '';
      const elev  = t['ascent'] ? `↑${_esc(t.ascent)}m` : (t.ele ? `${_esc(t.ele)}m` : '');
      const grade = t['trail_visibility'] ? _esc(t['trail_visibility'].replace(/_/g, ' ')) : '';
      const parts = [distStr, diff, grade, elev, net].filter(Boolean).join(' · ');
      return `<div class="ttr">
        <div class="ttstrip" data-nas="background:#44aa66"></div>
        <div class="tti">
          <div class="ttln">HIKING ROUTE</div>
          <div class="ttrat" data-nas="color:var(--tx-good)">${name}</div>
          <div class="ttdesc">${parts || 'Named OSM route: zoom in and click directly on the trail for full details.'}</div>
        </div></div>`;
    }).join('');

    const pathRows = paths.slice(0, 3).map(p => {
      const t = p.tags || {};
      const name = _esc(t.name);
      if (!name) return '';
      const hw   = _esc((t.highway || '').replace(/_/g, ' '));
      const surf = t.surface ? ` · ${_esc(t.surface)}` : '';
      return `<div class="ttr">
        <div class="ttstrip" data-nas="background:#2d7a4f"></div>
        <div class="tti">
          <div class="ttln">PATH / TRACK</div>
          <div class="ttrat" data-nas="color:var(--tx-good)">${name}</div>
          <div class="ttdesc">${hw}${surf}</div>
        </div></div>`;
    }).filter(Boolean).join('');

    return `<div class="tth">
      <h3>🥾 Hiking Trails</h3>
      <div class="ts">NEARBY ROUTES: OSM, ESTIMATED</div>
      <div class="tm">Within 5 km of click point</div>
    </div><div class="ttb">${routeRows}${pathRows}</div>`;

  } catch (e) {
    return `<div class="tth"><h3>🥾 Hiking Trails</h3><div class="ts">CONNECTION ERROR</div></div>
      <div class="ttb"><div data-nas="color:var(--tx-quiet);font-size:12px">Could not load trail data. Check your connection.</div></div>`;
  }
}

async function fetchRailInfo(lat, lng) {
  try {
    const query = `[out:json][timeout:12];(node["railway"~"station|halt|stop"]["name"](around:2500,${lat},${lng});relation["route"~"train|railway|subway|tram|light_rail"]["name"](around:2000,${lat},${lng}););out body;`;
    const res = await fetch('https://overpass-api.de/api/interpreter?data=' + encodeURIComponent(query));
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();

    const stations = (data.elements || []).filter(e => e.type === 'node');
    const lines    = (data.elements || []).filter(e => e.type === 'relation');

    if (stations.length === 0 && lines.length === 0) {
      return `<div class="tth"><h3>🚆 No Rail Features Found</h3><div class="ts">RAIL & TRANSIT</div>
        <div class="tm">Try clicking near a station marker or line</div></div>
        <div class="ttb"><div data-nas="color:var(--tx-quiet);font-size:12px">No rail stations or named lines within 2.5 km.</div></div>`;
    }

    const stationRows = stations.slice(0, 3).map(s => {
      const t   = s.tags || {};
      const name = _esc(t.name || t['name:en'] || 'Station');
      const rw   = _esc((t.railway || 'station').replace(/_/g, ' '));
      const op   = t.operator ? ` · ${_esc(t.operator)}` : '';
      return `<div class="ttr">
        <div class="ttstrip" data-nas="background:#3b82f6"></div>
        <div class="tti">
          <div class="ttln">${rw.toUpperCase()}</div>
          <div class="ttrat">${name}</div>
          <div class="ttdesc">${op}</div>
        </div></div>`;
    }).join('');

    const lineRows = lines.slice(0, 3).map(l => {
      const t    = l.tags || {};
      const name  = _esc(t.name || t.ref || 'Rail Line');
      const route = _esc((t.route || '').toUpperCase());
      const from  = t.from || '';
      const to    = t.to   || '';
      const via   = (from && to) ? `${_esc(from)} → ${_esc(to)}` : '';
      const op    = t.operator ? ` · ${_esc(t.operator)}` : '';
      return `<div class="ttr">
        <div class="ttstrip" data-nas="background:#2563eb"></div>
        <div class="tti">
          <div class="ttln">${route} ROUTE</div>
          <div class="ttrat">${name}</div>
          <div class="ttdesc">${via}${op}</div>
        </div></div>`;
    }).join('');

    return `<div class="tth">
      <h3>🚆 Rail & Transit</h3>
      <div class="ts">NEARBY STATIONS & LINES: OSM, ESTIMATED</div>
      <div class="tm">Within 2.5 km of click point</div>
    </div><div class="ttb">${stationRows}${lineRows}</div>`;

  } catch (e) {
    return `<div class="tth"><h3>🚆 Rail & Transit</h3><div class="ts">CONNECTION ERROR</div></div>
      <div class="ttb"><div data-nas="color:var(--tx-quiet);font-size:12px">Could not load rail data.</div></div>`;
  }
}

async function fetchMaritimeInfo(lat, lng) {
  try {
    const query = `[out:json][timeout:12];(node["seamark:type"~"harbour|ferry_terminal|port"]["name"](around:4000,${lat},${lng});relation["route"="ferry"]["name"](around:6000,${lat},${lng}););out body;`;
    const res = await fetch('https://overpass-api.de/api/interpreter?data=' + encodeURIComponent(query));
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();

    const ports   = (data.elements || []).filter(e => e.type === 'node');
    const ferries = (data.elements || []).filter(e => e.type === 'relation');

    if (ports.length === 0 && ferries.length === 0) {
      return `<div class="tth"><h3>⚓ No Maritime Features Found</h3><div class="ts">MARITIME</div>
        <div class="tm">Try clicking near a port or ferry route</div></div>
        <div class="ttb"><div data-nas="color:var(--tx-quiet);font-size:12px">No ports or ferry routes within 6 km.</div></div>`;
    }

    const portRows = ports.slice(0, 3).map(p => {
      const t    = p.tags || {};
      const name = _esc(t.name || t['seamark:name'] || 'Port');
      const type = (t['seamark:type'] || 'harbour').replace(/_/g, ' ');
      const cat  = _esc(t['seamark:harbour:category'] || t.description || '');
      return `<div class="ttr">
        <div class="ttstrip" data-nas="background:#0e7490"></div>
        <div class="tti">
          <div class="ttln">${_esc(type.toUpperCase())}</div>
          <div class="ttrat">${name}</div>
          <div class="ttdesc">${cat}</div>
        </div></div>`;
    }).join('');

    const ferryRows = ferries.slice(0, 3).map(f => {
      const t    = f.tags || {};
      const name = _esc(t.name || 'Ferry Route');
      const from = t.from || '';
      const to   = t.to   || '';
      const via  = (from && to) ? `${_esc(from)} → ${_esc(to)}` : '';
      const op   = t.operator ? ` · ${_esc(t.operator)}` : '';
      return `<div class="ttr">
        <div class="ttstrip" data-nas="background:#009ab0"></div>
        <div class="tti">
          <div class="ttln">FERRY ROUTE</div>
          <div class="ttrat">${name}</div>
          <div class="ttdesc">${via}${op}</div>
        </div></div>`;
    }).join('');

    return `<div class="tth">
      <h3>⚓ Maritime</h3>
      <div class="ts">PORTS & FERRY ROUTES: OSM, ESTIMATED</div>
      <div class="tm">Within 6 km of click point</div>
    </div><div class="ttb">${portRows}${ferryRows}</div>`;

  } catch (e) {
    return `<div class="tth"><h3>⚓ Maritime</h3><div class="ts">CONNECTION ERROR</div></div>
      <div class="ttb"><div data-nas="color:var(--tx-quiet);font-size:12px">Could not load maritime data.</div></div>`;
  }
}

function initTransportClickHandlers() {
  map.on('click', async e => {
    // Background click (non-feature): always dismiss tooltip.
    // _featureClicked is true for the ~10 ms after a feature's own click handler
    // fires, preventing double-dismiss when Leaflet bubbles the event to the map.
    if (!_featureClicked && !document.getElementById('tt')?.contains(e.originalEvent.target)) {
      hideTooltip();
    }

    const activeKeys = Object.entries(TRANSPORT_LAYERS)
      .filter(([, d]) => d.active && !d.vector)   // vector (natparks) has its own click handlers
      .map(([k]) => k);
    if (activeKeys.length === 0) return;

    if (_featureClicked) return;   // a non-transport feature already handled this click

    const { lat, lng } = e.latlng;
    const cx = e.originalEvent.clientX;
    const cy = e.originalEvent.clientY;
    _ttX = cx; _ttY = cy;

    // Priority: trails > rail > maritime > roads
    if (activeKeys.includes('trails')) {
      showTooltip(buildTransportWaitTooltip('Hiking Trails', '🥾'));
      const html = await fetchTrailInfo(lat, lng);
      if (tooltipVisible) { showTooltip(html); positionTooltip(cx, cy); }
      return;
    }
    if (activeKeys.includes('rail')) {
      showTooltip(buildTransportWaitTooltip('Rail & Transit', '🚆'));
      const html = await fetchRailInfo(lat, lng);
      if (tooltipVisible) { showTooltip(html); positionTooltip(cx, cy); }
      return;
    }
    if (activeKeys.includes('maritime')) {
      showTooltip(buildTransportWaitTooltip('Maritime', '⚓'));
      const html = await fetchMaritimeInfo(lat, lng);
      if (tooltipVisible) { showTooltip(html); positionTooltip(cx, cy); }
      return;
    }
    // Roads: query Overpass for road name/type near click point
    if (activeKeys.includes('roads')) {
      showTooltip(buildTransportWaitTooltip('Roads', '🛣'));
      const html = await fetchRoadInfo(lat, lng);
      if (tooltipVisible) { showTooltip(html); positionTooltip(cx, cy); }
    }
  });

}
// Tooltip is click-anchored: mouseout no longer dismisses it.

// ─── Country Highlight (from UI hover) ───────────────────────────────────────
// Called when the cursor enters/leaves a country name in the best-panel or
// search results: highlights / restores the corresponding map polygon.
function highlightCountry(iso2) {
  if (geojsonLayer) {
    geojsonLayer.eachLayer(l => {
      if (l.feature && getIso2(l.feature.properties) === iso2)
        l.setStyle(getCountryStyle(iso2, true, naSubOf(l)));
    });
  }
  if (admin1ChoroLayer && _admin1Visible) {
    admin1ChoroLayer.eachLayer(l => {
      if (!l.feature) return;
      const p = l.feature.properties;
      if (getAdmin1Iso2(p) === iso2)
        l.setStyle(getAdmin1Style(iso2, getAdmin1Code(p), true));
    });
  }
}
function unhighlightCountry(iso2) {
  if (geojsonLayer) {
    geojsonLayer.eachLayer(l => {
      if (l.feature && getIso2(l.feature.properties) === iso2)
        l.setStyle(getCountryStyle(iso2, false, naSubOf(l)));
    });
  }
  if (admin1ChoroLayer && _admin1Visible) {
    admin1ChoroLayer.eachLayer(l => {
      if (!l.feature) return;
      const p = l.feature.properties;
      if (getAdmin1Iso2(p) === iso2)
        l.setStyle(getAdmin1Style(iso2, getAdmin1Code(p), false));
    });
  }
}

// ─── Admin-1 Zoom Visibility ──────────────────────────────────────────────────
// Province / state layer is only shown at zoom ≥ 5.  At lower zoom the
// country-level choropleth provides all the context needed and province
// boundaries add visual clutter.
function onZoomAdmin1() {
  const zoom       = map.getZoom();
  const shouldShow = zoom >= 5;
  // Lazy-load the large admin-1 geojson the first time the user reaches
  // province-level zoom. This keeps ~39 MB off the initial page load: most
  // sessions never zoom in this far. initAdmin1Choropleth() builds the layer
  // and calls back into onZoomAdmin1() to display it once the fetch resolves.
  if (shouldShow && !admin1ChoroLayer && !_admin1Loading) {
    _admin1Loading = true;
    initAdmin1Choropleth().finally(() => { _admin1Loading = false; });
    return;
  }
  if (!admin1ChoroLayer) return;
  if (shouldShow === _admin1Visible) return;   // no change needed
  _admin1Visible = shouldShow;
  if (shouldShow) {
    if (!map.hasLayer(admin1ChoroLayer)) admin1ChoroLayer.addTo(map);
  } else {
    if (map.hasLayer(admin1ChoroLayer)) admin1ChoroLayer.remove();
  }
  // Re-render country fills, when admin-1 is hidden, country polygons that
  // were suppressed by _coveredByAdmin1 must become visible again.
  renderChoropleth();
  updateZoomAnnotation();
}

// ─── Visa Rating & Tooltip ───────────────────────────────────────────────────
// [name, url, read] of the page that answers this passport at a covered destination.
function naVisaPage(dest, passport) {
  const s = VISA_SOURCED[dest];
  return s.alt.find(a => a[3].split(' ').indexOf(passport) >= 0) || [s.src, s.url, s.read];
}
// Covered destinations: one row per passport a source names, else the earlier answer (`old`, ESTIMATED).
// No row means not known. `len` keeps the earlier stay length where the source states none (`od`).
// Passports with no column in the hand table stay out of coverage and rank: a count over the
// covered destinations alone would compare them unfairly.
const NA_VISA_COLUMNS = typeof VISA_DATA === 'undefined' ? [] :
  [].concat.apply([], Object.keys(VISA_DATA).map(d => Object.keys(VISA_DATA[d])));
Object.keys(typeof VISA_SOURCED !== 'undefined' ? VISA_SOURCED : {}).forEach(function (dest) {
  const s = VISA_SOURCED[dest], row = {}, len = {};
  const each = (table, fn) => Object.keys(table).forEach(key => table[key].split(' ').forEach(p => fn(key, p)));
  each(s.len, (days, p) => { len[p] = +days; });
  each(s.rows, function (answer, p) {
    const a = answer.split(':');
    row[p] = { t: a[0], d: a[1] ? +a[1] : (len[p] || 0), od: !a[1] && !!len[p], c: a[2] ? +a[2] : null, r: naVisaPage(dest, p)[2], stay: s.stay,
      solo: NA_VISA_COLUMNS.indexOf(p) < 0, ver: s.ver.split(' ').indexOf(p) >= 0, df: s.differ.split(' ').indexOf(p) >= 0 };
  });
  each(s.old, function (answer, p) {
    const a = answer.split(':');
    row[p] = { t: a[0], d: +a[1], c: +a[2], old: true, solo: NA_VISA_COLUMNS.indexOf(p) < 0 };
  });
  VISA_DATA[dest] = row;
});

// Returns 0–3 for the given destination × passport pair, or null for the own country or bloc and when not known.
// 0=visa-free  1=ETA/eVisa/VoA  2=required (obtainable)  3=restricted/closed
// 5-tier visa entry-type palette for the visa choropleth + legend (Gate 2).
// Categorical, not a gradient: each entry type reads as a distinct, colour-blind-aware
// hue, deliberately set apart from RC (green→red). Banned uses the dedicated near-black
// style in getCountryStyle, so it is intentionally absent here.
const VISA_TYPE_COLORS = {
  free:  '#3E8E5A',  // visa-free: open
  eta:   '#4FA3B8',  // ETA / pre-registration
  evisa: '#5B7FC9',  // e-visa (dusty blue)
  voa:   '#D4953B',  // visa on arrival (amber)
  req:   '#C56A3A',  // embassy visa required (terracotta)
};
const VISA_LEGEND_ROWS = [
  { t:'free',  label:'Visa-free' },
  { t:'eta',   label:'ETA / Pre-reg.' },
  { t:'evisa', label:'E-Visa' },
  { t:'voa',   label:'Visa on Arrival' },
  { t:'req',   label:'Embassy Visa Req.' },
];
const _SCHENGEN = ['DE','ES','FR','IT','GR','PT','AT','BE','NL','LU','DK','FI','SE','IE','PL','CZ','SK','HU','SI','HR','EE','LV','LT','MT','CY'];

// Resolve a destination's entry-type fill colour for the active passport.
// Returns null when no data exists (caller renders "terra incognita") or for banned.
function visaTypeColor(destIso2, passport) {
  if (!passport || !destIso2 || destIso2 === passport) return null;
  if (passport === 'DE' && _SCHENGEN.includes(destIso2)) return VISA_TYPE_COLORS.free;
  const dest = typeof VISA_DATA !== 'undefined' ? VISA_DATA[destIso2] : null;
  const entry = dest && dest[passport];
  if (!entry || entry.t === 'banned') return null;
  return VISA_TYPE_COLORS[entry.t] || VISA_TYPE_COLORS.req;
}

// Passport coverage across the destinations present in this almanac's VISA_DATA.
// Honestly scoped to the dataset: NOT a claim about all ~200 world states.
function visaCoverage(passport) {
  const out = { free:0, easy:0, req:0, banned:0, total:0 };
  if (!passport || typeof VISA_DATA === 'undefined') return out;
  Object.keys(VISA_DATA).forEach(dest => {
    if (dest === passport) return;
    const e = VISA_DATA[dest][passport];
    if (!e || e.solo) return;
    out.total++;
    if (e.t === 'free') out.free++;
    else if (e.t === 'banned') out.banned++;
    else if (e.t === 'req') out.req++;
    else out.easy++;   // eta / evisa / voa
  });
  return out;
}

// EU / EEA / Schengen passports share near-identical visa access: they inherit
// Germany's VISA_DATA column wherever no country-specific column exists, and travel
// visa-free within the Schengen/EU area. South-Korean and Singaporean passports are
// as strong as Japan's and inherit Japan's column. This lets the nationality list
// cover many more passports accurately without duplicating every VISA_DATA cell.
const EU_PASSPORTS = new Set(['DE','FR','IT','ES','NL','PT','GR','IE','PL','CZ','AT','BE','SE','DK','FI','NO','CH','RO','HU','SK','SI','HR','EE','LV','LT','LU','MT','CY','BG','IS','LI']);
const SCHENGEN_AREA = ['DE','ES','FR','IT','GR','PT','AT','BE','NL','LU','DK','FI','SE','IE','PL','CZ','SK','HU','SI','HR','EE','LV','LT','MT','CY','NO','IS','CH','LI','RO','BG'];
const STRONG_ASIA_PASSPORTS = new Set(['JP','KR','SG']);

// Resolve the effective VISA_DATA entry for a destination + passport, applying the
// EU→Germany and KR/SG→Japan inheritance described above. Single source of truth so
// the choropleth rating and the tooltip detail can never disagree.
function _resolveVisaEntry(destIso2, passport) {
  const dest = (typeof VISA_DATA !== 'undefined') ? VISA_DATA[destIso2] : null;
  if (!dest) return null;
  let entry = dest[passport];
  // A destination read from its own page answers each passport itself: nothing is inherited.
  if (typeof VISA_SOURCED !== 'undefined' && VISA_SOURCED[destIso2]) return entry || null;
  if (!entry && EU_PASSPORTS.has(passport)) entry = dest['DE'];
  if (!entry && STRONG_ASIA_PASSPORTS.has(passport)) entry = dest['JP'];
  return entry || null;
}

function getVisaRating(destIso2, passport) {
  if (!passport || !destIso2) return null;
  // Visiting your own country / your own bloc
  if (destIso2 === passport) return null;
  if (EU_PASSPORTS.has(passport) && SCHENGEN_AREA.indexOf(destIso2) !== -1) return null;
  const entry = _resolveVisaEntry(destIso2, passport);
  if (!entry) return null;  // not known: never shown or ranked as an answer
  const t = entry.t;
  if (t === 'banned') return 3;  // entry refused: passport nationality banned
  if (t === 'free') return 0;
  if (t === 'eta' || t === 'evisa' || t === 'voa') return 1;
  return 2;              // 'req'
}

// Combines visa access and current-month weather into a single 0–3 score.
// 0 = Open & Sunny (visa-free + excellent/good weather)
// 1 = Visa-Free (visa-free but weather not ideal)
// 2 = Accessible (ETA / eVisa / VoA)
// 3 = Restricted (embassy visa required or entry closed)
function getStrengthRating(iso2) {
  if (!selectedNationality) return null;
  const pp = naEffectivePassport(iso2);
  // Own country: no rating applicable
  if (iso2 === pp) return null;

  const visaR = getVisaRating(iso2, pp);
  if (visaR === null) return null;

  // Get the weather rating for the currently selected month
  const weather = countryLayerRating(iso2, 'weather');

  if (visaR === 0 && weather !== null && weather <= 1) return 0; // Open & Sunny
  if (visaR === 0) return 1;          // Visa-free but weather not ideal
  if (visaR === 1) return 2;          // Easy access (ETA/eVisa)
  return 3;                           // Visa required
}

// Builds the visa detail section appended to the country tooltip.
// ── Visa data freshness (Gate 2, rule D2: unverifiable means ESTIMATED) ──────
// No visa row carries a verification date yet, so every row is ESTIMATED. A row may later carry
// `v: 'YYYY-MM-DD'`; VISA_VERIFIED is a table-wide date, null until someone verifies the table.
// Older than VISA_STALE_DAYS (about six months) the row shows a stale banner instead of a badge.
const VISA_STALE_DAYS = 183;
const VISA_VERIFIED = null;
// Newest date a visa source page was actually read (docs/visa-sources.json). Not a verification date.
const VISA_SOURCES_READ = '2026-12-19';
function naVisaFreshness(verified, now) {
  const ok = typeof verified === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(verified);
  const t = ok ? Date.parse(verified + 'T00:00:00Z') : NaN;
  if (isNaN(t) || t > now) return { state: 'estimated', label: 'ESTIMATED', note: 'Not verified against an official source. No source date.' };
  const days = Math.floor((now - t) / 86400000);
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const when = months[+verified.slice(5, 7) - 1] + ' ' + verified.slice(0, 4);
  if (days > VISA_STALE_DAYS) return { state: 'stale', label: 'STALE', note: 'Last verified ' + when + ', more than six months ago. Check before you rely on it.' };
  return { state: 'verified', label: 'Verified ' + when, note: '' };
}
const NA_MONTHS_SHORT = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function naVisaDay(iso) { return +iso.slice(8, 10) + ' ' + NA_MONTHS_SHORT[+iso.slice(5, 7) - 1] + ' ' + iso.slice(0, 4); }
// A row read from a source (NA-VISA1): the old mark runs from the reading; Verified only with three sources.
function naVisaRowState(entry, now) {
  const f = naVisaFreshness(entry.r, now);
  if (f.state === 'stale') return { state: 'stale', label: entry.ver ? 'STALE' : 'STALE, ESTIMATED', note: 'Read on ' + naVisaDay(entry.r) + ', more than six months ago. Check before you rely on it.' };
  if (entry.ver && f.state === 'verified') return f;
  return { state: 'estimated', label: 'ESTIMATED', note: 'Fewer than three sources.' };
}
// The official page for a destination: [label, url, read date or '']. Covered destinations link the page
// that was read; the others their own page (not read) or the GOV.UK page, so "not known" always has a link.
function naVisaLink(iso2, passport) {
  if (typeof VISA_SOURCED !== 'undefined' && VISA_SOURCED[iso2]) return naVisaPage(iso2, passport);
  const own = VISA_LINKS.own[iso2];
  if (own) return [own[0], own[1], ''];
  const uk = (' ' + VISA_LINKS.uk + ' ').split(' ' + iso2 + ':')[1];
  return ['GOV.UK travel advice (written for British passports)',
    'https://www.gov.uk/foreign-travel-advice' + (uk ? '/' + uk.split(' ')[0] + '/entry-requirements' : ''), ''];
}
// Source and link under a visa answer. `stated` is true only when the linked page states the answer shown.
// An answer from the earlier table at a destination that was not read has no page to link.
function naVisaSourceHtml(iso2, passport, stated, known) {
  const covered = typeof VISA_SOURCED !== 'undefined' && !!VISA_SOURCED[iso2];
  if (!covered && known) return '';
  const [name, url, read] = naVisaLink(iso2, passport);
  const lead = stated || !covered ? 'Official page' : 'Official page (it does not state this answer)';
  return `<div dir="auto" class="ttdesc na-visa-src" data-nas="margin-top:4px;color:var(--tx-soft);overflow-wrap:anywhere">${lead}: <a href="${_esc(url)}" target="_blank" rel="noopener noreferrer" data-nas="color:var(--tx-gold);text-decoration:underline"><bdi>${_esc(name)}</bdi></a>${read ? ', read on ' + naVisaDay(read) : ''}.</div>`;
}
function _naVisaFreshnessHtml(entry) {
  if (entry && entry.old) return `<div dir="auto" class="ttdesc na-visa-fresh" data-state="estimated" data-nas="margin-top:4px;color:${naInk('#c9a84c')}"><strong>ESTIMATED</strong> &middot; From the almanac's earlier table, not from an official page.</div>`;
  if (entry && entry.r) {
    const r = naVisaRowState(entry, Date.now());
    const c = r.state === 'verified' ? '#43A047' : (r.state === 'stale' ? '#EF6C00' : '#c9a84c');
    return `<div dir="auto" class="ttdesc na-visa-fresh" data-state="${r.state}" data-nas="margin-top:4px;color:${naInk(c)}"><strong>${r.label}</strong>${r.note ? ' &middot; ' + r.note : ''}</div>`;
  }
  const f = naVisaFreshness((entry && entry.v) || VISA_VERIFIED, Date.now());
  const col = f.state === 'verified' ? '#43A047' : (f.state === 'stale' ? '#EF6C00' : '#c9a84c');
  return `<div class="ttdesc na-visa-fresh" data-state="${f.state}" data-nas="margin-top:4px;color:${naInk(col)}"><strong>${f.label}</strong>${f.note ? ' &middot; ' + f.note : ''}${f.state === 'estimated' ? ' Official source pages last read ' + VISA_SOURCES_READ + '; none lists this route.' : ''}</div>`;
}

const NA_VISA_TYPES = {
  free:   { col:'#43A047', icon:'✅', label:'Visa-free',       desc:'No visa required. Present your passport on arrival.' },
  eta:    { col:'#8BC34A', icon:'📱', label:'ETA / Pre-reg.',  desc:'Quick online registration required before travel. Usually approved in minutes.' },
  evisa:  { col:'#FDD835', icon:'💻', label:'E-Visa',          desc:'Online visa application. Processing typically 3–10 business days.' },
  voa:    { col:'#FDD835', icon:'🏛', label:'Visa on Arrival', desc:'Obtain a visa stamp at the airport on arrival. Have cash and photos ready.' },
  req:    { col:'#EF6C00', icon:'📋', label:'Visa Required',   desc:'Apply at the embassy or consulate before departure. Allow 2–6 weeks.' },
  banned: { col:'#C62828', icon:'🚫', label:'Entry Denied',    desc:'This country does not permit entry to holders of this passport. Do not attempt to travel.' },
};
// Rows read from a source carry no processing times or habits the source did not state.
const NA_VISA_SOURCED_DESC = {
  free:  'No visa needed for a short visit.',
  eta:   'Online authorisation needed before travel.',
  evisa: 'Apply for the visa online before travel.',
  voa:   'Visa issued on arrival.',
  req:   'Get a visa before you travel.',
};
// The traveller's own country, or a Schengen country for an EU passport.
function naVisaIsSelf(iso2, passport) {
  return iso2 === passport || (EU_PASSPORTS.has(passport) && SCHENGEN_AREA.indexOf(iso2) !== -1);
}

function buildVisaSection(iso2) {
  let natName = PASSPORT_NATIONALITIES[selectedNationality] || selectedNationality;
  if (selectedNationality && selectedNationality2 && typeof naEffectivePassport === 'function') {
    const used = naEffectivePassport(iso2);
    if (used !== selectedNationality) natName = PASSPORT_NATIONALITIES[used] || used;
  }

  // No passport yet: the section asks for it here (NA-E3). The menu holds the same choice.
  if (!selectedNationality) {
    const list = Object.keys(PASSPORT_NATIONALITIES).sort((a, b) => PASSPORT_NATIONALITIES[a].localeCompare(PASSPORT_NATIONALITIES[b]));
    return `<label class="na-doss-pass"><span>${_esc(_t('ans.pickPass'))}</span><select data-na-input="dosspass"><option value=""></option>${
      list.map(k => `<option value="${_esc(k)}">${_esc(PASSPORT_NATIONALITIES[k])}</option>`).join('')}</select></label>`;
  }

  // R7: with a second passport set, this destination is shown for whichever passport gives the better entry.
  const ppDoss = naEffectivePassport(iso2);
  const entry = _resolveVisaEntry(iso2, ppDoss);
  const isSelf = naVisaIsSelf(iso2, ppDoss);

  if (isSelf) {
    return `<div data-nas="margin-top:6px;padding-top:7px;border-top:1px solid rgba(201,168,76,0.10)">
      <div data-nas="font-size:12px;color:var(--tx-goldq);letter-spacing:0.6px;text-transform:uppercase;margin-bottom:5px">VISA &middot; ${natName}</div>
      <div data-nas="font-size:12px;color:var(--tx-good)">🏠 You are a citizen or resident of this country.</div>
    </div>`;
  }

  if (!entry) {
    return `<div data-nas="margin-top:6px;padding-top:7px;border-top:1px solid rgba(201,168,76,0.10)">
      <div data-nas="font-size:12px;color:var(--tx-goldq);letter-spacing:0.6px;text-transform:uppercase;margin-bottom:5px">VISA &middot; ${natName}</div>
      <div dir="auto" class="na-visa-unknown" data-nas="font-size:12px;color:var(--tx-warn)">Not known for this passport. Check the official immigration page of this destination.</div>
      ${naVisaSourceHtml(iso2, ppDoss, false, false)}
    </div>`;
  }

  const m = NA_VISA_TYPES[entry.t] || NA_VISA_TYPES.req;
  // A sourced row without a stated fee says nothing about cost.
  const cost = entry.r && entry.c === null ? '' : entry.c > 0 ? `&nbsp;&middot;&nbsp;<span data-nas="color:var(--tx-gold)">~$${entry.c} USD</span>` : `&nbsp;&middot;&nbsp;<span data-nas="color:var(--tx-good)">Free</span>`;
  const days = entry.t === 'banned' ? '' : entry.stay ? `&nbsp;&middot;&nbsp;<bdi>${_esc(entry.stay)}</bdi>` : (entry.d > 0
    ? `&nbsp;&middot;&nbsp;Up to <strong>${entry.d} days</strong>${entry.od ? ' (earlier figure, ESTIMATED: check it on the official page)' : ''}`
    : `&nbsp;&middot;&nbsp;<span data-nas="color:var(--tx-gold)">${entry.r ? 'length of stay not stated here' : 'stay length varies: verify'}</span>`);

  // Passport coverage bar
  const cov = visaCoverage(selectedNationality);
  const covPct = cov.total ? Math.round((cov.free / cov.total) * 100) : 0;
  const coverageHtml = cov.total ? `
    <div data-nas="margin-top:7px;padding-top:6px;border-top:1px solid rgba(201,168,76,0.10)">
      <div data-nas="font-size:12px;color:var(--tx-goldq);letter-spacing:0.6px;text-transform:uppercase;margin-bottom:4px">PASSPORT COVERAGE &middot; ${natName}</div>
      <div data-nas="display:flex;height:7px;border-radius:3px;overflow:hidden;border:1px solid rgba(201,168,76,0.18)">
        <div data-nas="flex:${cov.free};background:${VISA_TYPE_COLORS.free}"></div>
        <div data-nas="flex:${cov.easy};background:${VISA_TYPE_COLORS.voa}"></div>
        <div data-nas="flex:${cov.req};background:${VISA_TYPE_COLORS.req}"></div>
        ${cov.banned ? `<div data-nas="flex:${cov.banned};background:${NA_BANNED_FILL}"></div>` : ''}
      </div>
      <div data-nas="font-size:12px;color:var(--tx-quiet);margin-top:4px">Visa-free to <strong data-nas="color:var(--tx-good)">${cov.free}</strong> of ${cov.total} almanac destinations (${covPct}%).</div>
    </div>` : '';

  // Passport Rank widget
  let passportRankHtml = '';
  if (
    typeof selectedNationality !== 'undefined' &&
    selectedNationality &&
    typeof VISA_DATA !== 'undefined' &&
    typeof PASSPORT_NATIONALITIES !== 'undefined'
  ) {
    const passportCodes = Object.keys(PASSPORT_NATIONALITIES);
    const allDests = Object.keys(VISA_DATA);
    const M = allDests.length;

    // Count free+eta destinations for a given passport code
    function countFreeEta(passCode) {
      let count = 0;
      allDests.forEach(function(d) {
        const row = VISA_DATA[d];
        if (row && typeof row[passCode] !== 'undefined' && !row[passCode].solo) {
          const t = row[passCode].t;
          if (t === 'free' || t === 'eta') count++;
        }
      });
      return count;
    }

    const selfCount = countFreeEta(selectedNationality);

    // Compute scores for all 12 passports
    const scores = passportCodes.map(function(code) {
      return { code: code, count: countFreeEta(code) };
    });
    scores.sort(function(a, b) { return b.count - a.count; });

    // Find rank (1-based) of selectedNationality
    let rankPos = -1;
    for (let i = 0; i < scores.length; i++) {
      if (scores[i].code === selectedNationality) { rankPos = i + 1; break; }
    }

    if (rankPos > 0) {
      const totalPassports = passportCodes.length;
      const betterThan = totalPassports - rankPos;
      const weakerThan = rankPos - 1;
      const fillPct = M > 0 ? Math.round((selfCount / M) * 100) : 0;

      passportRankHtml = `
        <div class="tt-passport-rank" data-nas="margin-top:7px;padding:8px;border:1px solid rgba(201,168,76,0.2);border-radius:4px">
          <div data-nas="font-size:12px;color:var(--tx-gold);letter-spacing:0.6px;text-transform:small-caps;font-variant:small-caps;margin-bottom:5px">YOUR PASSPORT: GLOBAL REACH</div>
          <div data-nas="font-size:12px;color:var(--tx-good);margin-bottom:4px">Visa-free access to <strong data-nas="color:var(--tx-gold)">${selfCount}</strong> of <strong>${M}</strong> destinations tracked</div>
          <div class="tt-passport-rank-bar" data-nas="height:5px;border-radius:2px;background:rgba(255,255,255,0.08);overflow:hidden;margin-bottom:5px">
            <div class="tt-passport-rank-fill" data-nas="height:100%;width:${fillPct}%;background:#c9a84c;border-radius:2px"></div>
          </div>
          <div data-nas="font-size:12px;color:var(--tx-good);margin-bottom:2px">Rank <strong data-nas="color:var(--tx-gold)">${rankPos}</strong> of ${totalPassports} tracked passports</div>
          <div data-nas="font-size:12px;color:var(--tx-quiet)">Better than <strong>${betterThan}</strong> passport${betterThan !== 1 ? 's' : ''} &nbsp;/&nbsp; Weaker than <strong>${weakerThan}</strong> passport${weakerThan !== 1 ? 's' : ''}</div>
        </div>`;
    }
  }

  // Entry denied block
  let entryDeniedHtml = '';
  if (
    typeof VISA_DATA !== 'undefined' &&
    VISA_DATA[iso2] &&
    typeof selectedNationality !== 'undefined' &&
    selectedNationality &&
    VISA_DATA[iso2][ppDoss] &&
    VISA_DATA[iso2][ppDoss].t === 'banned'
  ) {
    entryDeniedHtml = `
      <div class="tt-entry-denied" data-nas="margin-top:7px;padding:8px;border-left:3px solid #C62828;background:rgba(198,40,40,0.08)">
        <div class="tt-entry-denied-title" data-nas="font-size:12px;color:var(--tx-bad);text-transform:uppercase;font-weight:700;letter-spacing:0.6px;margin-bottom:4px">ENTRY DENIED</div>
        <div data-nas="font-size:12px;color:var(--tx-bad);margin-bottom:3px">This destination does not permit entry to holders of this passport.</div>
        <div data-nas="font-size:12px;color:var(--tx-bad)">Do not attempt travel. Detention risk is real.</div>
      </div>`;
  }

  return `<div data-nas="margin-top:6px;padding-top:7px;border-top:1px solid rgba(201,168,76,0.10)">
    <div data-nas="font-size:12px;color:var(--tx-goldq);letter-spacing:0.6px;text-transform:uppercase;margin-bottom:6px">VISA &middot; ${natName}</div>
    <div class="ttr" data-nas="margin-bottom:0">
      <div class="ttstrip" data-nas="background:${m.col}"></div>
      <div class="tti">
        <div class="ttln">ENTRY REQUIREMENT</div>
        <div class="ttrat" data-nas="color:${naInk(m.col)}">${m.icon} ${m.label}</div>
        <div class="ttdesc">${entry.r ? NA_VISA_SOURCED_DESC[entry.t] || m.desc : m.desc}</div>
        <div class="ttdesc" data-nas="margin-top:3px;color:var(--tx-quiet)">${days ? days.trim() : ''}${cost}</div>
        <div class="ttdesc" data-nas="margin-top:4px;color:var(--tx-soft)">Always verify with your country's official government travel site before booking.</div>
        ${entry.r && VISA_SOURCED[iso2].note ? `<div dir="auto" class="ttdesc" data-nas="margin-top:3px">${_esc(VISA_SOURCED[iso2].note)}</div>` : ''}
        ${entry.df ? '<div dir="auto" class="ttdesc na-visa-differ" data-nas="margin-top:3px;color:var(--tx-warn)">Sources differ: the stricter answer is shown.</div>' : ''}
        ${naVisaSourceHtml(iso2, ppDoss, !!entry.r, true)}
        ${_naVisaFreshnessHtml(entry)}
      </div>
    </div>${coverageHtml}${entryDeniedHtml}${passportRankHtml}${typeof naPassport2NoteHtml === 'function' ? naPassport2NoteHtml(iso2) : ''}
  </div>`;
}


