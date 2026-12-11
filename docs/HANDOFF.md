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
