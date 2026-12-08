# Handoff: 2026-12-08 (NA-P9, self-hosted fonts)

## Shipped
- Release 97: the interface fonts are files on this site. `style-fonts.css` (8 `@font-face` rules, latin subset) and `assets/fonts/` (8 woff2 files and 5 OFL licence files). The two Google font hosts are gone from the CSP line (`style-src 'self'`, `font-src 'self'`), `docs/csp.md`, the preconnect hints and `na-boot.js`. Service worker precaches the files. Guard `scripts/test_font_pins.py` pins every file by SHA-256 (style of `test_lib_pins.py`); `test_csp_policy.py` now fails if a font host returns. [PR 143](https://github.com/SamuelLClemens/Nomadic-Almanac/pull/143).
- Source of the files: the Google Fonts release of IBM Plex Mono, Cinzel, Cinzel Decorative, IM Fell English and EB Garamond (latin woff2 as served by fonts.googleapis.com/css2), licence text from https://github.com/google/fonts (ofl/<family>/OFL.txt), all SIL OFL 1.1. Cormorant Garamond was loaded by the old link but used nowhere, so it is not hosted. IBM Plex Mono 500 dropped (never requested).
- The handoff of NA-P8 said 28 test files; the real count was 23 at release 96 and is 24 now (`ls scripts/test_*.py | wc -l`).

## Verified
- Local: all 24 `scripts/test_*.py` plus `check_update_delivery.py`, `check_file_sizes.py`, `check_js_syntax.py` pass; smoke 16 of 16 at 1440 and at 375 px.
- Look before and after (same Chrome, 1440x900 and 375x812): the welcome screen, sidebar and bars render with the same families; loaded faces after: Cinzel, EB Garamond, IM Fell English. Requests before: fonts.googleapis.com and fonts.gstatic.com; after: none (only the site and server.arcgisonline.com for tiles).

## Not done
- Privacy wording about the font change is NOT written: it waits for the owner and counsel (Omer Hanegbi or Omri Siri); recorded in `docs/PLAN.md`.
- latin-ext and other subsets are not hosted; add only on a real report of a missing glyph.

## Next
The next stacked slice in `docs/PLAN.md`. Start no other sessions.
