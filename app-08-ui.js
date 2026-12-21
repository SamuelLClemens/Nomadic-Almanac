'use strict';

// ─── Welcome Card ────────────────────────────────────────────────────────────
// Shown once to first-time visitors. Unlike the old "flash" hint, it PERSISTS
// until the traveller interacts with the site: any click, key press, or map
// gesture dismisses it. It also offers a guided walkthrough of the almanac.

// Wire the welcome card's single-flag language picker: one flag at the bottom-
// right that opens a dropdown of every language. Mirrors the floating language
// FAB pattern but is scoped to the card and re-translates it live on selection.
function _naWireHintFlag(card) {
  if (!card) return;
  var pick = card.querySelector('#na-hint-flagpick');
  if (!pick) return;
  var btn = pick.querySelector('.na-hint-flag-btn');
  var menu = pick.querySelector('.na-hint-flag-menu');
  if (!btn || !menu) return;
  var flagSpan = btn.querySelector('.na-lang-current-flag');
  var nameSpan = btn.querySelector('.na-lang-current-name');

  function setFlag() {
    var m = (typeof _LANG_META !== 'undefined' && _LANG_META[_lang]) ? _LANG_META[_lang]
          : (typeof _LANG_META !== 'undefined' ? _LANG_META.en : null);
    if (flagSpan && m) flagSpan.textContent = m.flag;
    if (nameSpan && m) nameSpan.textContent = m.name;
    // The name starts with the visible text (WCAG 2.5.3): language name, then the word for "Language".
    if (m && typeof _t === 'function') btn.setAttribute('aria-label', m.name + ', ' + _t('welcome.language'));
  }
  function items() { return Array.prototype.slice.call(menu.querySelectorAll('.na-lang-opt')); }
  function onDoc(e) { if (!pick.contains(e.target)) closeMenu(); }
  function onKey(e) {
    if (e.key === 'Escape') { e.preventDefault(); closeMenu(); btn.focus(); return; }
    var its = items();
    if (!its.length) return;
    var idx = its.indexOf(document.activeElement);
    if (e.key === 'ArrowDown')      { e.preventDefault(); its[(idx + 1 + its.length) % its.length].focus(); }
    else if (e.key === 'ArrowUp')   { e.preventDefault(); its[(idx - 1 + its.length) % its.length].focus(); }
    else if (e.key === 'Home')      { e.preventDefault(); its[0].focus(); }
    else if (e.key === 'End')       { e.preventDefault(); its[its.length - 1].focus(); }
  }
  function closeMenu() {
    menu.hidden = true;
    btn.setAttribute('aria-expanded', 'false');
    document.removeEventListener('pointerdown', onDoc, true);
    document.removeEventListener('keydown', onKey, true);
  }
  function openMenu() {
    menu.innerHTML = _LANG_KEYS.map(function (c) {
      var m = _LANG_META[c];
      return '<button type="button" role="menuitem"' + (c === _lang ? ' aria-current="true"' : '') + ' class="na-lang-opt' + (c === _lang ? ' active' : '') + '" data-lang="' + c + '" lang="' + c + '">' +
             '<span class="na-lang-flag" aria-hidden="true">' + m.flag + '</span>' +
             '<span class="na-lang-name">' + m.name + '</span></button>';
    }).join('');
    menu.querySelectorAll('.na-lang-opt').forEach(function (b) {
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        na_setLang(b.dataset.lang);
        setFlag();
        if (typeof na_applyI18n === 'function') { try { na_applyI18n(card); } catch (_e) {} }
        closeMenu();
        btn.focus();
      });
    });
    menu.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
    setTimeout(function () {
      document.addEventListener('pointerdown', onDoc, true);
      document.addEventListener('keydown', onKey, true);
      var first = menu.querySelector('.na-lang-opt.active') || menu.querySelector('.na-lang-opt');
      if (first) first.focus();   // move focus into the menu for keyboard / screen-reader users
    }, 0);
  }
  btn.addEventListener('click', function (e) {
    e.stopPropagation();
    if (menu.hidden) openMenu(); else closeMenu();
  });
  // Expose a closer so the card's dismissal can tear down the menu's document
  // listeners: otherwise they leak if the card is removed while the menu is open.
  card._naHintFlagClose = closeMenu;
  setFlag();
}

function showOnboardingHint() {
  try { if (NA_LS.getItem('na_hint_seen')) return; } catch (_) {}
  if (document.getElementById('onboarding-hint')) return;
  const el = document.createElement('div');
  el.id = 'onboarding-hint';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('tabindex', '-1');
  el.setAttribute('aria-label', 'Welcome to the Nomadic Almanac');
  el.innerHTML = `
    <p class="hint-title" data-i18n="welcome.title">Welcome to the Nomadic Almanac</p>
    <p data-i18n="welcome.lead">Find where to go this month.</p>
    <div class="hint-actions">
      <button type="button" class="hint-btn primary" id="na-hint-go" data-i18n="welcome.go">Show me a country</button>
      <button type="button" class="hint-btn" id="na-hint-tour" data-i18n="welcome.tour">Take the guided tour</button>
    </div>
    <div class="hint-links">
      <button type="button" class="hint-link" id="na-hint-dismiss" data-i18n="welcome.explore">Explore on my own</button>
      <span class="hint-link-sep" aria-hidden="true">·</span>
      <button type="button" class="hint-link" id="na-hint-tutorial" data-i18n="welcome.tutorial">How it works</button>
      <span class="hint-link-sep" aria-hidden="true">·</span>
      <button type="button" class="hint-link" id="na-hint-faq" data-i18n="welcome.faq">FAQ</button>
      <span class="hint-link-sep" aria-hidden="true">·</span>
      <span class="na-hint-flagpick" id="na-hint-flagpick">
        <div class="na-hint-flag-menu" role="menu" hidden></div>
        <button type="button" class="na-hint-flag-btn" aria-haspopup="true" aria-expanded="false" data-i18n-title="welcome.language" aria-label="Language" title="Language"><span class="na-lang-current-flag" aria-hidden="true"></span><span class="na-lang-current-name"></span></button>
      </span>
    </div>
    <p class="hint-count-note" id="na-hint-count-note" data-i18n="welcome.countNotice">This visit was counted by country and by state or province. No IP address is kept. To stop the count, open Privacy and switch on "Do not count my visits".</p>
    <div class="hint-links hint-links-privacy">
      <button type="button" class="hint-link" id="na-hint-privacy" data-i18n="prefs.privacy">Privacy</button>
    </div>`;
  // Say only what is true: when the browser sends Do Not Track or the visitor opted out, nothing was counted.
  try {
    if ((typeof _naDoNotTrack === 'function' && _naDoNotTrack()) || (typeof _naOptedOut === 'function' && _naOptedOut())) {
      el.querySelector('#na-hint-count-note').setAttribute('data-i18n', 'welcome.countNoticeOff');
    }
  } catch (_e) {}
  document.body.appendChild(el);

  // Single-flag language picker, inline with the How-it-works / FAQ links:
  // one flag opens a menu of all languages; choosing one re-translates live.
  if (typeof _naWireHintFlag === 'function') { try { _naWireHintFlag(el); } catch (_e) {} }
  if (typeof na_applyI18n === 'function') { try { na_applyI18n(el); } catch (_e) {} }

  let dismissed = false;
  function focusable() {
    return Array.prototype.slice.call(
      el.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')
    ).filter(function (n) { return n.offsetParent !== null || n === document.activeElement; });
  }
  function teardownListeners() {
    document.removeEventListener('pointerdown', onInteract, true);
    document.removeEventListener('keydown', onKeydown, true);
    if (map && map.off) map.off('movestart zoomstart dragstart', onMapMove);
    if (typeof el._naHintFlagClose === 'function') el._naHintFlagClose();  // tear down flag-menu listeners too
  }
  function dismiss() {
    if (dismissed) return;
    dismissed = true;
    teardownListeners();
    naNavCardGone(el);
    try { NA_LS.setItem('na_hint_seen', '1'); } catch (_) {}
    el.classList.add('na-hint-out');
    setTimeout(() => { if (el.parentNode) el.remove(); }, 320);
  }
  // Soft hide (a tap or a map move elsewhere): the welcome is shown once, so this latches too (NA-E5).
  // The one-line month card on return gives a second way in.
  function dismissSoft() {
    if (dismissed) return;
    dismissed = true;
    teardownListeners();
    naNavCardGone(el);
    try { NA_LS.setItem('na_hint_seen', '1'); } catch (_) {}
    el.classList.add('na-hint-out');
    setTimeout(() => { if (el.parentNode) el.remove(); }, 320);
  }
  function onMapMove() { dismissSoft(); }
  function onInteract(ev) {
    // A pointer press outside the card dismisses it; presses inside are handled
    // by the card's own controls.
    if (ev && ev.target && el.contains(ev.target)) return;
    dismissSoft();
  }
  function onKeydown(ev) {
    // If the language menu is open, let it handle keys (Escape closes the menu).
    var menuEl = el.querySelector('.na-hint-flag-menu');
    if (menuEl && !menuEl.hidden) return;
    // Escape dismisses; Tab is trapped inside the card so keyboard users can reach
    // every control without the card self-destructing on the first keystroke.
    if (ev.key === 'Escape') { ev.preventDefault(); dismiss(); return; }
    if (ev.key !== 'Tab') return;
    var f = focusable();
    if (!f.length) return;
    var first = f[0], last = f[f.length - 1];
    if (!el.contains(document.activeElement)) { ev.preventDefault(); first.focus(); return; }
    if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); }
    else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
  }

  el.querySelector('#na-hint-dismiss').addEventListener('click', e => { e.stopPropagation(); dismiss(); });
  el.querySelector('#na-hint-go').addEventListener('click', e => {
    e.stopPropagation();
    dismiss();
    if (typeof _surpriseMe === 'function') setTimeout(_surpriseMe, 360);
  });
  el.querySelector('#na-hint-tour').addEventListener('click', e => {
    e.stopPropagation();
    dismiss();
    if (typeof startTour === 'function') setTimeout(startTour, 360);
  });
  var _htut = el.querySelector('#na-hint-tutorial');
  if (_htut) _htut.addEventListener('click', e => { e.stopPropagation(); dismiss(); if (typeof na_openTutorial === 'function') setTimeout(na_openTutorial, 360); });
  var _hfaq = el.querySelector('#na-hint-faq');
  if (_hfaq) _hfaq.addEventListener('click', e => { e.stopPropagation(); dismiss(); if (typeof na_openFaq === 'function') setTimeout(na_openFaq, 360); });
  var _hpriv = el.querySelector('#na-hint-privacy');
  if (_hpriv) _hpriv.addEventListener('click', e => { e.stopPropagation(); dismiss(); setTimeout(function () { na_openPrefsSheet('privacy'); }, 360); });

  // Any interaction anywhere else on the site dismisses the card. A short delay
  // ensures the page-load settling does not count as an interaction.
  // Move focus into the card so keyboard and screen-reader users land on it.
  setTimeout(() => { try { (el.querySelector('#na-hint-go') || el).focus(); } catch (_e) {} }, 60);

  setTimeout(() => {
    if (dismissed) return;
    document.addEventListener('pointerdown', onInteract, true);
    document.addEventListener('keydown', onKeydown, true);
    if (map && map.on) map.on('movestart zoomstart dragstart', onMapMove);
  }, 450);
}

