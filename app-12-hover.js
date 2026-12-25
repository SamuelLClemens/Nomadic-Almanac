'use strict';

// ─── Hover card (R3) ──────────────────────────────────────────────────────────
// Desktop only (a fine pointer that can hover). While the pointer rests on a country and at least one
// score layer is on, a small card lists, per layer: the rating colour, the value word and the source
// with its date. Touch devices get nothing new: a tap already opens the dossier.
// The card never takes pointer events, never holds focus and is hidden from assistive tech, because
// the click-opened dossier carries the same facts in an accessible form.

// Source and date per layer, copied from the source comments in data.js. A layer with no date in
// those comments says so: rule D2 (an unverifiable claim is labelled ESTIMATED).
const NA_LAYER_SOURCE = {
  cost:       { src: 'Numbeo / Expatistan', date: '2024-2025' },
  safety:     { src: 'Global Peace Index / US State Dept advisories', date: '2024' },
  internet:   { src: 'Ookla Speedtest Global Index', date: '2024' },
  cannabis:   { src: 'EMCDDA, HRI Global Drug Policy Index, IDPC', date: 'verified 2026-06' },
  english:    { src: 'EF English Proficiency Index', date: '2024' },
  healthcare: { src: 'WHO / Global Health Security Index', date: '2023' },
  airquality: { src: 'IQAir', date: '2023' },
  malaria:    { src: 'WHO certified list, UK and Canadian travel lists', date: '2025-2026' },
  tapwater:   { src: 'WHO / UNICEF JMP', date: null },
  parks:      { src: 'IUCN / UNEP-WCMC', date: null },
  weather:    { src: 'Calculated here from monthly temperature and rain (WMO, climate-data.org)', date: null },
};

function naHoverEnabled() {
  try { return !!(window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches); }
  catch (_e) { return false; }
}

// Pure: the rows for one country, so the same facts can be tested without the DOM.
function naHoverRows(iso2) {
  const rows = [];
  _glyphRatedLayers().forEach(lk => {
    const tier = countryLayerRating(iso2, lk);
    const t = tier == null ? null : Math.min(3, Math.max(0, tier));
    const lbls = (typeof LAYER_LABELS !== 'undefined' && LAYER_LABELS[lk]) || (LAYERS[lk] && LAYERS[lk].levels) || null;
    let src = NA_LAYER_SOURCE[lk];
    let source;
    if (lk === 'visa') {
      const e = selectedNationality && _resolveVisaEntry(iso2, naEffectivePassport(iso2));
      source = 'Visa data: ' + (e && e.r ? naVisaRowState(e, Date.now()).label + ', read on ' + naVisaDay(e.r) : naVisaFreshness(VISA_VERIFIED, Date.now()).label);
    }
    else if (src) source = src.src + ', ' + (src.date || 'source date not recorded (ESTIMATED)');
    else source = 'Source date not recorded (ESTIMATED)';
    rows.push({
      layer: lk,
      name: _layerName(lk),
      tier: t,
      value: (t == null ? 'No data' : (lbls && lbls[t]) || ('Tier ' + (t + 1))) +
        (lk === 'malaria' && NA_OVERSEAS[iso2] ? '. ' + naOverseasMalariaText(iso2) : ''),
      color: t == null ? RC_NODATA : ((lk === 'safety' && activeLayers.size === 1) ? NA_SAF_RAMP : RC)[t],
      source: source,
    });
  });
  return rows;
}

let _naHoverEl = null, _naHoverIso = null;
const NA_HOVER_MAX_ROWS = 6;

function _naHoverBuild() {
  if (_naHoverEl) return _naHoverEl;
  const el = document.createElement('div');
  el.id = 'na-hover-card';
  el.setAttribute('aria-hidden', 'true');
  el.hidden = true;
  document.body.appendChild(el);
  _naHoverEl = el;
  try { if (typeof map === 'object' && map && map.on) map.on('movestart zoomstart', naHoverHide); } catch (_e) {}
  return el;
}

function _naHoverFill(el, iso2) {
  el.textContent = '';
  const head = document.createElement('div');
  head.className = 'nhc-head';
  head.textContent = (getFlag(iso2) || '') + ' ' + (countryNames[iso2] || iso2);
  el.appendChild(head);
  const rows = naHoverRows(iso2);
  rows.slice(0, NA_HOVER_MAX_ROWS).forEach(r => {
    const row = document.createElement('div');
    row.className = 'nhc-row';
    const sw = document.createElement('span');
    sw.className = 'nhc-sw';
    sw.style.background = r.color;
    const body = document.createElement('span');
    const line = document.createElement('span');
    line.className = 'nhc-line';
    line.textContent = r.name + ': ' + r.value;
    const src = document.createElement('span');
    src.className = 'nhc-src';
    src.textContent = r.source;
    body.appendChild(line);
    body.appendChild(src);
    row.appendChild(sw);
    row.appendChild(body);
    el.appendChild(row);
  });
  if (rows.length > NA_HOVER_MAX_ROWS) {
    const more = document.createElement('div');
    more.className = 'nhc-src';
    more.textContent = '+' + (rows.length - NA_HOVER_MAX_ROWS) + ' more layers: click for the full guide';
    el.appendChild(more);
  }
  if (rows.length) el.insertAdjacentHTML('beforeend', naEst());
}

function naHoverMove(ev) {
  if (!_naHoverEl || _naHoverEl.hidden || !ev) return;
  const pad = 14, w = _naHoverEl.offsetWidth, h = _naHoverEl.offsetHeight;
  let x = ev.clientX + pad, y = ev.clientY + pad;
  if (x + w > window.innerWidth - 8) x = ev.clientX - w - pad;
  if (y + h > window.innerHeight - 8) y = ev.clientY - h - pad;
  _naHoverEl.style.left = Math.max(8, x) + 'px';
  _naHoverEl.style.top = Math.max(8, y) + 'px';
}

function naHoverShow(iso2, ev) {
  if (!naHoverEnabled() || !iso2 || activeLayers.size === 0) { naHoverHide(); return; }
  if (_glyphRatedLayers().length === 0) { naHoverHide(); return; }
  const el = _naHoverBuild();
  if (_naHoverIso !== iso2) { _naHoverFill(el, iso2); _naHoverIso = iso2; }
  el.hidden = false;
  naHoverMove(ev);
}

function naHoverHide() {
  _naHoverIso = null;
  if (_naHoverEl) _naHoverEl.hidden = true;
}
