# Handoff: 2026-12-04

Full audit of the project. Report with every finding and measured value: `docs/audit-2026-12-04.md`.
The older session board (16 sessions, 2026-12-02) lives in git history of this file.

## Shipped
- Root allowlist in `.gitignore`, tracked-path guard, Leaflet hash pins | `fix/repo-hygiene-guards` | [PR 126](https://github.com/SamuelLClemens/Nomadic-Almanac/pull/126), `fa9ead1`
- Release 90: trip pins survive a reload, link and stored values checked, cached copy on server errors | `fix/audit-hardening` | [PR 127](https://github.com/SamuelLClemens/Nomadic-Almanac/pull/127), `a8ecd3b`
- Release 91: 44 px touch targets (settings, search, dossier header), names for map markers | `fix/touch-targets-375` | [PR 128](https://github.com/SamuelLClemens/Nomadic-Almanac/pull/128), `6c11021`
- Audit report, plan follow-ups A1 to A8, stale lines in `CLAUDE.md` fixed | `docs/audit-2026-12-04` | this PR

## Verified
- Guards and tests: 20 of 20 pass, update delivery ok (release 91), file sizes ok (73 files, 4 listed as debt).
- Parse check (`jsc -m`): every edited script, no SyntaxError.
- Smoke suite (headless Chrome over CDP, local server): 16 of 16 at 1440 px and at 375 px on release 91.
- Probe, before and after (local): corrupt `na_visited` boots with 0 errors (was 3 errors, no map); 2 placed pins stay 2 after reload (was 0); link pins 2, 2, 2 (was 1 at boot, 4 after a hash change); `#nat` markup and `ZZ` give `null`; `#layer=constructor,weather` gives `["weather"]`; bad zoom and centre give the default view; a 503 for a cached file gives the page `200 text/css`.
- Touch at 375 px, controls under 44 px: map 4 to 1, dossier 13 to 5, search 3 to 0, settings 56 to 0. Unnamed controls: 204 to 0 at 1440 px, 5 to 0 at 375 px. `scrollWidth` equals `innerWidth` in 10 states.
- Live (`live_check.py nomadicalmanac.com 91`, counter hosts blocked): 11 of 11. Production at 375 px: 0 of 80 settings chips under 44 px, 2 pins still 2 after reload, bad link gives nationality `null`, layers `["weather"]`, zoom 2.

## Not done / known issues
- R9 History batch 2 not started | the session passed its context limit after the audit; 40 countries need three sources each, a fresh session is cheaper.
- Audit follow-ups A1 to A8 | small, listed in `docs/PLAN.md`; none loses data or exposes anything.
- Real phone checks | need a device (owner).
- `COUNTRY_CENTERS` count (95 of 234) and the dead `_STRINGS` block | subagent figures, not verified.

## Open decisions (need the owner)
1. Browser call to the Anthropic API with a visitor-typed key (`app-04-markers.js` line 1037) while D4 says design only | recommended: remove the call until the assistant is designed with a server side.
2. Six tracked skill templates under `reports/` in this public repo | recommended: remove them from the repo (they stay in the workspace).
3. Pins from a shared link are now saved into the visitor's own trip | recommended: keep.
4. Region names disclaimer wording | no recommendation (legal point; the owner decides, or asks Omer Hanegbi or Omri Siri).
5. Delete the leftover worktree `docs-zimpost-plan-14eb17` and the branch `docs/claude-md-stale-wip`; fast-forward the main checkout | recommended: yes to all three.
6. `style-src 'unsafe-inline'` in the CSP | recommended: accept for now, plan under A8.

## Next session prompt
> Model: Sonnet 5.5. Effort: high.
> Open in: /Users/zim/Claude Code (make a worktree: `git worktree add -b claude/r9-history-batch2 .claude/worktrees/r9-history origin/main`).
> Read CLAUDE.md and docs/HANDOFF.md. Run /slice for slice R9: history batch 2, 40 more countries in lazy `data/history.json`, three named sources per claim or the label ESTIMATED with reasoning.
> Done when: the batch is merged with a new release, labels show on screen at 375 and 1440, smoke 16 of 16 at both widths, live check passes. Start no other sessions.
> Out of scope: safety framing (D5), tile sources (D1, D2), speed work, audit follow-ups A1 to A8, every folder outside this repo's allowlist.
