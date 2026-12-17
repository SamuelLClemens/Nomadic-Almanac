"""Slow-link label test in real Chrome: no visitor may see a code name such as "layer.weather". ASCII-only source.

usage: python3 -I scripts/smoke/slow_labels.py [WIDTH ...]     (default: 375 1440)
Serves the repository itself on 127.0.0.1 and holds back app-10-i18n.js (the label texts) by 3 seconds, as a
slow link does. Reads every label from the first paint until after the texts arrive. The visit-count hosts are
blocked, so a run never counts a visit. Exit code 1 when a check fails.
A second pass answers 404 for that file: the page must then keep its English text, never a code name.
"""
import functools
import http.server
import sys
import threading
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from cdp import start_chrome, stop_chrome  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
TEXTS = "/app-10-i18n.js"
DELAY = 3.0
mode = {"missing": False}


class Handler(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path.split("?")[0] == TEXTS:
            if mode["missing"]:
                self.send_error(404)
                return
            time.sleep(DELAY)
        super().do_GET()

    def log_message(self, *args):
        pass


# A label is raw when the text or attribute equals the key that asked for it. Each sighting is recorded once.
WATCH = r"""
window.__raw = {}; window.__samples = 0;
setInterval(() => {
  __samples++;
  const look = (attr, read) => document.querySelectorAll('[' + attr + ']').forEach(e => {
    const k = e.getAttribute(attr), v = (read(e) || '').trim();
    if (k && v === k) { const r = e.getBoundingClientRect(); __raw[k] = __raw[k] || (r.width > 0 && r.height > 0); }
  });
  look('data-i18n', e => e.textContent);
  look('data-i18n-title', e => e.getAttribute('title'));
  look('data-i18n-aria', e => e.getAttribute('aria-label'));
  look('data-i18n-ph', e => e.getAttribute('placeholder'));
}, 50);
"""

STATE = """(() => ({ raw: Object.keys(__raw), seen: Object.values(__raw).filter(Boolean).length, samples: __samples,
  labels: document.querySelectorAll('[data-i18n^="layer."]').length,
  empty: [...document.querySelectorAll('[data-i18n]')].filter(e => !e.textContent.trim()).length }))()"""


def run(width, missing):
    mode["missing"] = missing
    chrome, profile, own, cdp = start_chrome(
        extra=["--host-resolver-rules=MAP *.goatcounter.com ~NOTFOUND , MAP gc.zgo.at ~NOTFOUND"])
    try:
        for domain in ("Page", "Runtime"):
            cdp.call(domain + ".enable")
        cdp.call("Emulation.setDeviceMetricsOverride", width=width, height=812 if width < 768 else 900,
                 deviceScaleFactor=1, mobile=width < 768)
        cdp.call("Page.addScriptToEvaluateOnNewDocument", source=WATCH)
        cdp.call("Page.navigate", url=f"http://127.0.0.1:{server.server_address[1]}/")
        end = time.time() + 90
        while time.time() < end and cdp.value("document.readyState") != "complete":
            time.sleep(0.2)
        # The menu is built shortly after the last script has run: wait for it, then watch a little longer.
        while time.time() < end and not cdp.value("document.querySelectorAll('[data-i18n^=\"layer.\"]').length"):
            time.sleep(0.2)
        cdp.sleep(2000)
        s = cdp.value(STATE)
    finally:
        stop_chrome(chrome, profile, own)
    ok = not s["raw"] and s["labels"] > 20 and not s["empty"] and s["samples"] > 10
    name = f"{width} px, label texts " + ("missing (404)" if missing else f"{DELAY:.0f} s late")
    print(("PASS " if ok else "FAIL ") + name + f" | {len(s['raw'])} raw keys, {s['seen']} of them visible, "
          f"{s['labels']} layer labels, {s['empty']} empty, {s['samples']} samples {s['raw'][:5]}", flush=True)
    return ok


server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Handler, directory=str(ROOT)))
server.handle_error = lambda *args: None  # Chrome closes open downloads on exit: not a fault
threading.Thread(target=server.serve_forever, daemon=True).start()
widths = [int(a) for a in sys.argv[1:]] or [375, 1440]
results = [run(w, m) for w in widths for m in (False, True)]
server.shutdown()
sys.exit(0 if all(results) else 1)
