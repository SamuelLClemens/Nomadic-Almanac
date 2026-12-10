# Handoff: 2026-12-10 (NA-08, module split design)

## Shipped
- NA-08 design | `claude/na-08-module-design-f6ce44` | https://github.com/SamuelLClemens/Nomadic-Almanac/pull/152
- `docs/module-design.md`: measured module map, a load trigger for every module and for every one of the 62 `data.js` names (Appendix A), minify options A and B (A recommended, only after lazy data), update safety (stable names, release stamp rewritten by `bump_version.py`, one reload per tab at most), measurement plan with a calibration loop and A/A noise, first slice NA-16a, ordered steps NA-16b to NA-16j, leaders with source status, risks.
- `scripts/list_cross_globals.py`: stdlib, read-only count of cross-file globals. Design only: no shipped file, no new release (still 99).

## Verified
- Script run on release 99: 744 declarations, 57 names reassigned across files (49 owned by `app.js`), 29 changed in place, 122 names read behind `typeof` (206 file and name pairs).
- JavaScriptCore test on this Mac: a module reads a classic script's top-level `const`, `let` and functions; a classic script does not see a module's own names.
- Local guards: `check_file_sizes.py`, `check_update_delivery.py`, `test_tracked_paths.py` pass. No U+2014 in the new files. No headless Chrome run (design only).

## Not done / known issues
- No speed figure measured; NA-16 measures first, with the section 8 commands.
- Leader facts: only two reach 3 independent sources (module script order; Closure chunk output as a tool). The rest are labelled ESTIMATED.

## Open decisions (need the owner)
1. D1 minify deploy path | recommended: commit the built files on today's deploy
2. D2 module system | recommended: classic scripts with one loader now, ES modules later
3. D3 keep a replaced file online for one release | recommended: yes
(All three are on the OWNER DESK, 2026-12-10. Nothing blocks until NA-16.)

## Next session prompt
> Model: Sonnet. Effort: medium.
> Open in: /Users/zim/Claude Code (Nomadic Almanac).
> Read CLAUDE.md and docs/HANDOFF.md. Run /slice for the next stacked slice in docs/AUDIT-2026-12-09.md (NA-10 onwards, one at a time). NA-16a (`data-detail.js` to `data/detail.json`, section 10 of docs/module-design.md) starts only after NA-15.
> Done when: that slice's done line in the audit table holds. Out of scope: any NA-16 step before NA-15 merges.
