# Handoff: 2026-12-17 (NA-T2, no dead ends, release 108)

## Shipped
- `app-18-nav.js` (new): keeps the list of open panels, newest last. Escape and Back close the newest one, focus returns to the control that opened it. Each open panel has one history entry, which is taken away when the panel is closed by hand, so no press of Back is wasted.
- Search: accents, other names (USA, Holland, Cote d'Ivoire) and spelling slips. "Portugl" offers Portugal. The search opens empty each time. The search box on the map uses the same matcher.
- Close buttons of 44 px on the More, Layers, Preferences and Search sheets. Skip link, one `h1`, one `main`, distinct navigation names.
- The active month is scrolled into view, messages wrap, the compare text names the real button.

## Verified
- Headless Chrome on this Mac, final code: `no_dead_ends.py` 71 checks pass (375 and 1440 px), `interact.py` 16 of 16 at both widths, `slow_labels.py` and `health_notes.py` pass. All `scripts/test_*.py`, file sizes, syntax and update delivery pass.
- Pictures: `docs/audit-shots/na-t2/`.
- `interact.py` now swipes the month strip to the wanted month before it clicks, because the strip opens at the current month.
- One 375 px run froze during the proof. Cause: the display of the Mac had switched off. With the display going off, release 107 failed 3 of 3 runs; with the display on, both releases pass in about 42 s. Run local proofs under `caffeinate -u -d`.

## Not done
- No real phone and no screen reader. The 8 new texts are machine translated, not reviewed by a person.
- Text size and contrast are NA-T3.

## Next
- NA-T3, then NA-T1c.

---

# Handoff: 2026-12-17 (NA-T1b, one source of malaria levels, release 107)

## Shipped
- `docs/malaria-sources.json` and `scripts/build_malaria.py`: levels derived from the WHO certified list, the UK list 2026 and the Canadian list 2025. 112 countries and territories no risk, 9 very low or local, 35 some areas, 45 most areas. 37 carry the label ESTIMATED (fewer than three lists support the level).
- Panel, map, legend and hover card read the same level. The compare tool uses it in its "best match" verdict only (it has no malaria row). The second table in `data-detail.js` is removed.
- French Guiana and Mayotte are drawn inside France, so they showed "no risk". The malaria layer now rates them apart (`NA_OVERSEAS` in `app-03-style.js`), and the France panel and hover card name them.
- Wording says what the lists advise. "Prophylaxis is essential" and similar advice is gone. The panel says when the UK and Canadian lists differ (23 countries).
- Notes corrected: Yemen (cholera dated October 2026), Oman, Mexico, Indonesia, Venezuela.
- Brunei stays at "very low or local" although it is certified (1987): the UK list 2026 and the Canadian list still report a risk.

## Verified
- `scripts/test_malaria_levels.py` fails on release 106 (8 findings) and passes on release 107.
- Real Chrome at 375 and 1440 px: panel, map, legend and hover text; the compare verdict (malaria plus health care, Sri Lanka and Thailand); the colours of French Guiana and Mayotte at world and region zoom. The district file holds mainland France and Corsica only. Pictures in `docs/audit-shots/na-t1b/`.
- All 29 `scripts/test_*.py`, the size, syntax, release and secret checks pass locally.

## Not done
- The other stored health notes still carry no source: NA-T1c in `docs/PLAN.md`.
- The wording is English only. No real phone and no screen reader.

## Next
- NA-T2, then NA-T3.

---

# Handoff: 2026-12-17 (NA-T1, health and first-screen truth, release 106)

## Shipped
- Country panel: the green "None required for entry" is gone from 145 of 173 countries. A neutral text replaces it, and the 64 stored health notes are shown at 12 px, labelled ESTIMATED.
- Data: North Korea has its yellow fever condition. The outdated malaria sentence is removed for Sri Lanka, China, Argentina, Egypt and Azerbaijan (WHO, UK and Canada agree; links in `docs/PLAN.md`, NA-T1b). Sri Lanka's "National Heroes Day" on 15 August is removed, no replacement date.
- Labels: `navInit` waits for `DOMContentLoaded`, which comes after the last deferred script; `na_applyI18n` keeps the existing text when a key has no translation.
- Two new CI checks in `smoke.yml`: `scripts/smoke/health_notes.py` and `scripts/smoke/slow_labels.py`.

## Verified
- `slow_labels.py`, texts 3 s late and texts missing (404): before 46 code names (11 visible at 375 px, 35 at 1440 px), after 0 in all four runs.
- `health_notes.py`: the old panel fails (64 notes missing, 145 false all-clears), the new one passes in both themes.
- Pictures of Kenya, Brazil and North Korea at 375 px: `docs/audit-shots/na-t1/`.

## Not done
- Malaria levels are still wrong for at least twelve countries: NA-T1b in `docs/PLAN.md` (P1).
- No real phone and no screen reader. Health text is English only until a person signs translations.

## Next
- NA-T1b, then NA-T2 and NA-T3.

---

# Handoff: 2026-12-17 (NA-AUDIT-1217, design, UX and code audit, docs only)

## Shipped
- `docs/AUDIT-2026-12-17.md`: 16 scores, overall 4.4 of 10 (Design 3.0, UX 3.8, Code 5.8), fact sample 6 of 26, top ten fixes. Pictures in `docs/audit-shots/2026-12-17/`. No shipped file changed, no release bump.
- PR 167 (design checklist) merged as `5810bf7`.

## Verified
- 33 of 33 local guards exit 0. Headless Chrome at 375 and 1440, dark and light theme, Arabic, 200 percent zoom. Raw labels reproduced in 4 of 4 slowed runs.

## Not done
- No axe-core, no Lighthouse today, no real phone, no screen reader, no timing (machine load too high).
- PR 160 left open: content is safe, but its runs wait for approval on GitHub (owner desk).

## Next
- NA-T1 in `docs/PLAN.md` (health notes that are never shown, labels shown as code names), then NA-T2 and NA-T3.

---

# Handoff: 2026-12-16 (NA-AUDIT-1, design and UX audit, docs only)

## Shipped
- `docs/DESIGN-AUDIT-2026-12-16.md` (score 12 of 20, 14 findings F1 to F14, leader comparison, engagement read for the council) and 11 small JPEGs in `docs/audit-shots/`. No shipped file changed, so no release bump (`check_update_delivery.py`: ok, release 103).

## Verified
- Headless Chrome over CDP at 375, 375 with insets 47/34, 1440, 320, 375 x 667 and 812 x 375; smoke 16 of 16 at 1440 and 375; layout shift 0.000; all guards run locally.
- Not usable: timing (machine load average 709, standard deviation about 3.4 s). Byte counts are exact.

## Not done
- No real device, no screen reader, no languages other than English, light theme only on the country panel. Atlas Obscura blocked headless Chrome (Cloudflare), text read only.
- Findings are entered in `docs/PLAN.md` (NA-AUDIT-1 section); no app code was changed.

## Next
- Council on section 6 of the report, then the small fixes (A-F1, A-F3, A-F4, A-F7, A-F8) as one release.

---

# Handoff: 2026-12-12 (NA-P0 and NA-P1, council plan)

## Shipped
- [PR 154](https://github.com/SamuelLClemens/Nomadic-Almanac/pull/154), merge commit `ab7945f`, no release bump (no shipped file changed).
- NA-P0: backlog check in `docs/PLAN.md` (each wishlist line checked against the code: timezone colours built; border crossing status partly built; disputed borders and logo noted; no kept remote branches left).
- NA-P1: `scripts/check_secrets.py` (+ tests) and `secret-scan.yml`; the smoke driver moved into the repo (`scripts/smoke/`) with `smoke.yml`; timeouts and concurrency blocks.

## Verified
- Local: 30 of 30 guards and tests; secret scan clean on tree and full history; smoke 16 of 16 at 1440 and 375 px, exit code 1 on a broken page.
- Real green run on the PR: guards, update delivery, secret scan (26 s) and smoke (1 m 32 s) all pass; CI smoke 16 of 16 at both widths, no WARN lines.
- Weekly plan limit read at 87% before starting.

## Not done
- NA-P2 onward waits (reset 2026-12-14 15:00 UTC); NA-P3, P5, P6, P7, P8, P9, P10 need the owner or the legal contacts as listed in the council plan.
- The smoke suite in CI skips nothing locally; third-party tile checks only WARN in CI.

---

# Handoff: 2026-12-11 (NA-UPD1, pins and journal can never be lost)

## Shipped
- Release 100. `app-17-data.js` (new, after `app-16-facts.js`): persist asked once after the first saved pin or note (`na_persist`); "Export my data" and "Import" in the Trip Planner panel, merge only, a differing note is replaced only on the person's choice. `sw.js` activate deletes only older `nomadic-v*` caches. `na-update.js` sets `window.NA_RELEASE` for the export file.
- Tests: `scripts/test_data_export.py` (28, runs under node or jsc). `docs/i18n-completeness.md` regenerated (19 new English keys).
- Real-Chrome proof: scenario `pins` added to `~/Library/Caches/nomadic-audit/update_flow.py` (outside the repo).

## Not done / known issues
- Real phone and live site not verified (OWNER DESK check written).
- New strings exist in English only; the other 10 languages fall back through `_t`.
- A note open in a dossier does not redraw after an import until the dossier is reopened.

## Next session prompt
> Model: Sonnet. Effort: medium. Read CLAUDE.md and docs/HANDOFF.md, then /slice for the next slice in docs/AUDIT-2026-12-09.md.
