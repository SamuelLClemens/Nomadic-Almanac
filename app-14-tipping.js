'use strict';

// ─── Tipping: 7 tiers, "what not to do", collapsible sections (R6) ────────────
// The 7 tiers are DERIVED from data the almanac already holds (CD_TIPPING 0 to 3, the serviceCharge
// flag in TIPPING_DETAIL_DATA) plus NA_TIP_RESTRICTED. They refine the dossier only: the map ramp
// stays at four steps. Tier 1, "legally restricted", is a real tier with no country in it yet: the
// list stays empty until a country is backed by a free, named source (rule D2). The "what not to do"
// lines are general etiquette by tier, not country research, and are labelled that way.
// The block between the markers is pure so scripts/test_tip_tiers.py can run it in jsc.

// NA-PURE-START
const NA_TIP_RESTRICTED = [];   // ISO-2 codes where tipping is legally restricted. Empty: no sourced entry yet.
const NA_TIP_TIERS = [
  { id: 1, label: 'Legally restricted', short: 'Restricted' },
  { id: 2, label: 'Not customary', short: 'None' },
  { id: 3, label: 'Service charge included, tip optional', short: 'Incl.' },
  { id: 4, label: 'Round up or leave small change', short: 'Round up' },
  { id: 5, label: 'Appreciated, about 10-15%', short: '10-15%' },
  { id: 6, label: 'Appreciated, service charge may apply', short: '10-15% +SC' },
  { id: 7, label: 'Expected, 15-20% or more', short: '15-20%+' },
];
const NA_TIP_DONTS = {
  1: ['Do not offer money for service: it can be unlawful or cause offence.', 'Ask your host or hotel what is allowed before you hand over anything.'],
  2: ['Do not leave cash on the table or press a tip on someone who refuses it.', 'Do not treat a refusal as modesty: accept it and say thanks.'],
  3: ['Do not tip on top without reading the bill: a service charge is often already added.', 'Do not tip twice for the same service.'],
  4: ['Do not leave a large tip: rounding up is enough and a big one can embarrass.', 'Do not skip a small gesture for personal services such as a guide or driver.'],
  5: ['Do not leave nothing after good table service.', 'Do not tip before the service is done.'],
  6: ['Do not assume the service charge reaches staff: ask, and add a little for good service.', 'Do not pay the charge and a full tip on top without checking the bill.'],
  7: ['Do not leave less than about 15% for sit-down service: wages depend on tips.', 'Do not forget bar, delivery and ride staff, who expect a tip too.'],
};

// Tier id (1 to 7) for a country, or null when it has no tipping rating.
// level: CD_TIPPING 0 to 3. serviceCharge: true when the detail data flags one. iso2 only feeds the restricted list.
function naTipTier(level, serviceCharge, iso2) {
  if (typeof level !== 'number' || level < 0 || level > 3) return null;
  if (iso2 && NA_TIP_RESTRICTED.indexOf(iso2) !== -1) return 1;
  if (level === 3) return 7;
  if (level === 2) return serviceCharge ? 6 : 5;
  if (serviceCharge) return 3;
  return level === 1 ? 4 : 2;
}
// NA-PURE-END

function naTipLegendHtml(tier) {
  const chips = NA_TIP_TIERS.map(t =>
    '<span class="tt-tip7-chip' + (t.id === tier ? ' on' : '') + '" title="' + _esc(t.label) + '"' + (t.id === tier ? ' aria-current="true"' : '') + '>' + _esc(t.short) + '</span>').join('');
  const cur = NA_TIP_TIERS[tier - 1];
  return '<div class="tt-tip7"><div class="tt-tip7-row" role="group" aria-label="Seven tipping tiers">' + chips + '</div>' +
    '<div class="tt-tip7-cur">Tier ' + tier + ' of 7: ' + _esc(cur.label) + '</div>' +
    (NA_TIP_RESTRICTED.length === 0 ? '<div class="tt-tip7-src">Tiers are derived from the almanac tipping rating (ESTIMATED). No country is marked legally restricted yet: no sourced entry.</div>'
      : '<div class="tt-tip7-src">Tiers are derived from the almanac tipping rating (ESTIMATED).</div>') + '</div>';
}

function naTipDontsHtml(tier) {
  const lines = (NA_TIP_DONTS[tier] || []).map(l => '<li>' + _esc(l) + '</li>').join('');
  return '<ul class="tt-tip-donts">' + lines + '</ul><div class="tt-tip7-src">General etiquette for this tier, not country research (ESTIMATED).</div>';
}

// A collapsible section. Narrow screens start collapsed (except the first), wide screens start open.
function naTipSection(title, body, openOnNarrow) {
  const narrow = typeof window !== 'undefined' && window.innerWidth && window.innerWidth < 480;
  const open = (!narrow || openOnNarrow) ? ' open' : '';
  return '<details class="tt-tip-sec"' + open + '><summary>' + _esc(title) + '</summary>' + body + '</details>';
}
