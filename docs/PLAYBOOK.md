# Playbook: The Nomadic Almanac

Loaded every session through `@docs/PLAYBOOK.md` in `CLAUDE.md`. It is this project's working
tool: follow it, and add to it. Max 100 lines; move detail into a `docs/` file and link it.
Written 2026-12-19 from this project's own files (`CLAUDE.md`, `docs/HANDOFF.md`, `scripts/`).

## How to use it
- Start: it is already in context. Follow section 1, then the read map (section 2). Do not explore.
- During: the same turn the owner states an idea, decision or rule, write it down (section 9).
- A trap hit twice, or a command that took trial and error: one dated line in section 7.
- End: `/handoff` lists what changed in this file. The owner has the final say on every decision.

## 1. Start of session
1. Model and effort question first (global rule 2). No reads before the answer.
2. Read plan limits. Read `docs/HANDOFF.md` and only the slice entry the task names in `docs/PLAN.md`.
3. `git fetch`, `git branch --show-current`, `git status`. Branch, never `main`.

## 2. Read map (read only this, skip the rest)
- Map or layers: `app-02-map.js`; boot and updates: `app-09-boot.js`, `na-boot.js`, `na-update.js`.
- Which file holds what: `app.js` plus `app-02-map.js` to `app-17-data.js` (one program, loaded in
  order; guards read them through `scripts/app_source.py`). grep the symbol, never read a whole file.
- Visitors layer: `docs/visitors-layer.md`. CSP: `docs/csp.md`. Updates: `docs/update-delivery.md`.
- Skip: `data*.js` (4,500 to 41,000 lines each), `docs/audit-2026-12-04.md`, `data/*.json` unless
  the task is data, and the master spec one folder up (untracked).

## 3. Run it locally
`python3 -m http.server PORT --bind 127.0.0.1` in the repo folder, then http://127.0.0.1:PORT/.
Local runs are safe; a run against production counts a GoatCounter visit.

## 4. Before any push (local, in this order)
1. Parse-check each edited JS file: `jsc -m FILE` (no Node here; a runtime `document` error is expected).
2. Guards and tests: `python3 -I scripts/test_*.py` and `python3 -I scripts/check_update_delivery.py`.
   The full run takes over 2 minutes: run it in the background.
3. Secret scan: `python3 -I scripts/check_secrets.py --history`.
4. Smoke: `python3 scripts/smoke/interact.py http://127.0.0.1:PORT/ 1440` and again with `375`.
   Expected 16 of 16 at both widths. Needs the tool sandbox off and `--no-sandbox` Chrome.
5. Em dash grep on the diff. iPhone insets: `~/Library/Caches/nomadic-audit/safe_area_check.py` (47 and 34).

## 5. Release or deploy
Every shipped file change needs `python3 scripts/bump_version.py` (raises `version.json`, the
`sw.js` cache and `na-update.js` together). GitHub Pages serves https://nomadicalmanac.com.
A deploy can stall; only a new commit redeploys. Live: `~/Library/Caches/nomadic-audit/live_check.py nomadicalmanac.com RELEASE`
with `--host-resolver-rules` so the GoatCounter hosts are blocked.

## 6. Push, PR, merge
One push per finished slice (global rule 5b). Merge on green, never bypass a check (global rule 5,
"Merge and clean" in `CLAUDE.md`). New root file or folder: `!/name` in `.gitignore` and an entry in
`scripts/test_tracked_paths.py`. Stage named files only.

## 7. Traps and lessons (dated, newest last)
- CARTO tiles are dead (a fixed placeholder as HTTP 200): keep keyless sources, `scripts/check_tiles.py`.
- Storage goes through `NA_LS` and `NA_SS`, never raw `localStorage`. Link and stored values are checked first.
- A single timing reading is noise (sd about 0.55 s): 4+ interleaved runs, medians.
- 2026-12-19: security pass before launch changes (global rules section 11): `/security-review`.
  Map app, so no Scrollcraft here. Source for the tool radar: one video, ESTIMATED.

## 8. Needs the owner
Safety-layer framing (decision D5), live DNS or account writes, GoatCounter key (Keychain). Questions
go in the Nomadic Almanac section of the newest `reports/owner-desk-*.md`. The owner decides
everything. Legal or consent points: Claude gives no advice, presents neutral options, the owner
decides, record the decision with its date in section 9.

## 9. Keep list (never lose anything)
- Backlog file: `docs/PLAN.md`. Every idea or feature the owner mentions is written there in the
  same turn. An entry leaves only when it ships (note the PR) or the owner drops it in words.
- Decisions (date, decision):
  - 2026-12-04: Claude merges its own PR once CI is green.
  - Tiles: keyless sources only (owner decisions D1 and D2). Speed work stopped 2026-11-10.
- Open threads: none recorded here; read `docs/HANDOFF.md`.

## 10. End of session
Run `/handoff`. Put new lessons in section 7, new decisions in section 9, and name each change in
the handoff under "Playbook changes".