// ─── Returning visitor: "Your trips" card and "what changed" line (NA-RETURN) ─
// Shown only when the welcome card was already answered and pins are saved on this device.
// Reads local storage only; nothing leaves the device. Pin names are set with textContent.
var _NA_RELEASE_NOTES = {
  103: 'When you come back, your saved trip is waiting on the first screen.',
  105: 'Saving and loading your trip data now speaks all ten languages.',
  111: 'Suggestions now use only countries with ratings and tell you why. Your saved file also holds visited countries and your wish list.',
  112: 'Every country now starts with five short answers: when to go, cost, entry, safety and health. Tap one to open it.'
};
// One line for the current month, for everybody (NA-E5): the countries that rate best now on safety,
// cost and weather, by the same rule as "Surprise me". '' while the map tables are still loading.
function _naMonthLine() {
  if (typeof naSugIsos !== 'function') return '';
  var isos = naSugIsos();
  if (!isos.length) return '';
  var limit = { safety: 1, cost: 1, weather: 1 };
  var rows = naSugRank(isos, NA_SUG_DEFAULT, countryLayerRating, naSugName, limit);
  var best = naSugGroups(rows, 1)[0];
  if (!best) return '';
  var names = best.map(function (r) { return r.name; }).slice(0, 3).join(', ');
  var m;
  try { m = new Intl.DateTimeFormat(_lang, { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, activeMonth, 15))); }
  catch (_e) { m = MONTHS_F[activeMonth]; }
  window._naMonthShort = m + ': ' + names;
  return _t('ret.month').replace('{m}', m).replace('{c}', names);
}
function showReturnCard() {
  var seen = false;
  try { seen = !!NA_LS.getItem('na_hint_seen'); } catch (_) {}
  if (!seen || document.getElementById('onboarding-hint')) return;
  var pins = (typeof _tripPins !== 'undefined' && Array.isArray(_tripPins)) ? _tripPins : [];
  var rel = (typeof window.NA_RELEASE === 'number') ? window.NA_RELEASE : 0;
  var last = 0;
  try { last = parseInt(NA_LS.getItem('na_seen_release') || '0', 10) || 0; } catch (_) {}
  try { if (rel) NA_LS.setItem('na_seen_release', String(rel)); } catch (_) {}
  var note = (pins.length && last && rel > last && _NA_RELEASE_NOTES[rel]) ? _NA_RELEASE_NOTES[rel] : '';
  var el = document.createElement('div');
  el.id = 'onboarding-hint';
  el.className = 'na-return-card';
  el.setAttribute('role', 'region');
  el.setAttribute('aria-label', pins.length ? 'Your trips' : 'This month');
  el.setAttribute('tabindex', '-1');
  // NA-DESIGN3 C: one quiet text line, no box. The full text is in title and aria-label; the line ellipsises.
  var lineEl = document.createElement('span');
  lineEl.className = 'na-ret-line';
  var tripText = '';
  if (pins.length) {
    var n = pins.length;
    tripText = 'Your trips: ' + n + (n === 1 ? ' saved pin' : ' saved pins') + ' on this device: ' +
      pins.slice(0, 3).map(function (q) { return q.name; }).join(', ') + (n > 3 ? ' and ' + (n - 3) + ' more.' : '.');
    lineEl.textContent = tripText;
    lineEl.title = tripText;
  }
  el.appendChild(lineEl);
  var open = null;
  if (pins.length) {
    open = document.createElement('button');
    open.type = 'button'; open.className = 'hint-btn na-ret-link'; open.textContent = 'Open my trip';
    el.appendChild(open);
  }
  var go = document.createElement('button');
  go.type = 'button'; go.className = 'hint-btn na-ret-link'; go.textContent = _t('ret.show');
  el.appendChild(go);
  var close = document.createElement('button');
  close.type = 'button'; close.className = 'hint-btn na-ret-x'; close.setAttribute('aria-label', 'Close');
  close.appendChild(naIcon('x'));
  el.appendChild(close);
  // Held back until the month line is ready (a strip with only buttons would say nothing).
  if (!pins.length) el.hidden = true;
  document.body.appendChild(el);
  // The map tables can arrive after this strip: try again for a few seconds, then say nothing rather than something false.
  var tries = 0;
  (function fill() {
    var line = '';
    try { line = _naMonthLine(); } catch (_e) {}
    if (line) {
      var full = (note ? line + ' New since your last visit: ' + note : line);
      if (pins.length) { lineEl.title = tripText + ' ' + full; el.setAttribute('aria-label', 'Your trips. ' + full); return; }
      lineEl.textContent = window._naMonthShort || line; lineEl.title = full; el.setAttribute('aria-label', 'This month. ' + full); el.hidden = false; return;
    }
    if (++tries < 12 && el.parentNode) setTimeout(fill, 600); else if (!pins.length) { el.remove(); }
  })();
  // It shows on every visit, so it must never stay in the way: a press elsewhere, a map move or an opened country closes it.
  var watch = null;
  function dismiss() {
    document.removeEventListener('pointerdown', onOutside, true);
    if (map && map.off) map.off('movestart zoomstart dragstart', dismiss);
    if (watch) { watch.disconnect(); watch = null; }
    naNavCardGone(el); el.classList.add('na-hint-out'); setTimeout(function () { if (el.parentNode) el.remove(); }, 320);
  }
  function onOutside(ev) { if (!(ev && ev.target && el.contains(ev.target))) dismiss(); }
  document.addEventListener('pointerdown', onOutside, true);
  var tt = document.getElementById('tt');
  if (tt && window.MutationObserver) {
    watch = new MutationObserver(function () { if (tt.style.display !== 'none' && tt.getClientRects().length > 0) dismiss(); });
    watch.observe(tt, { attributes: true, attributeFilter: ['style', 'class'] });
  }
  setTimeout(function () { if (el.parentNode && map && map.on) map.on('movestart zoomstart dragstart', dismiss); }, 450);
  close.addEventListener('click', function (e) { e.stopPropagation(); dismiss(); });
  go.addEventListener('click', function (e) {
    e.stopPropagation();
    dismiss();
    if (typeof _surpriseMe === 'function') setTimeout(_surpriseMe, 360);
  });
  if (open) open.addEventListener('click', function (e) {
    e.stopPropagation();
    dismiss();
    try {
      var panel = document.getElementById('trip-panel');
      if (panel) panel.classList.add('open');
      if (map && map.fitBounds && pins.length) {
        var b = pins.map(function (q) { return [q.lat, q.lng]; });
        if (b.length === 1) map.flyTo(b[0], Math.max(map.getZoom(), 6), { duration: 0.8 });
        else map.fitBounds(b, { padding: [60, 60], maxZoom: 8 });
      }
    } catch (_e) {}
  });
  el.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); dismiss(); } });
  // No focus move: this card shows on every visit now, and the skip link must stay the first Tab stop.
}

// ─── Written tutorial + FAQ (help modal) ────────────────────────────────────
// A self-hosted, accessible modal. The interactive guided tour (startTour) is
// the "video" counterpart; this is the written reference and FAQ.
var _NA_TUTORIAL = [
  { title: 'The world map', body: 'The almanac opens on a satellite view in dark mode. Drag to pan and scroll or pinch to zoom. Glowing dots mark notable cities; as you zoom in the map reveals more cities, then provinces, then counties.' },
  { title: 'Open a country guide', body: 'Click any country to open its travel guide: emergency numbers, currency, power sockets, a phrasebook, climate, living costs, safety, visa access, a short history, and a country intelligence brief. Every section can be collapsed or expanded.' },
  { title: 'Units and currency', body: 'Inside a country guide, one toggle switches every measurement at once (°C or °F, km or mi, m or ft). Choose your currency in Preferences and every cost figure converts automatically using a dated exchange-rate snapshot.' },
  { title: 'Intelligence layers', body: 'Open Layers from the bottom menu and switch on weather, safety, cost, visas, events and more. A single layer paints the map by score; stack several and each country shows one coloured chip per layer so you can compare them in place.' },
  { title: 'Travel through the year', body: 'Scrub the months to watch climate, crowds and prices shift. Every colour on the map reflects the month you have selected.' },
  { title: 'Your passport', body: 'Choose your nationality and the map recolours every country by how easy it is for you to enter, from visa-free to visa-required.' },
  { title: 'Plan and compare', body: 'Open the Trip Planner, press Add Pin and click the map to drop waypoints; a route line connects your journey. Compare countries side by side, and search anything with the search icon or the ⌘K / Ctrl+K shortcut.' },
  { title: 'Make it yours', body: 'Preferences holds your language, currency, units, map view, place labels and the guided tour. Pick your language with the flag on the welcome screen or in Preferences at any time.' },
];

// Outside hosts the browser contacts, by feature (NA-D1). The Privacy answer and the Preferences note are built from
// this table, so it must name every host in the CSP connect-src and img-src: scripts/test_privacy_hosts.py checks it.
// Each k is the i18n key of the sentence that says what that feature sends.
var NA_OUTSIDE_HOSTS = [
  { k: 'privacy.f.tiles',   hosts: ['server.arcgisonline.com', 'gibs.earthdata.nasa.gov', 'tile.opentopomap.org', 'tiles.openrailwaymap.org', 'tile.waymarkedtrails.org', 'openseamap.org'] },
  { k: 'privacy.f.search',  hosts: ['nominatim.openstreetmap.org'] },
  { k: 'privacy.f.weather', hosts: ['api.open-meteo.com'] },
  { k: 'privacy.f.places',  hosts: ['overpass-api.de'] },
  { k: 'privacy.f.crime',   hosts: ['data.police.uk', 'phl.carto.com', 'data.cityofchicago.org', 'data.lacity.org', 'data.seattle.gov', 'data.sfgov.org', 'data.cincinnati-oh.gov', 'data.montgomerycountymd.gov', 'data.buffalony.gov', 'data.nola.gov', 'data.cityofgainesville.org', 'www.dallasopendata.com', 'data.kcmo.org', 'data.boston.gov', 'services.arcgis.com', 'services1.arcgis.com', 'services2.arcgis.com', 'utility.arcgis.com', 'maps.austintexas.gov'] },
  { k: 'privacy.f.borders', hosts: ['raw.githubusercontent.com'] },
  { k: 'privacy.f.count',   hosts: ['nomadicalmanac.goatcounter.com'] }
];
// The list as HTML, one item per feature: what it sends, then the hosts. Used in the FAQ and in Preferences.
function naOutsideHostsHtml() {
  return '<ul class="na-outside-list">' + NA_OUTSIDE_HOSTS.map(function (f) {
    return '<li>' + _esc(_t(f.k)) + ' <span class="na-outside-hosts" dir="ltr">' + _esc(f.hosts.join(', ')) + '</span></li>';
  }).join('') + '</ul>';
}

