'use strict';

// ─── Cost: home comparison and daily budget slider (R5) ──────────────────────
// Lives in the country dossier's cost card. The data is country level (COST_DETAILS), so "home" is a
// home COUNTRY: there are no city price tables yet. Every figure is ESTIMATED, as in the tier maths.
// Storage goes through NA_LS and may throw. The block between the two markers is pure so
// scripts/test_cost_home.py can run it in jsc.

// NA-PURE-START
const NA_BUDGET_MIN = 10, NA_BUDGET_MAX = 400, NA_BUDGET_STEP = 5, NA_BUDGET_DEFAULT = 60;

// Destination against home for one tier. null when either side has no cost row or home costs nothing.
function naCostCompare(destRow, homeRow, tier) {
  if (!destRow || !homeRow) return null;
  const dest = naCostTier(destRow, tier).total, home = naCostTier(homeRow, tier).total;
  if (!(home > 0) || !(dest >= 0)) return null;
  const ratio = dest / home;
  return { dest: dest, home: home, ratio: ratio, pct: Math.round((ratio - 1) * 100) };
}

// Which tier a daily budget (USD) covers in this country: 'lux', 'mid', 'budget', or 'short'.
function naCostBudgetFit(destRow, budget) {
  if (!destRow || !(budget >= 0)) return null;
  const t = { budget: naCostTier(destRow, 'budget').total, mid: naCostTier(destRow, 'mid').total, lux: naCostTier(destRow, 'lux').total };
  let fit = 'short';
  if (budget >= t.lux) fit = 'lux'; else if (budget >= t.mid) fit = 'mid'; else if (budget >= t.budget) fit = 'budget';
  return { fit: fit, totals: t, shortBy: fit === 'short' ? t.budget - budget : 0 };
}

function naCostClampBudget(v) {
  const n = Math.round(Number(v) / NA_BUDGET_STEP) * NA_BUDGET_STEP;
  if (!isFinite(n)) return NA_BUDGET_DEFAULT;
  return Math.min(NA_BUDGET_MAX, Math.max(NA_BUDGET_MIN, n));
}
// NA-PURE-END

function naCostHomePref() {
  try {
    const v = NA_LS.getItem('na_cost_home');
    if (v && typeof COST_DETAILS !== 'undefined' && /^[A-Z]{2}$/.test(v) && COST_DETAILS[v]) return v;
  } catch (_e) {}
  return '';
}
function naCostBudgetPref() {
  try { const v = NA_LS.getItem('na_cost_budget'); if (v != null && v !== '') return naCostClampBudget(v); } catch (_e) {}
  return NA_BUDGET_DEFAULT;
}

function naCostCompareHtml(iso2) {
  const home = naCostHomePref();
  if (!home) return 'Pick a home country to compare prices. ESTIMATED figures.';
  if (home === iso2) return 'This is your home country.';
  const c = naCostCompare(COST_DETAILS[iso2], COST_DETAILS[home], naCostTierPref());
  if (!c) return 'No comparison available for this pair.';
  const name = _esc(countryNames[home] || (typeof COUNTRY_NAMES !== 'undefined' && COUNTRY_NAMES[home]) || home);
  const word = c.pct === 0 ? 'about the same as' : (c.pct > 0 ? c.pct + '% more than' : Math.abs(c.pct) + '% less than');
  return '<strong>' + c.ratio.toFixed(2) + '&times;</strong> ' + _esc(naCostTierPref()) + ' day: ' + _money(c.dest) + ' here is ' + word +
         ' ' + _money(c.home) + ' in ' + name + '. ESTIMATED.';
}

function naCostFitHtml(iso2, budget) {
  const f = naCostBudgetFit(COST_DETAILS[iso2], budget);
  if (!f) return '';
  const names = { lux: 'a luxury day', mid: 'a mid-range day', budget: 'a budget day' };
  if (f.fit === 'short') return _money(budget) + ' a day is ' + _money(f.shortBy) + ' short of a budget day here (' + _money(f.totals.budget) + '). ESTIMATED.';
  return _money(budget) + ' a day covers ' + names[f.fit] + ' here (' + _money(f.totals[f.fit]) + '). ESTIMATED.';
}

function naCostHomeHtml(iso2) {
  if (typeof COST_DETAILS === 'undefined' || !COST_DETAILS[iso2]) return '';
  const home = naCostHomePref(), budget = naCostBudgetPref();
  const named = (k) => countryNames[k] || (typeof COUNTRY_NAMES !== 'undefined' && COUNTRY_NAMES[k]) || '';   // a code without a name is left out
  const isos = Object.keys(COST_DETAILS).filter(named).sort((a, b) => named(a).localeCompare(named(b)));
  const opts = '<option value="">No home set</option>' + isos.map(k =>
    '<option value="' + _esc(k) + '"' + (k === home ? ' selected' : '') + '>' + _esc(named(k)) + '</option>').join('');
  const id = _esc(iso2);
  return '<div class="na-cost-home" data-nas="margin-top:8px;padding-top:6px;border-top:1px solid rgba(201,168,76,0.12);font-size:12px;color:var(--tx-sand)">' +
    '<label data-nas="display:flex;gap:6px;align-items:center;justify-content:space-between">Compare with home' +
    '<select data-na-input="costhome" data-na-iso="' + id + '" data-nas="font:inherit;max-width:55%;background:transparent;color:inherit;border:1px solid rgba(201,168,76,0.3)">' + opts + '</select></label>' +
    '<div id="na-cost-cmp-' + id + '" aria-live="polite" data-nas="margin:4px 0 8px;line-height:1.5">' + naCostCompareHtml(iso2) + '</div>' +
    '<label data-nas="display:flex;gap:6px;align-items:center;justify-content:space-between">Daily budget' +
    '<span id="na-cost-bv-' + id + '" data-nas="font-weight:700;color:var(--tx-gold)">' + _money(budget) + '</span></label>' +
    '<input type="range" data-na-input="costbudget" data-na-iso="' + id + '" min="' + NA_BUDGET_MIN + '" max="' + NA_BUDGET_MAX + '" step="' + NA_BUDGET_STEP +
    '" value="' + budget + '" aria-label="Daily budget in US dollars" data-nas="width:100%;margin:2px 0">' +
    '<div id="na-cost-fit-' + id + '" aria-live="polite" data-nas="line-height:1.5">' + naCostFitHtml(iso2, budget) + '</div></div>';
}

function naCostHomeRefresh(iso2) {
  const cmp = document.getElementById('na-cost-cmp-' + iso2), fit = document.getElementById('na-cost-fit-' + iso2);
  if (cmp) cmp.innerHTML = naCostCompareHtml(iso2);
  if (fit) fit.innerHTML = naCostFitHtml(iso2, naCostBudgetPref());
}

function naCostHomeSet(el) {
  const v = el.value;
  try { NA_LS.setItem('na_cost_home', /^[A-Z]{2}$/.test(v) ? v : ''); } catch (_e) {}
  naCostHomeRefresh(el.dataset.naIso);
}
function naCostBudgetSet(el) {
  const v = naCostClampBudget(el.value);
  try { NA_LS.setItem('na_cost_budget', String(v)); } catch (_e) {}
  const out = document.getElementById('na-cost-bv-' + el.dataset.naIso);
  if (out) out.textContent = _money(v);
  naCostHomeRefresh(el.dataset.naIso);
}
// A tier click changes the day the comparison is made for: refresh it.
(function () {
  const orig = NA_ACTIONS.costtier;
  NA_ACTIONS.costtier = function (el, e) { orig(el, e); naCostHomeRefresh(el.dataset.naIso); };
})();
