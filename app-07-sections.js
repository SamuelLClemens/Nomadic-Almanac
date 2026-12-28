'use strict';

// ─── Nationality Selector ─────────────────────────────────────────────────────
function initNationalitySelector() {
  const sel = document.getElementById('passport-select');
  if (!sel) return;
  if (typeof PASSPORT_NATIONALITIES === 'undefined') return;

  Object.entries(PASSPORT_NATIONALITIES).forEach(([code, label]) => {
    const opt = document.createElement('option');
    opt.value = code;
    opt.textContent = label;
    sel.appendChild(opt);
  });

  sel.addEventListener('change', () => {
    selectedNationality = sel.value || null;

    // Auto-enable visa layer when a nationality is chosen
    if (selectedNationality && !activeLayers.has('visa')) {
      activeLayers.add('visa');
      document.querySelectorAll('.lb[data-key="visa"]').forEach(b => b.classList.add('on'));
    }

    // Remove pulse ring once a selection is made
    sel.classList.remove('needs-passport');

    refresh();
    updateURLState();
    saveState();
    naPassportChanged();
  });

  // Restore persisted nationality selection
  if (selectedNationality) {
    sel.value = selectedNationality;
  }

  // Helper: add pulse ring if visa or strength layer is on but no nationality selected
  function syncPassportState() {
    if ((activeLayers.has('visa') || activeLayers.has('strength')) && !selectedNationality) {
      sel.classList.add('needs-passport');
    } else {
      sel.classList.remove('needs-passport');
    }
  }

  // Re-check whenever the visa or strength layer button is toggled.
  // Listen on document because the visa button lives in #visa-btn-wrap (outside #layers)
  // after initVisaPassportGroup() moves it at boot.
  document.addEventListener('click', e => {
    const btn = e.target.closest('.lb');
    if (btn && (btn.dataset.key === 'visa' || btn.dataset.key === 'strength')) setTimeout(syncPassportState, 10);
  });
}

// ─── Holidays Tooltip Section ────────────────────────────────────────────────
function buildHolidaysSection(iso2) {
  if (typeof COUNTRY_HOLIDAYS === 'undefined') return '';
  const countryHols = COUNTRY_HOLIDAYS[iso2];
  if (!countryHols) return '';
  // Show holidays for the active month(s)
  const months = yearMode ? Object.keys(countryHols).map(Number) : [...selectedMonths];
  const hols = [];
  months.forEach(m => {
    const list = countryHols[m];
    if (list && list.length) {
      if (months.length > 1) {
        const mName = MONTHS_F[m];
        list.forEach(h => hols.push(`<span data-nas="color:var(--tx-goldq);font-size:12px">${mName}</span> ${h}`));
      } else {
        list.forEach(h => hols.push(h));
      }
    }
  });
  if (!hols.length) return '';
  return `<div data-nas="margin-top:6px;padding-top:7px;border-top:1px solid rgba(201,168,76,0.10)">
    <div data-nas="font-size:12px;color:var(--tx-goldq);letter-spacing:0.6px;text-transform:uppercase;margin-bottom:5px">🗓 PUBLIC HOLIDAYS: ${yearMode ? 'THIS YEAR' : MONTHS_F[activeMonth].toUpperCase()}</div>
    ${hols.map(h => `<div data-nas="font-size:12px;color:var(--tx-sand);padding:2px 0;border-bottom:1px solid rgba(201,168,76,0.05)">${h}</div>`).join('')}
  </div>`;
}

// ─── Timezone Tooltip Section ────────────────────────────────────────────────
function buildTimezoneSection(iso2) {
  if (typeof COUNTRY_TIMEZONES === 'undefined' || !COUNTRY_TIMEZONES[iso2]) return '';
  const zones   = COUNTRY_TIMEZONES[iso2];
  const primary = zones[0];
  const others  = zones.slice(1);
  return `<div data-nas="margin-top:6px;padding-top:7px;border-top:1px solid rgba(201,168,76,0.10)">
    <div data-nas="font-size:12px;color:var(--tx-goldq);letter-spacing:0.6px;text-transform:uppercase;margin-bottom:4px">🕐 TIMEZONE</div>
    <div data-nas="font-size:12px;color:var(--tx-sand);font-weight:600">${primary}</div>
    ${others.length ? `<div data-nas="font-size:12px;color:var(--tx-quiet);margin-top:3px;line-height:1.6">${others.join('<br>')}</div>` : ''}
  </div>`;
}

// ─── Budget-tier maths (Gate 3). Pure, so scripts/test_cost_tier.py can run it. ───
//  Budget: hostel + 3 street meals + local transport. Mid-range: 3-star stay, restaurant meals,
//  some taxis, a coffee and a drink. Luxury: 4-5-star stay, fine dining, private transport, drinks.
//  Figures are approximate USD and not dated: every cost row is ESTIMATED.
const NA_COST_MULT = {
  budget: { lodging: 1,   meals: 3,  transport: 1,   coffee: 0, beer: 0 },
  mid:    { lodging: 2.6, meals: 6,  transport: 1.6, coffee: 1, beer: 1 },
  lux:    { lodging: 6,   meals: 12, transport: 3,   coffee: 2, beer: 3 },
};
function naCostTier(d, tier) {
  const m = NA_COST_MULT[tier] || NA_COST_MULT.budget;
  const lodging = (d.hostel || 0) * m.lodging, meals = (d.meal || 0) * m.meals, transport = (d.transport || 0) * m.transport;
  const drinks = (d.coffee || 0) * m.coffee + (d.beer || 0) * m.beer;
  return { lodging: Math.round(lodging), meals: Math.round(meals), transport: Math.round(transport),
           drinks: Math.round(drinks), total: Math.round(lodging + meals + transport + drinks) };
}
function naCostTierPref() {
  try { const v = NA_LS.getItem('na_cost_tier'); if (v === 'budget' || v === 'mid' || v === 'lux') return v; } catch (_) {}
  return 'mid';
}
function naCostBreakdownHtml(d, tier) {
  const t = naCostTier(d, tier);
  const row = (label, v) => `<div data-nas="display:flex;justify-content:space-between"><span>${label}</span><span>~${_money(v)}</span></div>`;
  return `<div data-nas="margin-top:6px;font-size:12px;color:var(--tx-sand);line-height:1.6">${row('Lodging', t.lodging)}${row('Meals', t.meals)}${row('Local transport', t.transport)}${row('Drinks', t.drinks)}</div>
    <div data-nas="margin-top:3px;font-size:12px;color:var(--tx-gold)">ESTIMATED &middot; approximate USD, no source date</div>`;
}

// ─── Cost Details Tooltip Section ────────────────────────────────────────────
// Appended to the country tooltip when the Cost layer is active.
function buildCostDetailsSection(iso2) {
  if (typeof COST_DETAILS === 'undefined' || !COST_DETAILS[iso2]) {
    return naMissing([_t('doss.cost')]);
  }
  const d    = COST_DETAILS[iso2];
  const curr = (typeof CURRENCY !== 'undefined' && CURRENCY[iso2]) ? CURRENCY[iso2] : '';

  // Three daily-budget tiers derived from the per-item costs (see naCostTier).
  const budgetDay = naCostTier(d, 'budget').total;
  const midDay    = naCostTier(d, 'mid').total;
  const luxDay    = naCostTier(d, 'lux').total;
  const selTier   = naCostTierPref();

  const tierCol = (key, label, val, rgb) =>
    `<button type="button" class="na-cost-tier" data-na-act="costtier" data-na-tier="${key}" data-na-iso="${_esc(iso2)}" aria-pressed="${key === selTier}"
        data-nas="flex:1;font:inherit;cursor:pointer;text-align:center;padding:4px 0;background:rgba(${rgb},${key === selTier ? 0.14 : 0.03});border-radius:5px;border:${key === selTier ? `2px solid rgb(${rgb})` : `1px solid rgba(${rgb},0.4)`};color:inherit">
        <div data-nas="font-size:12px;color:${naInk(`rgb(${rgb})`)};line-height:1.2;overflow-wrap:anywhere">${_esc(label)}</div>
        <div data-nas="font-size:clamp(12px,3vw,12.5px);font-weight:700;color:${naInk(`rgb(${rgb})`)};white-space:nowrap" title="~${_money(val)}/day">~${_moneyCompact(val)}</div>
        <div data-nas="font-size:12px;color:var(--tx-soft)">${_esc(_t('cost.perDay'))}</div>
      </button>`;

  // Compact always-visible summary card
  const compactCard = `<div data-nas="margin-top:8px;padding:8px 10px;background:rgba(201,168,76,0.05);border:1px solid rgba(201,168,76,0.14);border-radius:7px">
    <div data-nas="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">
      <div data-nas="font-size:12px;color:var(--tx-goldq);letter-spacing:0.6px;text-transform:uppercase">💰 ${_esc(_t('cost.dailyBudget'))}</div>
      ${curr ? `<div data-nas="font-size:12px;font-weight:700;color:var(--tx-gold);background:rgba(201,168,76,0.12);border:1px solid rgba(201,168,76,0.25);border-radius:3px;padding:1px 6px;letter-spacing:0.6px">${_esc(curr)}</div>` : ''}
    </div>
    <div data-nas="display:flex;gap:6px;margin-bottom:6px">
      ${tierCol('budget', _t('cost.budget'), budgetDay, '74,222,128')}
      ${tierCol('mid', _t('cost.mid'), midDay, '251,191,36')}
      ${tierCol('lux', _t('cost.lux'), luxDay, '167,139,250')}
    </div>
    <div id="na-cost-bd-${_esc(iso2)}" class="na-cost-bd">${naCostBreakdownHtml(d, selTier)}</div>
    ${typeof naCostHomeHtml === 'function' ? naCostHomeHtml(iso2) : ''}
    <div data-nas="display:flex;justify-content:space-between;font-size:12px;color:var(--tx-quiet)">
      <span title="Hostel/guesthouse per night">🛏 ${_money(d.hostel)}</span>
      <span title="Street meal">🍜 ${_money(d.meal)}</span>
      <span title="Local transport per day">🚇 ${_money(d.transport)}</span>
      <span title="Coffee">☕ ${_money(d.coffee)}</span>
      <span title="Local beer">${d.beer > 0 ? '🍺' : '🥤'} ${_money(d.beer)}</span>
    </div>
    ${d.note ? `<div data-nas="margin-top:6px;font-size:12px;color:var(--tx-goldq);line-height:1.4;padding-top:5px;border-top:1px solid rgba(201,168,76,0.08)">${_esc(d.note)}</div>` : ''}
  </div>`;

  // Detailed breakdown only when cost layer is active
  if (!activeLayers.has('cost')) return `<div data-nas="padding-top:6px;border-top:1px solid rgba(201,168,76,0.10);margin-top:8px">${compactCard}</div>`;

  const detailed = `
    <div class="ttr"><div class="ttstrip" data-nas="background:#6a8a5a"></div>
      <div class="tti"><div class="ttln">ACCOMMODATION</div>
        <div class="ttrat" data-nas="color:var(--tx-good)">Hostel / budget guesthouse</div>
        <div class="ttdesc">${_money(d.hostel)} per night</div></div></div>
    <div class="ttr"><div class="ttstrip" data-nas="background:#8a7a3a"></div>
      <div class="tti"><div class="ttln">MEALS</div>
        <div class="ttrat" data-nas="color:var(--tx-soft)">Street food / local restaurant</div>
        <div class="ttdesc">${_money(d.meal)} per meal</div></div></div>
    <div class="ttr"><div class="ttstrip" data-nas="background:#4a6a8a"></div>
      <div class="tti"><div class="ttln">LOCAL TRANSPORT</div>
        <div class="ttrat" data-nas="color:var(--tx-info)">Bus / metro / tuk-tuk</div>
        <div class="ttdesc">${_money(d.transport)} per day</div></div></div>
    <div class="ttr"><div class="ttstrip" data-nas="background:#6a5a8a"></div>
      <div class="tti"><div class="ttln">DRINKS</div>
        <div class="ttrat" data-nas="color:var(--tx-lux)">Coffee ${_money(d.coffee)} &middot; ${d.beer > 0 ? 'Beer ' + _money(d.beer) : 'Alcohol limited'}</div>
      </div></div>`;

  return `<div data-nas="margin-top:8px;padding-top:8px;border-top:1px solid rgba(201,168,76,0.10)">
    <div data-nas="font-size:12px;color:var(--tx-goldq);letter-spacing:0.6px;text-transform:uppercase;margin-bottom:6px">COST OF LIVING${curr ? ' &middot; ' + _esc(curr) : ''}</div>
    ${compactCard}${detailed}</div>`;
}