var _NA_FAQ = [
  { q: 'Is the Nomadic Almanac free to use?', a: 'Yes. It runs entirely in your browser and no account is required.' },
  { q: 'Does it work offline?', a: 'Largely, yes. Core data is bundled and cached, so the map and country guides keep working without a connection after the first visit. Live overlays such as real-time transit or incident data require a connection.' },
  { q: 'How current is the information?', a: 'Chart data is dated in the sidebar (currently June 2026), and exchange rates are a dated snapshot. Safety-critical facts such as emergency numbers, plug types and voltages are verified against authoritative sources.' },
  { q: 'How accurate is the travel guidance?', a: 'It is carefully compiled and reviewed, but it remains general guidance. Always confirm visas, vaccinations, tap-water safety and emergency numbers with official sources before you travel.' },
  { q: 'Can I change the language?', a: 'Yes. Use the flag picker on the welcome screen or in Preferences. The interface defaults to your browser language and falls back to English where a translation is unavailable.' },
  { q: 'Can I change the currency?', a: 'Yes. Set it in Preferences and all cost figures convert to your chosen currency using a dated exchange-rate snapshot.' },
  { q: 'How do I read several layers at once?', a: 'Switch on multiple layers; each country then displays one small coloured chip per active layer, so you can compare them without losing the map underneath.' },
  { q: 'Is my data private?', a: 'Your preferences, trip pins and journal entries are stored only in your browser, and your default language is read from your browser, not your IP address. Some features send a request straight from your browser to an outside service, which then sees your IP address and the data named in the list below. Visits are counted by country and by state or province (no IP address is stored); you can switch that off in Preferences, under Privacy.' },
  { q: 'How do I reopen this help?', a: 'Open Preferences and choose Written tutorial, FAQ, or Replay guided tour whenever you like.' },
];

function na_openHelp(kind) {
  na_closeHelp();
  var isTut = (kind === 'tutorial');
  var title = isTut ? _t('welcome.tutorial') : _t('welcome.faq');
  var bodyHtml;
  if (isTut) {
    bodyHtml = _NA_TUTORIAL.map(function (s, i) {
      return '<section class="na-help-step"><div class="na-help-step-n">' + (i + 1) + '</div>' +
             '<div class="na-help-step-c"><h3>' + _esc(_t('tut.' + i + '.title')) + '</h3><p>' + _esc(_t('tut.' + i + '.body')) + '</p></div></section>';
    }).join('');
    bodyHtml += '<div class="na-help-cta"><button type="button" class="hint-btn primary" id="na-help-tour">' + _esc(_t('welcome.tour')) + '</button></div>';
  } else {
    bodyHtml = _NA_FAQ.map(function (f, i) {
      return '<details class="na-faq-item"><summary>' + _esc(_t('faq.' + i + '.q')) + '</summary><p>' + _esc(_t('faq.' + i + '.a')) + '</p>' + (i === 7 ? naOutsideHostsHtml() : '') + '</details>';
    }).join('');
  }
  var overlay = document.createElement('div');
  overlay.id = 'na-help-overlay';
  overlay.innerHTML =
    '<div id="na-help-backdrop"></div>' +
    '<div id="na-help-panel" class="glass-panel" role="dialog" aria-modal="true" aria-label="' + _esc(title) + '">' +
      '<button type="button" id="na-help-close" aria-label="' + _esc(_t('common.close')) + '">&times;</button>' +
      '<h2 class="na-help-title">' + _esc(title) + '</h2><hr class="gold-rule">' +
      '<div class="na-help-body ' + (isTut ? 'na-help-tut' : 'na-help-faq') + '">' + bodyHtml + '</div>' +
    '</div>';
  document.body.appendChild(overlay);
  document.body.style.overflow = 'hidden';
  function close() { na_closeHelp(); }
  overlay.querySelector('#na-help-backdrop').addEventListener('click', close);
  overlay.querySelector('#na-help-close').addEventListener('click', close);
  var tourBtn = overlay.querySelector('#na-help-tour');
  if (tourBtn) tourBtn.addEventListener('click', function () { close(); if (typeof startTour === 'function') setTimeout(startTour, 250); });
  overlay._naKey = function (e) { if (e.key === 'Escape') { e.preventDefault(); close(); } };
  document.addEventListener('keydown', overlay._naKey, true);
  setTimeout(function () { var c = overlay.querySelector('#na-help-close'); if (c) c.focus(); }, 50);
}
function na_closeHelp() {
  var o = document.getElementById('na-help-overlay');
  if (!o) return;
  if (o._naKey) document.removeEventListener('keydown', o._naKey, true);
  if (o.parentNode) o.parentNode.removeChild(o);
  document.body.style.overflow = '';
}
function na_openTutorial() { na_openHelp('tutorial'); }
function na_openFaq() { na_openHelp('faq'); }

// ─── Guided Walkthrough Tour ─────────────────────────────────────────────────
// A lightweight coachmark tour for new (and returning) users. Each step points
// at a real control; steps whose target is not visible in the current layout are
// skipped automatically, so the same tour works on mobile, tablet, and desktop.
var _tourState = null;

function _naTourSteps() {
  // Targets stay in code; titles/bodies come from i18n (tour.N.title / tour.N.body).
  var meta = [
    { target: null, center: true },
    { target: ['#map'], center: true },
    { target: ['#na-sidebar-months', '#na-month-strip', '.na-month-row'] },
    { target: ['.na-accordion-trigger[data-accordion="layers"]', '#na-layers-toggle', '#na-layers-list'] },
    { target: ['#na-sidebar-passport', '#na-passport-chip'] },
    { target: ['#btn-trip-planner'] },
    { target: ['#na-theme-btn'] },
    { target: ['#na-search-btn'] },
    { target: null, center: true },
  ];
  return meta.map(function (m, i) {
    return { target: m.target, center: m.center, title: _t('tour.' + i + '.title'), body: _t('tour.' + i + '.body') };
  });
}

function _tourFirstVisible(selList) {
  if (!selList) return null;
  for (const sel of selList) {
    const el = document.querySelector(sel);
    if (!el) continue;
    // offsetParent is null for position:fixed elements (e.g. the floating trip
    // planner button) even when visible, so test computed style + box instead.
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) continue;
    const b = el.getBoundingClientRect();
    if (b.width > 0 && b.height > 0) return el;
  }
  return null;
}

function startTour() {
  endTour();
  // Build the runnable step list: a step survives if it is centered (no target)
  // or its target resolves to a visible element in the current layout.
  const steps = _naTourSteps().filter(s => s.center || !s.target || _tourFirstVisible(s.target));
  if (!steps.length) return;

  const overlay = document.createElement('div');
  overlay.id = 'na-tour-overlay';
  overlay.innerHTML = '<div id="na-tour-spotlight"></div><div id="na-tour-pop"></div>';
  document.body.appendChild(overlay);
  // Clicking the dimmed backdrop does nothing destructive; navigation is via buttons.
  overlay.addEventListener('click', e => { if (e.target === overlay) e.stopPropagation(); });

  _tourState = { steps, i: 0, overlay,
    onKey: e => {
      if (e.key === 'Escape') { e.preventDefault(); endTour(); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); _tourGo(1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); _tourGo(-1); }
    },
    onResize: () => _renderTourStep() };
  document.addEventListener('keydown', _tourState.onKey, true);
  window.addEventListener('resize', _tourState.onResize);
  _renderTourStep();
}

function _tourGo(delta) {
  if (!_tourState) return;
  const ni = _tourState.i + delta;
  if (ni < 0) return;
  if (ni >= _tourState.steps.length) { endTour(); return; }
  _tourState.i = ni;
  _renderTourStep();
}

function _renderTourStep() {
  if (!_tourState) return;
  const { steps, i, overlay } = _tourState;
  const step = steps[i];
  const spot = overlay.querySelector('#na-tour-spotlight');
  const pop  = overlay.querySelector('#na-tour-pop');
  const targetEl = step.center ? null : _tourFirstVisible(step.target);

  let rect = null;
  if (targetEl) {
    rect = targetEl.getBoundingClientRect();
    const pad = 6;
    overlay.classList.remove('no-spot');
    spot.style.top = (rect.top - pad) + 'px';
    spot.style.left = (rect.left - pad) + 'px';
    spot.style.width = (rect.width + pad * 2) + 'px';
    spot.style.height = (rect.height + pad * 2) + 'px';
  } else {
    overlay.classList.add('no-spot');
  }

  const dots = steps.map((_, k) => `<span class="tour-dot${k === i ? ' on' : ''}"></span>`).join('');
  const isLast = i === steps.length - 1;
  pop.innerHTML = `
    <button type="button" class="tour-skip" id="na-tour-skip" aria-label="Skip tour">✕</button>
    <div class="tour-step">Step ${i + 1} of ${steps.length}</div>
    <div class="tour-title">${step.title}</div>
    <p class="tour-body">${step.body}</p>
    <div class="tour-nav">
      <div class="tour-dots">${dots}</div>
      <div class="tour-btns">
        ${i > 0 ? '<button type="button" class="tour-btn" id="na-tour-back">Back</button>' : ''}
        <button type="button" class="tour-btn primary" id="na-tour-next">${isLast ? 'Done' : 'Next'}</button>
      </div>
    </div>`;
  pop.querySelector('#na-tour-skip').addEventListener('click', endTour);
  pop.querySelector('#na-tour-next').addEventListener('click', () => _tourGo(1));
  const backBtn = pop.querySelector('#na-tour-back');
  if (backBtn) backBtn.addEventListener('click', () => _tourGo(-1));

  // Position the pop card: below the target if there is room, else above, else center.
  pop.style.visibility = 'hidden';
  requestAnimationFrame(() => {
    const pr = pop.getBoundingClientRect();
    const vw = window.innerWidth, vh = window.innerHeight, m = 14;
    let top, left;
    if (rect) {
      const below = rect.bottom + 12;
      const above = rect.top - pr.height - 12;
      if (below + pr.height <= vh - m) top = below;
      else if (above >= m) top = above;
      else top = Math.max(m, (vh - pr.height) / 2);
      left = rect.left + rect.width / 2 - pr.width / 2;
      left = Math.min(Math.max(m, left), vw - pr.width - m);
    } else {
      top = (vh - pr.height) / 2;
      left = (vw - pr.width) / 2;
    }
    pop.style.top = top + 'px';
    pop.style.left = left + 'px';
    pop.style.visibility = 'visible';
  });
}

function endTour() {
  if (!_tourState) {
    const stray = document.getElementById('na-tour-overlay');
    if (stray) stray.remove();
    return;
  }
  document.removeEventListener('keydown', _tourState.onKey, true);
  window.removeEventListener('resize', _tourState.onResize);
  if (_tourState.overlay && _tourState.overlay.parentNode) _tourState.overlay.remove();
  _tourState = null;
  try { NA_LS.setItem('na_hint_seen', '1'); } catch (_) {}
}

// Expose so Preferences / keyboard shortcuts can relaunch the walkthrough.
window.startTour = startTour;

// ─── Comparison Panel ─────────────────────────────────────────────────────────
// Up to 10 countries can be pinned; panel slides in from the right.

const MAX_PINNED = 10;

function togglePinCountry(iso2) {
  const idx = pinnedCountries.indexOf(iso2);
  if (idx === -1) {
    if (pinnedCountries.length >= MAX_PINNED) pinnedCountries.shift();
    pinnedCountries.push(iso2);
  } else {
    pinnedCountries.splice(idx, 1);
  }
  openComparePanel();
  // Refresh the currently visible tooltip pin button state if it matches
  const ttName = document.getElementById('tt-name');
  if (ttName) {
    const btn = document.querySelector('.tt-pin-btn');
    if (btn && btn.dataset.iso2 === iso2) {
      const pinned = pinnedCountries.includes(iso2);
      btn.classList.toggle('pinned', pinned);
      btn.setAttribute('aria-pressed', pinned ? 'true' : 'false');
      // Icon buttons (header cluster) keep their glyph; only toggle state.
      if (!btn.classList.contains('tt-hact')) btn.textContent = pinned ? '♡ Pinned' : '♡ Compare';
    }
  }
}

