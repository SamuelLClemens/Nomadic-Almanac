# Module split, lazy data and minify: design (NA-08)

Design only, written 2026-12-10 on release 99 (`main` at 82ec680). Nothing here ships: no app file,
no `sw.js`, no `version.json` changes. The build work is NA-16 in `docs/AUDIT-2026-12-09.md`; this
file is its plan. It extends `docs/app-split.md` (the S2b split into 16 classic scripts).

Labels: MEASURED means counted on this tree with the command given. ESTIMATED means fewer than three
independent sources, or a calculation with its method stated. UNKNOWN means not measured.

## 1. What the program is today (MEASURED)

One shared-global program. `index.html` loads, in this order and all with `defer`: `na-boot.js`,
`na-update.js`, `na-viewport.js`, `lib/leaflet.js`, `data.js`, `app.js`, `app-02-map.js` to
`app-16-facts.js`. After boot, `app-08-ui.js` injects three tables as script tags: `data-cities.js`,
then `data-detail.js`; `data-admin2.js` comes from the idle prefetch or at zoom 6 or more
(`_ensureAdmin2Tables` in `app-03-style.js`). The JSON files under `data/` are fetched on demand.
The map starts clean: `activeLayers` is an empty set (`app.js:46`), so the first paint needs no
layer table unless the address or stored state restores a layer.

### Method

`scripts/list_cross_globals.py` (stdlib, read-only, about 22 s):

```bash
python3 -I scripts/list_cross_globals.py            # table below
python3 -I scripts/list_cross_globals.py --names    # every cross-file name, per file and provider
python3 -I scripts/list_cross_globals.py --json     # machine-readable
```

It lexes each file (comments, strings, templates and regular expressions skipped), takes the page
order from `index.html`, appends the three lazy tables and the inline block, and counts per file:
names it declares at top level (plus `window.NAME =`), names other files use, names it reads from
other files, names from other files it reassigns, changes in place, or tests with `typeof`.
Limits: no scope analysis, so a local that shares a global's name counts as a use (every count is an
upper bound); `window['NAME']` and `eval` are not seen; `lib/leaflet.js` counts as its one global `L`.

### Result

| File | Lines | Declares | Used by other files | Reads from others | Reassigns | Mutates in place | typeof-guarded | Provider files |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| `na-boot.js` | 66 | 3 | 0 | 0 | 0 | 0 | 0 | 0 |
| `na-update.js` | 382 | 1 | 0 | 0 | 0 | 0 | 0 | 0 |
| `na-viewport.js` | 176 | 1 | 0 | 1 | 0 | 0 | 0 | 1 |
| `data.js` | 4521 | 62 | 55 | 0 | 0 | 0 | 0 | 0 |
| `app.js` | 896 | 139 | 114 | 9 | 0 | 0 | 7 | 5 |
| `app-02-map.js` | 1115 | 53 | 28 | 62 | 13 | 6 | 15 | 10 |
| `app-03-style.js` | 1308 | 48 | 24 | 96 | 8 | 6 | 28 | 13 |
| `app-04-markers.js` | 1330 | 58 | 22 | 69 | 13 | 12 | 10 | 12 |
| `app-05-layers.js` | 1295 | 67 | 36 | 87 | 12 | 2 | 26 | 12 |
| `app-06-tooltip.js` | 1341 | 43 | 19 | 121 | 8 | 1 | 26 | 14 |
| `app-07-sections.js` | 1376 | 69 | 33 | 73 | 4 | 2 | 36 | 9 |
| `app-08-ui.js` | 1281 | 70 | 23 | 69 | 3 | 2 | 23 | 11 |
| `app-09-boot.js` | 1465 | 60 | 10 | 94 | 11 | 1 | 28 | 10 |
| `app-10-i18n.js` | 1193 | 0 | 0 | 1 | 0 | 1 | 1 | 1 |
| `app-11-terrain.js` | 237 | 17 | 1 | 5 | 0 | 0 | 1 | 3 |
| `app-12-hover.js` | 127 | 11 | 3 | 14 | 0 | 0 | 2 | 6 |
| `app-13-cost.js` | 110 | 15 | 3 | 8 | 0 | 1 | 1 | 4 |
| `app-14-tipping.js` | 65 | 7 | 4 | 1 | 0 | 0 | 0 | 1 |
| `app-15-passport2.js` | 50 | 5 | 4 | 5 | 0 | 0 | 1 | 3 |
| `app-16-facts.js` | 53 | 6 | 1 | 1 | 0 | 0 | 0 | 1 |
| `data-cities.js` | 5320 | 0 | 0 | 4 | 0 | 1 | 0 | 1 |
| `data-detail.js` | 24235 | 6 | 6 | 0 | 0 | 0 | 0 | 0 |
| `data-admin2.js` | 41145 | 2 | 2 | 3 | 0 | 0 | 1 | 2 |
| `index.html#inline` | 10 | 1 | 0 | 0 | 0 | 0 | 0 | 0 |
| total | | 744 | 388 | 723 | 72 | 35 | 206 | 119 |