// Which group of a HEALTH_FACTS table ({ all: 'AO BF ...', ... }) holds the country, or null.
function naHealthGroup(table, iso2) {
  return Object.keys(table).find(k => table[k].split(' ').indexOf(iso2) >= 0) || null;
}
// The yellow fever certificate rule in words, or '' when fewer than three sources agree on having one.
function naHealthEntryText(iso2) {
  if (typeof HEALTH_FACTS === 'undefined') return '';
  if (HEALTH_FACTS.ENTRY_DIFFER[iso2]) return 'The official lists differ. ' + HEALTH_FACTS.ENTRY_DIFFER[iso2] + '. Ask the embassy or a travel clinic before you travel.';
  if (HEALTH_FACTS.ENTRY_PART[iso2]) return 'Required only for some arrivals. ' + HEALTH_FACTS.ENTRY_PART[iso2] + '.';
  return { all: 'Required for all travellers.', none: 'Not required for entry.',
    risk: 'Required if you arrive from a country with yellow fever risk. A long airport stop there can count too.' }[naHealthGroup(HEALTH_FACTS.ENTRY, iso2)] || '';
}

// Release 126 old mark: after 183 days.
function naReadOld(iso) {
  return naVisaFreshness(iso, Date.now()).state === 'stale'
    ? '<strong>STALE</strong> &middot; Read on ' + naVisaDay(iso) + ', more than six months ago. Check before you rely on it. ' : '';
}

// ─── Health & Safety Section ─────────────────────────────────────────────────
function buildHealthSection(iso2) {
  // Always rendered (Gate 9). What has no record is named in one sentence before the sources (NA-E3).
  const NA_ROW = (label, txt) => `<div data-nas="display:flex;align-items:flex-start;gap:6px;margin-bottom:5px;flex-wrap:wrap"><div data-nas="font-size:12px;color:var(--tx-sand);flex-shrink:0;padding-top:2px">${label}</div><div data-nas="flex:1;font-size:12px;color:var(--tx-soft);padding-top:2px">${txt}</div></div>`;

  const HC_COLORS = ['#43A047', '#7CB342', '#EF6C00', '#C62828'];

  const hcRaw  = (typeof CD_HEALTHCARE !== 'undefined' && CD_HEALTHCARE[iso2] != null) ? CD_HEALTHCARE[iso2] : null;
  const twRaw  = (typeof CD_TAPWATER   !== 'undefined' && CD_TAPWATER[iso2]   != null) ? CD_TAPWATER[iso2]   : null;
  const aqRaw  = (typeof CD_AIRQUALITY !== 'undefined' && CD_AIRQUALITY[iso2]  != null) ? CD_AIRQUALITY[iso2]  : null;
  const malRaw = (typeof CD_MALARIA    !== 'undefined' && CD_MALARIA[iso2]     != null) ? CD_MALARIA[iso2]     : null;

  const hcLabels  = ['Very good', 'Good quality', 'Basic/variable', 'Limited'];
  const aqLabels  = ['Good', 'Moderate', 'Unhealthy for sensitive', 'Very unhealthy'];
  const malLabels = ['No risk', 'Very low or local', 'Some areas', 'Most areas'];

  function metricRow(label, val, labels, colors) {
    if (val === null) return '';
    const idx = Math.min(3, Math.max(0, val));
    const color = colors[idx];
    const text = labels[idx];
    return `<div data-nas="display:flex;align-items:center;gap:6px;margin-bottom:5px">
      <div data-nas="width:8px;height:8px;border-radius:50%;background:${color};flex-shrink:0"></div>
      <div data-nas="font-size:12px;color:var(--tx-sand);flex:1">${label}</div>
      <div data-nas="font-size:12px;font-weight:600;color:${naInk(color)}">${_esc(text)}</div>
    </div>`;
  }

  // Tap water and malaria each have one block with the rating in its heading: no second row for them.
  const tapWater = naTapWaterHtml(iso2);
  const rows = metricRow('Healthcare', hcRaw, hcLabels, HC_COLORS) +
               (tapWater ? '' : metricRow('Tap Water', twRaw, NA_TW_LABELS, HC_COLORS)) +
               metricRow('Air Quality', aqRaw, aqLabels, HC_COLORS) +
               (NA_OVERSEAS[iso2] ? `<div class="na-health-note na-health-overseas">These ratings are for the mainland. ${NA_OVERSEAS[iso2].map(o => o[2]).join(' and ')} have no rating of their own yet, except for malaria.</div>` : '');

  // One source (NA-T1b): CD_MALARIA and MALARIA_BASIS, both built from docs/malaria-sources.json.
  const malIs = (k) => typeof MALARIA_BASIS !== 'undefined' && MALARIA_BASIS[k].split(' ').indexOf(iso2) >= 0;
  const malText = malRaw === null ? '' : [
    malIs('certified') ? 'On the WHO list of malaria-free countries.' : 'The Canadian list reports no malaria transmission.',
    'Very low or local risk. The UK and Canadian lists do not advise tablets.',
    malIs('differ') ? 'The lists differ: Canada advises tablets for some or all areas, the UK advises bite avoidance only. Ask a travel clinic.'
      : 'Risk in some areas. The UK and Canadian lists advise tablets there. Ask a travel clinic.',
    'Risk in most or all areas. The UK and Canadian lists advise tablets. Ask a travel clinic.'
  ][malRaw];
  const malAbroad = NA_OVERSEAS[iso2] ? ' ' + naOverseasMalariaText(iso2) + ' Ask a travel clinic.' : '';
  const malariaNote = malText
    ? `<div class="na-health-note na-health-malaria"><strong>Malaria: ${malLabels[malRaw]}${malIs('estimated') ? ' (ESTIMATED)' : ''}</strong><br>${malText}${malAbroad}</div>`
    : '';

  const link = (url, name) => `<a href="${url}" target="_blank" rel="noopener noreferrer">${name}</a>`;
  const has = [hcRaw !== null && 'healthcare (WHO / GHS Index, 2023 data)', aqRaw !== null && 'air quality (IQAir, 2023 data)',
    (tapWater || twRaw !== null) && 'tap water'].filter(Boolean).join(', ');
  const rated = has ? `<div class="na-health-note na-health-rated">ESTIMATED: ${has}. Date read: not recorded.</div>` : '';
  const malariaSrc = malText && MALARIA_BASIS.read
    ? `<div class="na-health-note na-health-malaria-src">${naReadOld(MALARIA_BASIS.read)}Malaria lists read ${naVisaDay(MALARIA_BASIS.read)}: WHO certified countries, UK Health Security Agency, Public Health Agency of Canada.</div>`
    : '';

  const waterWarn = (!tapWater && twRaw != null && twRaw >= 2)
    ? `<div data-nas="margin-top:5px;padding:4px 6px;background:rgba(56,189,248,0.07);border:1px solid rgba(56,189,248,0.20);border-radius:4px;font-size:12px;color:var(--tx-info);line-height:1.5">💧 Drink bottled or purified water only.</div>`
    : '';

  // ── Entry rule, vaccines and notes (NA-T1c). HEALTH_FACTS is built from docs/health-sources.json. ──
  const HF = typeof HEALTH_FACTS !== 'undefined' ? HEALTH_FACTS : null;
  const vEntry = (typeof VACCINE_DATA !== 'undefined' && VACCINE_DATA.BY_COUNTRY[iso2]) || null;
  const entryText = naHealthEntryText(iso2);
  const vaccineHead = '<div data-nas="font-size:12px;color:var(--tx-goldq);letter-spacing:0.6px;text-transform:uppercase;margin-bottom:6px">Vaccinations</div>';
  const healthRow = (label, html) => `<div data-nas="display:flex;align-items:flex-start;gap:6px;margin-bottom:5px;flex-wrap:wrap">
        <div data-nas="font-size:12px;color:var(--tx-sand);flex-shrink:0;padding-top:2px">${label}</div>
        <div data-nas="flex:1;min-width:180px">${html}</div></div>`;
  let vaccineBlock = '';
  if (HF) {
    const abroad = (NA_OVERSEAS[iso2] || []).map(o => [o[2], naHealthEntryText(o[1])]).filter(x => x[1]).map(x => ' ' + x[0] + ': ' + x[1]).join('');
    const entry = entryText ? entryText + abroad
      : 'No entry requirement recorded (ESTIMATED). A yellow fever certificate may be needed if you arrive from a risk country. Check with a travel clinic.';
    const chips = vEntry && vEntry.recommended.length
      ? healthRow('Often advised (ESTIMATED)', vEntry.recommended.map(v => `<span class="tt-vaccine-recommended" data-nas="display:inline-block;padding:1px 5px;margin:1px 2px 1px 0;border-radius:3px;background:rgba(201,168,76,0.12);border:1px solid rgba(201,168,76,0.30);font-size:12px;color:var(--tx-sand)">${_esc(v)}</span>`).join(' ') + '<div class="na-health-note na-vaccine-basis">ESTIMATED: this list is not copied from an official country list, and the UK and Canadian tables checked here cover yellow fever, malaria and dengue only. Ask a travel clinic which vaccines you need.</div>')
      : '';
    const note = HF.NOTES[iso2] ? `<div class="na-health-note na-health-stored"><strong>Health notes</strong><br>${_esc(HF.NOTES[iso2])}</div>` : '';
    vaccineBlock = `<div data-nas="margin-top:8px;padding-top:6px;border-top:1px solid rgba(201,168,76,0.08)">${vaccineHead}
      ${healthRow('Yellow fever certificate', `<div class="na-health-note na-health-entry">${_esc(entry)}</div>`)}${chips}${note}</div>`;
  } else {
    vaccineBlock = `<div class="na-health-nodata" data-nas="margin-top:8px;padding-top:6px;border-top:1px solid rgba(201,168,76,0.08)">${vaccineHead}
      ${NA_ROW('Required / recommended', 'Not loaded yet. Check official travel health advice before departure.')}
    </div>`;
  }

  // ── Disease zones: yellow fever and dengue. Malaria has its own note above. ──
  const yf = HF && naHealthGroup(HF.YF_AREA, iso2), dengue = HF && naHealthGroup(HF.DENGUE, iso2);
  const yfTxt = yf && { all: 'Yellow fever risk in the country', part: 'Yellow fever risk in some areas', low: 'Low potential for yellow fever' }[yf];
  const denTxt = dengue && { yes: 'Dengue risk', sporadic: 'Dengue occurs, at least one list calls it sporadic', region: 'Dengue risk differs by region' }[dengue]
    + '. These mosquitoes also bite by day';
  const zoneTxt = [yfTxt, denTxt, HF ? 'Other diseases can occur' : null].filter(Boolean).map(_esc).join('. ');
  const zoneBlock = !zoneTxt ? '' : `<div class="na-health-zones" data-nas="margin-top:6px">${healthRow('Disease zones', `<div class="na-health-note">${zoneTxt}.</div>`)}</div>`;

  // ── Altitude: places with three agreeing sources. The limit of 2,500 m is the one the UK, Canada and the US use. ──
  const places = (HF && HF.HEIGHTS[iso2]) || [];
  const metres = (p) => p[0] + ' ' + (p[2] ? '' : 'about ') + p[1].toLocaleString('en-US') + ' m';
  const high = places.filter(p => !p[2] && p[1] >= 2500), rest = places.filter(p => high.indexOf(p) < 0);
  const restTxt = rest.map(p => (p[2] ? 'Summit: ' : '') + metres(p) + '. ').join('');
  const limitTxt = 'Altitude sickness is possible from about 2,500 m: check the height of each stop.';
  const altitudeBlock = high.length
    ? `<div class="tt-altitude-warning" data-nas="margin-top:7px;padding:5px 7px;background:rgba(198,40,40,0.09);border-left:3px solid #C62828;border-radius:0 4px 4px 0">
      <div data-nas="font-size:12px;font-weight:700;color:var(--tx-bad);letter-spacing:0.6px;text-transform:uppercase">High altitude</div>
      <div class="na-health-note"><strong>${_esc(high.map(metres).join(', '))}.</strong> ${_esc(restTxt)}Altitude sickness is possible. Climb slowly and rest on the first days.${high.some(p => p[1] >= 3500) ? ' Ask a doctor about acetazolamide before you travel.' : ''}</div>
    </div>`
    : `<div class="na-health-alt" data-nas="margin-top:6px">${healthRow('Altitude', `<div class="na-health-note">${_esc(restTxt + limitTxt)}</div>`)}</div>`;

  const missing = naMissing([hcRaw === null && 'healthcare rating', !tapWater && twRaw === null && 'tap water', aqRaw === null && 'air quality',
    malRaw === null && 'malaria', HF && !places.length && 'heights of places'], true);
  const sourceLine = HF && (entryText || places.length || yf || dengue)
    ? `<div class="na-health-note na-health-src">${naReadOld(HEALTH_FACTS.READ_ISO)}Sources, read ${_esc(HF.READ)}: ${link('https://travelhealthpro.org.uk/countries', 'UK TravelHealthPro')}, ${link('https://travel.gc.ca/travelling/advisories', 'Government of Canada')}, ${link('https://wwwnc.cdc.gov/travel/destinations/list', 'US CDC')}${places.length ? '. Heights: ' + link('https://www.openstreetmap.org/copyright', 'OpenStreetMap') + ', Wikidata, Copernicus elevation model' : ''}. Rules change: confirm before you travel.</div>`
    : '';

  const advisory = `<div data-nas="margin-top:6px;padding:4px 6px;background:rgba(201,168,76,0.06);border:1px solid rgba(201,168,76,0.15);border-radius:4px;font-size:12px;color:var(--tx-goldq);line-height:1.5">Always consult a travel health clinic 4–6 weeks before departure for current vaccination requirements.</div>`;

  return `<div data-nas="margin-top:8px;padding-top:8px;border-top:1px solid rgba(201,168,76,0.10)">
    <div data-nas="font-size:12px;color:var(--tx-goldq);letter-spacing:0.6px;text-transform:uppercase;margin-bottom:6px">🏥 HEALTH &amp; SAFETY ESSENTIALS</div>
    ${rows}${tapWater}${rated}${malariaNote}${malariaSrc}${waterWarn}${advisory}${vaccineBlock}${zoneBlock}${altitudeBlock}${missing}${sourceLine}
  </div>`;
}