function _shareCompareURL() {
  updateURLState();
  var url = window.location.href;
  if (navigator.clipboard) {
    navigator.clipboard.writeText(url).then(function() {
      var btn = document.querySelector('[data-na-act="shareCompareUrl"]');
      if (btn) { btn.textContent = '✓ Copied!'; setTimeout(function(){ btn.textContent = '⎘ Copy Comparison URL'; }, 1800); }
    }).catch(function() { if (typeof na_toast === 'function') na_toast('Copy failed: copy the address bar instead.'); });
  }
}

function renderComparePanel() {
  var panel = document.getElementById('compare-panel');
  if (!panel) return;
  // Content only: open/close is handled by openComparePanel/closeComparePanel, so
  // this may run on boot (to prefill the empty state) without popping the panel open.
  // The texts name the real button: the arrows and the word on it in the country panel.
  function say(key) { return _esc(_t(key).replace('{act}', '⇄ ' + _t('act.compare'))); }
  var closeBtn = '<button class="compare-close" aria-label="Close comparison" data-na-act="closeCompare">✕</button>';
  if (!pinnedCountries || pinnedCountries.length === 0) {
    panel.innerHTML = closeBtn + '<div class="compare-empty-state">' +
      '<svg width="32" height="32" viewBox="0 0 24 24" data-nas="opacity:0.4;margin-bottom:10px"><use href="#icon-compare"/></svg>' +
      '<p data-nas="font-family:var(--font-label);font-size:12px;color:var(--na-text-primary);letter-spacing:2px;text-transform:uppercase;margin-bottom:8px">' + _esc(_t('act.compare')) + '</p>' +
      '<p data-nas="font-size:12px;color:var(--na-text-secondary);line-height:1.6;max-width:240px">' + say('cmp.empty') + '</p>' +
      '</div>';
    return;
  }
  if (pinnedCountries.length < 2) {
    panel.innerHTML = closeBtn + '<div class="compare-empty-state">' +
      '<p data-nas="font-family:var(--font-label);font-size:12px;color:var(--na-text-primary);letter-spacing:2px;text-transform:uppercase;margin-bottom:8px">' + _esc(_t('act.compare')) + '</p>' +
      '<p data-nas="font-size:12px;color:var(--na-text-secondary);line-height:1.6;max-width:240px">' + say('cmp.more') + '</p>' +
      '</div>';
    return;
  }
  var countries = pinnedCountries.slice(0, 4);
  var RCOL = ['#43A047','#FDD835','#EF6C00','#C62828'], RINK = ['#140d02','#140d02','#140d02','#fff'];   // ink with AA contrast on each

  // ── Layer rating helpers ──────────────────────────────────────────────────

  function ratingChip(iso2, layerKey, labels) {
    var prev = new Set(activeLayers);
    activeLayers.clear();
    activeLayers.add(layerKey);
    var r = getCountryRating(iso2);
    activeLayers.clear();
    prev.forEach(function(k){ activeLayers.add(k); });
    if (r === null || r === undefined) return '<span data-nas="color:var(--tx-soft);font-size:12px">n/a</span>';
    var idx = Math.min(3, Math.max(0, r));
    var lbl = (labels && labels[idx]) ? labels[idx] : String(r);
    return '<span data-nas="background:' + RCOL[idx] + ';color:' + RINK[idx] + ';font-size:12px;padding:1px 5px;border-radius:3px;font-weight:700">' + _esc(lbl) + '</span>';
  }

  function tempCell(iso2) {
    if (typeof CD_CLIMATE === 'undefined' || !CD_CLIMATE[iso2]) return 'n/a';
    var t = CD_CLIMATE[iso2].temp[activeMonth];
    if (t == null) return 'n/a';
    return (typeof _tempUnit !== 'undefined' && _tempUnit === 'F') ? (Math.round(t * 9 / 5 + 32) + '°F') : (t + '°C');
  }

  function budgetCell(iso2) {
    if (typeof COST_DETAILS === 'undefined' || !COST_DETAILS[iso2]) return 'n/a';
    var d = COST_DETAILS[iso2];
    return _money((d.hostel||0) + (d.meal||0)*3 + (d.transport||0)) + '/day';
  }

  // ── Verdict computation ───────────────────────────────────────────────────

  // Scorable layer keys and their backing data objects; lower value = better on 0-3 scale
  var SCORABLE = [
    { key: 'cost',       src: function(iso2){ return (typeof CD_COST       !== 'undefined' && CD_COST[iso2]       != null) ? CD_COST[iso2]       : null; }, label: 'Cost' },
    { key: 'safety',     src: function(iso2){ return (typeof CD_SAFETY     !== 'undefined' && CD_SAFETY[iso2]     != null) ? CD_SAFETY[iso2]     : null; }, label: 'Safety' },
    { key: 'internet',   src: function(iso2){ return (typeof CD_INTERNET   !== 'undefined' && CD_INTERNET[iso2]   != null) ? CD_INTERNET[iso2]   : null; }, label: 'Internet' },
    { key: 'healthcare', src: function(iso2){ return (typeof CD_HEALTHCARE !== 'undefined' && CD_HEALTHCARE[iso2] != null) ? CD_HEALTHCARE[iso2] : null; }, label: 'Healthcare' },
    { key: 'scam',       src: function(iso2){ return (typeof CD_SCAM       !== 'undefined' && CD_SCAM[iso2]       != null) ? CD_SCAM[iso2]       : null; }, label: 'Scam Risk' },
    { key: 'malaria',    src: function(iso2){ return (typeof CD_MALARIA    !== 'undefined' && CD_MALARIA[iso2]    != null) ? CD_MALARIA[iso2]    : null; }, label: 'Malaria' },
    // Generic CD-array layers: resolved via activeLayers context
    { key: 'health',    src: null, label: 'Health' },
    { key: 'crowds',    src: null, label: 'Crowds' },
    { key: 'disaster',  src: null, label: 'Disaster' },
    { key: 'road',      src: null, label: 'Road' },
  ];

  // Helper: get score for a single iso2/layer combination without mutating activeLayers
  function getScore(iso2, layer) {
    if (layer.src !== null) {
      return layer.src(iso2);
    }
    // Generic path: temporarily scope activeLayers to the single key
    var prev = new Set(activeLayers);
    activeLayers.clear();
    activeLayers.add(layer.key);
    var r = getCountryRating(iso2);
    activeLayers.clear();
    prev.forEach(function(k){ activeLayers.add(k); });
    return (r !== null && r !== undefined) ? r : null;
  }

  // Find active scorable layers (those present in activeLayers)
  var activeScorable = SCORABLE.filter(function(s){ return activeLayers.has(s.key); });

  // Compute per-country averages over active scorable layers that have data
  var countryAverages = countries.map(function(iso2) {
    var vals = [];
    activeScorable.forEach(function(s) {
      var v = getScore(iso2, s);
      if (v !== null && v !== undefined) vals.push(v);
    });
    return {
      iso2: iso2,
      avg: vals.length > 0 ? vals.reduce(function(a, b){ return a + b; }, 0) / vals.length : null,
      scoredLayers: activeScorable.filter(function(s){
        var v = getScore(iso2, s);
        return v !== null && v !== undefined;
      })
    };
  });

  // Determine whether we have enough data to show a verdict
  var enoughLayers = activeScorable.length >= 2;
  var enoughCountries = countries.length >= 2;
  var allHaveData = countryAverages.filter(function(c){ return c.avg !== null; }).length >= 2;
  var canShowVerdict = enoughLayers && enoughCountries && allHaveData;

  // Build verdict row HTML
  var verdictRow = '';
  var verdictInsightRow = '';

  if (!canShowVerdict) {
    // Single cell spanning all country columns + label column
    var colSpan = countries.length + 1;
    verdictRow = '<tr class="tt-verdict-row" data-nas="background:rgba(201,168,76,0.10);border-top:2px solid #c9a84c">' +
      '<td colspan="' + colSpan + '" data-nas="padding:5px 10px;font-size:12px;color:var(--tx-soft);font-style:italic;text-align:center">' +
      'Activate 2 or more layers to compare' +
      '</td></tr>';
  } else {
    // Sort to find winner (lowest average = best)
    var ranked = countryAverages.filter(function(c){ return c.avg !== null; }).slice().sort(function(a, b){ return a.avg - b.avg; });
    var winner = ranked[0];

    // Label cell
    var verdictLabel = '<td data-nas="padding:5px 8px;font-size:12px;font-variant:small-caps;color:var(--tx-gold);font-weight:700;border-bottom:1px solid rgba(201,168,76,0.15);white-space:nowrap">Verdict</td>';

    // Per-country cells
    var verdictCells = countries.map(function(iso2) {
      var entry = countryAverages.find(function(c){ return c.iso2 === iso2; });
      if (!entry || entry.avg === null) {
        return '<td data-nas="padding:5px 8px;text-align:center;border-bottom:1px solid rgba(201,168,76,0.15);font-size:12px;color:var(--tx-soft)">n/a</td>';
      }
      if (iso2 === winner.iso2) {
        return '<td class="tt-verdict-winner" data-nas="padding:5px 8px;text-align:center;border-bottom:1px solid rgba(201,168,76,0.15)">' +
          '<span data-nas="background:rgba(201,168,76,0.20);border:1px solid #c9a84c;border-radius:4px;color:var(--tx-gold);font-size:12px;padding:2px 6px;font-weight:700;letter-spacing:0.5px">BEST MATCH</span>' +
          '</td>';
      }
      var diff = entry.avg - winner.avg;
      return '<td class="tt-verdict-behind" data-nas="padding:5px 8px;text-align:center;border-bottom:1px solid rgba(201,168,76,0.15);font-size:12px;color:var(--tx-soft)">+' + diff.toFixed(1) + ' pts</td>';
    }).join('');

    verdictRow = '<tr class="tt-verdict-row" data-nas="background:rgba(201,168,76,0.10);border-top:2px solid #c9a84c">' +
      verdictLabel + verdictCells + '</tr>';

    // ── Verdict insight row ─────────────────────────────────────────────────
    // Determine which active scorable layers each country leads on
    var layerLeaders = {};  // layerKey → iso2 of leader (lowest score)
    activeScorable.forEach(function(s) {
      var best = null;
      var bestVal = Infinity;
      var tied = false;
      countries.forEach(function(iso2) {
        var v = getScore(iso2, s);
        if (v === null || v === undefined) return;
        if (v < bestVal) { bestVal = v; best = iso2; tied = false; }
        else if (v === bestVal) { tied = true; }
      });
      if (best !== null && !tied) layerLeaders[s.key] = best;
    });

    // Collect layers each non-winner leads on
    var winnerLeadLayers = [];
    var otherLeads = {};  // iso2 → [label, ...]
    activeScorable.forEach(function(s) {
      var leader = layerLeaders[s.key];
      if (!leader) return;
      if (leader === winner.iso2) {
        winnerLeadLayers.push(s.label);
      } else {
        if (!otherLeads[leader]) otherLeads[leader] = [];
        otherLeads[leader].push(s.label);
      }
    });

    var winnerName = (typeof countryNames !== 'undefined' && countryNames[winner.iso2]) || winner.iso2;
    var natNote = (typeof selectedNationality === 'string' && selectedNationality)
      ? 'For ' + _esc(selectedNationality) + ' passport holders: '
      : '';

    var insightParts = [];
    if (winnerLeadLayers.length > 0) {
      insightParts.push(_esc(winnerName) + ' leads on ' + winnerLeadLayers.slice(0,3).map(_esc).join(', ') + '.');
    }

    Object.keys(otherLeads).forEach(function(iso2) {
      var cName = (typeof countryNames !== 'undefined' && countryNames[iso2]) || iso2;
      var layerList = otherLeads[iso2].slice(0,2).map(_esc).join(' &amp; ');
      insightParts.push(_esc(cName) + ' scores best on ' + layerList + '.');
    });

    var insightText = natNote + (insightParts.length > 0 ? insightParts.join(' ') : _esc(winnerName) + ' rates best overall on the layers shown.');

    var insightColSpan = countries.length + 1;
    verdictInsightRow = '<tr class="tt-verdict-insight">' +
      '<td colspan="' + insightColSpan + '" data-nas="padding:4px 10px 6px;font-size:12px;color:var(--tx-soft);font-style:italic;border-bottom:1px solid rgba(201,168,76,0.08)">' +
      insightText +
      '</td></tr>';
  }

  // ── Standard layer rows ───────────────────────────────────────────────────

  var ROWS = [
    { key:'weather',  label:'Weather',     labels: typeof LAYER_LABELS!=='undefined'?LAYER_LABELS.weather:null },
    { key:'safety',   label:'Safety',      labels: typeof LAYER_LABELS!=='undefined'?LAYER_LABELS.safety:null },
    { key:'cost',     label:'Cost',        labels: typeof LAYER_LABELS!=='undefined'?LAYER_LABELS.cost:null },
    { key:'internet', label:'Internet',    labels: typeof LAYER_LABELS!=='undefined'?LAYER_LABELS.internet:null },
    { key:'lgbtq',    label:'LGBTQ+',      labels: null },
    { key:'nomad',    label:'Nomad Score', labels: ['Excellent','Good','Fair','Poor'] },
    { key:'cannabis', label:'Cannabis',    labels: typeof LAYER_LABELS!=='undefined'?LAYER_LABELS.cannabis:null },
    { key:'kids',     label:'Kid Friendly',  labels: typeof LAYER_LABELS!=='undefined'?LAYER_LABELS.kids:null },
    { key:'healthcare',label:'Healthcare',    labels: typeof LAYER_LABELS!=='undefined'?LAYER_LABELS.healthcare:null },
    { key:'english',  label:'English',        labels: typeof LAYER_LABELS!=='undefined'?LAYER_LABELS.english:null },
    { key:'scam',     label:'Scam Risk',      labels: typeof LAYER_LABELS!=='undefined'?LAYER_LABELS.scam:null },
  ];

  var heads = '<th data-nas="padding:5px 8px;font-size:12px;color:var(--tx-quiet);text-align:left;border-bottom:1px solid rgba(201,168,76,0.15)">Metric</th>' +
    countries.map(function(iso2){
      var flag = typeof getFlag==='function'?getFlag(iso2):'';
      var name = (typeof countryNames!=='undefined'&&countryNames[iso2])||iso2;
      return '<th data-nas="padding:5px 8px;font-size:12px;font-weight:700;color:var(--tx-sand);text-align:center;border-bottom:1px solid rgba(201,168,76,0.15)">' + (flag||'') + ' ' + _esc(name.length>12?iso2:name) + '<br><button data-na-act="togglePin" data-na-arg="' + _esc(iso2) + '" data-nas="font-size:12px;color:var(--tx-quiet);background:none;border:none;cursor:pointer;margin-top:2px">✕ remove</button></th>';
    }).join('');

  var dataRows = ROWS.map(function(row){
    var cells = countries.map(function(iso2){
      return '<td data-nas="padding:4px 8px;text-align:center;border-bottom:1px solid rgba(255,255,255,0.04)">' + ratingChip(iso2, row.key, row.labels) + '</td>';
    }).join('');
    return '<tr><td data-nas="padding:4px 8px;font-size:12px;color:var(--tx-quiet);border-bottom:1px solid rgba(255,255,255,0.04)">' + row.label + '</td>' + cells + '</tr>';
  }).join('');

  var climateRow = '<tr><td data-nas="padding:4px 8px;font-size:12px;color:var(--tx-quiet)">Temp (' + ((typeof MONTHS_F!=='undefined'&&MONTHS_F[activeMonth])||'') + ')</td>' +
    countries.map(function(iso2){ return '<td data-nas="padding:4px 8px;text-align:center;font-size:12px;color:var(--tx-sand)">' + tempCell(iso2) + '</td>'; }).join('') + '</tr>';

  var budgetRow = '<tr><td data-nas="padding:4px 8px;font-size:12px;color:var(--tx-quiet)">Daily Budget</td>' +
    countries.map(function(iso2){ return '<td data-nas="padding:4px 8px;text-align:center;font-size:12px;color:var(--tx-good)">' + budgetCell(iso2) + '</td>'; }).join('') + '</tr>';

  panel.innerHTML = closeBtn + '<div data-nas="padding:6px 10px 4px;font-size:12px;color:var(--tx-goldq);letter-spacing:1.8px;text-transform:uppercase;border-bottom:1px solid rgba(201,168,76,0.12)">⚖ COUNTRY COMPARISON</div>' +
    '<div data-nas="overflow-x:auto"><table data-nas="width:100%;border-collapse:collapse"><thead><tr>' + heads + '</tr></thead><tbody>' +
    verdictRow + verdictInsightRow +
    dataRows + climateRow + budgetRow +
    '</tbody></table></div>' +
    '<div data-nas="padding:6px 10px 8px;font-size:12px;color:var(--tx-quiet);border-top:1px solid rgba(201,168,76,0.08);margin-top:4px">' + naEst() + '💡 ' + say('cmp.hint') + '</div>' +
    '<div data-nas="padding:4px 10px 8px;text-align:right"><button data-na-act="shareCompareUrl" data-nas="font-size:12px;background:rgba(201,168,76,0.10);border:1px solid rgba(201,168,76,0.25);border-radius:4px;color:var(--tx-gold);cursor:pointer;padding:3px 8px;font-family:var(--fm)">⎘ Copy Comparison URL</button></div>';
}