Distinct names across files: 57 reassigned, 29 changed in place, 122 tested with `typeof`.
Owners of the 57 reassigned names: `app.js` 49 (for example `map`, `activeMonth`,
`selectedNationality`, `_featureClicked`, `geojsonLayer`, `_tripPins`), `app-02-map.js` 4 (`_ttX`,
`_ttY`, `pinnedCountries`, `_naOpenCompare`), `app-08-ui.js` 2, `app-04-markers.js` 1,
`app-07-sections.js` 1. Two kinds of "declared twice" are not bugs: `_distUnit`, `_elevUnit`,
`_rainUnit`, `_tempUnit` are re-exported by `window._x =` in `app-05-layers.js`, and
`updateURLState` is wrapped by `na_patchURLState` in `app-09-boot.js`.

Bytes (raw / gzip level 6, MEASURED with Python `gzip`): `data.js` 494,576 / 124,355;
`data-cities.js` 1,258,221 / 121,611; `data-detail.js` 930,093 / 231,690; `data-admin2.js`
2,256,914 / 447,743; `app-10-i18n.js` 196,811 / 60,524; `app.js` 54,993 / 19,661; `app-02` to
`app-09` together about 163,000 gzip; `lib/leaflet.js` 147,552 / 42,650; `data/countries.geojson`
3,590,255 / 1,233,032; `data/admin1.geojson` 8,696,794 / 2,716,779.

## 2. Constraints the numbers impose

1. **Classic scripts may keep cross-file reassignment; ES modules may not.** All classic scripts
   share one global lexical scope, so `map = ...` in one file and a read in another works today. An
   ES module cannot reassign an imported binding, so under ES modules every one of the 57 names
   needs one owner plus a setter, or a shared state object.
2. **`typeof` guards fail silently.** 206 guarded reads (122 names) assume the provider is a
   global. A module's own top-level names are not globals (MEASURED in JavaScriptCore, section 9),
   so the guard turns false and the feature disappears without an error. Every guard must be
   converted, or its provider must keep publishing on `window`.
3. **`data.js` is not pure data.** `NA_TOKEN` calls `getComputedStyle`, `RC_PALETTES` is built from
   it, and `data-cities.js` and `data-admin2.js` call the `data.js` helpers `rep`, `s12`, `mk`. A
   move to JSON needs a converter that evaluates the literals and an equivalence test.
   `data-detail.js` is the exception: 0 reads from other files, 0 helper calls (`grep -c` gives 0),
   pure literals by its own header.
4. **No minifier can rename the shared names.** Top-level names are the cross-file interface, so
   minification here is whitespace, comments and local renaming only.
5. **GitHub Pages serves only the current tree.** `sw.js` uses `skipWaiting` and `clients.claim`,
   deletes old caches on activate, and passes a 404 through. An open old page that lazily asks for a
   file the new release removed or renamed gets a 404; one that asks for a stable name gets the new
   release's file.
6. **The site is a branch deploy.** Pages serves the repository as committed, so any build step must
   either commit its output, or move deployment to GitHub Actions (owner settings change), or wait
   for the Cloudflare move (NA-09).

## 3. Module map (target)

"Owns" lists the reassigned or mutated shared names the module is the single writer of after the
split; every other module reads them only. Today several files write names they do not own (for
example `_featureClicked` is written by `app-02` to `app-05`); NA-16 routes those writes through the
owner's setter (for example `na_setFeatureClicked(v)`).

| Module | Today | Owns (single writer) | Reads from | Boundary after the split |
|---|---|---|---|---|
| shell | `na-boot.js`, `na-update.js`, `na-viewport.js` | nothing shared (1 read in total) | none | unchanged; already independent |
| core state | `app.js` | the 49 names listed in section 1, units, storage (`NA_LS`, `NA_SS`), `_t` | `data` core tables | the only writer of map, layer, month, nationality and trip state; publishes setters |
| map | `app-02-map.js` | `_ttX`, `_ttY`, `pinnedCountries`, `_naOpenCompare` | core, data, layers | creates the Leaflet map and basemap; no layer styling |
| style | `app-03-style.js` | none | core, data layer tables, markers, tooltip, admin2 | choropleth styling per layer; reads a layer table only after its loader resolved |
| markers | `app-04-markers.js` | `_glyphHTMLCache` | core, data, detail (`COUNTRY_INTEL`, `TIPPING_DETAIL_DATA`) | city, beach, border markers; tables by layer |
| layers | `app-05-layers.js` | `window._distUnit` and the other unit re-exports move to core | core, data | layer switching and preferences; calls the loader before a layer draws |
| tooltip and dossier | `app-06-tooltip.js` | none | 14 providers, the widest reader | country tooltip and dossier; candidate for lazy load on first open in a later step |
| sections | `app-07-sections.js` | `_pendingView` | core, data, detail (`VACCINE_DATA`, `COUNTRY_FACTS`) | dossier sections; `updateURLState` moves to core so boot does not depend on it |
| ui and loader | `app-08-ui.js` | `_naDossierWantsDetail`, `_naSearchStale` | core, data, i18n | panels, search, the post-boot chain and the loader (`NA_LOAD`) |
| boot | `app-09-boot.js` | none (writes go through setters) | 10 providers | boot order and navigation only |
| i18n | `app-10-i18n.js` | extends `_I18N` in place | core | one JSON per language under `data/i18n/`; `_STRINGS` (`app.js:661`, A3) deleted |
| leaves | `app-11` to `app-16` | none | 1 to 6 providers each | stay classic and eager until measurement shows a lazy load pays for its extra request |
| data core | `data.js` (part) | none (read-only) | none | `data/core.json` plus a small `data-code.js` for `NA_TOKEN`, `RC_PALETTES`, `rep`, `s12`, `mk` |
| data per layer | `data.js` (rest) | none | none | one JSON per layer family (section 4) |
| detail | `data-detail.js` | none | none | `data/detail.json` (first slice) |
| cities | `data-cities.js` | mutates `CITIES` | `data.js` helpers | `data/cities.json` via the converter |
| admin2 | `data-admin2.js` | none | `data.js` helpers, `renderAdmin2Styles` hook | `data/admin2.json` via the converter; the tail hook becomes the loader's callback |

