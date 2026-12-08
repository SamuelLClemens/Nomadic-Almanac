// Boot helpers that used to be inline in index.html. They live in a same-origin file so the page's
// Content-Security-Policy can refuse inline scripts (see docs/csp.md). Loaded with `defer`, first in
// document order, so it runs after parsing and before leaflet.js, data.js and app.js.
(function () {
  'use strict';

  // 1. Non-blocking Google Fonts. The stylesheet link in index.html starts as media="print", which
  //    does not block first paint; once it has arrived it is switched to "all". This replaces the old
  //    inline onload="this.media='all'". If it loaded before this script ran, link.sheet is already
  //    set and the switch happens at once; otherwise the load event does it. If Google Fonts is slow
  //    or blocked the page simply keeps its fallback fonts (display=swap), as before.
  var fonts = document.getElementById('na-fonts-css');
  if (fonts) {
    var showFonts = function () { fonts.media = 'all'; };
    if (fonts.sheet) showFonts();
    else fonts.addEventListener('load', showFonts, { once: true });
  }

  // 2. Service worker registration. The worker's install precaches about 15 MB (country polygons,
  //    county tables, scripts). Started at window load on a first visit it competed with the page's own
  //    country-polygon download on a slow link, so app.js calls _naSwRegister once the page is quiet
  //    (polygons built, data-detail.js loaded). The timer is only a backstop in case that never
  //    happens (a boot error, say).
  if ('serviceWorker' in navigator) {
    window._naSwRegister = function () {
      if (window._naSwDone) return;
      window._naSwDone = true;
      navigator.serviceWorker.register('./sw.js')
        .catch(function (e) { console.warn('SW registration failed:', e); });
    };
    window.addEventListener('load', function () { setTimeout(window._naSwRegister, 20000); });
  }

  // 3. Style bridge. The page policy (docs/csp.md) has no 'unsafe-inline' in style-src, so the browser
  //    ignores a style="..." attribute that arrives in markup. Generated markup therefore writes
  //    data-nas="..." instead, and this bridge copies the value into the element through the CSSOM
  //    (el.style.cssText), which the policy allows. It wraps the HTML setters (innerHTML, outerHTML,
  //    insertAdjacentHTML), so it runs in the same call, before any layout read and before paint.
  //    Leaflet writes its popups, tooltips and marker icons through innerHTML, so they are covered too.
  var NAS = 'data-nas', NAS_SEL = '[data-nas]';
  function nasOne(el) {
    var v = el.getAttribute(NAS);
    if (v !== null && el._nasDone !== v) { el._nasDone = v; el.style.cssText = v; }
  }
  function nasApply(root) {
    if (!root || !root.querySelectorAll) return;
    if (root.nodeType === 1) nasOne(root);
    var list = root.querySelectorAll(NAS_SEL);
    for (var i = 0; i < list.length; i++) nasOne(list[i]);
  }
  window.naApplyStyles = nasApply;
  (function () {
    var d = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML');
    if (d && d.set) {
      Object.defineProperty(Element.prototype, 'innerHTML', {
        configurable: true, enumerable: d.enumerable, get: d.get,
        set: function (v) { d.set.call(this, v); if (String(v).indexOf(NAS) > -1) nasApply(this); }
      });
    }
    var o = Object.getOwnPropertyDescriptor(Element.prototype, 'outerHTML');
    if (o && o.set) {
      Object.defineProperty(Element.prototype, 'outerHTML', {
        configurable: true, enumerable: o.enumerable, get: o.get,
        set: function (v) {
          var parent = this.parentNode;
          o.set.call(this, v);
          if (parent && String(v).indexOf(NAS) > -1) nasApply(parent);
        }
      });
    }
    var ins = Element.prototype.insertAdjacentHTML;
    Element.prototype.insertAdjacentHTML = function (pos, html) {
      ins.call(this, pos, html);
      if (String(html).indexOf(NAS) > -1) nasApply(/^(beforebegin|afterend)$/i.test(pos) ? (this.parentNode || this) : this);
    };
  })();
})();