function openComparePanel() {
  var panel = document.getElementById('compare-panel');
  if (!panel) return;
  renderComparePanel();
  panel.style.display = 'flex';
  panel.classList.add('open');
  panel.setAttribute('aria-hidden', 'false');
}
function closeComparePanel() {
  var panel = document.getElementById('compare-panel');
  if (!panel) return;
  panel.classList.remove('open');
  panel.style.display = 'none';
  panel.setAttribute('aria-hidden', 'true');
}

// ─── Loading overlay helpers ──────────────────────────────────────────────────
function dismissOverlay() {
  clearTimeout(window._loTimer);   // cancel safety timer from index.html
  const lo = document.getElementById('loading-overlay');
  if (lo) { lo.classList.add('fade-out'); setTimeout(() => { if (lo.parentNode) lo.remove(); }, 520); }
}

// ─── POI Layer Init ───────────────────────────────────────────────────────────
// Registers map moveend handlers for live Overpass POI layers.
// Must be called after initMap() creates the Leaflet map instance.
function initPOILayers() {
  // Beach markers: re-query on pan when zoom ≥ 7; revert to static at zoom < 7.
  map.on('moveend', () => {
    clearTimeout(_beachDebounce);
    _beachDebounce = setTimeout(() => {
      if (!activeLayers.has('beaches')) return;
      if (map.getZoom() >= 7) _fetchAndRenderBeaches();
      else renderBeachMarkers();   // reverts to curated static icons
    }, 300);
  });

  // Generic POI layers: re-query on pan when active and zoom ≥ minZoom.
  // Camping is also re-queried when linked (trails or parks POI active).
  // Holidays use static data (COUNTRY_HOLIDAYS + COUNTRY_CENTERS), never Overpass.
  // Guarding holidays here prevents the national-park Overpass query from running
  // under the holidays key, which would corrupt the holidays bboxCache with park data.
  Object.keys(POI_LAYERS).forEach(key => {
    const def = POI_LAYERS[key];
    map.on('moveend', () => {
      clearTimeout(def.debounce);
      def.debounce = setTimeout(() => {
        const linked = key === 'camping' && (TRANSPORT_LAYERS.trails.active || POI_LAYERS.parks.active);
        if (!def.active && !linked) return;
        if (key === 'holidays') { _renderHolidayMarkers(); return; }   // static: no Overpass
        if (map.getZoom() >= def.minZoom) _fetchAndRenderPOI(key, linked);
        else _clearPOIMarkers(key);
      }, 300);
    });
  });

  // Rail stop dots: re-query on pan when rail layer is active at zoom ≥ 7.
  map.on('moveend', () => {
    clearTimeout(_railStopDebounce);
    _railStopDebounce = setTimeout(() => {
      if (!TRANSPORT_LAYERS.rail.active) return;
      if (map.getZoom() >= 7) _fetchAndRenderRailStops();
      else _clearRailStops();
    }, 300);
  });

  // Park border vectors: re-query on pan when natparks layer is active.
  map.on('moveend', () => {
    clearTimeout(_parkBorderDebounce);
    _parkBorderDebounce = setTimeout(() => {
      if (!TRANSPORT_LAYERS.natparks.active) return;
      if (map.getZoom() >= 5) _fetchAndRenderParkBorders();
      else _clearParkBorders();
    }, 350);
  });

  // Border crossings: re-query via Overpass on pan when zoom ≥ 7 and borders active.
  map.on('moveend', () => {
    if (!showBorders) return;
    if (map.getZoom() >= 7) _fetchAndRenderBorders();
  });

  // Road vectors: re-query on pan when roads layer is active.
  map.on('moveend', () => {
    if (TRANSPORT_LAYERS.roads.active) _fetchAndRenderRoads();
  });

  // NYC precinct crime sublayer: re-evaluate on pan.
  map.on('moveend', () => { _renderNYCCrime(); _renderLiveCrime(); });

  // Multi-layer glyph clusters are viewport-gated, so rebuild them on pan
  // (debounced). No-op unless 2+ rated layers are active at zoom ≥ 4.
  map.on('moveend', () => {
    clearTimeout(_glyphDebounce);
    _glyphDebounce = setTimeout(() => { renderLayerGlyphs(); }, 200);
  });

  // City dots are viewport-gated too: rebuild on pan so newly visible areas
  // get their markers. No-op below zoom 4 (renderCityMarkers early-returns).
  map.on('moveend', () => {
    clearTimeout(_cityDebounce);
    _cityDebounce = setTimeout(() => { renderCityMarkers(); }, 200);
  });

  // County (admin-2) layers used to load only on zoom CHANGES, so panning at
  // constant zoom ≥ 6 into a new country left its counties unloaded.
  // Re-evaluate on pan; the zoom guard keeps world-view panning free.
  // The restyle calls repaint any stale off-viewport paths (refresh() only
  // styles in-viewport features): the _naStyleKey memo makes them ~free.
  map.on('moveend', () => {
    clearTimeout(_admin2MoveDebounce);
    _admin2MoveDebounce = setTimeout(() => {
      if (map.getZoom() >= 5) renderAdmin1Styles();
      if (map.getZoom() >= 6) { onZoomAdmin2(); renderAdmin2Styles(); }
    }, 300);
  });
}
var _glyphDebounce = null;
var _cityDebounce = null;
var _admin2MoveDebounce = null;