// Internet use, % of population: data/connectivity.json (World Bank IT.NET.USER.ZS, CC BY 4.0), loaded
// once on first use. The dossier shows "loading" until it lands, then every open value is filled in.
let naConnState = 'idle', naConnData = null;
function naConnText(iso2) {
  if (naConnState === 'loading' || naConnState === 'idle') return 'loading';
  const r = naConnData && naConnData[iso2];
  return r ? (r[0] + '% of people <span data-nas="color:var(--tx-quiet);font-weight:400">' + r[1] + ', World Bank</span>') : null;
}
// What the section has no record of. Empty while the file loads.
function naConnMissing(iso2) {
  if (naConnState !== 'ready') return '';
  const no = function (t) { return !t || t[iso2] == null; };
  return naMissing([no(typeof CD_ENGLISH !== 'undefined' && CD_ENGLISH) && 'English Proficiency', no(typeof CD_INTERNET !== 'undefined' && CD_INTERNET) && 'Internet Quality',
    no(typeof CD_NOMAD !== 'undefined' && CD_NOMAD) && 'Nomad Score', naConnText(iso2) === null && 'Internet users']);
}
function naConnLoad() {
  if (naConnState !== 'idle') return;
  naConnState = 'loading';
  fetch('data/connectivity.json', { credentials: 'omit' })
    .then(function (res) { if (!res.ok) throw new Error('HTTP ' + res.status); return res.json(); })
    .then(function (j) { naConnData = (j && j.data) || {}; naConnState = 'ready'; })
    .catch(function () { naConnData = {}; naConnState = 'ready'; })
    .then(function () {
      document.querySelectorAll('.na-conn-val').forEach(function (el) {
        const v = naConnText(el.getAttribute('data-na-iso'));
        if (v === null) el.closest('.na-conn-row').remove(); else el.innerHTML = v;
      });
      document.querySelectorAll('.na-conn-miss').forEach(function (el) { el.innerHTML = naConnMissing(el.getAttribute('data-na-iso')); });
    });
}

// ─── Language & Connectivity Section ─────────────────────────────────────────
function buildLanguageSection(iso2) {
  const RC4 = ['#43A047', '#7CB342', '#EF6C00', '#C62828'];

  // Retrieve raw rating values, clamped to 0-3
  const engRaw   = (typeof CD_ENGLISH !== 'undefined' && CD_ENGLISH[iso2] != null)  ? Math.min(3, Math.max(0, CD_ENGLISH[iso2]))  : null;
  const netRaw   = (typeof CD_INTERNET !== 'undefined' && CD_INTERNET[iso2] != null) ? Math.min(3, Math.max(0, CD_INTERNET[iso2])) : null;
  const nomadRaw = (typeof CD_NOMAD !== 'undefined' && CD_NOMAD[iso2] != null)       ? Math.min(3, Math.max(0, CD_NOMAD[iso2]))    : null;

  const engLabels   = ['Very High', 'High', 'Moderate', 'Low'];
  const netLabels   = ['Excellent', 'Good', 'Fair', 'Poor'];
  const nomadLabels = ['Excellent', 'Good', 'Fair', 'Challenging'];

  function metricRow(label, val, labels) {
    if (val === null) return '';
    const color = RC4[val];
    const text  = labels[val];
    return `<div data-nas="display:flex;align-items:center;justify-content:space-between;padding:3px 0;border-bottom:1px solid rgba(201,168,76,0.06)">
      <span data-nas="font-size:12px;color:var(--tx-soft);letter-spacing:0.6px;text-transform:uppercase">${_esc(label)}</span>
      <span data-nas="display:flex;align-items:center;gap:4px">
        <span data-nas="width:6px;height:6px;border-radius:50%;background:${color};flex-shrink:0"></span>
        <span data-nas="font-size:12px;color:${naInk(color)};font-weight:600">${_esc(text)}</span>
      </span>
    </div>`;
  }

  const rows = metricRow('English Proficiency', engRaw, engLabels)
             + metricRow('Internet Quality', netRaw, netLabels)
             + metricRow('Nomad Score', nomadRaw, nomadLabels);

  // Connectivity figure (World Bank internet users, lazy JSON). Plug types and currency are in "At a glance".
  const users = naConnText(iso2);
  const plain = (label, html) => `<div class="na-conn-row" data-nas="display:flex;align-items:center;justify-content:space-between;padding:3px 0;border-bottom:1px solid rgba(201,168,76,0.06)"><span data-nas="font-size:12px;color:var(--tx-soft);letter-spacing:0.6px;text-transform:uppercase">${label}</span><span data-nas="font-size:12px;color:var(--tx-sand);font-weight:600;text-align:right">${html}</span></div>`;
  const connRows = users === null ? '' : plain('Internet users', `<span class="na-conn-val" data-na-iso="${_esc(iso2)}">${users}</span>`);
  if (naConnState === 'idle') naConnLoad();

  // Practical notes
  const notes = [];
  if (engRaw === 0 || engRaw === 1) {
    notes.push('English widely spoken');
  } else if (engRaw === 3) {
    notes.push('Limited English: carry a phrasebook or translation app');
  }
  if (nomadRaw === 0) {
    notes.push('Rated well for remote work on this map');
  }
  const notesHtml = notes.length
    ? `<div data-nas="margin-top:5px;padding-top:5px;border-top:1px solid rgba(201,168,76,0.08)">${
        notes.map(function(n) {
          return `<div data-nas="font-size:12px;color:var(--tx-soft);line-height:1.5;padding:1px 0">• ${_esc(n)}</div>`;
        }).join('')
      }</div>`
    : '';

  // (The phrasebook now lives in its own always-on dossier section,
  // buildPhrasebookSection(), powered by PHRASES_BY_LANG: see buildCountryTooltip.)

  return `<div data-nas="margin-top:8px;padding:8px 10px;background:rgba(201,168,76,0.04);border:1px solid rgba(201,168,76,0.10);border-radius:7px">
    <div data-nas="font-size:12px;color:var(--tx-goldq);letter-spacing:0.6px;text-transform:uppercase;margin-bottom:6px;font-weight:700">&#x1F5E3; LANGUAGE &amp; CONNECTIVITY</div>
    <div>${rows}${connRows}</div><div class="na-conn-miss" data-na-iso="${_esc(iso2)}">${naConnMissing(iso2)}</div>
    ${notesHtml}
  </div>`;
}


// ─── Climate Wheel Section ────────────────────────────────────────────────────
// A 12-segment wheel (January at the top, clockwise). Each segment is a month, coloured by a comfort
// rating, and clicking it sets the map month (setMonth, which also writes #month=). The centre shows the
// selected month; below it sit the best and worst month and any alert for the selected month.
// ESTIMATED: the rating is derived here from CD_CLIMATE monthly means (temperature and rainfall) with a
// fixed comfort rule; it is not a published index. Months are 0-indexed (Jan = 0), as in activeMonth.
const NA_CW_M = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const NA_CW_MF = ['January','February','March','April','May','June','July','August','September','October','November','December'];

// Lower is better. Comfort band 18 to 26 C; rain adds up to 12 points at 300 mm and above.
function naClimateScore(t, r) {
  const tp = t < 18 ? (18 - t) : (t > 26 ? (t - 26) * 1.3 : 0);
  return tp + Math.min(r, 300) / 25;
}

// THE ONE RULE for country weather: 0 = best, 1 = fair, 2 and 3 = poor (3 = harsh). The panel, the map and every
// finder use it, so they cannot disagree (scripts/test_one_weather.py). A poor month is harsh when the page warns about it.
function naClimateTier(score, warned) { return score <= 4 ? 0 : (score <= 9 ? 1 : (warned ? 3 : 2)); }

// Returns { ratings:[12 of 'best'|'fair'|'poor'], tiers:[12 of 0..3], best, worst, alerts:[12 arrays of strings] } or null.
function naClimateModel(iso2) {
  if (typeof CD_CLIMATE === 'undefined' || !CD_CLIMATE[iso2]) return null;
  const d = CD_CLIMATE[iso2];
  if (!Array.isArray(d.temp) || !Array.isArray(d.rain) || d.temp.length < 12 || d.rain.length < 12) return null;
  const scores = [], alerts = [];
  for (let i = 0; i < 12; i++) {
    const t = d.temp[i], r = d.rain[i];
    if (typeof t !== 'number' || typeof r !== 'number' || isNaN(t) || isNaN(r)) return null;
    scores.push(naClimateScore(t, r));
    const a = [];
    if (t >= 35) a.push('Extreme heat: monthly mean ' + t + ' C or more');
    else if (t >= 30 && r >= 150) a.push('Hot and very wet: likely monsoon or wet season');
    else if (r >= 250) a.push('Very heavy rain: monthly mean ' + r + ' mm');
    if (t <= -10) a.push('Severe cold: monthly mean ' + t + ' C or below');
    alerts.push(a);
  }
  let best = 0, worst = 0;
  for (let i = 1; i < 12; i++) { if (scores[i] < scores[best]) best = i; if (scores[i] > scores[worst]) worst = i; }
  const tiers = scores.map((s, i) => naClimateTier(s, alerts[i].length > 0));
  const ratings = tiers.map(v => ['best', 'fair', 'poor', 'poor'][v]);
  return { ratings, tiers, best, worst, alerts, temp: d.temp, rain: d.rain };
}

