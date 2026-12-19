#!/usr/bin/env python3
"""Every data file the app fetches has a stated offline behaviour: python3 -I scripts/test_data_offline.py

A file under data/ that the app fetches must be one of:
  - in CORE in sw.js (stored when the worker installs, so it works offline from the first visit);
  - listed below as RUNTIME (stored by the worker's network-first handler the first time it is fetched,
    so it works offline only after one online use);
  - listed below as ONLINE_ONLY (never relied on offline; the feature must cope with a failed fetch).
The test fails when a fetched file is in none of the three, when a CORE entry does not exist, and when a
table below names a file the app no longer fetches (a stale entry). Standard library only. No network.
"""
import os
import re
import sys
import unittest

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from app_source import read_app  # noqa: E402

# Fetched on demand, stored by sw.js networkFirst after the first successful fetch.
RUNTIME = {
    "data/admin1.geojson": "warmed once the worker controls the page (app-08-ui.js)",
    "data/admin2/": "one file per country, stored when that country is opened",
    "data/connectivity.json": "country panel section",
    "data/safety.json": "country panel section",
    "data/history.json": "country panel section",
    "data/terrain.json": "terrain layer",
    "data/facts.json": "country panel facts",
}
# Always asked of the network ({cache: 'no-cache'}); a missing copy only hides the visitors layer.
ONLINE_ONLY = {
    "data/visitors.json": "visit counts layer, refreshed weekly",
}


def read(name):
    with open(os.path.join(REPO, name), encoding="utf-8") as fh:
        return fh.read()


def core_entries():
    m = re.search(r"const CORE = \[(.*?)\n\];", read("sw.js"), re.S)
    assert m, "CORE array not found in sw.js"
    return re.findall(r"'\./([^']+)'", m.group(1))


def fetched_data_paths():
    """Literal paths and the stem of template paths passed to fetch() under data/."""
    out = set()
    for m in re.finditer(r"fetch\(\s*([`'\"])(data/[^`'\"]+)\1", read_app(REPO)):
        p = m.group(2)
        out.add(re.sub(r"\$\{[^}]*\}.*$", "", p) if "${" in p else p)
    return out


class DataOffline(unittest.TestCase):
    def test_every_fetched_file_has_an_offline_rule(self):
        core = set(core_entries())
        for p in sorted(fetched_data_paths()):
            self.assertTrue(p in core or p in RUNTIME or p in ONLINE_ONLY,
                            p + " is fetched but is not in sw.js CORE, RUNTIME or ONLINE_ONLY")

    def test_tables_have_no_stale_entries(self):
        fetched = fetched_data_paths()
        for p in list(RUNTIME) + list(ONLINE_ONLY):
            self.assertIn(p, fetched, p + " is listed here but the app does not fetch it")

    def test_no_overlap_between_core_and_the_tables(self):
        core = set(core_entries())
        for p in list(RUNTIME) + list(ONLINE_ONLY):
            self.assertNotIn(p, core, p + " is in CORE, so remove it from the table")

    def test_core_files_exist(self):
        for p in core_entries():
            self.assertTrue(os.path.exists(os.path.join(REPO, p)), "CORE names a missing file: " + p)

    def test_the_worker_still_stores_runtime_files(self):
        src = read("sw.js")
        self.assertIn("networkFirst", src)
        self.assertIn("c.put(req, copy)", src)

    def test_the_old_start_page_still_redirects(self):
        html = read("Nomadic-Almanac/index.html")
        self.assertIn('http-equiv="refresh"', html)
        self.assertIn("url=../", html)
        self.assertNotIn("<script", html)


if __name__ == "__main__":
    unittest.main()
