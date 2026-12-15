# Dependency note (NA-DEP, 2026-12-15, release 103)

Two files are vendored in `lib/` and pinned by SHA-256 (`scripts/test_lib_pins.py`, `scripts/test_count_js_pin.py`). Nothing else is loaded from another site as code.

## Leaflet 1.9.4 (`lib/leaflet.js`, `lib/leaflet.css`)
- Released 2023-05-18. The 1.x line is in maintenance mode (critical fixes only). Age on 2026-12-15: about 3 years 7 months.
- Known issue: CVE-2025-69993, cross-site scripting through `bindPopup()` in Leaflet up to and including 1.9.4 (CVSS 3.1 base score 6.1, medium; recorded by NVD 2026-04-14; a proof of concept was reported). The fixed release number is NOT confirmed here: ESTIMATED that a later 1.9.x or the 2.x line fixes it. Check the Leaflet releases page before any upgrade.
- Our exposure, checked in the code on 2026-12-15: one `bindPopup` call exists (`app-11-terrain.js:201`). Its content is built from our own table with `_esc()` on the name and a fixed string otherwise, so no outside text reaches it. The CSP also allows no inline script (`script-src 'self'` plus one hashed block), which the advisory itself names as the mitigation. Exposure: low. Keep it that way: any new popup content must go through `_esc()`.
- Sources: NVD (nvd.nist.gov/vuln/detail/CVE-2025-69993), Ubuntu security tracker (ubuntu.com/security/CVE-2025-69993), Debian security tracker (security-tracker.debian.org/tracker/CVE-2025-69993), OSV (api.osv.dev/v1/vulns/CVE-2025-69993), Tenable (tenable.com/cve/CVE-2025-69993); Leaflet changelog for the release date.
- Next step: when a patched Leaflet is published, replace both files, update the two pins and `docs/csp.md` if needed, bump the release, run the smoke suite at 1440 and 375 px.

## GoatCounter `count.js` (`lib/count.js`)
- Pinned copy of the unversioned script; the pin record is in `docs/visitors-layer.md`. GoatCounter documents a versioned v5 (2025-06-09) that never changes; the unversioned URL moves, which is why we vendor and hash a copy.
- No security advisory or CVE was found in the searches of 2026-12-15 (GoatCounter site, its repository, a package-risk index). Absence of a hit is not proof: ESTIMATED low risk.
- Sources: goatcounter.com/help/countjs-versions, goatcounter.com/help/csp, github.com/arp242/goatcounter releases.

## Process
Re-read this note every quarter or when a library advisory is reported. A change to a pin is a release (`bump_version.py`).
