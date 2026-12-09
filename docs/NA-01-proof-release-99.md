# NA-01: read-only proof on release 99 (2026-12-09)

Slice NA-01 of `docs/AUDIT-2026-12-09.md`. Nothing shipped changed; no release bump.
Build: `main` at f105773, `version.json` 99, served locally (`python3 -m http.server`, 127.0.0.1).
No run touched the live address, so no GoatCounter visit was counted.
Drivers: `~/Library/Caches/nomadic-audit/` (headless Chrome over CDP).

## Measured values

| Check | Result |
|---|---|
| Smoke suite, 1440 px | 16 of 16 passed |
| Smoke suite, 375 px | 16 of 16 passed (a first 375 attempt hit a Chrome start-up timeout before any test ran; the rerun passed) |
| Safe-area check, insets 47/34, 59/34, 20/0, 0/0, six screens each, `--expect-clean` | 0 problems, exit 0 |
| Tap targets under 44 px at 375, interactive elements across 8 states (welcome, language menu, main, layers, more, preferences, search, country tooltip) | 0 buttons, links, selects or inputs under 44 px; 0 without an accessible name; 0 visible-text/name mismatches |
| Language button names, 11 languages | all named |
| Lighthouse accessibility | NOT MEASURED (see below) |

## Notes and caveats

- Tap count excludes the 370 Leaflet city markers (12 x 12 px each); the driver counts them separately. They are the audit item A6 (`NA-10`, target hit area 24 px or more). The done criterion "0 under 44 px" therefore holds for controls, not for map dots.
- Safe-area check listed three currency rows (CZK, HUF, ILS) at y 810 on the preferences sheet at insets 47/34 and 59/34, inside the bottom strip. The check classifies this as no problem (0 problems reported); recorded here as an observation, not a defect finding.
- The tap audit's own scope is the states listed above; elements off-screen beyond three viewport heights are skipped by the driver.
- Single runs, no repeat: pass/fail counts are deterministic here, so no noise figure applies; no timing was measured.

## Not verified

- Lighthouse accessibility score: Lighthouse is not installed and this machine has no Node (`npx` absent). The score and its noise were therefore not recorded. The done criterion for it stays open; install Lighthouse (owner decision, new tool) or run it from a machine that has it.
- Live site (nomadicalmanac.com): not tested; local build only.