// The twelve weather ratings of a country (0 best to 3 harsh), or null when it has no climate record.
const _naWeatherYears = {};
function naWeatherYear(iso2) {
  if (!Object.prototype.hasOwnProperty.call(_naWeatherYears, iso2)) {
    const m = naClimateModel(iso2);
    _naWeatherYears[iso2] = m ? m.tiers : null;
  }
  return _naWeatherYears[iso2];
}

// The hand-made weather rows of the countries in data.js are replaced once, here, before anything is drawn:
// regions without their own row, panel rows and sparklines read CD[iso2].weather under many names.
// Cities, regions (CD_A1) and districts (CD_A2) keep their own local rows.
if (typeof CD !== 'undefined') Object.keys(CD).forEach(iso2 => { CD[iso2].weather = naWeatherYear(iso2); });

function _naWheelSeg(i, cx, cy, ro, ri) {
  const p = (a, r) => [cx + r * Math.sin(a), cy - r * Math.cos(a)];
  const gap = 0.012, a0 = i * Math.PI / 6 + gap, a1 = (i + 1) * Math.PI / 6 - gap;
  const [x0, y0] = p(a0, ro), [x1, y1] = p(a1, ro), [x2, y2] = p(a1, ri), [x3, y3] = p(a0, ri);
  const f = n => n.toFixed(2);
  return 'M' + f(x0) + ' ' + f(y0) + 'A' + ro + ' ' + ro + ' 0 0 1 ' + f(x1) + ' ' + f(y1) +
    'L' + f(x2) + ' ' + f(y2) + 'A' + ri + ' ' + ri + ' 0 0 0 ' + f(x3) + ' ' + f(y3) + 'Z';
}

function buildClimateWheelSection(iso2) {
  const m = naClimateModel(iso2);
  if (!m) return naMissing([_t('doss.climate')]);
  const hand = typeof BEST_TRAVEL_RANGE !== 'undefined' && BEST_TRAVEL_RANGE[iso2];
  const sel = (typeof activeMonth === 'number') ? activeMonth : new Date().getMonth();
  const imp = (typeof _tempUnit !== 'undefined' && _tempUnit === 'F');
  const dT = c => imp ? Math.round(c * 9 / 5 + 32) + '&deg;F' : c + '&deg;C';
  const fillOf = { best: '#c9a84c', fair: '#7a8a5a', poor: '#4a4a52' };
  const txtOf  = { best: '#1a1710', fair: '#1a1710', poor: '#cfcab8' };
  const cx = 100, cy = 100, ro = 92, ri = 56;
  let segs = '', lbls = '';
  for (let i = 0; i < 12; i++) {
    const on = i === sel, c = m.ratings[i];
    const mid = (i + 0.5) * Math.PI / 6, rl = (ro + ri) / 2;
    const lx = cx + rl * Math.sin(mid), ly = cy - rl * Math.cos(mid);
    segs += '<path d="' + _naWheelSeg(i, cx, cy, ro, ri) + '" fill="' + fillOf[c] + '" stroke="' + (on ? '#fff3c4' : 'none') +
      '" stroke-width="' + (on ? 2.5 : 0) + '" class="na-cw-seg" tabindex="0" role="button" data-na-act="climateMonth" data-na-arg="' + i +
      '" data-na-iso="' + iso2 + '" aria-pressed="' + on + '" aria-label="' + NA_CW_MF[i] + ': ' + m.temp[i] + ' C, ' + m.rain[i] + ' mm, ' + c + '"></path>';
    lbls += '<text x="' + lx.toFixed(1) + '" y="' + (ly + 3).toFixed(1) + '" text-anchor="middle" font-size="11" font-weight="' + (on ? 700 : 400) +
      '" fill="' + txtOf[m.ratings[i]] + '" pointer-events="none">' + NA_CW_M[i] + '</text>';
  }
  const centre =
    '<text x="100" y="86" text-anchor="middle" font-size="11" fill="#e8d5a3" data-nas="fill:var(--tx-sand)" letter-spacing="1">' + NA_CW_MF[sel].toUpperCase() + '</text>' +
    '<text x="100" y="108" text-anchor="middle" font-size="18" font-weight="700" fill="#fbbf24" data-nas="fill:var(--tx-warn)">' + dT(m.temp[sel]) + '</text>' +
    '<text x="100" y="124" text-anchor="middle" font-size="11" fill="#93c5fd" data-nas="fill:var(--tx-info)">' + (typeof _fmtRainHTML === 'function' ? _fmtRainHTML(m.rain[sel]).replace(/<[^>]*>/g, '') : m.rain[sel] + ' mm') + '</text>';
  const al = m.alerts[sel].map(a => '<div data-nas="margin-top:4px;padding:3px 6px;border:1px solid rgba(251,191,36,0.35);background:rgba(251,191,36,0.08);border-radius:3px;font-size:12px;color:var(--tx-warn)">&#9888; ' + _esc(a) + '</div>').join('');
  const mini = (lab, i) => '<div data-nas="flex:1"><div data-nas="font-size:12px;letter-spacing:0.6px;color:var(--tx-goldq)">' + lab + '</div><div data-nas="font-size:12px;color:var(--tx-sand)">' +
    NA_CW_MF[i] + ' <span data-nas="color:var(--tx-quiet)">' + dT(m.temp[i]) + ', ' + m.rain[i] + ' mm</span></div></div>';
  const key = ['best', 'fair', 'poor'].map(k => '<span data-nas="display:inline-flex;align-items:center;gap:3px;margin-right:8px"><i data-nas="width:8px;height:8px;border-radius:2px;background:' + fillOf[k] + ';display:inline-block"></i>' +
    ({ best: 'Best', fair: 'Fair', poor: 'Poor' })[k] + '</span>').join('');
  return '<div id="na-cw-' + iso2 + '" class="na-cw" data-nas="margin-top:8px;padding-top:8px;border-top:1px solid rgba(201,168,76,0.10)">' +
    '<div data-nas="font-size:12px;color:var(--tx-goldq);letter-spacing:0.6px;text-transform:uppercase;margin-bottom:4px">CLIMATE WHEEL &middot; TAP A MONTH TO RECOLOUR THE MAP</div>' +
    '<svg viewBox="0 0 200 200" width="100%" data-nas="max-width:220px;display:block;margin:0 auto" role="group" aria-label="Climate by month">' + segs + lbls + centre + '</svg>' +
    '<div data-nas="display:flex;gap:8px;margin-top:6px">' + mini('BEST MONTH', m.best) + mini('WORST MONTH', m.worst) + '</div>' +
    (hand ? '<div class="na-best-hand">Best time (ESTIMATED), from a separate list: ' + _esc(hand) + '. It can differ from the wheel, which counts only heat and rain.</div>' : '') + al +
    '<div data-nas="margin-top:5px;font-size:12px;color:var(--tx-quiet)">' + key + '</div>' +
    '<div data-nas="margin-top:3px;font-size:12px;color:var(--tx-soft)">ESTIMATED: comfort rating derived from monthly mean temperature and rainfall (comfort band 18 to 26 C, rain penalty). Not an official index.</div>' +
    '</div>';
}

// Redraws every open climate wheel for the current month (called by setMonth, so the wheel follows the
// month strip, a #month= link and the wheel's own segments alike).
function naRedrawClimateWheels() {
  document.querySelectorAll('.na-cw').forEach(function (box) {
    const iso = (box.id || '').slice(6);
    if (!/^[A-Z]{2}$/.test(iso)) return;
    const html = buildClimateWheelSection(iso);
    if (html) box.outerHTML = html;
  });
}


