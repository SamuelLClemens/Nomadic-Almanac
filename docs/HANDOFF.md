# Handoff: 2026-12-09 (NA-L, notices)

## Shipped
- Release 99. Region-name disclaimer: a short line at the bottom of the legend (`#legend-region-note`, `legend.regionNote`) and the full note in Preferences (`#pref-region-row`, `prefs.regionNote`). Visit-count notice on the welcome card (`#na-hint-count-note`): says this visit was counted by country and by state or province with no IP kept, and points to Privacy; when Do Not Track, Global Privacy Control or the opt-out applies it says the visit was not counted instead. A new line under the Privacy text (`prefs.optoutNote`) says opting out stops further counting and that counted totals hold no name or address. Strings in 11 languages (`app-10-i18n.js`, end of file); non-English are first drafts.
- The "Do not count my visits" switch and Do Not Track behaviour are unchanged.

## Verified
- Local smoke 16 of 16 at 1440 and at 375 (never against production). Guards run locally pass except `check_js_syntax.py`, which needs Node (absent here; CI runs it). Parse check `jsc -m` clean on edited JS. Screenshots at 375: welcome card and Preferences show the new text.
- The legend grew by about 27 px at 375; the smoke France tap point sits just under the legend top (434 vs about 439), so the note is kept tight. If the legend grows again that check will fail.

## Not done / owner
- All wording is a DRAFT for the owner to approve; no legal review (Omer Hanegbi or Omri Siri).
- OPEN: what "remove their info" means after opt-out. Counts are anonymous totals, so one visit cannot be removed; the notice does not promise removal.

## Next
Next slice in `docs/PLAN.md`. Start no other sessions.