// Idle prefetch: warm the HTTP cache for the two big lazy assets so the first
// zoom past province/county level feels instant instead of waiting on a
// multi-MB fetch. Runs only after the window load event AND once the country
// polygons have settled (built, or failed), and during an idle slot, so it
// never competes with boot work or with the 1.2 MB country download: on a slow
// link the old load-time start shared the connection with that download and
// delayed the visitor's own polygons by seconds. Failures are silently ignored
// (the real lazy-load paths fetch normally and remain the source of truth).
function _idlePrefetchHeavyAssets() {
  // About 3 MB of speculative download: skip it for people who asked to save data or are on a
  // slow cellular link, where it would compete with the tiles and data they actually need.
  var conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  if (conn && (conn.saveData || /^(slow-2g|2g|3g)$/.test(conn.effectiveType || ''))) { _naRegisterSW(); return; }
  var idle = window.requestIdleCallback || function (fn) { setTimeout(fn, 4000); };
  idle(function () {
    try {
      fetch('data/admin1.geojson', { priority: 'low' }).catch(function () {});
      fetch('data-admin2.js', { priority: 'low' }).catch(function () {});
    } catch (e) {}
    _naAdmin2Asked = true;
    // Start the worker only now, with these files already on the way (or cached), instead of at window
    // load when it competed with the country polygons.
    _naRegisterSW();
  });
}
// na-boot.js defines window._naSwRegister (and a 20 s backstop timer); it is absent without service workers.
function _naRegisterSW() {
  try { if (window._naSwRegister) window._naSwRegister(); } catch (_e) {}
  _naWarmLazyCache();
}
// The worker's install holds only the shell (sw.js CORE); the lazy tables are cached when a request for
// them passes through the worker. On a first visit they were fetched before the worker controlled the
// page, so once it does, ask for the ones the page already holds again. The worker revalidates them
// (an unchanged file is a 304 with no body) and stores the answer, so a first visit followed by going
// offline still has the cities, the dossier prose and the counties.
var _naAdmin2Asked = false;
function _naWarmLazyCache() {
  try {
    if (!('serviceWorker' in navigator) || !window.fetch || navigator.serviceWorker.controller) return;   // a controlled page already caches every request
    var warm = function () {
      var files = [];
      if (_naCitiesDone) files.push('data-cities.js');
      if (typeof COUNTRY_FACTS !== 'undefined') files.push('data-detail.js');
      if (_naAdmin2Asked) files.push('data-admin2.js');
      files.forEach(function (f) { fetch(f, { priority: 'low' }).catch(function () {}); });
    };
    navigator.serviceWorker.addEventListener('controllerchange', function () { setTimeout(warm, 3000); }, { once: true });
  } catch (_e) {}
}
// ─── Post-boot loading chain ────────────────────────────────────────────────
// Only index.html, style.css, leaflet.js, data.js and app.js are on the first-paint path. The rest
// loads afterwards, one step at a time so no step shares the connection with the 1.2 MB country
// download or the first tiles:
//   window load AND country polygons settled
//     -> data-cities.js  (the city table, 0.12 MB gz)
//     -> data-detail.js  (dossier prose, 0.23 MB gz)
//     -> the visit-count script, only when NA_ANALYTICS_SITE is set (see the top of this file)
//     -> the idle prefetch above (admin-1 and admin-2, 3 MB) and the service worker registration
// Code that needs a step sooner asks for it (_naEnsureCities, _naEnsureDetail) and the chain then
// simply finds that step done.
var _naQuiet = false;                       // load and polygons both settled
var _naChain = { cities: false, detail: false, analytics: false, tail: false };
var _naLoadSeen = false;
var _naCountriesSettledOnce = false;
function _naChainNext() {
  if (!_naQuiet) return;
  if (!_naChain.cities) { _naEnsureCities(); return; }
  if (!_naChain.detail) { _naEnsureDetail(); return; }
  // Optional visit counting: a no-op (no request) while NA_ANALYTICS_SITE is empty, and one small
  // script plus one beacon otherwise, so it does not wait behind the 3 MB prefetch below.
  if (!_naChain.analytics) { _naChain.analytics = true; _naAnalyticsInit(); }
  if (!_naChain.tail) { _naChain.tail = true; _idlePrefetchHeavyAssets(); }
}
function _naQuietCheck() {
  if (_naLoadSeen && _naCountriesSettledOnce && !_naQuiet) { _naQuiet = true; _naChainNext(); }
}
function _naCountriesSettled() {
  if (_naCountriesSettledOnce) return;
  _naCountriesSettledOnce = true;
  // Pins for countries without a COUNTRY_CENTERS entry need the polygons: redo a file read earlier.
  if (_naVisitors.json) { _naVisitorsApply(_naVisitors.json); if (_naVisitors.active) { _naVisitorsClear(); _naVisitorsRender(); updateLegend(); } }
  _naQuietCheck();
}
function _naOnLoad() { _naLoadSeen = true; _naQuietCheck(); }
if (document.readyState === 'complete') _naOnLoad();
else window.addEventListener('load', _naOnLoad, { once: true });

// ─── City table (data-cities.js) ────────────────────────────────────────────
// data.js defines `const CITIES = [];` and data-cities.js appends the 3,852 entries (1.2 MB, 0.12 MB
// gz) after boot: city dots only draw from zoom 4, so the table is not needed for the first paint.
// Readers: renderCityMarkers and the search box re-run when the table lands; the admin-1 and admin-2
// builds, which derive province and county climate from the cities once, wait for it (_naWhenCities).
var _naCitiesReq = false;
var _naCitiesDone = false;
var _naCitiesFails = 0;
var _naCitiesWaiters = [];
var _naSearchStale = false;   // search results were computed while the table was missing
function _naCitiesSettle() {
  _naChain.cities = true;
  var w = _naCitiesWaiters; _naCitiesWaiters = [];
  w.forEach(function (resolve) { resolve(); });
  _naChainNext();
}
function _naEnsureCities() {
  if (_naCitiesDone) { if (!_naChain.cities) _naCitiesSettle(); return; }
  if (_naCitiesReq) return;
  _naCitiesReq = true;
  var s = document.createElement('script');
  s.src = 'data-cities.js';
  s.onload = function () { _naCitiesDone = true; _naCitiesArrived(); _naCitiesSettle(); };
  // On failure allow one retry on a later demand (city dots ask on every pan, so not more);
  // anything waiting carries on with the empty table, as it did when the table was missing before.
  s.onerror = function () { _naCitiesFails++; _naCitiesReq = _naCitiesFails >= 2; _naCitiesSettle(); };
  document.head.appendChild(s);
}
// Resolves once the table has loaded (or failed for good): for code that derives data from it once.
function _naWhenCities() {
  if (_naCitiesDone || _naCitiesFails >= 2) return Promise.resolve();
  return new Promise(function (resolve) { _naCitiesWaiters.push(resolve); _naEnsureCities(); });
}
function _naCitiesArrived() {
  try { if (typeof map !== 'undefined' && map) renderCityMarkers(); } catch (_e) {}
  if (_naSearchStale) {
    _naSearchStale = false;
    var si = document.getElementById('na-search-input');
    if (si && si.value.trim().length >= 2) { try { si.dispatchEvent(new Event('input')); } catch (_e) {} }
  }
}

// ─── Dossier prose tables (data-detail.js) ──────────────────────────────────
// COUNTRY_FACTS, COUNTRY_INTEL, COUNTRY_EXTRA, PHRASES_BY_LANG, VACCINE_DATA, HEALTH_FACTS and
// TIPPING_DETAIL_DATA (0.9 MB, 0.23 MB gz) only feed the country dossier, so they are not a
// <script> tag in index.html: as one, the download shared the connection with data.js and app.js
// and delayed the first map paint. They load once the page is quiet (see the chain above), or at
// once when a dossier is built sooner (search, a glyph or a map click). Every reader typeof-guards
// the tables, so an early dossier simply renders without the prose; _naDetailArrived then rebuilds
// it in place. The file is pure literals with no data.js helper calls, so injection order is free.
var _naDetailReq = false;
var _naDossierWantsDetail = false;   // a dossier was built while the tables were missing
function _naDetailSettled() {
  _naChain.detail = true;
  _naChainNext();
}
function _naEnsureDetail() {
  if (typeof COUNTRY_FACTS !== 'undefined') { if (!_naChain.detail) _naDetailSettled(); return; }
  if (_naDetailReq) return;
  _naDetailReq = true;
  var s = document.createElement('script');
  s.src = 'data-detail.js';
  s.onload = _naDetailArrived;
  // On failure allow a retry the next time a dossier is built; the prefetch must not wait forever.
  s.onerror = function () { _naDetailReq = false; _naDetailSettled(); };
  document.head.appendChild(s);
}
function _naDetailArrived() {
  _naDetailSettled();
  if (!_naDossierWantsDetail) return;
  _naDossierWantsDetail = false;
  var key = _activeTooltipKey;
  if (!tooltipVisible || !key || key.indexOf('country:') !== 0) return;
  var iso2 = key.slice('country:'.length);
  try { _rerenderActiveDossier(); } catch (_e) {}
  // The rebuild leaves the intel container empty: fill it as the opening code paths do.
  var ic = document.getElementById('intel-' + iso2);
  if (ic) { try { _renderCountryIntel(iso2, (countryNames && countryNames[iso2]) || iso2, ic); } catch (_e) {} }
}

// ─── NYC NYPD Precinct Crime Sublayer ────────────────────────────────────────
// Renders color-coded precinct markers when Safety layer is active, zoom >= 10,
// and map center is within NYC bounds. Uses static 2023 NYPD crime index data.
var _nycCrimeMarkers = [];
var _nycCrimeActive = false;

function _renderNYCCrime() {
  if (typeof NYPD_PRECINCTS === 'undefined') return;
  var z = map.getZoom();
  var c = map.getCenter();
  var inNYC = c.lat > 40.4 && c.lat < 41.0 && c.lng > -74.3 && c.lng < -73.7;
  var safetyActive = activeLayers.has('safety');
  if (!safetyActive || !inNYC || z < 10) { _clearNYCCrime(); return; }
  if (_nycCrimeActive) return;
  _nycCrimeActive = true;
  _clearNYCCrime();
  (typeof NYPD_PRECINCTS !== 'undefined' ? NYPD_PRECINCTS : []).forEach(function(pr) {
    var col = RC[Math.min(3, Math.max(0, pr.ci))];
    var m = L.circleMarker([pr.lat, pr.lng], {
      radius: 10, color: '#fff', weight: 1, fillColor: col, fillOpacity: 0.75,
      pane: 'markersPane'
    });
    m.bindTooltip('<b>Precinct ' + pr.p + '</b>: ' + _esc(pr.b) + '<br><span data-nas="color:' + col + '">' +
      ['Low Crime','Moderate Crime','High Crime','Very High Crime'][pr.ci] + '</span><br><small>NYPD crime index · static 2023 data</small>',
      {className: 'tt-sm'});
    m.addTo(map);
    _nycCrimeMarkers.push(m);
  });
}