## 4. Load plan

Triggers: **boot** (needed before first paint), **post-boot** (the existing chain in `app-08-ui.js`,
after the load event and the country polygons), **layer** (first switch to that layer, or a layer
restored from the address or storage at boot), **zoom** (zoom 6 or more), **first use** (first open
of a panel or dossier), **language** (a language other than English is active).

Service worker columns: **CORE** means precached at install and renamed per release (today's model);
**runtime** means cached network-first on first fetch, the current rule for `data/*`.

| Item | Trigger | First paint needs it | Service worker |
|---|---|---|---|
| `index.html`, the five style sheets, fonts, icons | boot | yes | CORE |
| `na-boot.js`, `na-update.js`, `na-viewport.js` | boot | yes | CORE |
| `lib/leaflet.js` | boot | yes | CORE |
| core, map, style, markers, layers, tooltip, sections, ui, boot (`app.js` to `app-09`) | boot | yes (tooltip and sections are later candidates for first use) | CORE |
| leaves `app-11` to `app-16` | boot (small; see section 3) | no | CORE |
| `data-code.js`, `data/core.json` (`LAYERS`, `RC`, `CD`, `PASSPORT_NATIONALITIES`, `COUNTRY_CENTERS`, names, months) | boot | yes | CORE |
| `data/countries.geojson` | boot (after the overlay) | yes | CORE (unchanged) |
| per-layer JSON: visa (`VISA_DATA` with additions), cost (`COST_DETAILS` with additions), climate (`CLIMATE_ZONES`, `CD_CLIMATE_ADDITIONS`), events (`COUNTRY_HOLIDAYS`, `SEASONAL_EVENTS`), beaches (`BEACHES`), borders (`BORDERS`), the `CD_*` score tables | layer | only for a restored layer | CORE if the NA-15 A4 decision is "precache small files", otherwise runtime |
| `CD_A1` (63,940 raw), `ADMIN1_SEARCH` (19,852 raw) | first region shading (`initAdmin1Choropleth` in `app-03-style.js`) for `CD_A1`; first search focus for `ADMIN1_SEARCH` | no | runtime |
| `data/i18n/<lang>.json` | language: at boot when the stored language is not English, else on a language switch | yes for a non-English visitor (load before first text, so no English flash) | runtime; the active language is also stored by the worker on first fetch |
| `data/cities.json` | post-boot, or first city search | no | runtime |
| `data/detail.json` | post-boot step 2, or first dossier open (as `data-detail.js` today) | no | runtime |
| `data/admin2.json` | zoom 6 or more, or idle prefetch | no | runtime |
| `data/admin1.geojson` | idle prefetch | no | runtime (unchanged) |
| `connectivity`, `safety`, `history`, `terrain`, `facts`, `visitors` JSON | layer or first use (unchanged) | no | runtime (unchanged) |

Eager bytes before and after, ESTIMATED by the method in this line: today's eager JS is 390,808
bytes gzip (all eager JS files summed). Moving every `data.js` table except the core set out of the
first paint removes most of `data.js`'s 124,355 gzip bytes, and loading one language instead of
`app-10-i18n.js` removes most of its 60,524. The core set is not yet sized; NA-16 measures it.
`data/countries.geojson` (1,233,032 gzip) stays the largest first-visit item and is outside NA-16;
a simplified boundary file is a separate idea (risk R6).

## 5. Mechanism: how modules load (two options, one recommended)

**Option 1, recommended now: classic scripts and JSON behind one loader.** Keep classic scripts.
Add `NA_LOAD(name)` in `app-08-ui.js`, which returns a Promise, injects a script or fetches a JSON
file once, assigns JSON tables to `window.NAME` (so every existing `typeof` guard keeps working),
and is the only lazy entry point. Today's `_naEnsureCities` and `_naEnsureDetail` become calls to it.
Cross-file reassignment keeps working, so no state rewrite is needed before the first slice.
Boundaries are enforced by a guard instead of the language: `scripts/modules.json` lists each
module's files, trigger and allowed imports, and `list_cross_globals.py --check` fails CI on a
cross-file name that the manifest does not declare (the current 744 declarations become the
baseline, so it can only shrink).

**Option 2, later: native ES modules with `import()`.** Real boundaries from the language, but every
one of the 57 reassigned names needs an owner and setter first, every one of the 122 guarded names
needs converting, and modules are always strict (`app-split.md` already added `'use strict'`, so
that part is done). A migration order exists: a module can read classic top-level names but not the
reverse (MEASURED, section 9), so leaves could convert first. Recommended only after Option 1 has
the manifest guard and the state owners in place.

**One manifest drives everything.** `scripts/modules.json` (build input only, not shipped) is read by
a generator, `scripts/build_pages.py`, which writes the script tags in `index.html`, the CORE list in
`sw.js` and the loader's table of URLs; `scripts/app_source.py` reads its file order from the manifest
instead of the `app-[0-9][0-9]-*.js` glob (which would miss a module moved into a folder). A guard
regenerates and compares, so a hand edit to any of the three fails CI. New root files still need a
`!/name` line in `.gitignore` and an entry in `scripts/test_tracked_paths.py`.

## 6. Minify step

Context: this Mac has no Node; CI's ubuntu runner has Node (`check_js_syntax.py` uses `node --check`).
Saving, ESTIMATED by stripping full-line comments, leading comment blocks, indentation and blank
lines over today's files: all eager JS 390,808 to 313,838 bytes gzip (19.7 percent less); the code
files `app.js` to `app-09` about 182 KB to about 131 KB gzip; `app-10-i18n.js` only about 2 percent
(60,524 to 59,195). Lazy loading (section 4) removes more bytes from the first paint than minifying.

| | Option A: stdlib Python, output committed | Option B: esbuild or terser in CI |
|---|---|---|
| Where it runs | locally (`python3`) and again in CI as a check | CI only |
| What it does | removes comments and indentation, keeps a newline wherever the source had one (no automatic-semicolon hazard), no renaming; also concatenates the eager group into one file | full minify including local renaming; esbuild ships a native binary per platform |
| Deploy | works on today's branch deploy: generated files are committed next to the sources | needs Pages deploy through Actions (owner settings change) or the NA-09 Cloudflare build |
| Supply chain | none new | a pinned binary or npm package with a checksum |
| How a broken build is caught | a token test: the lexer from `list_cross_globals.py` must give the same token stream for source and output, minus comments; then `node --check` | `node --check` and the smoke suite |
| Extra gain over A | none | local renaming; ESTIMATED small, since shared names cannot be renamed |

**Recommendation: Option A, and only after lazy loading is measured.** Ship lazy data first; add
Option A only when a 4-or-more-run measurement (section 8) shows a gain larger than the A/A noise.
Revisit Option B once NA-09 gives a build step. Both keep these derived and guarded:

- `version.json`, the `sw.js` cache name and `na-update.js` VERSION: raised together by
  `python3 scripts/bump_version.py`; `check_update_delivery.py` fails a change to a shipped file
  without a new version. Generated files are shipped files, so the guard covers them unchanged.
- The `sw.js` CORE list: generated from `scripts/modules.json` and compared in CI.
- The CSP inline hash: the build never touches the inline block in `index.html`;
  `test_csp_policy.py` recomputes the SHA-256 on the built `index.html`.
- Guards keep reading the readable sources through `scripts/app_source.py`; a new guard,
  `scripts/test_build_output.py`, rebuilds into a temporary folder, compares with the committed
  output, runs the token test, and runs `check_js_syntax.py`, `test_csp_policy.py` and
  `check_update_delivery.py` against the built tree. The smoke suite on the built tree needs NA-04
  (smoke in CI) and is a dependency, not part of this design.

## 7. Update safety

- **Stable file names, no content hashes.** With hashed names an open old page asks for
  `x.<oldhash>.js`, which Pages no longer serves (constraint 5). The release lives in `sw.js`'s cache
  name and `version.json`, as today.
- **Release stamp on every lazy file.** A lazy script starts with `NA_MODULE('cost', 100, fn)` and a
  JSON file carries `"release": 100`. `NA_LOAD` compares it with its own release. On a mismatch, a
  network error or a 404 it does not run the file; it calls the existing `na-update.js` path: reload
  only when `unsavedInput()` is false, otherwise show "Save your text first". This also covers the
  case where a stable name now holds the next release's file.
- **One release of grace for a renamed file.** When a slice replaces a file (for example
  `data-detail.js` by `data/detail.json`), the old file stays deployed for one release, so an open
  release-99 page that has no stamp check still finds it. The next slice deletes it.
- **Old addresses and Home Screen installs.** No address changes: `sw.js` keeps its name and scope,
  `manifest.json` keeps its relative `start_url`, the `/Nomadic-Almanac/` redirect page is untouched,
  and `na-update.js` still checks `version.json` on every return to the app. Proof on a real phone
  is part of NA-15 ("old-address update proof").
- **Nothing typed is lost.** No step adds an automatic reload outside the `unsavedInput()` check.
- **Storage is additive.** The split moves no stored key. A new key is added beside the old one, the
  old one is still read as a fallback, and no key is deleted for at least two releases.
- **Offline.** Every module needed for first paint and every lazy script stays in CORE. Lazy data
  follows the NA-15 A4 decision; until then a layer whose data cannot load says so, which is the
  current behaviour for `data/*` JSON.

## 8. Measurement plan

What "phone" means here: 375 x 812 with 4x CPU throttling in headless Chrome is a lab stand-in for
a phone, not a phone. First visit only: `lcpbench.py` uses a fresh profile per run, so the cost of a
repeat visit with a warm service worker is UNKNOWN until a warm mode exists. No old speed figure is
quoted anywhere in this design; the baseline is measured fresh at the start of NA-16.

Link shaping is done by the server (`--mode server`: every response, page and worker alike, through
one 1.6 Mbit/s bucket with 150 ms round trip), because the project measured earlier that DevTools
throttling does not reach service worker traffic (CLAUDE.md, Known facts). No three outside sources
confirm that claim (section 9), so it rests on the project's own note.

Steps (headless Chrome over CDP needs the tool sandbox off; run in the background, a run takes
several minutes):

1. Build the two trees side by side, outside the repository:

```bash
git -C "/Users/zim/Claude Code" worktree add /private/tmp/na-base main
git -C "/Users/zim/Claude Code" worktree add /private/tmp/na-new BRANCH
```

2. Load gate: run only when the Mac is quiet (at most 3 Chrome-driving sessions; 1-minute load
   average below the core count), and record it before and after:

```bash
uptime; sysctl -n hw.ncpu
```

3. A/A and A/B in the same interleaved run, so the noise is measured in the same session (the base
   tree twice under two names, 5 runs each, interleaved per round):

```bash
python3 ~/Library/Caches/nomadic-audit/lcpbench.py --runs 5 --mode server --cpu 4 --out /private/tmp/na-bench.json base=/private/tmp/na-base base2=/private/tmp/na-base new=/private/tmp/na-new
```

4. Read the MEDIANS table (LCP, FCP, TBT, longest task, bytes). The noise figure is the A/A gap,
   `|median(base) - median(base2)|`, for each metric, quoted next to every delta. A delta counts
   only when `|median(new) - median(base)|` is larger than twice the A/A gap; otherwise the result
   is "no change beyond noise".
5. Repeat step 3 with `--mode cdp` (no link shaping) to separate CPU cost from transfer cost.
6. Record the tree SHAs, `uptime` lines, the command, the full table and the per-run values in
   `docs/NA-16-measurement.md`. Remove the two worktrees afterwards.

## 9. Leaders: how large map apps ship modules

Source rule: three independent sources for a fact; pages from one vendor count as one. All pages
were read through a summarising fetch; paraphrases are summaries.

| Practice | Sources | Status | What was taken |
|---|---|---|---|
| Google Maps JavaScript API: the bootstrap loader loads no library; code calls `google.maps.importLibrary("name")` per library, on demand | [libraries](https://developers.google.com/maps/documentation/javascript/libraries), [dynamic loading](https://developers.google.com/maps/documentation/javascript/dynamic-loading), [Maps Platform blog](https://cloud.google.com/blog/products/maps-platform/more-control-loading-maps-javascript-api) | ESTIMATED (one vendor) | `NA_LOAD(name)`: one entry point, a Promise per named module, core first and features on demand |
| Google's Closure Compiler emits chunks at dynamic import points, shared code moves to a common parent chunk | [Closure wiki](https://github.com/google/closure-compiler/wiki/Chunk-output-for-dynamic-loading), [ClojureScript guide](https://clojurescript.org/guides/code-splitting), [closure-calculate-chunks](https://www.npmjs.com/package/closure-calculate-chunks) | tool behaviour: 3 sources; that Google Maps itself ships this way: not found | shared code stays in the eager core, a lazy module holds only what one feature uses |
| Leaflet: one built file with a global `L` next to an ES module build, minified with source maps; built with Rolldown on `main` (the self-hosted 1.9.4 may differ) | [package.json](https://github.com/Leaflet/Leaflet/blob/main/package.json), [rolldown-config.js](https://raw.githubusercontent.com/Leaflet/Leaflet/main/build/rolldown-config.js) | ESTIMATED (one repository) | Option 1 now (classic global build) with Option 2 (modules) as a later second output, the same path Leaflet offers |
| OpenStreetMap website: Rails asset pipeline (Sprockets) with content digests in file names | [Gemfile](https://github.com/openstreetmap/openstreetmap-website/blob/master/Gemfile), [assets.rb](https://github.com/openstreetmap/openstreetmap-website/blob/master/config/initializers/assets.rb), [Rails guide](https://guides.rubyonrails.org/v7.2/asset_pipeline.html) | ESTIMATED (OSM's live output not checked) | the opposite choice, on purpose: digest names need old files to stay served; Pages serves only the current tree, so this design keeps stable names plus a release stamp |
| Workbox precache manifest of `{url, revision}`; only changed entries are fetched on install | [Workbox precaching](https://developer.chrome.com/docs/workbox/modules/workbox-precaching), [web.dev](https://web.dev/precache-with-workbox), [Philip Walton](https://philipwalton.com/articles/cascading-cache-invalidation/) | ESTIMATED (one vendor plus one loosely related) | the CORE list is generated from one manifest; per-file revisions are not needed while the whole cache is renamed per release |
| PRPL and route or feature code splitting | [PRPL](https://web.dev/articles/apply-instant-loading-with-prpl), [code splitting](https://web.dev/articles/reduce-javascript-payloads-with-code-splitting), [MDN modules](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules) | ESTIMATED (two independent) | first paint gets only what it renders; the worker precaches the rest; layers load on first use |
| Lab metrics vary without code changes; use the median of several runs (5 runs about twice as stable as 1) | [Lighthouse variability](https://github.com/GoogleChrome/lighthouse/blob/master/docs/variability.md), [dev.to](https://dev.to/rozenmd/how-to-choose-a-median-result-when-running-google-lighthouse-multiple-times-460d) | ESTIMATED (two independent) | medians of 5 interleaved runs, no concurrent runs on one machine, and an A/A noise figure measured in the same run |
| Non-async module scripts run in document order with `defer` scripts, after parsing | [HTML spec](https://html.spec.whatwg.org/multipage/scripting.html), [Jake Archibald](https://jakearchibald.com/2017/es-modules-in-browsers/), [javascript.info](https://javascript.info/modules-intro) | confirmed (3 independent) | Option 2 can convert files one at a time without changing execution order |
| A module's own top-level names are not globals; a module can read a classic script's top-level `const` and `let` | [javascript.info](https://javascript.info/modules-intro), [MDN modules](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules), [WebKit r259835](https://trac.webkit.org/r259835) | ESTIMATED outside; MEASURED locally in JavaScriptCore (below) | constraint 2 and the leaves-first order of Option 2 |
| Dynamic `import()` on iOS Safari 11.1 and later | [caniuse import()](https://caniuse.com/es6-module-dynamic-import), [caniuse esm](https://caniuse.com/esm), [MDN modules](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules) | ESTIMATED (caniuse counts once) | Option 2 is possible on current phones; not needed for Option 1 |
| esbuild `--minify` covers whitespace, syntax and local identifiers and ships a native binary per platform; terser is a compressor and mangler | [esbuild API](https://esbuild.github.io/api/#minify), [esbuild install](https://esbuild.github.io/getting-started/), [terser](https://terser.org/) | ESTIMATED (one source per tool) | Option B's supply-chain cost (a platform binary to pin) |
| DevTools network throttling does not slow service worker traffic | [msw discussion](https://github.com/mswjs/msw/discussions/804), [DebugBear](https://www.debugbear.com/blog/chrome-devtools-network-throttling), [Chrome docs](https://developer.chrome.com/docs/devtools/request-conditions) | not confirmed outside (indirect only) | not relied on as a fact; server shaping is used anyway |

Local test, JavaScriptCore on this Mac, 2026-12-10: a classic script declaring `const X`, `let Y`
and `function F` then `import()`ing a module; the module printed `42 1 2 function` (it read all
three), and afterwards the classic script saw `typeof G` and `typeof Z` (the module's own function
and export) as `undefined`.

## 10. First slice and the order after it

**NA-16a: `data-detail.js` becomes `data/detail.json`.** Chosen because the file reads nothing from
other files, calls no helper, is already loaded lazily, and every reader already guards with
`typeof` (MEASURED, section 1). It is not small (231,690 bytes gzip), so it is a real test of the
loader and the update path.

- Files: `scripts/build_detail_json.py` (evaluates `data-detail.js` with `jsc` locally or Node in CI,
  writes `data/detail.json` with `"release"` and the six tables); `data/detail.json` (generated);
  `app-08-ui.js` (`_naEnsureDetail` fetches the JSON, assigns the six tables to `window`, then calls
  `_naDetailArrived` as today; the release stamp check from section 7); `sw.js` (no CORE change:
  `data/detail.json` is runtime-cached like other `data/*`, unless NA-15 A4 says precache);
  `scripts/test_detail_json.py` (the JSON parses, holds the six tables, and equals the evaluated
  `data-detail.js` while that file still exists); `scripts/check_file_sizes.py` (no change yet);
  then `python3 scripts/bump_version.py`.
- `data-detail.js` stays deployed and in CORE for this one release (section 7) and is deleted, with
  its ceiling, in NA-16b.
- Done when: the equivalence test passes; a dossier for the same 5 countries shows the same facts,
  phrases, vaccines, tipping and intel text before and after (text diff from the smoke driver at
  1440 and 375); smoke 16 of 16 at both widths; an open release-N page with the file removed
  reloads or shows the banner instead of breaking; the 4-or-more-run measurement of section 8 is
  recorded with its noise figure.
- Rollback: `git revert` of the merge commit on a branch, then `python3 scripts/bump_version.py`
  (a plain revert fails `check_update_delivery.py`), PR, merge on green.
- Stacked on: NA-15 (it changes `sw.js` and the offline rule for `data/*`).

**After it, strictly one at a time** (each touches `sw.js`, `version.json` or `index.html`, so none
run in parallel):

1. NA-16b: delete `data-detail.js` and its ceiling; add `NA_LOAD` and the release stamp; move
   `_naEnsureCities` and `_naEnsureDetail` onto it.
2. NA-16c: `scripts/modules.json`, `scripts/build_pages.py` and the compare guard; `app_source.py`
   reads the manifest. Byte-identical `index.html` and `sw.js`.
3. NA-16d: `list_cross_globals.py --check` in CI with today's counts as the ceiling.
4. NA-16e: i18n per language JSON; delete `_STRINGS` (A3). Needs NA-14 (keys filled) first.
5. NA-16f: `data.js` split: `data-code.js`, `data/core.json`, then one layer family per PR
   (visa, cost, climate, events, beaches, borders, `CD_*` scores, `CD_A1`, `ADMIN1_SEARCH`), each
   with a converter and an equivalence test (prior art: `cities_equiv.py` and `holiday_equiv.py` in
   `~/Library/Caches/nomadic-audit/`).
6. NA-16g: `data-cities.js` and `data-admin2.js` to JSON with the converter.
7. NA-16h: single writers: route the cross-file writes of the 57 names through owner setters.
8. NA-16i: minify Option A for the eager group, only if section 8 shows a gain beyond noise.
9. NA-16j: lower the ceilings in `check_file_sizes.py` to the new sizes.

## 11. Risks and open decisions

Risks, one line each with the mitigation:

- R1: a `typeof` guard turns false and a feature vanishes silently: keep `window` publishing in
  Option 1; `--check` guard; convert guards before any ES module step.
- R2: the converter changes a value: equivalence test per table before the JS file is deleted.
- R3: an open old page loads a file from a newer release: release stamp plus the `na-update.js` path.
- R4: a non-English visitor sees English first: the language file loads at boot, before first text.
- R5: measurements on a loaded Mac mislead: load gate, A/A in the same run, delta must beat twice the
  noise.
- R6: `data/countries.geojson` (1.2 MB gzip) dominates the first visit and is outside NA-16: record
  as a separate idea, measure before any work.
- R7: a hand-written minifier breaks a regular expression or template: token-equivalence test and
  `node --check` in CI, and Option A ships only after lazy data.

Decisions for the owner (also on the OWNER DESK, 2026-12-10):

- D1 Build and deploy path for minify: (a) committed build output on today's deploy (Recommended),
  (b) switch Pages to deploy from GitHub Actions, (c) wait for the Cloudflare move, You decide.
- D2 Module system: classic scripts with one loader now, ES modules later (Recommended), or ES
  modules now, You decide.
- D3 Keep a replaced file deployed for one release so open old pages do not break: yes
  (Recommended), no, You decide.

## Appendix A: every `data.js` name and its trigger

MEASURED: names and readers from `python3 -I scripts/list_cross_globals.py --json`; bytes are the
source text from the declaration to the next top-level declaration (so they include any code in
between), gzip level 6. `RC2` is declared on the same line as `RC`. Code names stay JavaScript;
every other name becomes JSON. The `CD_*` score tables are small, so they may share one file per
layer group; NA-16f decides the grouping from a measurement.

| Name | Raw bytes | Gzip bytes | Read by | Trigger |
|---|---:|---:|---|---|
| `CD_A1` | 63,940 | 16,127 | 03-style | first region shading (`initAdmin1Choropleth`) |
| `CD` | 46,932 | 4,175 | 03-style, 04-markers, 05-layers, 06-tooltip, 07-sections | core: `data/core.json` (boot) |
| `BEACHES` | 42,352 | 13,385 | 04-markers, 06-tooltip | layer: beaches |
| `VISA_DATA_ADDITIONS` | 37,083 | 2,460 | none outside `data.js` | merged into `VISA_DATA` by the converter |
| `CLIMATE_ZONES` | 34,859 | 8,458 | 05-layers | layer: climate zones |
| `BORDERS` | 32,816 | 10,312 | 04-markers | layer: borders |
| `COUNTRY_HOLIDAYS` | 27,950 | 6,595 | 05-layers, 07-sections | layer: events and holidays, or first dossier open |
| `VISA_DATA` | 27,454 | 2,606 | 03-style, 06-tooltip | layer: visa, or a nationality set (the tooltip reads it) |
| `COST_DETAILS_ADDITIONS` | 27,419 | 6,772 | none outside `data.js` | merged into `COST_DETAILS` by the converter |
| `ADMIN1_SEARCH` | 19,852 | 7,430 | 09-boot | first search focus |
| `CD_CLIMATE_ADDITIONS` | 17,093 | 5,442 | none outside `data.js` | merged into `CD_CLIMATE` by the converter |
| `SEASONAL_EVENTS` | 14,272 | 5,746 | 04-markers, 05-layers | layer: events and holidays, or first dossier open |
| `DESCS` | 11,012 | 4,412 | 05-layers | first use: layer panel or layer description |
| `CD_A1_ALIAS` | 10,705 | 2,051 | 03-style | first region shading (`initAdmin1Choropleth`) |
| `ALTITUDE_DATA` | 9,898 | 3,353 | 07-sections | first dossier open |
| `COUNTRY_EVENTS` | 6,525 | 2,918 | 05-layers | layer: events and holidays, or first dossier open |
| `COST_DETAILS` | 6,480 | 2,089 | app, 02-map, 05-layers, 07-sections, 08-ui, 13-cost | core: `data/core.json` (boot) |
| `CD_CLIMATE` | 6,182 | 2,106 | 02-map, 05-layers, 07-sections, 08-ui | core: `data/core.json` (boot) |
| `CD_CANNABIS` | 6,120 | 2,223 | 03-style, 07-sections | layer: the matching score layer (and dossier rows in `app-07`) |
| `NYPD_PRECINCTS` | 4,648 | 922 | 08-ui | first use: live crime panel |
| `LAYERS` | 4,639 | 1,871 | app, 02-map, 04-markers, 05-layers, 06-tooltip, 07-sections, 09-boot, 12-hover | core: `data/core.json` (boot) |
| `SAFETY_NOTES` | 4,530 | 2,046 | 05-layers, 07-sections | layer: safety, or first dossier open |
| `COUNTRY_CAPITALS` | 2,577 | 1,483 | 04-markers, 06-tooltip | core: `data/core.json` (boot) |
| `COUNTRY_TIMEZONES` | 2,288 | 917 | 07-sections | first dossier open |
| `CD_TIMEZONE` | 2,233 | 1,088 | 03-style, 05-layers | layer: the matching score layer (and dossier rows in `app-07`) |
| `CD_FEMALE_SAFETY` | 2,095 | 1,096 | 03-style, 07-sections | layer: the matching score layer (and dossier rows in `app-07`) |
| `CD_KIDS` | 1,645 | 861 | 03-style, 05-layers | layer: the matching score layer (and dossier rows in `app-07`) |
| `CD_COST` | 1,585 | 806 | 03-style, 05-layers, 08-ui | layer: the matching score layer (and dossier rows in `app-07`) |
| `LAYER_LABELS` | 1,533 | 719 | 05-layers, 06-tooltip, 08-ui, 12-hover | core: `data/core.json` (boot) |
| `CD_SAFETY` | 1,449 | 735 | 03-style, 05-layers, 07-sections, 08-ui | layer: the matching score layer (and dossier rows in `app-07`) |
| `CD_INTERNET` | 1,408 | 694 | 03-style, 05-layers, 07-sections, 08-ui | layer: the matching score layer (and dossier rows in `app-07`) |
| `TERRITORIES` | 1,386 | 633 | 03-style | core: `data/core.json` (boot) |
| `CD_PARKS` | 1,292 | 641 | 03-style | layer: the matching score layer (and dossier rows in `app-07`) |
| `PASSPORT_NATIONALITIES` | 1,084 | 630 | app, 05-layers, 06-tooltip, 07-sections, 09-boot, 15-passport2 | core: `data/core.json` (boot) |
| `CD_MALARIA` | 944 | 544 | 03-style, 07-sections, 08-ui | layer: the matching score layer (and dossier rows in `app-07`) |
| `CD_ENGLISH` | 825 | 442 | 03-style, 07-sections | layer: the matching score layer (and dossier rows in `app-07`) |
| `BEST_TRAVEL_RANGE` | 809 | 366 | 06-tooltip | core: `data/core.json` (boot) |
| `CD_HEALTHCARE` | 749 | 411 | 02-map, 03-style, 07-sections, 08-ui | layer: the matching score layer (and dossier rows in `app-07`) |
| `CD_TAPWATER` | 727 | 410 | 02-map, 03-style, 07-sections | layer: the matching score layer (and dossier rows in `app-07`) |
| `CD_NOMAD` | 707 | 389 | 03-style, 07-sections | layer: the matching score layer (and dossier rows in `app-07`) |
| `CURRENCY` | 704 | 443 | 04-markers, 06-tooltip, 07-sections | core: `data/core.json` (boot) |
| `CD_TIPPING` | 694 | 348 | 03-style, 04-markers | layer: the matching score layer (and dossier rows in `app-07`) |
| `CD_NIGHTLIFE` | 584 | 338 | 03-style | layer: the matching score layer (and dossier rows in `app-07`) |
| `CD_SCAM` | 553 | 319 | 03-style, 07-sections, 08-ui | layer: the matching score layer (and dossier rows in `app-07`) |
| `CD_AIRQUALITY` | 534 | 332 | 03-style, 07-sections | layer: the matching score layer (and dossier rows in `app-07`) |
| `MONTHS_F` | 495 | 287 | 02-map, 04-markers, 05-layers, 07-sections, 08-ui | core: `data/core.json` (boot) |
| `bch` | 468 | 301 | none outside `data.js` | code: `data-code.js` (boot) |
| `ISO2_TO_ISO3` | 453 | 302 | 03-style | core: `data/core.json` (boot) |
| `BEST_TRAVEL_MONTH` | 393 | 279 | none outside `data.js` | delete candidate: no reader in any file (checked in NA-16f) |
| `RC_NODATA` | 389 | 223 | 03-style, 04-markers, 12-hover | code: `data-code.js` (boot) |
| `CITIES` | 222 | 70 | 03-style, 04-markers, 09-boot, data-cities | core: empty array at boot, filled by `data/cities.json` (post-boot) |
| `RC_PALETTES` | 200 | 166 | 02-map | code: `data-code.js` (boot) |
| `NA_TOKEN` | 151 | 146 | none outside `data.js` | code: `data-code.js` (boot) |
| `bc` | 116 | 90 | 03-style, 04-markers, 06-tooltip, 09-boot | code: `data-code.js` (boot) |
| `BEST_MONTH_LABEL` | 100 | 101 | none outside `data.js` | delete candidate: no reader in any file (checked in NA-16f) |
| `RC` | 98 | 111 | 02-map, 03-style, 04-markers, 05-layers, 07-sections, 08-ui, 12-hover | code: `data-code.js` (boot) |
| `MONTHS` | 92 | 93 | 02-map, 05-layers | core: `data/core.json` (boot) |
| `mk` | 83 | 75 | data-cities | code: `data-code.js` (boot) |
| `NA_TOKEN_RAMP` | 75 | 81 | 03-style | code: `data-code.js` (boot) |
| `rep` | 36 | 56 | data-cities, data-admin2 | code: `data-code.js` (boot) |
| `s12` | 25 | 45 | data-cities, data-admin2 | code: `data-code.js` (boot) |
| `RC2` | with `RC` |  | 06-tooltip | code: `data-code.js` (boot) |