// ─── Safety Section (Gate 6: public safety intelligence for travellers) ──────
// ETHICS-SIGN-OFF: PENDING. The owner signs the framing (decision D5) before this merges.
// Framing rules in force: never a safe/dangerous binary; a blue-to-amber scale, never red; every
// figure carries its year and source; perceived safety and reported crime are kept apart; the
// Context tab is always rendered, for every country, and no setting can remove it.
const naSafRow = (label, txt) => '<div data-nas="display:flex;align-items:flex-start;gap:6px;margin-bottom:5px;flex-wrap:wrap"><div data-nas="font-size:12px;color:var(--tx-sand);flex-shrink:0;padding-top:2px">' + label + '</div><div data-nas="flex:1;font-size:12px;color:var(--tx-soft);padding-top:2px">' + txt + '</div></div>';
const NA_SAF_TABS = [['ov', 'Overview'], ['cr', 'Crime data'], ['tg', 'Traveller guide'], ['cx', 'Context']];
const NA_US_LVL = ['', 'Level 1: normal precautions', 'Level 2: increased caution', 'Level 3: reconsider travel', 'Level 4: do not travel'];
const NA_UK_LVL = ['No warnings in force', 'Advises against all but essential travel to parts', 'Advises against all but essential travel to the whole country', 'Advises against all travel'];
let naSafState = 'idle', naSafData = {}, naSafReadDay = null;
function naSafLoad() {
  if (naSafState !== 'idle') return;
  naSafState = 'loading';
  fetch('data/safety.json', { credentials: 'omit' })
    .then(function (res) { if (!res.ok) throw new Error('HTTP ' + res.status); return res.json(); })
    .then(function (j) { naSafData = (j && j.data) || {}; naSafReadDay = (j && j._read) || null; })
    .catch(function () { naSafData = {}; })
    .then(function () {
      naSafState = 'ready';
      document.querySelectorAll('.na-saf').forEach(function (el) { naSafPaint(el); });
    });
}
// Data reliability: derived from the sources themselves, ESTIMATED. Low when the US advisory is Level 4
// (active conflict or collapse of services) or no homicide figure exists; Moderate when the advisory is
// Level 3 or the newest homicide figure is older than 2018; otherwise High.
function naSafReliability(iso2) {
  const d = naSafData[iso2] || {};
  const us = d.us ? d.us[0] : null, h = d.hom || null;
  if (us === 4) return ['Low', 'Official statistics are likely incomplete: the US advisory cites active conflict or a breakdown of services.'];
  if (!h) return ['Low', 'No recent homicide figure is published for this country, so the picture is incomplete.'];
  if (us === 3 || h[1] < 2018) return ['Moderate', us === 3 ? 'Conditions are unsettled, which makes reporting less consistent.' : 'The newest homicide figure is from ' + h[1] + '.'];
  return ['High', 'Recent homicide data from national authorities, collated by UNODC.'];
}
function naSafSource(text) {
  const known = naVisaFreshness(naSafReadDay, Date.now()).state !== 'estimated';
  return '<div class="na-saf-src" data-nas="margin-top:6px;font-size:12px;color:var(--tx-soft);line-height:1.45">' +
    (known ? naReadOld(naSafReadDay) : '') + text + ' Date read: ' + (known ? naVisaDay(naSafReadDay) : 'not recorded') + '.</div>';
}
function naSafPaint(el) {
  const iso = el.getAttribute('data-na-iso');
  el.innerHTML = naSafInner(iso, el.getAttribute('data-tab') || 'ov');
}
function naSafBar(label, v, labels) {
  if (v == null) return '';
  const c = NA_SAF_RAMP[Math.min(3, Math.max(0, v))], pct = Math.round(((v + 1) / 4) * 100);
  return '<div data-nas="margin-bottom:5px"><div data-nas="display:flex;justify-content:space-between;margin-bottom:2px">' +
    '<span data-nas="font-size:12px;color:var(--tx-soft);letter-spacing:0.6px;text-transform:uppercase">' + _esc(label) + '</span>' +
    '<span data-nas="font-size:12px;color:' + naInk(c) + ';font-weight:700">' + _esc(labels[Math.min(3, Math.max(0, v))]) + '</span></div>' +
    '<div data-nas="height:3px;background:rgba(201,168,76,0.1);border-radius:2px"><div data-nas="height:3px;width:' + pct + '%;background:' + c + ';border-radius:2px"></div></div></div>';
}
function naSafInner(iso2, tab) {
  const d = naSafData[iso2] || {};
  const idx = (typeof CD_SAFETY !== 'undefined' && CD_SAFETY[iso2] != null) ? CD_SAFETY[iso2] : null;
  const fem = (typeof CD_FEMALE_SAFETY !== 'undefined' && CD_FEMALE_SAFETY[iso2] != null) ? CD_FEMALE_SAFETY[iso2] : null;
  const scam = (typeof CD_SCAM !== 'undefined' && CD_SCAM[iso2] != null) ? CD_SCAM[iso2] : null;
  const loading = naSafState !== 'ready';
  // A row without a figure does not appear. Its name joins one sentence at the end of the tab.
  const gone = [];
  const row = function (label, txt) { if (txt) return naSafRow(label, txt); if (loading) return naSafRow(label, 'Loading'); gone.push(label); return ''; };
  const bar = function (label, v, labels) { if (v == null) gone.push(label.replace(' (estimated)', '')); return naSafBar(label, v, labels); };
  let h = '<div role="tablist" aria-label="Safety brief" data-nas="display:flex;gap:3px;margin-bottom:7px;flex-wrap:wrap">';
  NA_SAF_TABS.forEach(function (t) {
    const on = t[0] === tab;
    h += '<button type="button" role="tab" aria-selected="' + on + '" data-na-act="safetyTab" data-na-iso="' + _esc(iso2) + '" data-na-arg="' + t[0] +
      '" data-nas="font-family:var(--fm);font-size:12px;padding:4px 8px;border-radius:3px;cursor:pointer;border:1px solid ' + (on ? 'var(--gold)' : 'rgba(201,168,76,0.2)') +
      ';background:' + (on ? 'rgba(201,168,76,0.14)' : 'none') + ';color:' + (on ? 'var(--tx-gold)' : 'var(--tx-quiet)') + '">' + t[1] + '</button>';
  });
  h += '</div><div role="tabpanel">';
  if (tab === 'ov') {
    const rel = naSafReliability(iso2);
    const relC = { High: NA_SAF_RAMP[0], Moderate: NA_SAF_RAMP[2], Low: NA_SAF_RAMP[3] }[rel[0]];
    h += bar('Overall safety index (estimated)', idx, ['Lower concern', 'Some concern', 'Elevated concern', 'High concern']);
    if (idx !== null) h += '<div data-nas="font-size:12px;color:var(--tx-soft);line-height:1.45;margin:3px 0 7px;font-style:italic">A broad estimate on a four-step scale compiled for this almanac. It is not the Global Peace Index (licence restricted), and it is a snapshot, not a ranking of countries.</div>';
    h += '<div data-nas="font-size:12px;color:var(--tx-goldq);letter-spacing:0.6px;text-transform:uppercase;margin-bottom:3px">Government advisories (side by side)</div>';
    h += row('US State Dept', d.us ? _esc(NA_US_LVL[d.us[0]]) + ' <span data-nas="color:var(--tx-quiet)">issued ' + _esc(d.us[1]) + '</span>' : '');
    h += row('UK FCDO', d.uk ? _esc(NA_UK_LVL[d.uk[0]]) + ' <span data-nas="color:var(--tx-quiet)">updated ' + _esc(d.uk[1]) + '</span>' : '');
    h += naSafRow('Australia DFAT', '<span data-nas="color:var(--tx-quiet)">Not collected here. Read it at smartraveller.gov.au</span>');
    if (d.us || d.uk) h += naSafSource('Sources: US State Department and <a href="https://www.gov.uk/foreign-travel-advice" target="_blank" rel="noopener noreferrer" data-nas="color:var(--tx-gold);text-decoration:underline">UK FCDO</a>, each for its own advisory.');
    h += '<div data-nas="margin-top:7px;padding:6px 8px;border-left:3px solid ' + relC + ';background:var(--tx-well);border-radius:0 3px 3px 0">' +
      '<div data-nas="font-size:12px;color:' + naInk(relC) + ';font-weight:700;margin-bottom:2px">Data reliability: ' + rel[0].toUpperCase() + ' (estimated)</div>' +
      '<div data-nas="font-size:12px;color:var(--tx-soft);line-height:1.45">' + _esc(rel[1]) + '</div></div>';
    h += '<div data-nas="font-size:12px;color:var(--tx-soft);line-height:1.45;margin-top:6px">Before relying on any figure here, read the Context tab. Always check your own government advisory before you travel.</div>';
  } else if (tab === 'cr') {
    h += row('Homicide rate', d.hom ? d.hom[0] + ' per 100,000 people <span data-nas="color:var(--tx-quiet)">' + d.hom[1] + ', UNODC via World Bank, CC BY 4.0</span>' : '');
    h += naSafRow('Trend', '<span data-nas="color:var(--tx-quiet)">Not shown: one year per country is bundled</span>');
    gone.push('Assault and robbery', 'Property crime and theft', 'Fraud and cybercrime');
    h += '<div data-nas="font-size:12px;color:var(--tx-soft);line-height:1.45;margin-top:6px;font-style:italic">Reported crime only. Reporting rates differ between countries, so a higher figure can mean more reporting, not more crime. Perceived safety is a separate measure and is not mixed in.</div>';
    if (d.hom) h += naSafSource('ESTIMATED: the homicide rate has one source (UNODC via World Bank), not three.');
  } else if (tab === 'tg') {
    h += bar('Scam risk (estimated)', scam, ['Minimal', 'Low', 'Moderate', 'High']);
    h += bar('Solo female travel (estimated)', fem, ['Very safe', 'Safe', 'Take care', 'High caution']);
    const lg = (typeof CD !== 'undefined' && CD[iso2] && CD[iso2].lgbtq != null) ? getRating(CD[iso2].lgbtq) : null;
    h += bar('LGBTQ+ legal climate (estimated)', lg, ['Welcoming', 'Accepted', 'Restrictive', 'Hostile']);
    if (lg !== null) h += '<div data-nas="font-size:12px;color:var(--tx-soft);margin:-2px 0 5px;font-style:italic">Estimated from public sources, not the ILGA World index.</div>';
    const weed = typeof CD_CANNABIS !== 'undefined' && CD_CANNABIS[iso2] != null;
    if (weed) h += naSafRow('Drug laws', 'Cannabis (estimated, verify before travel): ' + _esc(['legal for adults', 'decriminalised or medical', 'minor penalties', 'severe or zero tolerance'][Math.min(3, CD_CANNABIS[iso2])]) + '.');
    gone.push('Common tourist scams', 'Areas of tourist incidents', 'Night safety and ATMs', weed ? 'laws on other drugs' : 'Drug laws');
  } else {
    const gini = d.gini, note = (typeof SAFETY_NOTES !== 'undefined' && SAFETY_NOTES[iso2]) || '';
    h += '<div data-nas="font-size:12px;color:var(--tx-sand);line-height:1.55">' +
      '<p data-nas="margin:0 0 6px">A safety figure describes reported events in a place and a year. It does not describe the people who live there. Most visits to any country pass without incident.</p>' +
      '<p data-nas="margin:0 0 6px">Numbers are shaped by how crime is defined and recorded, by whether people trust the authorities enough to report, and by conflict or restricted press, which can hide events. Differences in income, opportunity and history across regions explain a great deal of the pattern.</p></div>';
    h += row('Income inequality (Gini)', gini ? gini[0] + ' <span data-nas="color:var(--tx-quiet)">' + gini[1] + ', World Bank, CC BY 4.0. Higher means a wider gap, scale 0 to 100.</span>' : '');
    if (note) h += '<div data-nas="margin-top:6px;font-size:12px;color:var(--tx-soft);line-height:1.45;font-style:italic"><span data-nas="color:var(--tx-goldq);font-style:normal">Local context (estimated): </span>' + _esc(note) + '</div>';
    h += '<div data-nas="margin-top:6px;font-size:12px;color:var(--tx-soft);line-height:1.45"><b>What these numbers cannot show:</b> your own route, neighbourhood, time of day and preparation, or events after the date shown.</div>';
    if (gini) h += naSafSource('ESTIMATED: the Gini figure has one source (World Bank), not three.');
  }
  return h + naMissing(gone, true) + '</div>';
}
function buildSafetySection(iso2) {
  if (naSafState === 'idle') naSafLoad();
  return '<div id="na-saf-' + _esc(iso2) + '" class="na-saf" data-na-iso="' + _esc(iso2) + '" data-tab="ov">' + naSafInner(iso2, 'ov') + '</div>';
}


