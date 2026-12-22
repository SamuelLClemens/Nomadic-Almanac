# The Nomadic Almanac (project CLAUDE.md)

@docs/PLAYBOOK.md

Single source of truth for this repo. Global rules in `~/.claude/CLAUDE.md` also apply.
Plan: `docs/PLAN.md`. Last session: `docs/HANDOFF.md`. Master spec (13 gates, June 2026):
`nomadic-almanac-master-build-prompt.md` at the parent folder (untracked, not part of the repo).

## What it is
Static PWA, vanilla JS, no build step, served by GitHub Pages at https://nomadicalmanac.com
(apex; `/Nomadic-Almanac/` is a redirect page kept on purpose). Leaflet map with keyless Esri
tiles. Dark retro cartographic look is the brand: new features must match it.

## Layout
- `index.html`, `style-fonts.css` (self-hosted `@font-face`, files in `assets/fonts/`, pinned by `test_font_pins.py`) + `style.css` + `style-shell.css` + `style-panels.css` + `style-touch.css` (one cascade, linked in that order), `app.js` plus `app-02-map.js` .. `app-19-suggest.js` (one program in 19 classic scripts, loaded in that order; guards read them through `scripts/app_source.py`), `sw.js`
- `data.js` (eager, in the worker precache), `data-detail.js`, `data-cities.js`, `data-admin2.js` (post-boot, cached on first request)
- `na-boot.js`, `na-update.js`, `na-viewport.js`: boot, update check on return, iOS viewport
- `data/`: `countries.geojson`, `admin1.geojson`, `admin2/`, `connectivity.json`, `facts.json`, `history.json`, `safety.json`, `terrain.json`, `visitors.json` (generated, never edit by hand)
- `lib/`: self-hosted Leaflet 1.9.4 and GoatCounter `count.js` (both SHA-256 pinned: `test_lib_pins.py`, `test_count_js_pin.py`)
- `scripts/`: guards, tests, updaters. `.github/workflows/`: guards, secret-scan, smoke, refresh-visitors, tile-check, update-delivery, uptime-check
- `docs/`: `csp.md`, `update-delivery.md`, `visitors-layer.md`, `module-design.md`, `app-split.md`, `health-sources.json`, `malaria-sources.json`, `visa-sources.json`, `MEASURE-2026-12-19.md`, `ai-chat-design.md` (design only)

## Hard rules
- Never commit to `main`. Branch, PR, then Claude merges its own PR once CI is green (owner rule,
  2026-12-04, see "Merge and clean"). Never bypass a check. If the classifier blocks `gh pr merge`,
  say so and ask the owner.
- Every shipped file change needs a new release: `python3 scripts/bump_version.py`
  (raises `version.json`, the `sw.js` cache and `na-update.js` together). CI guard: `check_update_delivery.py`.
- CSP allows one inline script block by SHA-256 hash and no other inline script. New external hosts need an entry in the CSP line in `index.html`
  and in `docs/csp.md`; `scripts/test_csp_policy.py` checks both ways.
- All storage goes through `NA_LS` / `NA_SS` (storage can throw). Never raw `localStorage`.
- Relative `start_url` and `scope` in `manifest.json`.
- `.gitignore` is a root allowlist (the repo root is also the workspace folder). A new root file or folder
  needs a `!/name` line there and an entry in `scripts/test_tracked_paths.py`. Never `git add -A`.
- No secrets, tokens or PII. Visitor data is country level, floor 10 (region floor 25).
  No raw IPs. The GoatCounter key lives in the owner's Keychain, passed by pipe, never argv.
- Updates never lose typed input; no automatic reload while a field has unsaved text.
- No em dashes in text the owner reads.
- Tiles: CARTO free tiles are dead (a fixed placeholder as HTTP 200). `scripts/check_tiles.py`
  detects identical bytes at different places. Keep keyless sources only (owner decision D1/D2).
