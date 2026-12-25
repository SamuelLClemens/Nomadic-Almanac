'use strict';

// ─── Visa: two-passport comparison (R7) ──────────────────────────────────────
// An optional second passport. Each destination is then painted by the BETTER of the two entry
// outcomes (tier 0 visa-free is best, 3 refused is worst); a tie keeps passport 1. A destination that
// is a passport's own country or bloc (rating null) counts as best for that passport.
// The block between the markers is pure so scripts/test_passport_pick.py can run it in jsc.

// NA-PURE-START
// r1 and r2 are getVisaRating results (0 to 3, or null for own country or bloc). Returns 1 or 2.
function naPickPassport(r1, r2, hasSecond) {
  if (!hasSecond) return 1;
  if (r1 === null) return 1;
  if (r2 === null) return 2;
  return r2 < r1 ? 2 : 1;
}
// NA-PURE-END

// The passport code that decides this destination's colour: the primary one, or the second when it is better.
function naEffectivePassport(iso2) {
  const p1 = selectedNationality, p2 = selectedNationality2;
  if (!p1 || !p2 || p2 === p1) return p1;
  // Own country stays null (best); not known ranks after every visa answer and before refused entry.
  const rank = p => { const r = getVisaRating(iso2, p); return r === null && !naVisaIsSelf(iso2, p) ? 2.5 : r; };
  const pick = naPickPassport(rank(p1), rank(p2), true);
  return pick === 2 ? p2 : p1;
}

function naPassport2Valid(code) {
  return typeof code === 'string' && /^[A-Z]{2}$/.test(code) &&
    typeof PASSPORT_NATIONALITIES !== 'undefined' && !!PASSPORT_NATIONALITIES[code];
}

// Legend block: a second selector, plus a one-line explanation once a second passport is set.
function naPassport2LegendHtml() {
  if (!selectedNationality) return '';
  const opts = Object.entries(PASSPORT_NATIONALITIES).filter(([c]) => c !== selectedNationality).map(([c, l]) =>
    '<option value="' + _esc(c) + '"' + (c === selectedNationality2 ? ' selected' : '') + '>' + _esc(l) + '</option>').join('');
  return '<div class="ll-name" data-nas="margin-top:8px">SECOND PASSPORT (OPTIONAL)</div>' +
    '<select id="legend-passport2-sel" aria-label="Second passport" data-nas="width:100%;margin-top:4px;background:rgba(201,168,76,0.06);border:1px solid rgba(201,168,76,0.22);border-radius:5px;color:var(--tx-gold);font-family:var(--fm);font-size:12px;padding:4px 6px;cursor:pointer;outline:none">' +
    '<option value="">None</option>' + opts + '</select>' +
    (selectedNationality2 ? '<div class="llabel" data-nas="margin-top:4px;font-size:12px;color:var(--tx-quiet)">Each country shows the better entry of the two passports.</div>' : '');
}

// Which passport gives the better entry for a destination, for the dossier note. '' when only one passport is set.
function naPassport2NoteHtml(iso2) {
  if (!selectedNationality || !selectedNationality2 || selectedNationality2 === selectedNationality) return '';
  const used = naEffectivePassport(iso2);
  const label = (PASSPORT_NATIONALITIES[used] || used);
  return '<div class="na-pp2-note" data-nas="margin-top:6px;font-size:12px;color:var(--tx-gold)">Better entry with the ' + _esc(label) + ' passport (best of your two).</div>';
}