function _clearNYCCrime() {
  _nycCrimeMarkers.forEach(function(m){map.removeLayer(m);});
  _nycCrimeMarkers = [];
  _nycCrimeActive = false;
}

// ─── Live crime-incident overlay (FREE, key-less open-data APIs) ─────────────
// When the Safety layer is active and the map is zoomed in (z>=12) over a covered
// city/region, fetch recent incident points from that area's free, key-less open
// data API and plot them. Complements the curated NYC precinct overlay. Every
// source is key-less: no API token is committed. Degrades gracefully: a status
// chip while loading, a toast on error; never a silent blank state (per the
// static-site runtime-dependency rule).
//   type 'soda'        = Socrata SODA, flat numeric lat/lng columns
//   type 'soda-point'  = Socrata SODA, coords nested in a Point column (within_box)
//   type 'ckan'        = CKAN datastore_search (Boston)
//   type 'police'      = data.police.uk (covers all of England/Wales/N. Ireland)
var CRIME_SOURCES = [
  { id:'chicago',     region:'Chicago',              type:'soda',       host:'https://data.cityofchicago.org',   ds:'ijzp-q8t2', f:{lat:'latitude',lng:'longitude',date:'date',cat:'primary_type'},               bbox:[41.62,-87.95,42.05,-87.52] },
  { id:'la',          region:'Los Angeles',          type:'soda',       host:'https://data.lacity.org',          ds:'2nrs-mtv8', f:{lat:'lat',lng:'lon',date:'date_occ',cat:'crm_cd_desc'},                       bbox:[33.70,-118.67,34.34,-118.15] },
  { id:'seattle',     region:'Seattle',              type:'soda',       host:'https://data.seattle.gov',         ds:'tazs-3rd5', f:{lat:'latitude',lng:'longitude',date:'offense_start_datetime',cat:'offense'},  bbox:[47.49,-122.44,47.74,-122.22] },
  { id:'sf',          region:'San Francisco',        type:'soda',       host:'https://data.sfgov.org',           ds:'wg3w-h783', f:{lat:'latitude',lng:'longitude',date:'incident_datetime',cat:'incident_category'}, bbox:[37.70,-122.52,37.84,-122.35] },
  { id:'cincinnati',  region:'Cincinnati',           type:'soda',       host:'https://data.cincinnati-oh.gov',   ds:'k59e-2pvf', f:{lat:'latitude_x',lng:'longitude_x',date:'date_reported',cat:'offense'},        bbox:[39.05,-84.71,39.22,-84.36] },
  { id:'montgomery',  region:'Montgomery County, MD',type:'soda',       host:'https://data.montgomerycountymd.gov',ds:'icn6-v9z3',f:{lat:'latitude',lng:'longitude',date:'date',cat:'crimename2'},               bbox:[38.93,-77.53,39.35,-76.89] },
  { id:'buffalo',     region:'Buffalo',              type:'soda',       host:'https://data.buffalony.gov',       ds:'d6g9-xbgu', f:{lat:'latitude',lng:'longitude',date:'incident_datetime',cat:'incident_type_primary'}, bbox:[42.82,-78.92,42.97,-78.79] },
  { id:'nola',        region:'New Orleans',          type:'soda',       host:'https://data.nola.gov',            ds:'5fn8-vtui', f:{lat:'latitude',lng:'longitude',date:'timedispatch',cat:'typetext'},           bbox:[29.86,-90.14,30.07,-89.94] },
  { id:'gainesville', region:'Gainesville, FL',      type:'soda',       host:'https://data.cityofgainesville.org',ds:'gvua-xt9q',f:{lat:'latitude',lng:'longitude',date:'offense_date',cat:'narrative'},        bbox:[29.58,-82.45,29.72,-82.25] },
  { id:'dallas',      region:'Dallas',               type:'soda-point', host:'https://www.dallasopendata.com',   ds:'qv6i-rri7', pt:'geocoded_column', f:{date:'date1',cat:'nibrs_crime'},                       bbox:[32.62,-96.99,33.02,-96.55] },
  { id:'kcmo',        region:'Kansas City, MO',      type:'soda-point', host:'https://data.kcmo.org',            ds:'f7wj-ckmw', pt:'location', f:{date:'report_date',cat:'offense'},                            bbox:[38.85,-94.78,39.35,-94.40] },
  { id:'boston',      region:'Boston',               type:'ckan',       host:'https://data.boston.gov',          rid:'b973d8cb-eeb2-4e7e-99da-c92938efc9c0', f:{lat:'Lat',lng:'Long',date:'OCCURRED_ON_DATE',cat:'OFFENSE_DESCRIPTION'}, bbox:[42.23,-71.19,42.40,-70.99] },
  // ArcGIS FeatureServer GeoJSON (key-less); coords from a lat/lng attribute or, where null, geometry.coordinates. Dates are epoch-ms.
  { id:'baltimore', region:'Baltimore, MD', type:'arcgis', endpoint:'https://services1.arcgis.com/UWYHeuuJISiGmgXx/arcgis/rest/services/NIBRS_GroupA_Crime_Data/FeatureServer/0/query?where=1=1&outFields=*&f=geojson&resultRecordCount=600', f:{lat:'Latitude',lng:'Longitude',date:'CrimeDateTime',cat:'Description'}, bbox:[39.197,-76.711,39.372,-76.529] },
  { id:'denver',    region:'Denver, CO',    type:'arcgis', endpoint:'https://services1.arcgis.com/zdB7qR0BtYrg0Xpl/arcgis/rest/services/ODC_CRIME_OFFENSES_P/FeatureServer/324/query?where=1=1&outFields=*&f=geojson&resultRecordCount=600', f:{lat:'GEO_LAT',lng:'GEO_LON',date:'FIRST_OCCURRENCE_DATE',cat:'OFFENSE_CATEGORY_ID'}, bbox:[39.614,-105.110,39.914,-104.600] },
  { id:'detroit',   region:'Detroit, MI',   type:'arcgis', endpoint:'https://services2.arcgis.com/qvkbeam7Wirps6zC/arcgis/rest/services/RMS_Crime_Incidents/FeatureServer/0/query?where=1=1&outFields=*&f=geojson&resultRecordCount=600', f:{lat:'latitude',lng:'longitude',date:'incident_occurred_at',cat:'offense_category'}, bbox:[42.255,-83.288,42.450,-82.910] },
  { id:'nashville', region:'Nashville, TN', type:'arcgis', endpoint:'https://services2.arcgis.com/HdTo6HJqh92wn4D8/arcgis/rest/services/Metro_Nashville_Police_Department_Incidents_view/FeatureServer/0/query?where=1=1&outFields=*&f=geojson&resultRecordCount=600', f:{lat:'Latitude',lng:'Longitude',date:'Incident_Occurred',cat:'Offense_Description'}, bbox:[35.97,-87.05,36.41,-86.51] },
  { id:'hartford',  region:'Hartford, CT',  type:'arcgis', endpoint:'https://utility.arcgis.com/usrsvcs/servers/4bc28c820ebd45df8a62feae6dc8822d/rest/services/OpenData_PublicSafety/FeatureServer/21/query?where=1=1&outFields=*&f=geojson&resultRecordCount=600', f:{lat:null,lng:null,date:'Date',cat:'OffenseDesc'}, bbox:[41.726,-72.717,41.808,-72.643] },
  { id:'tempe',     region:'Tempe, AZ',     type:'arcgis', endpoint:'https://services.arcgis.com/lQySeXwbBg53XWDi/ArcGIS/rest/services/Calls_For_Service/FeatureServer/0/query?where=1=1&outFields=*&f=geojson&resultRecordCount=600', f:{lat:'Latitude',lng:'Longitude',date:'OccurrenceDatetime',cat:'CallCategory'}, bbox:[33.32,-111.975,33.456,-111.875] },
  { id:'austin',    region:'Austin, TX',    type:'arcgis', endpoint:'https://maps.austintexas.gov/arcgis/rest/services/CrimeViewer_new/APD_Reported_Crimes_new/FeatureServer/9/query?where=1=1&outFields=*&f=geojson&resultRecordCount=600', f:{lat:null,lng:null,date:'OCCURRENCE_DATE',cat:'CRIME_DESCRIPTION'}, bbox:[30.10,-97.94,30.52,-97.56] },
  { id:'raleigh',   region:'Raleigh, NC',   type:'arcgis', endpoint:'https://services.arcgis.com/v400IkDOw1ad7Yad/arcgis/rest/services/Police_Incidents/FeatureServer/0/query?where=1=1&outFields=*&f=geojson&resultRecordCount=600', f:{lat:'latitude',lng:'longitude',date:'reported_date',cat:'crime_category'}, bbox:[35.69,-78.78,35.93,-78.50] },
  { id:'philly',    region:'Philadelphia, PA', type:'carto', bbox:[39.867,-75.280,40.138,-74.956] },
  { id:'uk',          region:'United Kingdom',       type:'police',                                                                                                                                            bbox:[49.8,-8.7,60.9,1.9] },
];

var _liveCrimeMarkers = [], _liveCrimeSig = null, _liveCrimeToken = 0, _liveCrimeTimer = null, _ukLatestMonth = null;

function _crimeSourceForCenter(lat, lng) {
  for (var i = 0; i < CRIME_SOURCES.length; i++) {
    var b = CRIME_SOURCES[i].bbox;
    if (lat >= b[0] && lat <= b[2] && lng >= b[1] && lng <= b[3]) return CRIME_SOURCES[i];
  }
  return null;
}

function _clearLiveCrime() {
  for (var i = 0; i < _liveCrimeMarkers.length; i++) map.removeLayer(_liveCrimeMarkers[i]);
  _liveCrimeMarkers = [];
  _liveCrimeSig = null;
}

function _crimeStatus(msg) {
  var el = document.getElementById('na-crime-status');
  if (!el) {
    if (!msg) return;
    el = document.createElement('div');
    el.id = 'na-crime-status';
    (document.getElementById('na-main') || document.body).appendChild(el);
  }
  if (msg) { el.textContent = msg; el.style.display = 'block'; }
  else { el.style.display = 'none'; }
}

function _crimeSeverityColor(cat) {
  var s = (cat || '').toLowerCase();
  if (/(assault|robber|homicide|murder|weapon|violen|shoot|gun|rape|sex|kidnap|battery|arson)/.test(s)) return '#C62828';
  if (/(burglar|theft|larcen|stolen|vehicle|motor|break|damage|vandal|property|burglary)/.test(s)) return '#EF6C00';
  if (/(drug|narcot|fraud|forg|dui|alcohol|disorder|anti-social|trespass|public)/.test(s)) return '#FDD835';
  return '#9aa7b4';
}

// Evaluated on layer/zoom/pan changes; debounced before the actual network call.
function _renderLiveCrime() {
  if (!map) return;
  if (!activeLayers.has('safety') || map.getZoom() < 12) { _clearLiveCrime(); _crimeStatus(null); return; }
  var c = map.getCenter();
  var src = _crimeSourceForCenter(c.lat, c.lng);
  if (!src) { _clearLiveCrime(); _crimeStatus(null); return; }
  clearTimeout(_liveCrimeTimer);
  _liveCrimeTimer = setTimeout(function () { _fetchLiveCrime(src); }, 350);
}