- Data: free and open sources. A claim without three sources is labelled ESTIMATED with reasoning.
- Malaria levels: edit `docs/malaria-sources.json`, then `python3 -I scripts/build_malaria.py --write`. Never edit `CD_MALARIA` by hand, never add a second table (`test_malaria_levels.py`).
- Health facts (yellow fever certificate, dengue, notes, heights): edit `docs/health-sources.json`, then `python3 -I scripts/build_health.py --write`. Three sources each or the builder stops (`test_health_facts.py`).
- Safety layer: the owner signs the framing before it merges (decision D5). Never red-dominant.
- Legal or consent questions: the owner decides; Claude gives no legal advice, presents neutral options.

## Verify (proof, not claims)
- Real Chrome, not the Browser pane (it is always `document.hidden`). Headless Chrome over CDP
  with the stdlib drivers in `~/Library/Caches/nomadic-audit/` (outside the repo, survives wipes).
  They need the tool sandbox off and `--no-sandbox`.
- Smoke suite in CI (NA-P1, 2026-12-12): `scripts/smoke/interact.py URL 1440|375` runs in `smoke.yml` on every PR and push to main (third-party tile checks are WARN in CI, strict locally). Same workflow, NA-T1: `slow_labels.py` (label texts 3 s late or missing: no code names) and `health_notes.py` (every stored health note is shown). NA-T2: `no_dead_ends.py` (search, Back, close buttons, focus). Secret scan: `python3 -I scripts/check_secrets.py --history`.
- Text and honesty (NA-T3): `contrast.py 375 --list` (WCAG AA, both themes, in CI), `test_honest_text.py` (labels, praise, holiday months), `fact_sample.py SEED` (26 facts, by hand). Text colours use the `--tx-*` tokens and `naInk(colour)`, never a raw colour. A new panel section needs `{est: true}` or its own source line.
- Keep the display on during local Chrome runs (`caffeinate -u -d -t SECONDS &`): when it switches off, page timers stall and a healthy release times out (measured 2026-12-17, release 107, 3 of 3).
- Smoke suite: serve the folder (`python3 -m http.server PORT --bind 127.0.0.1`), then
  `python3 scripts/smoke/interact.py http://127.0.0.1:PORT/ 1440|375 TAG` (the copy in the cache folder is older: do not use it).
  Expected 17 of 17 at both widths (the 17th, NA-D3: the bottom nav stays tappable with a dossier open; 16 of 16 on release 99) (measured on release 99, 2026-12-09: `docs/NA-01-proof-release-99.md`).
- Live: `live_check.py nomadicalmanac.com RELEASE`. Layout with iPhone insets: `safe_area_check.py`.
- Parse-check edited JS: `jsc -m FILE` (no Node here; full path
  `/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc`). A runtime `document` error is expected.
- Guards and tests: `python3 -I scripts/test_*.py`, `python3 -I scripts/check_update_delivery.py`.
  `scripts/` holds 40 `test_*.py` files (counted 2026-12-22: 40). The full run takes over 2 minutes: run it in the background.
- The drivers do NOT block the GoatCounter hosts on a live URL: a run against production would
  count a visit. Local runs are safe. Wrap live runs with `--host-resolver-rules`.
- Timing: single TBT readings are noise (A/A sd about 0.55 s). Use 4+ interleaved runs, medians,
  and a calibration loop. Do not quote a delta without the noise figure.
- DevTools throttling is blind to the service worker; use server-side shaping for link tests.

## Known facts worth keeping
- Release number: read `version.json` (125 on 2026-12-22). Release 100 (NA-UPD1: `app-17-data.js` persist, export and import; worker deletes only `nomadic-v*` caches). Release 115 (NA-D2): `sw.js` CORE holds the shell and `data.js` only; the other three tables are stored by the worker on first request. Line counts, `wc -l` on `main` at d1bdfbc (2026-12-20):
  `app.js` 924, largest `app-NN-*.js` 1,400 (`app-09-boot.js`), `style.css` 1,168, `index.html` 1,202,
  `sw.js` 103; data tables 4,459, 5,319, 22,605, 41,144 (ceilings in `scripts/check_file_sizes.py`).