// ─── History Section (Gate 5): origin, timeline, fast facts, identity, honest complexity ────────
// Content lives in data/history.json (lazy). An entry is SOURCED only when every line has three
// independent sources; otherwise it is ESTIMATED and its `why` says how many lines meet that
// (test_history_sources.py). Label, reason and source links are shown to the reader. Countries not yet in
// a batch keep the one-paragraph summary from COUNTRY_FACTS.
let naHistState = 'idle', naHistData = {};
function naHistLoad() {
  if (naHistState !== 'idle') return;
  naHistState = 'loading';
  fetch('data/history.json', { credentials: 'omit' })
    .then(function (res) { if (!res.ok) throw new Error('HTTP ' + res.status); return res.json(); })
    .then(function (j) { naHistData = (j && j.data) || {}; })
    .catch(function () { naHistData = {}; })
    .then(function () {
      naHistState = 'ready';
      document.querySelectorAll('.na-hist').forEach(function (el) { el.innerHTML = naHistInner(el.getAttribute('data-na-iso')); });
    });
}
function naHistYear(y) { return y < 0 ? (-y) + ' BCE' : String(y); }
// Numbers after a statement point to the entry's source list. Old cached files have neither.
function naHistRefs(list) {
  return (list && list.length) ? ' <span data-nas="color:var(--tx-soft);white-space:nowrap">[' + list.map(function (i) { return Number(i) + 1; }).join(', ') + ']</span>' : '';
}
function naHistSources(list) {
  const rows = (list || []).map(function (s) {
    const name = _esc(s.name);
    return '<li>' + (/^https:\/\//.test(s.url) ? '<a href="' + _esc(s.url) + '" target="_blank" rel="noopener noreferrer" data-nas="color:var(--tx-gold);text-decoration:underline">' + name + '</a>' : name) + '</li>';
  }).join('');
  return rows ? '<ol data-nas="margin:0;padding-left:20px;font-size:12px;line-height:2;color:var(--tx-sand)">' + rows + '</ol>' : '';
}
function naHistInner(iso2) {
  const H = naHistData[iso2];
  const F = (typeof COUNTRY_FACTS !== 'undefined') ? COUNTRY_FACTS[iso2] : null;
  if (!H) return (F && F.hist) ? '<p class="na-history-p">' + _esc(F.hist) + '</p>' + naEst() : '';
  const lab = 'font-size:12px;color:var(--tx-goldq);letter-spacing:0.6px;text-transform:uppercase;margin:8px 0 3px';
  const body = 'font-size:12px;color:var(--tx-sand);line-height:1.5';
  const sourced = H.status === 'SOURCED';
  const C = H.claims || {};
  let h = '<div data-nas="padding:5px 8px;border-left:3px solid #F0C05A;background:var(--tx-well);border-radius:0 3px 3px 0;margin-bottom:6px">' +
    '<div data-nas="font-size:12px;color:var(--tx-warn);font-weight:700">' + (sourced ? 'SOURCED' : 'ESTIMATED') + '</div>' +
    '<div data-nas="font-size:12px;color:var(--tx-soft);line-height:1.45">' + _esc(sourced ? 'Every statement below has three independent sources, listed at the end.' : (H.why || 'Compiled from widely documented general history. Not yet checked claim by claim against three named sources.')) + '</div></div>';
  h += '<div data-nas="' + body + '">' + _esc(H.origin) + naHistRefs(C.origin) + '</div>';
  h += '<div data-nas="' + lab + '">Timeline</div><ol data-nas="margin:0;padding:0;list-style:none">';
  (H.timeline || []).forEach(function (t, i) {
    h += '<li data-nas="display:flex;gap:8px;margin-bottom:3px;' + body + '"><span data-nas="flex:0 0 54px;color:var(--tx-gold);font-weight:700">' + _esc(naHistYear(t[0])) + '</span><span>' + _esc(t[1]) + naHistRefs((C.timeline || [])[i]) + '</span></li>';
  });
  h += '</ol>';
  if (H.facts && H.facts.length) {
    h += '<div data-nas="' + lab + '">Fast facts</div><ul data-nas="margin:0;padding-left:14px;' + body + '">' +
      H.facts.map(function (f, i) { return '<li>' + _esc(f) + naHistRefs((C.facts || [])[i]) + '</li>'; }).join('') + '</ul>';
  }
  if (H.identity) h += '<div data-nas="' + lab + '">Cultural identity</div><div data-nas="' + body + '">' + _esc(H.identity) + naHistRefs(C.identity) + '</div>';
  if (H.complexity) h += '<div data-nas="' + lab + '">The difficult parts</div><div data-nas="' + body + '">' + _esc(H.complexity) + naHistRefs(C.complexity) + '</div>';
  const src = naHistSources(H.sources);
  if (src) h += '<div data-nas="' + lab + '">Sources</div>' + src;
  return h;
}
function buildHistorySection(iso2) {
  if (naHistState === 'idle') naHistLoad();
  const inner = naHistInner(iso2);
  if (!inner && naHistState === 'ready') return '';
  // Before the file arrives a batch country shows its summary; the box repaints on load.
  return '<div class="na-history na-hist" data-na-iso="' + _esc(iso2) + '">' + inner + '</div>';
}

// ─── Travel Journal Section ───────────────────────────────────────────────────
// Typed, unsaved note text is kept for the visit, so closing or redrawing the panel loses nothing.
// An empty draft counts: the person may have cleared the note. null means no draft.
const _noteDraftKey = iso2 => 'na_jdraft_' + iso2;
function _getNoteDraft(iso2) {
  const d = NA_SS.getItem(_noteDraftKey(iso2));
  return typeof d === 'string' ? d.slice(0, 2000) : null;
}
document.addEventListener('input', function (e) {
  const t = e.target, m = t && t.tagName === 'TEXTAREA' && /^jta-([A-Z]{2})$/.exec(t.id);
  if (!m) return;
  if (t.value === _getNote(m[1])) NA_SS.removeItem(_noteDraftKey(m[1]));
  else NA_SS.setItem(_noteDraftKey(m[1]), t.value);
});
// The markup holds the saved note; the draft goes in as the value, so the update check still sees unsaved text.
function naRestoreNoteDraft(root) {
  const ta = root.querySelector('textarea[id^="jta-"]');
  const draft = ta && _getNoteDraft(ta.id.slice(4));
  if (typeof draft === 'string') ta.value = draft;
}
function buildJournalSection(iso2) {
  const note = _getNote(iso2);
  const draft = _getNoteDraft(iso2);
  const editing = draft !== null && draft !== note;
  const noteHtml = note
    ? '<div data-nas="font-size:12px;color:var(--tx-sand);line-height:1.5;white-space:pre-wrap;padding:5px 7px;background:rgba(201,168,76,0.04);border-radius:4px;border:1px solid rgba(201,168,76,0.10)">' + _esc(note) + '</div>'
    : '<div data-nas="font-size:12px;color:var(--tx-goldq);font-style:italic">No notes yet.</div>';
  const btnLabel = note ? 'Edit' : '+ Add Note';
  return '<div>' +
    '<div data-nas="display:flex;align-items:center;justify-content:flex-end;margin-bottom:5px">' +
    '<button id="jbtn-' + _esc(iso2) + '" data-na-act="journalOpen" data-na-arg="' + _esc(iso2) + '" data-nas="font-size:12px;color:var(--tx-gold);background:rgba(201,168,76,0.08);border:1px solid rgba(201,168,76,0.2);border-radius:3px;padding:2px 7px;cursor:pointer;font-family:var(--fm)' + (editing ? ';display:none' : '') + '">' + btnLabel + '</button>' +
    '</div>' +
    '<div id="jnote-' + _esc(iso2) + '">' + noteHtml + '</div>' +
    '<div id="jed-' + _esc(iso2) + '" data-nas="display:' + (editing ? 'block' : 'none') + ';margin-top:5px">' +
    '<textarea id="jta-' + _esc(iso2) + '" maxlength="2000" placeholder="Your thoughts, tips, memories..." data-nas="width:100%;min-height:70px;background:var(--tx-well);border:1px solid rgba(201,168,76,0.25);border-radius:5px;color:var(--tx-sand);font-family:var(--fm);font-size:12px;padding:6px 8px;resize:vertical;outline:none;box-sizing:border-box">' + _esc(note) + '</textarea>' +
    '<div data-nas="display:flex;gap:5px;margin-top:4px">' +
    '<button data-na-act="journalSave" data-na-arg="' + _esc(iso2) + '" data-nas="flex:1;padding:4px;font-family:var(--fm);font-size:12px;background:rgba(201,168,76,0.12);border:1px solid var(--b2);border-radius:4px;color:var(--tx-gold);cursor:pointer">Save</button>' +
    '<button data-na-act="journalCancel" data-na-arg="' + _esc(iso2) + '" data-nas="padding:4px 8px;font-family:var(--fm);font-size:12px;background:none;border:1px solid rgba(201,168,76,0.15);border-radius:4px;color:var(--tx-quiet);cursor:pointer">Cancel</button>' +
    '</div></div></div>';
}
function _openJournalEditor(iso2) {
  const ed = document.getElementById('jed-' + iso2);
  const btn = document.getElementById('jbtn-' + iso2);
  if (ed) { ed.style.display = 'block'; var ta = document.getElementById('jta-' + iso2); if (ta) { ta.focus(); ta.selectionStart = ta.value.length; } }
  if (btn) btn.style.display = 'none';
}
function _closeJournalEditor(iso2) {
  // Save and Cancel both end the draft, and the hidden field goes back to the saved note.
  NA_SS.removeItem(_noteDraftKey(iso2));
  var ta = document.getElementById('jta-' + iso2);
  if (ta) { ta.defaultValue = _getNote(iso2); ta.value = ta.defaultValue; }
  var ed = document.getElementById('jed-' + iso2);
  var btn = document.getElementById('jbtn-' + iso2);
  if (ed) ed.style.display = 'none';
  if (btn) btn.style.display = '';
}
function _saveJournalEntry(iso2) {
  var ta = document.getElementById('jta-' + iso2);
  if (!ta) return;
  _saveNote(iso2, ta.value);
  _closeJournalEditor(iso2);
  var note = _getNote(iso2);
  var noteEl = document.getElementById('jnote-' + iso2);
  if (noteEl) noteEl.innerHTML = note
    ? '<div data-nas="font-size:12px;color:var(--tx-sand);line-height:1.5;white-space:pre-wrap;padding:5px 7px;background:rgba(201,168,76,0.04);border-radius:4px;border:1px solid rgba(201,168,76,0.10)">' + _esc(note) + '</div>'
    : '<div data-nas="font-size:12px;color:var(--tx-goldq);font-style:italic">No notes yet.</div>';
  var btn = document.getElementById('jbtn-' + iso2);
  if (btn) btn.textContent = note ? 'Edit' : '+ Add Note';
}


// ─── URL Deep Linking ─────────────────────────────────────────────────────────
let _applyingHash = false;   // re-entrancy guard: suppresses updateURLState while restoring
let _pendingCountry = null;  // {iso2, open, hasView} from #country=XX[&panel=open], applied once boot has the map and data
let _pendingView  = null;    // {zoom, center:[lat,lng]} stashed when map is not yet ready

function initURLState() {
  // Read initial state from URL hash e.g. #month=6&layer=weather,cost&nat=US&zoom=4&center=48.8,2.3
  // Suppress updateURLState() side-effects (setMonth calls it) while restoring, so the
  // incoming hash is not clobbered before every param is read. Save/restore the prior
  // guard value so the hashchange path (which sets it true) is not cleared early.
  const _prevGuard = _applyingHash;
  _applyingHash = true;
  try {
    const params = new URLSearchParams(window.location.hash.slice(1));
    const m = parseInt(params.get('month'));
    if (!isNaN(m) && m >= 0 && m <= 11) setMonth(m);
    // Multi-layer: comma-separated; a single bare slug stays backward compatible.
    const lyr = params.get('layer');
    if (lyr && typeof LAYERS !== 'undefined') {
      // 'visitors' is a pin overlay with its own flag, never a member of activeLayers.
      // Own keys only: 'constructor' or 'toString' in a link are not layers.
      const wanted = lyr.split(',').filter(k => Object.prototype.hasOwnProperty.call(LAYERS, k) && k !== 'visitors');
      if (wanted.length) { activeLayers.clear(); wanted.forEach(k => activeLayers.add(k)); }
    }
    // Like the layers above: the hash only decides when it mentions them, so an unrelated hash edit
    // (a month link, say) leaves the pin overlay as it is.
    if (params.has('visitors') || lyr) {
      _naVisitors.active = params.get('visitors') === '1' || (!!lyr && lyr.split(',').indexOf('visitors') >= 0);
    }
    // Map view: apply now if the map exists (hashchange path), else stash for boot.
    // Only a real view is accepted: a finite zoom in Leaflet's range and a centre on the globe
    // (#zoom=Infinity or #center=1e999,5 used to reach map.setView).
    const z = parseFloat(params.get('zoom'));
    const c = (params.get('center') || '').split(',').map(Number);
    const hasView = isFinite(z) && z >= 0 && z <= 22 && c.length === 2 && _validLatLng(c[0], c[1]);
    if (hasView) {
      if (map) map.setView([c[0], c[1]], z); else _pendingView = { zoom: z, center: [c[0], c[1]] };
    }
    // Country deep link: #country=JP opens nothing by itself; #country=JP&panel=open (the spec's form)
    // also opens that country's dossier. Only a two-letter code is accepted, and it is checked against
    // the country table when applied.
    const ctry = (params.get('country') || '').toUpperCase();
    if (/^[A-Z]{2}$/.test(ctry)) {
      _pendingCountry = { iso2: ctry, open: params.get('panel') === 'open', hasView: hasView };
      if (map) _naApplyPendingCountry();
    }
    const nat2 = (params.get('nat2') || '').toUpperCase();
    // Validated inline: this runs during boot, before app-15-passport2.js has defined its helpers.
    if (/^[A-Z]{2}$/.test(nat2) && typeof PASSPORT_NATIONALITIES !== 'undefined' && PASSPORT_NATIONALITIES[nat2]) selectedNationality2 = nat2;
    const nat = (params.get('nat') || '').toUpperCase();
    if (_naKnownNationality(nat)) {
      selectedNationality = nat;
      // The select element is populated later by initNationalitySelector();
      // it reads selectedNationality on init and sets sel.value accordingly.
    }
    const pinsParam = params.get('pins');
    if (pinsParam) {
      try {
        // URLSearchParams has already decoded the value once; a second decodeURIComponent threw on a
        // pin name holding a '%' and dropped every pin in the link.
        if (_mergeLinkPins(JSON.parse(pinsParam)) > 0) {
          _saveTripPins();
          // On a hashchange the planner already exists: draw the new pins. At boot it is built later.
          if (map && document.getElementById('trip-pin-list')) { _renderAllTripPins(); _updateTripPlannerPanel(); }
        }
      } catch(_e) {}
    }
    const compareParam = params.get('compare');
    if (compareParam) {
      const codes = compareParam.split(',').map(s => s.trim().toUpperCase()).filter(s => s.length === 2);
      if (codes.length >= 2) {
        pinnedCountries = codes.filter((c, i) => /^[A-Z]{2}$/.test(c) && codes.indexOf(c) === i).slice(0, 4);
        _naOpenCompare = pinnedCountries.length >= 2;
        // renderComparePanel() will be called after refresh()
      }
    }
  } finally {
    _applyingHash = _prevGuard;
  }
}

function updateURLState() {
  if (_applyingHash) return;   // do not rewrite the hash while restoring from it
  const layers = [...activeLayers];
  let hash = 'month=' + activeMonth;
  if (layers.length) hash += '&layer=' + layers.join(',');   // all active layers, not just the first
  if (_naVisitors.active) hash += '&visitors=1';
  if (selectedNationality) hash += '&nat=' + selectedNationality;
  if (selectedNationality && selectedNationality2) hash += '&nat2=' + selectedNationality2;
  if (map) {
    const ctr = map.getCenter();
    hash += '&zoom=' + map.getZoom();
    hash += '&center=' + ctr.lat.toFixed(3) + ',' + ctr.lng.toFixed(3);
  }
  if (typeof _tripPins !== 'undefined' && _tripPins.length > 0) {
    const encoded = _tripPins.map(function(p) { return [Math.round(p.lat*1000)/1000, Math.round(p.lng*1000)/1000, p.name.slice(0,40)]; });
    hash += '&pins=' + encodeURIComponent(JSON.stringify(encoded));
  }
  // The open dossier (or a deep link still waiting for boot to finish) is part of the shared state.
  const ctry = (tooltipVisible && _activeTooltipKey && _activeTooltipKey.indexOf('country:') === 0)
    ? { iso2: _activeTooltipKey.slice(8), open: true } : _pendingCountry;
  if (ctry && /^[A-Z]{2}$/.test(ctry.iso2)) hash += '&country=' + ctry.iso2 + (ctry.open ? '&panel=open' : '');
  if (typeof pinnedCountries !== 'undefined' && pinnedCountries.length >= 2) {
    hash += '&compare=' + pinnedCountries.join(',');
  }
  history.replaceState(history.state, '', '#' + hash);   // the state belongs to app-18-nav.js
}

// Applies a #country= link once the map and country table exist (boot, or a hashchange). An unknown
// code is dropped silently. With #panel=open the dossier opens; the map flies there unless the link
// also carries its own zoom and centre.
function _naApplyPendingCountry() {
  const pc = _pendingCountry;
  _pendingCountry = null;
  const _sync = () => { if (typeof updateURLState === 'function') updateURLState(); };   // drop a stale country from the hash
  if (!pc || !map || typeof countryNames === 'undefined' || !countryNames[pc.iso2]) { _sync(); return; }
  if (tooltipVisible && _activeTooltipKey === 'country:' + pc.iso2) { _sync(); return; }   // already open: opening again would toggle it shut
  if (pc.open && typeof na_openCountryDossier === 'function') {
    na_openCountryDossier(pc.iso2, pc.hasView);
  } else if (!pc.hasView && typeof COUNTRY_CENTERS !== 'undefined' && COUNTRY_CENTERS[pc.iso2]) {
    map.flyTo(COUNTRY_CENTERS[pc.iso2], 5, { duration: 1.0 });
  }
  _sync();
}

// Restore state on browser back/forward or manual hash edits. replaceState does
// not fire this event, so updateURLState() cannot trigger a loop; the guard is belt-and-braces.
window.addEventListener('hashchange', function(e) {
  if (naNavSkipHash(e)) return;   // our own step back after a panel closed: the screen is already right
  _applyingHash = true;
  try { initURLState(); if (typeof refresh === 'function') refresh(); }
  finally { _applyingHash = false; }
});

// ─── Country Search ───────────────────────────────────────────────────────────
// Country name → ISO-2 lookup for search
const COUNTRY_NAMES = {
  AE:'UAE / Dubai', AR:'Argentina', AU:'Australia', BR:'Brazil',
  CA:'Canada', CN:'China', CO:'Colombia',
  DE:'Germany', EG:'Egypt', ES:'Spain', FR:'France', GB:'United Kingdom',
  GR:'Greece', ID:'Indonesia', IN:'India', IT:'Italy', JP:'Japan', KR:'South Korea',
  MA:'Morocco', MX:'Mexico', NG:'Nigeria', NZ:'New Zealand', PE:'Peru', PH:'Philippines',
  PK:'Pakistan', PT:'Portugal', RU:'Russia', SG:'Singapore', TH:'Thailand', TR:'Turkey',
  US:'United States', VN:'Vietnam', ZA:'South Africa',
  MY:'Malaysia', KH:'Cambodia', LA:'Laos', MM:'Myanmar', LK:'Sri Lanka',
  NP:'Nepal', KE:'Kenya', TZ:'Tanzania', GH:'Ghana', CL:'Chile',
  EC:'Ecuador', CU:'Cuba', CZ:'Czech Republic', PL:'Poland', HU:'Hungary',
};
// Approximate centres for fly-to
const COUNTRY_CENTERS = {
  AE:[24,54], AR:[-38,-65], AU:[-25,134], BR:[-10,-53], CA:[60,-96], CN:[35,105], CO:[4,-74],
  DE:[51,10], EG:[27,30], ES:[40,-4], FR:[46,2], GB:[54,-2],
  GR:[39,22], ID:[-5,120], IN:[21,79], IT:[43,12], JP:[37,138], KR:[37,128],
  MA:[32,-5], MX:[24,-102], NG:[9,8], NZ:[-41,174], PE:[-10,-76], PH:[13,122],
  PK:[30,70], PT:[39,-8], RU:[62,99], SG:[1.3,104], TH:[15,101], TR:[39,35],
  US:[38,-97], VN:[16,108], ZA:[-29,25],
  MY:[4,108], KH:[13,105], LA:[18,103], MM:[17,96], LK:[8,81], NP:[28,84],
  KE:[-1,38], TZ:[-6,35], GH:[8,-2], CL:[-35,-71], EC:[-2,-78], CU:[22,-80],
  CZ:[50,16], PL:[52,20], HU:[47,19],
  // Mediterranean
  CY:[35,33], MT:[35.9,14.5],
  // Middle East
  IL:[31.5,35], JO:[31,36], LB:[33.9,35.5], SA:[24,45], KW:[29,48],
  QA:[25.3,51], BH:[26,50.5], OM:[22,57], IR:[32,53], IQ:[33,44], SY:[35,38],
  YE:[15,48],
  // North Africa
  DZ:[28,2], LY:[27,17],
  // More Europe
  NL:[52.4,5.3], BE:[50.5,4.5], AT:[47.5,14], CH:[47,8.3], SE:[60,15],
  NO:[64,14], DK:[56,10], FI:[64,26], IE:[53,-8], IS:[65,-18],
  RO:[46,25], BG:[43,25], HR:[45,16], SI:[46,15], SK:[48.7,19], RS:[44,21],
  AL:[41,20], ME:[42.9,19.5], BA:[44,17.4], MK:[41.6,21.7],
  // East Europe/Caucasus
  EE:[58.6,25], LV:[57,25], LT:[56,24], UA:[49,32], GE:[42,43.5],
  AM:[40,45], AZ:[40.5,47.5],
  // SE Asia
  BN:[4.5,114.7], TW:[23.7,121], HK:[22.4,114], MO:[22.2,113],
};

// ─── Discovery Features ───────────────────────────────────────────────────────

function showToast(msg, ms) {
  var t = document.getElementById('_toast');
  if (!t) {
    t = document.createElement('div');
    t.id = '_toast';
    // role=status + aria-live so the toast is announced to screen readers; this
    // is the spoken half of the layer-toggle feedback.
    t.setAttribute('role', 'status');
    t.setAttribute('aria-live', 'polite');
    t.style.cssText = 'position:fixed;bottom:80px;left:50%;transform:translateX(-50%);background:rgba(14,11,6,0.95);color:var(--tx-sand);border:1px solid rgba(201,168,76,0.4);padding:8px 16px;border-radius:20px;font-size:12px;z-index:9999;pointer-events:none;transition:opacity 0.4s;width:max-content;max-width:calc(100vw - 32px);box-sizing:border-box;text-align:center';
    document.body.appendChild(t);
  }
  t.textContent = msg;
  t.style.opacity = '1';
  clearTimeout(t._timer);
  t._timer = setTimeout(function(){t.style.opacity='0';}, ms || 3200);
}

// Visible + spoken feedback when a layer is switched on or off, so the change is
// never silent (a UX-audit gap). Safe to call before showToast is defined at
// boot: it guards on the function's existence.
function _announceLayerToggle(key) {
  if (!key || typeof LAYERS === 'undefined' || !LAYERS[key]) return;
  var on = (typeof activeLayers !== 'undefined') && _naLayerOn(key);
  var emoji = LAYERS[key].emoji || '';
  var name = (typeof _layerName === 'function') ? _layerName(key) : key;
  if (typeof showToast === 'function') {
    showToast((emoji ? emoji + ' ' : '') + name + ': ' + (on ? 'layer on' : 'layer off'));
  }
}

function initSearch() {
  const input  = document.getElementById('country-search');
  const list   = document.getElementById('search-results');
  if (!input || !list) return;

  input.addEventListener('input', () => {
    const q = input.value.trim().toLowerCase();
    list.innerHTML = '';
    if (q.length < 1) { list.style.display = 'none'; return; }
    clearTimeout(_nominatimDebounce);
    // The same matcher as the search window (app-18-nav.js): every country, then the nearest names.
    const exact = naCountryMatches(q);
    const near = exact.length || q.length < 4 ? [] : naSearchNear(q).filter(m => m.type === 'country');
    const matches = exact.concat(near).slice(0, 8);
    if (!exact.length) _searchNominatim(q, list);   // a place that is not a country: added under the names
    if (!matches.length) { list.style.display = 'none'; return; }
    matches.forEach(({ key: iso, label: name }) => {
      const item = document.createElement('div');
      item.className = 'sr-item';
      item.textContent = name;
      item.addEventListener('mouseenter', () => highlightCountry(iso));
      item.addEventListener('mouseleave', () => unhighlightCountry(iso));
      item.addEventListener('click', () => {
        unhighlightCountry(iso);
        input.value = '';
        list.style.display = 'none';
        const c = COUNTRY_CENTERS[iso];
        if (c && map) map.flyTo(c, 5, { duration: 1.2 });
        else na_openCountryDossier(iso);
      });
      list.appendChild(item);
    });
    list.style.display = 'block';
  });

  // Enter takes the first row, so the box works without a mouse.
  input.addEventListener('keydown', e => {
    const first = list.style.display !== 'none' && list.querySelector('.sr-item');
    if (e.key === 'Enter' && first) { e.preventDefault(); first.click(); }
  });

  document.addEventListener('click', e => {
    if (!input.contains(e.target) && !list.contains(e.target)) {
      list.style.display = 'none';
    }
  });

  // ── Surprise Me button ──────────────────────────────────────────────────────
  var wrap = input.closest('#search-wrap') || input.parentNode;
  if (wrap && !document.getElementById('btn-surprise')) {
    var surpriseBtn = document.createElement('button');
    surpriseBtn.id = 'btn-surprise';
    surpriseBtn.dataset.i18nTitle = surpriseBtn.dataset.i18nAria = 'sug.surprise';
    surpriseBtn.title = _t('sug.surprise');
    surpriseBtn.setAttribute('aria-label', surpriseBtn.title);
    surpriseBtn.textContent = '🎲';
    surpriseBtn.style.cssText = 'background:rgba(14,11,6,0.85);border:1px solid var(--gold);color:var(--tx-gold);border-radius:6px;padding:3px 7px;font-size:13px;cursor:pointer;margin-left:4px;vertical-align:middle;line-height:1;flex-shrink:0';
    surpriseBtn.addEventListener('click', function () { if (typeof _surpriseMe === 'function') _surpriseMe(); });
    wrap.appendChild(surpriseBtn);
  }

  // ── Best For X button ───────────────────────────────────────────────────────
  if (wrap && !document.getElementById('btn-best-for-x')) {
    var bfxBtn = document.createElement('button');
    bfxBtn.id = 'btn-best-for-x';
    bfxBtn.dataset.i18nTitle = bfxBtn.dataset.i18nAria = 'bfx.title';
    bfxBtn.title = _t('bfx.title');
    bfxBtn.setAttribute('aria-label', bfxBtn.title);
    bfxBtn.textContent = '🎯';
    bfxBtn.style.cssText = 'background:rgba(14,11,6,0.85);border:1px solid var(--gold);color:var(--tx-gold);border-radius:6px;padding:3px 7px;font-size:13px;cursor:pointer;margin-left:4px;vertical-align:middle;line-height:1;flex-shrink:0';
    bfxBtn.addEventListener('click', function () { if (typeof _toggleBestForXPanel === 'function') _toggleBestForXPanel(); });
    wrap.appendChild(bfxBtn);
  }
}

var _nominatimDebounce = null;
function _searchNominatim(query, listEl) {
  if (!listEl) return;
  clearTimeout(_nominatimDebounce);
  _nominatimDebounce = setTimeout(function() {
    var url = 'https://nominatim.openstreetmap.org/search?format=json&limit=6&addressdetails=1&q=' + encodeURIComponent(query);
    fetch(url, { headers: { 'Accept-Language': 'en', 'User-Agent': 'NomadicAlmanac/1.0' } })
      .then(function(res) { return res.ok ? res.json() : []; })
      .then(function(results) {
        var box = document.getElementById('country-search');
        if (!results.length || (box && box.value.trim().toLowerCase() !== query)) return;   // nothing found, or the text has changed since
        results.forEach(function(r) {
          var item = document.createElement('div');
          item.className = 'sr-item';
          var parts = r.display_name.split(',');
          var name = parts.slice(0, 2).join(',').trim();
          item.textContent = '📍 ' + name;
          item.style.cssText = 'color:var(--tx-sand);';
          item.addEventListener('click', function() {
            listEl.style.display = 'none';
            var inp = document.getElementById('country-search');
            if (inp) inp.value = '';
            if (map) map.flyTo([parseFloat(r.lat), parseFloat(r.lon)], 10, { duration: 1.2 });
          });
          listEl.appendChild(item);
        });
        listEl.style.display = 'block';
      })
      .catch(function() { /* no connection: the names already offered stay */ });
  }, 450);
}

// ─── Best Destinations Panel ──────────────────────────────────────────────────
// The widget lives inside #legend.  #best-toggle is always visible when the
// legend is open; clicking it expands/collapses #best-panel-list.
// ─── Legend collapsible + layer picker ───────────────────────────────────────
function initLegendCollapsible() {
  const h4     = document.getElementById('legend-title');
  const body   = document.getElementById('legend-body');
  const btWrap = document.getElementById('best-toggle');
  const btList = document.getElementById('best-panel-list');
  if (!h4 || !body) return;

  // Wrap the color rows and Best This Month in a collapsible div
  const wrap = document.createElement('div');
  wrap.id = 'legend-body-wrap';
  body.parentNode.insertBefore(wrap, body);
  wrap.appendChild(body);
  if (btWrap) wrap.appendChild(btWrap);
  if (btList) wrap.appendChild(btList);

  // Remove the static "FIELD GUIDE" text node from index.html. If left in place it
  // renders alongside the layer name injected by updateLegend(): the "name twice" bug.
  h4.textContent = '';
  h4.style.cssText += ';display:flex;align-items:center;gap:4px;';

  // Layer name: sits directly above the colour key and labels it. Left-aligned
  // so it reads as the key's heading. Clicking it collapses / expands just the
  // key (Best This Month stays visible).
  const nameBtn = document.createElement('span');
  nameBtn.id = 'legend-layer-btn';
  nameBtn.title = 'Click to minimize the colour key';
  nameBtn.style.cssText = 'cursor:pointer;flex:1;min-width:0;text-align:left;border-radius:4px;padding:3px 5px;transition:background .12s';
  nameBtn.textContent = 'FIELD GUIDE';
  nameBtn.onmouseenter = () => { nameBtn.style.background = 'rgba(201,168,76,0.10)'; };
  nameBtn.onmouseleave = () => { nameBtn.style.background = ''; };
  // Keyboard + screen-reader contract for the collapse control (WCAG 2.1.1 / 4.1.2):
  // focusable, Enter/Space activate, aria-expanded reflects whether the key is shown.
  nameBtn.setAttribute('role', 'button');
  nameBtn.tabIndex = 0;
  nameBtn.setAttribute('aria-expanded', 'true');
  nameBtn.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') { e.preventDefault(); nameBtn.click(); }
  });
  h4.appendChild(nameBtn);

  // Arrow to the right of the name. Clicking it opens the layer toggle dropdown.
  const arrow = document.createElement('span');
  arrow.id    = 'legend-collapse-arrow';
  arrow.title = 'Toggle layers';
  arrow.setAttribute('role', 'button');
  arrow.setAttribute('aria-label', 'Toggle layers');
  arrow.tabIndex = 0;   // keyboard-focusable since it advertises role=button
  arrow.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') { e.preventDefault(); arrow.click(); }
  });
  arrow.style.cssText = 'font-size:12px;color:var(--tx-gold);opacity:0.9;cursor:pointer;padding:2px 6px;border-radius:3px;background:rgba(201,168,76,0.08);flex-shrink:0;width:24px;text-align:center';
  arrow.textContent = '▾';
  h4.appendChild(arrow);

  // Clicking the layer NAME collapses / expands ONLY the colour key (#legend-body),
  // so Best This Month (a sibling in the wrap) stays visible.
  nameBtn.addEventListener('click', e => {
    e.stopPropagation();
    const isCollapsed = body.classList.toggle('collapsed');
    nameBtn.classList.toggle('key-collapsed', isCollapsed);   // drives the ::after caret
    nameBtn.setAttribute('aria-expanded', isCollapsed ? 'false' : 'true');
    nameBtn.title = isCollapsed ? 'Click to show the colour key' : 'Click to minimize the colour key';
  });

  // Dropdown picker: shows all geographic layers
  const picker = document.createElement('div');
  picker.id = 'legend-layer-picker';
  document.body.appendChild(picker);

  const allEntries = Object.entries(LAYERS);
  allEntries.forEach(([key, layer]) => {
    const item = document.createElement('div');
    item.className = 'llp-item';
    item.dataset.key = key;
    item.setAttribute('role', 'menuitemcheckbox');
    item.appendChild(naLayerIcon(key, 'lb-ic')); { const _n = document.createElement('span'); _n.textContent = _layerName(key); item.appendChild(_n); }
    item.addEventListener('click', e => {
      e.stopPropagation();
      // The pin overlay keeps its own flag: toggleLayer() does the whole job (refresh, URL, save).
      if (key === 'visitors') {
        toggleLayer(key);
        item.setAttribute('aria-checked', _naLayerOn(key) ? 'true' : 'false');
        item.classList.toggle('active', _naLayerOn(key));
        return;
      }
      // Toggle this layer rather than replacing the whole active set, so opening
      // the picker on a multi-layer Combined View no longer silently wipes it.
      if (activeLayers.has(key)) {
        activeLayers.delete(key);
      } else {
        activeLayers.add(key);
      }
      item.setAttribute('aria-checked', activeLayers.has(key) ? 'true' : 'false');
      item.classList.toggle('active', activeLayers.has(key));
      document.querySelectorAll('.lb[data-key]').forEach(b => b.classList.toggle('on', activeLayers.has(b.dataset.key)));
      _announceLayerToggle(key);
      // Keep the picker open so several layers can be toggled in one pass.
      refresh(); updateURLState(); saveState();
    });
    picker.appendChild(item);
  });

  // Clicking the ARROW opens / closes the layer-change dropdown.
  arrow.addEventListener('click', e => {
    e.stopPropagation();
    const isOpen = picker.classList.contains('open');
    picker.classList.toggle('open', !isOpen);
    if (!isOpen) {
      picker.querySelectorAll('.llp-item').forEach(item => {
        const on = _naLayerOn(item.dataset.key);
        item.classList.toggle('active', on);
        item.setAttribute('aria-checked', on ? 'true' : 'false');
      });
      const r = arrow.getBoundingClientRect();
      picker.style.top  = (r.bottom + 6) + 'px';
      // Right-align the dropdown beneath the arrow, clamped to the viewport edge.
      picker.style.left = Math.max(8, r.right - 175) + 'px';
    }
  });

  document.addEventListener('click', e => {
    if (!picker.contains(e.target) && !arrow.contains(e.target)) {
      picker.classList.remove('open');
    }
  });

  // Sync the title to any layer restored from localStorage/URL at boot, since the
  // earlier updateLegend() ran before this header existed.
  updateLegend();
}