function _fetchLiveCrime(src) {
  if (!map) return;
  var b = map.getBounds(), c = map.getCenter();
  var minLat = b.getSouth(), maxLat = b.getNorth(), minLng = b.getWest(), maxLng = b.getEast();
  var sig = src.id + ':' + [minLat, minLng, maxLat, maxLng].map(function (n) { return n.toFixed(2); }).join(',');
  if (sig === _liveCrimeSig) return;            // already rendered for this view
  var token = ++_liveCrimeToken;
  _crimeStatus('Loading ' + src.region + ' crime data…');
  _crimeFetch(src, minLat, minLng, maxLat, maxLng, c.lat, c.lng).then(function (rows) {
    if (token !== _liveCrimeToken) return;       // a newer request superseded this one
    _clearLiveCrime();
    _liveCrimeSig = sig;
    var capped = rows.slice(0, 600);
    capped.forEach(function (p) {
      var m = L.circleMarker([p.lat, p.lng], {
        radius: 4, color: 'rgba(14,11,6,0.7)', weight: 0.6,
        fillColor: _crimeSeverityColor(p.cat), fillOpacity: 0.82, pane: 'markersPane'
      });
      m.bindTooltip('<b>' + _esc(p.cat || 'Incident') + '</b><br><small>' + _esc(p.date || '') + ' · ' + _esc(src.region) + '</small>', { className: 'tt-sm' });
      m.addTo(map);
      _liveCrimeMarkers.push(m);
    });
    _crimeStatus(capped.length
      ? (capped.length + (rows.length > capped.length ? '+' : '') + ' recent incidents · ' + src.region)
      : ('No mapped incidents in view · ' + src.region));
    setTimeout(function () { if (token === _liveCrimeToken) _crimeStatus(null); }, 2800);
  }).catch(function () {
    if (token !== _liveCrimeToken) return;
    _crimeStatus(null);
    if (typeof na_toast === 'function') na_toast(src.region + ' crime data is unavailable right now.', 3500);
  });
}

function _inBounds(p, minLat, minLng, maxLat, maxLng) {
  return !isNaN(p.lat) && !isNaN(p.lng) && p.lat >= minLat && p.lat <= maxLat && p.lng >= minLng && p.lng <= maxLng;
}

function _crimeFetch(src, minLat, minLng, maxLat, maxLng, cLat, cLng) {
  var jsonOk = function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); };

  if (src.type === 'police') {
    var monthP = _ukLatestMonth
      ? Promise.resolve(_ukLatestMonth)
      : fetch('https://data.police.uk/api/crimes-street-dates').then(function (r) { return r.json(); })
          .then(function (d) { _ukLatestMonth = (d && d[0] && d[0].date) || '2026-01'; return _ukLatestMonth; })
          .catch(function () { return '2026-01'; });
    return monthP.then(function (mo) {
      return fetch('https://data.police.uk/api/crimes-street/all-crime?lat=' + cLat + '&lng=' + cLng + '&date=' + mo).then(jsonOk).then(function (j) {
        return (j || []).filter(function (x) { return x.location; }).map(function (x) {
          return { lat: parseFloat(x.location.latitude), lng: parseFloat(x.location.longitude), cat: (x.category || '').replace(/-/g, ' '), date: x.month };
        }).filter(function (p) { return _inBounds(p, minLat, minLng, maxLat, maxLng); });
      });
    });
  }

  if (src.type === 'ckan') {
    var u = src.host + '/api/3/action/datastore_search?resource_id=' + src.rid + '&limit=2000&sort=' + encodeURIComponent(src.f.date + ' desc');
    return fetch(u).then(jsonOk).then(function (d) {
      var recs = (d && d.result && d.result.records) || [];
      return recs.map(function (x) {
        return { lat: parseFloat(x[src.f.lat]), lng: parseFloat(x[src.f.lng]), cat: x[src.f.cat], date: (x[src.f.date] || '').slice(0, 10) };
      }).filter(function (p) { return _inBounds(p, minLat, minLng, maxLat, maxLng); });
    });
  }

  if (src.type === 'soda-point') {
    var w = 'within_box(' + src.pt + ',' + maxLat + ',' + minLng + ',' + minLat + ',' + maxLng + ')';
    var u2 = src.host + '/resource/' + src.ds + '.json?$where=' + encodeURIComponent(w) + '&$order=' + encodeURIComponent(src.f.date + ' DESC') + '&$limit=600';
    return fetch(u2).then(jsonOk).then(function (j) {
      return (j || []).map(function (x) {
        var pt = x[src.pt], co = pt && pt.coordinates;
        var lat = co ? parseFloat(co[1]) : (pt && pt.latitude ? parseFloat(pt.latitude) : NaN);
        var lng = co ? parseFloat(co[0]) : (pt && pt.longitude ? parseFloat(pt.longitude) : NaN);
        return { lat: lat, lng: lng, cat: x[src.f.cat], date: (x[src.f.date] || '').slice(0, 10) };
      }).filter(function (p) { return _inBounds(p, minLat, minLng, maxLat, maxLng); });
    });
  }

  if (src.type === 'arcgis') {
    // Bound the query to the current view and request newest-first GeoJSON.
    var env = minLng + ',' + minLat + ',' + maxLng + ',' + maxLat;
    var ua = src.endpoint + '&geometry=' + encodeURIComponent(env) +
      '&geometryType=esriGeometryEnvelope&inSR=4326&spatialRel=esriSpatialRelIntersects';
    if (src.f.date) ua += '&orderByFields=' + encodeURIComponent(src.f.date + ' DESC');
    return fetch(ua).then(jsonOk).then(function (g) {
      return ((g && g.features) || []).map(function (ft) {
        var co = ft.geometry && ft.geometry.coordinates, p = ft.properties || {};
        var lat = (src.f.lat && p[src.f.lat] != null) ? parseFloat(p[src.f.lat]) : (co ? parseFloat(co[1]) : NaN);
        var lng = (src.f.lng && p[src.f.lng] != null) ? parseFloat(p[src.f.lng]) : (co ? parseFloat(co[0]) : NaN);
        var d = p[src.f.date];
        var ds = (typeof d === 'number') ? new Date(d).toISOString().slice(0, 10) : (d ? String(d).slice(0, 10) : '');
        return { lat: lat, lng: lng, cat: p[src.f.cat], date: ds };
      }).filter(function (pt) { return _inBounds(pt, minLat, minLng, maxLat, maxLng); });
    });
  }

  if (src.type === 'carto') {
    // Philadelphia: key-less CARTO SQL API; bound server-side to the view + 120 days.
    var q = "SELECT text_general_code, dispatch_date_time, the_geom FROM incidents_part1_part2 " +
      "WHERE dispatch_date_time > current_date - interval '120 days' AND ST_Intersects(the_geom, " +
      "ST_MakeEnvelope(" + minLng + "," + minLat + "," + maxLng + "," + maxLat + ",4326)) " +
      "ORDER BY dispatch_date_time DESC LIMIT 600";
    var uc = 'https://phl.carto.com/api/v2/sql?format=geojson&q=' + encodeURIComponent(q);
    return fetch(uc).then(jsonOk).then(function (g) {
      return ((g && g.features) || []).map(function (ft) {
        var co = ft.geometry && ft.geometry.coordinates, p = ft.properties || {};
        return { lat: co ? parseFloat(co[1]) : NaN, lng: co ? parseFloat(co[0]) : NaN, cat: p.text_general_code, date: (p.dispatch_date_time || '').slice(0, 10) };
      }).filter(function (pt) { return _inBounds(pt, minLat, minLng, maxLat, maxLng); });
    });
  }

  // default: flat Socrata SODA
  var fl = src.f;
  var where = fl.lat + ' between ' + minLat + ' and ' + maxLat + ' AND ' + fl.lng + ' between ' + minLng + ' and ' + maxLng;
  var u3 = src.host + '/resource/' + src.ds + '.json?$select=' + encodeURIComponent(fl.lat + ',' + fl.lng + ',' + fl.cat + ',' + fl.date) +
    '&$where=' + encodeURIComponent(where) + '&$order=' + encodeURIComponent(fl.date + ' DESC') + '&$limit=600';
  return fetch(u3).then(jsonOk).then(function (j) {
    return (j || []).map(function (x) {
      return { lat: parseFloat(x[fl.lat]), lng: parseFloat(x[fl.lng]), cat: x[fl.cat], date: (x[fl.date] || '').slice(0, 10) };
    }).filter(function (p) { return _inBounds(p, minLat, minLng, maxLat, maxLng); });
  });
}

// ─── Topbar hamburger toggle ──────────────────────────────────────────────────
// On narrow screens (< 540 px) the hamburger button collapses or expands the
// month selector, search box, and layer buttons so the map fills the screen.
function initTopbarToggle() {
  const btn    = document.getElementById('topbar-hamburger');
  const topbar = document.getElementById('topbar');
  if (!btn || !topbar) return;

  // On narrow screens start collapsed (CSS sets months/row2 to display:none).
  // On wider screens the button is invisible and state doesn't matter.
  let expanded = false;

  btn.addEventListener('click', () => {
    expanded = !expanded;
    topbar.classList.toggle('tb-expanded', expanded);
    btn.setAttribute('aria-expanded', String(expanded));
    btn.innerHTML = expanded ? '&#x2715;' : '&#9776;';
    // Leaflet needs a size hint after topbar height changes.
    if (map) setTimeout(() => map.invalidateSize(), 50);
  });

  // Collapse on map click so the keyboard / tap user isn't blocked by the topbar.
  document.addEventListener('click', e => {
    if (!expanded) return;
    if (topbar.contains(e.target)) return;
    expanded = false;
    topbar.classList.remove('tb-expanded');
    btn.innerHTML = '&#9776;';
    if (map) setTimeout(() => map.invalidateSize(), 50);
  });
}

// ─── Boot diagnostic overlay ──────────────────────────────────────────────────
// Shows a visible error panel in the centre of the screen whenever the boot
// crashes.  Dismisses itself after 12 s so it never permanently blocks the UI.
function showBootError(msg) {
  dismissOverlay();
  const d = document.createElement('div');
  d.id = 'boot-error';
  d.style.cssText = [
    'position:fixed','top:50%','left:50%','transform:translate(-50%,-50%)',
    'z-index:9990','background:#1a0505','border:2px solid #c62828',
    'border-radius:10px','padding:24px 28px','max-width:420px','width:90vw',
    "font-family:'IBM Plex Mono',monospace",'color:var(--tx-sand)','text-align:center',
    'box-shadow:0 16px 48px rgba(0,0,0,.9)',
  ].join(';');
  d.innerHTML = `
    <div data-nas="font-size:13px;font-weight:700;color:var(--tx-bad);margin-bottom:10px">⚠ Startup Error</div>
    <div data-nas="font-size:12px;line-height:1.6;color:var(--tx-bad);word-break:break-word">${_esc(msg)}</div>
    <div data-nas="font-size:12px;color:var(--tx-soft);margin-top:12px">Press <strong>Ctrl+Shift+R</strong> (Win/Linux) or <strong>Cmd+Shift+R</strong> (Mac) for a hard refresh</div>`;
  document.body.appendChild(d);
  setTimeout(() => { if (d.parentNode) d.remove(); }, 12000);
}