- Offline rule: every `data/*` file the app fetches is in `sw.js` CORE, or listed as runtime-cached or online-only in `scripts/test_data_offline.py` (which fails on a new fetched file with no rule).
- Speed, UNKNOWN on release 99: no measurement file exists for LCP or TBT. The older lab figures
  (375 px LCP about 2.0 s, TBT 666 ms, slow link LCP 4.6 s) predate release 99 and have no file in
  the repo; do not quote them. Measure again before any speed claim (4+ interleaved runs).
  Speed work is stopped (2026-11-10); reopen only on real user reports. The unfinished `wip/lcp-tbt-experiment` was archived and its branch deleted (2026-12-02).
- iOS Home Screen: `viewport-fit=cover` with `black-translucent`, so every fixed bar needs
  `env(safe-area-inset-*)`. Desktop Chrome has no insets; test with
  `Emulation.setSafeAreaInsetsOverride` (47/34).
- GoatCounter Region has a "countries only" list; blank means all. Names need a visit from the
  right country to appear; the updater ignores a row with an empty name.
- GitHub Pages deploys can stall; only a new commit redeploys, a re-run of the same SHA fails.
- The Write tool turns typed backslash-u escapes into raw characters.
- Values from the link (`#nat`, `#layer`, `#zoom`, `#center`, `#pins`) and from storage are checked before use
  (`_naKnownNationality`, `_validLatLng`, `_validatePin`). New link or stored fields need the same.
- The worker answers a server error (500 and up) with the cached copy; a 404 passes through.
- Suggestions: `app-19-suggest.js` alone picks or ranks countries. A missing rating is unknown, never good, and is left out (`test_suggestions.py`, `smoke/suggestions.py`). A new thing the person makes goes into `naDataBuild` (`app-17-data.js`), or a new phone loses it.
- Country weather: one rule, `naWeatherYear` (`app-07-sections.js`), from `CD_CLIMATE`; no record means unknown. Cities and regions keep their own rows (`test_one_weather.py`).
- Panels: `app-18-nav.js` alone owns Escape, Back and focus return. A new panel needs a row in `NA_PANELS`; no other file calls `pushState`, and `updateURLState` keeps `history.state`.
- Country panel: the five answer lines (`naAnswerHtml`, `app-16-facts.js`) jump by `data-na-sec`. A missing value goes into `naMissing([...])`, never into a row of its own (`smoke/answer_first.py`).
- Cross-file globals: `python3 -I scripts/list_cross_globals.py` (upper bound). 122 names are read behind `typeof`; such a guard turns silently false if its provider stops being a global (ES module). Plan: `docs/module-design.md`.

## Debt (tracked in `docs/PLAN.md`)
- The data tables (`data*.js`) are over the limit, listed with ceilings in `scripts/check_file_sizes.py`. `style.css` was split in R1 (2026-12-03).
- The `app-NN-*.js` files are loaded eagerly, in order, as one shared-global program. Making them lazy per layer is a later step; it needs real module boundaries (see `docs/app-split.md`).
- Branches and worktrees were cleaned on 2026-12-02 (`origin` holds only `main`). Owner approves deletion lists before anything is removed.

## "Merge and clean" (after every green PR, owner rule 2026-12-04)
1. `git fetch`, then confirm the PR is open, green and mergeable (`gh pr view`).
2. `gh pr merge <n> --squash --delete-branch` with a plain message (no AI-attribution lines). If the classifier blocks it, say so and ask the owner to merge.
3. `git checkout main && git pull --ff-only && git fetch -p`.
4. Delete local branches whose PR is merged (`git branch -d`); never touch unmerged ones or worktrees in use.
5. Report the merge commit and what was deleted. If checks fail or a merge is blocked, say so and stop.

## Git
- Stage named files only. Check `git branch --show-current` and `git status` before committing.
- `git fetch` before any claim about merge or PR state. Delete branches after merge.
- Branches touching `sw.js` cache, the CSP line or the same constants are stacked, not parallel.