// ─── Share URL button ─────────────────────────────────────────────────────────
// (Removed dead initShareButton(): it targeted #share-url-btn, which never exists.
//  The live share control is #na-share-btn, wired in na_initHeaderButtons.)

// ─── Best This Month toggle ───────────────────────────────────────────────────
// When expanded, the panel auto-minimises after 5 seconds IF it opened
// automatically; an explicit open stays open. Toggleable any time from the
// legend or the nav item.
var _bestAutoTimer = null;
function _clearBestAutoMinimize() { if (_bestAutoTimer) { clearTimeout(_bestAutoTimer); _bestAutoTimer = null; } }
function _armBestAutoMinimize() {
  _clearBestAutoMinimize();
  _bestAutoTimer = setTimeout(function () {
    _setBestOpen(false);
    if (typeof _syncNavActive === 'function') _syncNavActive('bestmonth');
  }, 5000);
}
function _setBestOpen(open) {
  const t = document.getElementById('best-toggle'), l = document.getElementById('best-panel-list');
  if (l) l.classList.toggle('open', open);
  if (t) { t.classList.toggle('open', open); t.setAttribute('aria-expanded', String(open)); }
  // NA-T3b: on a phone the key scrolls inside a short box (style-shell.css), and the list sits below the
  // colour rows. Bring the opened list into the box, after its 0.25 s opening; back to the rows on close.
  const lg = document.getElementById('legend');
  if (!lg || !t) return;
  setTimeout(() => {
    if (lg.scrollHeight <= lg.clientHeight + 1) return;
    lg.scrollTop = open ? lg.scrollTop + t.getBoundingClientRect().top - lg.getBoundingClientRect().top - 6 : 0;
  }, open ? 280 : 0);
}
function initBestPanelToggle() {
  const toggle = document.getElementById('best-toggle');
  const list   = document.getElementById('best-panel-list');
  if (!toggle || !list) return;
  toggle.addEventListener('click', () => {
    _setBestOpen(!list.classList.contains('open'));
    // Explicit user action: never auto-minimize. Only the automatic first-load
    // expand (autoExpandBestPanel) arms the 5s timer; a deliberate open stays open.
    _clearBestAutoMinimize();
    if (typeof _syncNavActive === 'function') _syncNavActive('bestmonth');
  });
  // Somebody who touches, scrolls or tabs into the list is using it: the 5 s timer must not close it then.
  // Not pointerenter: that also fires when the list opens under a mouse at rest, and the map stayed covered.
  ['pointermove', 'pointerdown', 'focusin', 'wheel'].forEach(e => list.addEventListener(e, _clearBestAutoMinimize, { passive: true }));
}
// Expand Best This Month by default on first data load (then auto-minimise).
let _bestPanelDefaultExpanded = false;
function autoExpandBestPanel() {
  if (_bestPanelDefaultExpanded) return;
  const toggle = document.getElementById('best-toggle');
  const list   = document.getElementById('best-panel-list');
  if (!toggle || !list || toggle.style.display === 'none') return;
  _setBestOpen(true);
  _bestPanelDefaultExpanded = true;
  _armBestAutoMinimize();
}
