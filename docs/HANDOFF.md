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
