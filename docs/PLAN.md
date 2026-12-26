# Nomadic Almanac: remaining-work plan

Written 2026-11-30 from: `docs/HANDOFF.md`, `nomadic-almanac-master-build-prompt.md` (the 13-gate spec, June 2026), the archived project notes, and a grep inventory of `origin/main` at `05ab0d2`. The inventory counts keyword hits only; slice 1 replaces it with a verified gate matrix.

## Where the project stands (facts)

Header refreshed 2026-12-09 (slice NA-02): the release and line-count bullets carry their measurement source. Bullets without a 2026-12-09 date are the 2026-11-30 snapshot and are historical (for example the worktree and branch counts).

- Live at nomadicalmanac.com, static PWA on GitHub Pages, release 99 (`version.json`, 2026-12-09). Leaflet map with keyless Esri tiles (the spec assumes Mapbox GL; see decision D1).
- Line counts (`wc -l`, `main` at 1c33859, 2026-12-09): `app.js` 895 (the program is `app.js` plus `app-02-map.js` to `app-16-facts.js`, largest 1,464), `style.css` 1,181 (split into five style files), `index.html` 1,191; data tables `data*.js` 4,520, 5,319, 24,234 and 41,144 are over the 1,500 rule and carry ceilings in `scripts/check_file_sizes.py`. Smoke 16 of 16 at 1440 and 375 on release 99: `docs/NA-01-proof-release-99.md`. LCP and TBT on release 99: UNKNOWN, no measurement file.
- Built and shipped: layers `cost`, `elevation` (altitude data only), `english`, `health`, `nomad`, `safety`, `tipping`, `weather`; visa data and nationality selector; visitors layer (country level; region on, list blank); update delivery (version line, return-to-app update check, `/Nomadic-Almanac/` redirect); CSP without inline scripts; three CI workflows (`refresh-visitors`, `tile-check`, `update-delivery`).
- Keyword hits suggest partial work on: trip planner/dossier (67 hits), compare (81), phrasebook (23), vaccines (28), malaria (29), advisories (7). Not verified that any of these meets its gate.
- No hits at all for: hillshade, contours, hypsometric tint, ocean trenches, `ESTIMATED` labelling, data-age banner, a history/timeline layer (2 hits), barometer or animated compass loader.
- No project `CLAUDE.md`, no `docs/PLAN.md` until this file. No open PRs. 46 worktrees and 37 remote branches exist.

## Slices (in order)

Each slice is one branch and one PR; the owner merges. Done criterion is what must be shown on the real screen (375 px and 1440 px) or in CI, not claimed.

### S0 Foundation (in progress)
- Project `CLAUDE.md` (at most 150 lines) and this plan. Browser check of the map on `main` at 375 and 1440.
- Done when: both files merged; smoke result for `main` recorded in the PR. Measured 2026-11-30 on `origin/main` `05ab0d2`: `interact.py` 16 of 16 at 1440 and at 375, no uncaught JS errors, no sideways scroll.

### S1 Gate matrix (read only)
- For each spec gate 1 to 12, list the exact spec items, where each lives in code, and verdict: done, partial, missing. Include the data source actually used and whether it is dated.
- Done when: `docs/GATES.md` lists every spec item with a verdict and a file:line, and the plan below is re-ordered by it.

### S2 Guards and file shape
- Add a file-size guard and a CI job that runs every guard even after one fails. Split `app.js` by feature into modules loaded lazily, starting with the layer it blocks next. No behaviour change.
- Status: guard, CI job and red-test fix shipped (PR 87). `app.js` split into ten files under 1,500 lines, behaviour-neutral, eager and ordered (release 68; `docs/app-split.md`). Lazy loading per layer is NOT done and moves to the slice that first needs it.
- Done when: guard green in CI; smoke suite 16 of 16 at 1440 and 375 before and after; no file over 1,500 lines or an explicit, dated allowlist entry with a split date.

### S3 Release 67 phone follow-up (superseded)
- Overtaken: release 89 is live and the bottom menu and version line have shipped through many releases since. No separate owner check is open; the phone checks that remain are in `docs/SUBSESSIONS.md` SS11.

### S4 Gate 1 gaps
- Status: `country` and `panel=open` shipped in release 69 (dossier opens from a link, writes back on close, ignores bad codes; smoke 16/16 at 1440 and 375). `layer`, `zoom`, `center`, `compare`, `nat` already worked. Open: `month` is 0-indexed vs the spec's 1-12 (owner decision, changing it breaks old links). Loader polish (rose, barometer, unroll, skeleton map) deliberately NOT done: it risks the 4.6 s slow-link LCP and needs its own measured slice.
- Extend the URL hash to `layer`, `country`, `panel`, `zoom`, `center`, `compare` if not complete. Loader polish (compass, progress, unroll) only if S1 says missing, and never at the cost of the 4.6 s slow-link LCP; reduced-motion respected.
- Done when: a shared link restores layer, country and panel at 375 px; tokens block present in `style.css`.

### S5 Gate 2 visa layer completion
- Status: S5a shipped in release 70 (PR below): ESTIMATED/STALE/verified badge rule with test, 300 ms recolour. S5b (release 71, stacked on PR 92): charcoal banned, hatched legend swatch, global freshness line. Remaining: validity, onward ticket, funds, processing time, where to apply (need data, free sources only, ESTIMATED until verified), hover card, hatch on the map itself, passport comparison, land/air/sea.
- Four tiers plus not-admitted, max stay, cost, processing time, "verified month year" badge, stale banner, passport rank widget, two-passport comparison.
- Done when: choropleth recolours for 3 test nationalities; every shown row carries a source date; stale rule tested.

### S6 Gate 4 tipping completion
- Status: S6a shipped in release 72 (stacked on PR 93): calculator with min/typical/generous/total in the country currency, tested on five hand-checked amounts; tip-calc styles fixed (dead selectors replaced). Remaining: 7-tier classification, legally restricted tier, sit-down vs fine dining, what not to do, WageIndicator citation, collapsible sections, USD conversion, hover card (data work, free sources, ESTIMATED).
- Industry depth, service-charge status, quick reference card, currency tip calculator.
- Done when: calculator correct for 5 hand-checked amounts; quick card readable at 375 px.

### S7 Gate 3 cost completion
- Budget-tier calculator, price reference table, home-city comparison (localStorage, guarded), local purchasing power, sample size and date.
- Done when: switching tier changes the breakdown; empty and no-data states render.
- Status: S7a shipped in release 73 (tier switching, breakdown, no-data state). Open: price reference table, home-city comparison, purchasing power, sample size and date (need free sources, D2).

### S8 Gate 7 climate wheel and best month
- 12-month wheel, month drives recolouring, best and worst month, alerts.
- Done when: month 1 to 12 recolours the map; `#month=` round-trips.

### S9 Gate 8 language and connectivity, Gate 9 health
- Complete phrasebook (20 phrases, pronunciation), connectivity figures, plug types; vaccination required versus recommended, disease zones, altitude warning.
- Done when: 20 sampled countries show each panel or an explicit "Data not available".

### S10 Gate 6 safety with ethics mandate
- Four tabs, mandatory Context tab, blue-to-amber scale, reliability flag, three advisories with dates. The spec gives the ethics veto to a role; the owner signs it.
- Done when: no red-dominant palette; Context tab cannot be hidden; sign-off recorded in the PR.

### S11 Gate 5 history layer
- Largest content slice. Origin, 8 to 12 timeline entries, fast facts, cultural identity, honest complexity, per country. Staged: 20 countries first, then batches of 40.
- Done when: first batch merged with three named sources per claim or labelled `ESTIMATED`.

### S12 Gate 10 terrain
- Hypsometric tint, 315 degree hillshade, combined, contours, point elevation, profile tool, peaks, trenches. 3D terrain needs a renderer change (D1).
- Done when: modes toggle at 375 px with no frame drop on a mid phone (measured), and a keyless tile or DEM source is named with its licence.

### S13 Gates 11 and 12 verification
- Trip planner dossier and print view; comparison up to four countries with verdict row and shareable URL. Both appear partly built; S1 decides the work.
- Done when: `#compare=TH,JP,VN&month=10&nat=US` restores the same view.

### S14 Gate 13 sweep
- The nine QA passes, contrast, colour-blind check, reduced motion, console clean, secrets scan, edge cases (disputed territories, Antarctica, ocean).
- Done when: every checklist line has proof or a written reason.

## Round 2 (opened 2026-12-03)

S0 to S14 are merged (release 80, PRs 98 to 113). Every slice below bumps the release, so they are stacked and serial: one open PR at a time. Owner decisions 2026-12-03: split `style.css` by feature (D6), keep `#month=` 0 to 11 (D7), colour clean-up covers map ramps only (D8).

| # | Slice | Done when | Status |
|---|---|---|---|
| R0 | Dossier "Similar" row and "Surprise me" read the right country code; retire `VERIFICATION_PROGRESS.md` | Similar row shows 5 countries for JP; Surprise me picks a country instead of the "No great matches" alert | built, release 81 |
| R1 | Split `style.css` into feature files under 1,500 lines, added to the SW precache | Screenshots before and after match at 375 and 1440; size guard has no `style.css` entry | merged, release 82 |
| R2 | Map colour ramps move to CSS tokens; replace the red-green `RC` ramp with a colour-blind-safe one | Minimum pair delta E above 20 for deuteranopia and protanopia | built, release 83: tokens `--na-rate-*`, guard `test_palette_cvd.py` (default 23.2 and 28.5, high-contrast 32.0 and 33.9, safety 25.4 and 28.7) |
| R3 | Hover card on every layer (desktop hover, nothing new on touch: tap already opens the dossier) | Card shows layer value and source date at 1440; no change at 375 | merged, release 84 (`app-12-hover.js`; layers with no recorded source date say ESTIMATED; country level only) |
| R4 | No-data hatch drawn on the map itself (SVG pattern fill, not only the legend) | Hatched countries visible at 375 and 1440 | merged, release 85 (country and province polygons; counties stay a faint wash for speed) |
| R5 | Cost: home-city comparison (stored through `NA_LS`) and daily budget slider | Changing home city changes the ratio; empty state renders | merged, release 86 (home COUNTRY: price data is country level; `app-13-cost.js`, `test_cost_home.py`) |
| R6 | Tipping: 7 tiers including legally restricted, "what not to do", collapsible sections | 7-tier legend; sections collapse at 375 | merged, release 87 (`app-14-tipping.js`; tiers derived, tier 1 legally restricted has no sourced country yet) |
| R7 | Visa: two-passport comparison (best of both for each destination) | Two nationalities recolour the map to the better tier | merged, release 88 (`app-15-passport2.js`, `nat2=` in the link, `test_passport_pick.py`) |
| R8 | Country facts: area, government, national day, internet domain, UNESCO count, lazy `data/facts.json` from open sources | 20 sampled countries show facts or "Data not available" | built, release 89: area, government and domain from Wikidata (`data/facts.json`, `scripts/build_facts.py`); national day and UNESCO count have no open source reached yet and say "Data not available" |
| R9 | History batch 2: 40 more countries, three sources per claim or ESTIMATED | Batch merged, labels on screen | |
| R10 | Data gaps: phrasebook (46 territories plus EE, GE, AZ, AM, SI), vaccine rows (67 countries), connectivity (24) | Gap counts in the PR body go down, new data lazy JSON only | |

Rules for Round 2: new data goes into lazily loaded `data/*.json`, never into the `data*.js` tables. Free sources only (D2). A `/handoff` after every two shipped slices.

### Standing items (any time, small)
- `scripts/test_visitors_changed.py`: passes on `main` (measured 2026-12-03).
- Dossier "Similar" row: fixed in R0 (release 81).
- Region level shows no names until a US, RU or CN visit or a blank list proves otherwise; confirm the blank list and the first region row.
- Old-address installs (`samuellclemens.github.io`) may not update; unconfirmed on a device.
- `wip/lcp-tbt-experiment` was archived to a git bundle and deleted on 2026-12-02 (speed work stopped 2026-11-10).
- Worktree and branch cleanup lists (46 worktrees, 37 remote branches) for the owner to approve before any deletion.
- RESOLVED 2026-12-08 (NA-P2): the AI assistant code (decision D4: design only) that called the Anthropic API from the browser with a key the visitor typed was removed, with the CSP host; a stored key is purged on next load.

### Audit 2026-12-04 follow-ups (report: `docs/audit-2026-12-04.md`)
Fixed and live: PR 126 (root allowlist, path guard, Leaflet pins), PR 127 (release 90: trip pins, link and stored-state checks, cached copy on server errors), PR 128 (release 91: 44 px touch targets, marker names). Open, each small and stacked on the release chain:

| # | Item | Done when |
|---|---|---|
| A1 | `COUNTRY_CENTERS` gap (95 of 234 codes, unverified count) | Count verified; every code has a centre or a written reason |
| A2 | Overpass fetches check `res.ok` | A failed answer shows the layer's empty state, no uncaught error |
| A3 | Legacy `_STRINGS` block and first `_t` in `app.js` | Proven dead by a search of all 16 scripts, then removed; smoke 16 of 16 |
| A4 | Lazy `data/*.json` offline | Decision: precache the small ones or show "needs a connection"; shown offline at 375 |
| A5 | Compare button alignment in the dossier header | Three header buttons share one top edge (measured) at 375 and 1440 |
| A6 | City dots (12 px) hit area | Hit area 24 px or more without a larger drawn dot, or a written reason |
| A7 | QA-7 data accuracy pass | Each sampled claim has three sources or reads ESTIMATED |
| A8 | `style-src 'unsafe-inline'` | Owner decision first; then a plan for moving inline styles to classes |

### Scores 2026-12-05 (report: `reports/scores-2026-12-05/README.md`, workspace folder, not in the repo)
Lab figures (Lighthouse 13.7.0, headless Chrome, one run, counters blocked): phone 52/100/96/100 (LCP 4.9 s, TBT 2,270 ms, 5.4 MB), desktop 74/96/100/100, security headers 0 of 8. Single runs move by a few points. Slices are stacked (shared version line):

| # | Slice | Done when |
|---|---|---|
| NA1 | Small accessibility items: 44 px tap targets for `#na-hint-faq` and `#na-hint-privacy`; accessible names of `#na-header-logo` and `.mb` month buttons start with the visible text; the one low-resolution phone image | Lighthouse Accessibility 100 on desktop, Best Practices 100 on phone; smoke 16 of 16 at 1440 and 375 |
| NA2 | One measured speed slice: load the big data tables (`data*.js`) only when needed | 4 or more interleaved runs, medians, noise quoted; dropped if the gain is under the noise. **DROPPED 2026-12-05, see below** |
| NA3 | Prepare (not perform) the trial move to Cloudflare Pages: `_headers` with the 8 headers, redirect plan keeping the old address working, owner walkthrough in `docs/` | Files merged; the move itself waits for the owner's steps |

NA2 result (2026-12-05, dropped, no code shipped). Finding: `data-cities.js`, `data-detail.js` and `data-admin2.js` were already out of the first-paint path (release 60s chain in `app-08-ui.js`: they load after the page is quiet, or at once on demand). Only `data.js` (0.49 MB) is eager. Variant tried: the quiet-page chain no longer pulls in the city table and the dossier prose; they load only on demand (zoom 4 and up, search, dossier). Test: `bench.py` (375 px, 4x CPU slowdown, 150 ms and 1.6 Mbit/s link, 12 s settle), 10 interleaved A/B pairs, local servers, machine load average 200 to 500 (other sessions running, so noise was high).

| Metric | A (release 92) median | B (variant) median | Paired difference (A minus B), mean +- standard error | Noise (sd of one run) |
|---|---|---|---|---|
| TBT | 2,029 ms | 2,004 ms | 17 +- 228 ms | about 640 to 750 ms |
| LCP | 16,134 ms | 14,958 ms | 1,002 +- 644 ms | about 1,500 ms |
| Longest task | 528 ms | 533 ms | 52 +- 62 ms | 90 to 176 ms |

B was better in 5 of 10 pairs for TBT. The TBT gain (17 ms) is far below the noise, so by the owner's rule (D9) the change is dropped. The LCP difference is also inside its standard error. Page bytes did not change either (1,971 kB both): the service worker install fetches every file anyway. The remaining TBT is boot work on `data.js` plus the ten app scripts; a real cut needs real module boundaries (`docs/app-split.md`), not a different load trigger. Do not reopen without that design. Lab only, no real phone.

Owner decisions of 2026-12-05 (from the session form):
- D9 Speed work reopened for one slice only (NA2: load the big data tables when needed). Replaces the stop of 2026-11-10 for that slice; stop again if the gain is under the noise.
- D10 Hosting: move Nomadic Almanac to Cloudflare Pages first, as a trial, with the old address kept working (GitHub Pages cannot send the 8 security headers). Mekonging and Garden Moves follow only if it goes well.
- D11 Better Volunteer deploys with its daily run; no manual deploy (other project).
- D12 be4now: Cloudflare Web Analytics is turned off by the owner in the dashboard; no visitor data collection (other project).
- AI chat through a server-side proxy (owner removed the browser version on 2026-12-08). Design: `docs/ai-chat-design.md`.

### Audit 2026-12-08 (report: `reports/audit-2026-12-08/nomadic-almanac.md`, workspace folder, not in the repo)
Auditor's score: 5.5 of 10 (20 categories; lowest: security headers 2, phone speed 3, code structure 4.5). The findings are an auditor's claims, not yet confirmed here. The report's "Plan to 10" has 16 slices, P1 to P16 (guards on push and bot PRs, remove or move the browser AI call, Cloudflare trial, speed, accessibility, search and sharing, fonts, data accuracy, module split, languages, offline and monitoring, A2 to A8, hygiene, rollback and sign-offs). Read the report for each slice's size, model and score gain.

Owner answers of 2026-12-08 (from the owner desk):
- D13 AI chat with a visitor-typed key: REMOVE (replaces the open question in "Owner actions" 4; D4 stays design only). Built by sub-session NA-P2 (release bump).
- D14 Pins from a shared link are saved into the visitor's own trip: OK, keep (closes "Owner actions" 6).

NA-P8 DONE 2026-12-08 (release 96, [PR 141](https://github.com/SamuelLClemens/Nomadic-Almanac/pull/141), merge `f12490e`): `robots.txt`, `sitemap.xml` (apex page), `assets/share-card.png` 1200x630 with og:image size and alt and `summary_large_image`, service worker steps aside for both text files, guard `scripts/test_search_files.py`. Not done: JSON-LD (the CSP guard hashes every inline block, so it needs an owner-visible hash entry; open as NA-P8b if wanted). Next stacked slice: P9 (self-host fonts, drop two Google hosts from the CSP; changes the CSP line, so it stays stacked behind any other CSP or `sw.js` change).

NA-P9 DONE 2026-12-08 (release 97): fonts self-hosted. `style-fonts.css` (8 `@font-face` rules, latin subset) and `assets/fonts/` (8 woff2 files, 5 OFL licence files, all SHA-256 pinned by `scripts/test_font_pins.py`); `fonts.googleapis.com` and `fonts.gstatic.com` removed from the CSP line, `docs/csp.md` and `index.html` (also the two preconnects and the boot-file switch); `font-src` is now `'self'` only. Cormorant Garamond was loaded before but used nowhere, so it is not hosted. Source: Google Fonts release of each family, licence SIL OFL 1.1 from github.com/google/fonts. NOT written, waits for the owner and counsel (Omer Hanegbi or Omri Siri): privacy wording about the font change (for example a line in any privacy text that visitors no longer contact a font host). Open choice: latin-ext and other subsets were left out; add them only if a real glyph gap is reported.

Sequencing: NA-P1 (guards on push and bot PRs, JavaScript parse check in CI; workflow and guard scripts only) and NA-P2 (remove the browser AI call, with the version bump) run now. P6 (flag-button name) and P8 (robots, sitemap, share image) wait: they change shipped files and need the same version line as NA-P2, so they are stacked behind it, not parallel. PR 135 (daily visitor refresh) waits for the owner's approval click.

### Audit 2026-12-09 (file: `docs/AUDIT-2026-12-09.md`)
Score 1 is 5.93 (18 slices, NA-01 to NA-18, plan inside the file). Status of the 2026-12-08 slices: P1 merged (#136), P2 merged (release 93 and 94, #139), P6 merged (release 95), P8 merged (releases 96 and 98, #141 and #144), P9 merged (release 97, #143), notices merged (release 99, #145). Still open: P3 (Cloudflare, owner), P4, P5, P7, P10 to P16, now re-cut as NA-01 to NA-18. Ideas and undone items harvested into `docs/IDEAS.md`.

### NA-UPD1 Your pins and journal can never be lost (2026-12-11, release 100)
Owner words 2026-12-11: updates must reach phones that already have the site, and nobody may lose any data. Read-only audit found three gaps: no `navigator.storage.persist`, no export or import of pins and journal, and the worker's activate step deleted every cache but its own. Built in `app-17-data.js` (new, loaded after `app-16-facts.js`): persist asked once after the first successful save of a pin or note (answer kept in `na_persist`); "Export my data" and "Import" in the Trip Planner panel (merge only, a note that differs is replaced only on the person's choice); `sw.js` now deletes only older caches starting `nomadic-v`. Tests: `scripts/test_data_export.py`; real-Chrome proof: scenario `pins` in `update_flow.py`. Open: a real-phone check (OWNER DESK), strings exist in English only (10 other languages and Hebrew fall back to English through `_t`), a note open in a dossier does not redraw after an import until the dossier is reopened.

### Council 2026-12-12 plan, NA-P0 backlog check (2026-12-12, checked against `origin/main` at `40d5348`)
The council plan (private report, workspace folder) lists slices NA-P0 to NA-P10. Wishlist lines it found without an entry, each checked against the code before writing:
- Borders for Gaza, West Bank and Golan: OPEN, needs a check. The names appear in `app-03-style.js` and `data.js`, but whether the borders are drawn as the owner wants is not verified. Legal and framing questions go to Omer Hanegbi or Omri Siri.
- Border crossing status: PARTLY BUILT. `app-04-markers.js` shows a curated list of 206 crossings and, when zoomed in, crossings from OpenStreetMap with a status (open, closed, restricted) inferred from OSM tags. A maintained, dated status per crossing is not built; it needs an open source (D2) or the label ESTIMATED.
- Timezone colours: BUILT. `timezoneChoroLayer` in `app-03-style.js` colours countries by their offset (`CD_TIMEZONE`). Nothing to add.
- Logo redesign: covered by SS5 in `docs/SUBSESSIONS.md` (logo and navigation overhaul). The current header mark is a compass icon plus word mark; no further work is recorded here until the owner names a design.
- Kept remote branches: none remain. `git branch -r` on 2026-12-12 lists only `main` and the daily visitor-refresh branch of PR 135. The four older branch names in the harvest (navigation rebuild, gates v2.1, design overhaul, plan and CLAUDE.md docs) are gone from `origin`; nothing to keep or delete. Local worktrees still wait for the owner's deletion list (NA-P10).
- Old state notes of November (a blocked PR 61, a stuck run, an old refresh worktree, a fast-forward of main): closed, no action.

NA-P1 (2026-12-12): a secret scan (`scripts/check_secrets.py`, workflow `secret-scan.yml`) and the browser smoke suite in CI (`scripts/smoke/`, workflow `smoke.yml`), both with `timeout-minutes` and a `concurrency` block.

## Plan to 9 on all 16 criteria (Fable, 2026-12-14; replaces the phase 1 table; status: NA-R1 shipped 2026-12-15)

Written by Fable, 2026-12-14. Sources: `docs/SCORE-2026-12-14.md`, a Sonnet digest of `docs/PLAN.md` and `docs/IDEAS.md` on `origin/main`, the project `CLAUDE.md`, `status/Nomadic-Almanac.md`, `OWNER-PLAN.md`.
Every "to" value is ESTIMATED until measured on the real screen. Nothing from the current plan is removed: this file reorders and adds.
Legal, consent and border-framing points are not answered here: they go to Omer Hanegbi or Omri Siri.
Already merged this week (not planned again): phase 1 (PR 156). Release 100 (NA-UPD1) is live.
The dark retro cartographic look is the brand: every design slice keeps it.

## 1. The 16 criteria

| C | Today | Target | The one cause of the gap |
|---|---|---|---|
| C1 Speed | 5 | 9 | Lighthouse 54, 5.4 MB, 17 scripts loaded eagerly; the owner stopped speed work on 2026-11-10 |
| C2 Accessibility | 8 | 10 | 12 px city dots; the red-green ramp has no second cue |
| C3 Headers | 2 | 9 | GitHub Pages sends 0 of 8 headers |
| C4 Privacy and secrets | 6 | 9 | 63 `innerHTML` sinks unaudited; notice is a DRAFT; key rotation G1 open |
| C5 Updates, no data loss | 7 | 9 | No phone proof, no rollback rehearsal |
| C6 Layout 375 px | 7 | 9 | Compare button (A5) and city dots (A6) |
| C7 Content | 5 | 9 | Data gaps, history batch 2, crime layer waits for sign-off |
| C8 Translations | 2 | 9 | 0 of 10 languages reviewed; 19 keys missing per language |
| C9 Tests and guards | 8 | 9 | The data tables are over the size limit |
| C10 Owner and legal | 4 | 9 | 14 open items: 11 owner, 3 legal |
| C11 Task flow | UNKNOWN | 9 | Never measured (NA-M1) |
| C12 Design vs leader | UNKNOWN | 9 | Never compared (NA-M2, the same work as NA-17) |
| C13 Code quality | 5 | 9 | 17 eager scripts sharing globals, 122 `typeof` guards |
| C14 Security in depth | 5 | 9 | `innerHTML` audit open, no dependency audit, 0 of 8 headers |
| C15 Engagement | UNKNOWN | 9 | Never measured (NA-M3) |
| C16 Trust and honesty | UNKNOWN | 9 | Never measured (NA-M4); 30-claim sample (A7) not done |

## 2. Slices in build order

Model: Sonnet medium unless the row says otherwise. Every slice is proven at 375 px and 1440 px with the smoke suite (16 of 16). Every shipped change carries a new release (`bump_version.py`); releasing slices are stacked, never parallel.

| # | Id | What it does | Moves (ESTIMATED) | Done when | Size | Owner |
|---|---|---|---|---|---|---|
| 1 | NA-R1 | Restore the 3 rescue backups to a branch; write the harvest items into the plan | no idea lost | Branch exists; items listed in `docs/PLAN.md` | S | no |
| 2 | NA-11 | Audit the 63 `innerHTML` sinks, one escape helper, a guard that counts them | C4 6 to 8, C14 5 to 7, C13 5 to 6 | Guard: 0 unreviewed sinks; a test string with a tag renders as text | M | no |
| 3 | NA-10 (NA-P4) DONE 2026-12-15, release 102 (A6 hit area was already 24 px on touch since release 91; measured 375 px: 3 header buttons share top edge 277.4 px, 44 px each; 126 city dots with 24 px hit area) | Overpass `res.ok` check (A2), compare button (A5), 24 px hit area on city dots (A6), a second cue on the red-green ramp | C6 7 to 9, C2 8 to 10 | Tap audit at 375 px: 0 targets under 24 px; ramp readable in grey | M | no |
| 4 | NA-M1 to NA-M4 | Measure taps and seconds, leader pairs, reason to return, a 30-claim source sample | C11, C12, C15, C16 get numbers | `docs/MEASURE-<date>.md` | M (one session) | no |
| 5 | NA-17 | Fix the top 3 first-visit problems found in step 4 | C11, C12 to 8 | First useful answer in 3 taps at 375 px | M | no |
| 6 | NA-RETURN (new) | "Your trips" start card from saved pins; "what changed since your last visit" line from release notes | C15 to 8 | Reopen with saved pins shows the card; no data leaves the device | M | no |
| 7 | NA-12, NA-13 | A1 centres, A7 30 claims with 3 sources each, history batch 2 (R9), data gaps (R10), lazy JSON | C7 5 to 8, C16 to 9 | Guard: every claim has 3 sources or ESTIMATED | L (Haiku low for source checks) | no |
| 8 | NA-DEP (new) | Dependency note for Leaflet and `count.js` (pinned by hash): age and known issues | C14 7 to 8 | Dated note in `docs/`; pins still pass | S | no |
| 9 | NA-14 part 1 | Fill the 19 missing keys per language (Haiku low); key parity guard | C8 2 to 4 | Guard: 0 missing keys in 10 languages | S | no |
| 10 | NA-16D (new id), then NA-16 | Opus high design from `docs/module-design.md`, then module split, lazy data, minify, delete `_STRINGS` (A3) | C1 5 to 9, C13 6 to 9, C9 8 to 9 | 4 interleaved runs with the noise figure: median Lighthouse 90 or more; 16 of 16 smoke | L | yes: reopen speed work |
| 11 | NA-15 | Offline JSON (A4), small on-device error log, old-address update proof | C5 7 to 8 | Old address install reaches the new release | M | yes: phone |
| 12 | NA-RB (new) | Rollback rehearsal on a test copy | C5 8 to 9 | Dated drill log | S | no |
| 13 | NA-09 (NA-P5) | Cloudflare Pages steps 1 to 6 as a trial first (D10); 8 headers; old address kept working | C3 2 to 9, C14 8 to 9 | `curl -I` shows 8 of 8 | M | yes |
| 14 | NA-14 part 2 | Native review of 10 languages, or fewer languages shown | C8 4 to 9 | Signed one-page brief per language | S | yes: readers or choice |
| 15 | NA-18 | One pack for sign-off and counsel: font, visit count, region note, opt-out meaning, key rotation G1, crime framing D5 | C10 4 to 9, C4 8 to 9 | Each item answered with a date | S | yes; counsel |
| 16 | Crime layer (D5) | Build after the owner signs the framing; never red-dominant | C7 8 to 9 | 375 px: layer shows with its sources | M | yes: sign-off |
| 17 | R8 remainder, A8, NA1, NA3, NA-P8b, S4 to S7 remainders, NA-UPD1 open items, region names, border crossing status | Kept in the plan's order | C7, C13 | Per slice | varies | A8: decision |
| 18 | NA-P10, owner actions 2, 5, 7, 8 | Worktree list, account steps | C10 | Owner approved each | S | yes |
| 19 | Ideas kept | France tap point at 375 px, fonts latin-ext, font privacy line, logo redesign SS5, disputed-border framing | C6, C12, C16 | Per idea | S | logo: owner; framing: counsel |

## 3. Design leaders

- Google Maps for the map. Take: one search field that answers first, a bottom sheet for a place, layers behind one button.
- Nomad List for the travel layers. Take: one score per place with its source, filters as chips, compare side by side.
- Kept from the brand: dark paper, engraved lines, serif labels.

## 4. Owner list

1. Decide: reopen speed work (NA-16). Without it C1 stays at 5 and C13 at about 6.
2. Do the Cloudflare Pages trial steps (one at a time, walkthrough ready).
3. Do the phone update check from the old address.
4. Choose for languages: name readers, or show fewer languages.
5. Sign the crime layer framing (D5), or drop the layer in words.
6. Rotate the credential noted as G1: name the service only, never paste the value.
7. Decide on `unsafe-inline` styles (A8) and the logo redesign.
8. Approve the worktree list.
9. For Omer Hanegbi or Omri Siri: the notice text, the font and visit-count lines, the opt-out meaning, disputed-border framing.

## 5. What cannot reach 9 without people

- C1, C13: need item 1. C3, C14: need item 2. C5: needs item 3. C8: needs item 4.
- C7 last point: needs item 5. C4, C10: need items 6 and 9.

## 6. Build first (nothing needed from the owner)

1. NA-R1 with NA-11
2. NA-10
3. NA-M1 to NA-M4 (then NA-17)

Expected average (ESTIMATED): today 5.4 over the first ten criteria (5.3 over the 12 scored); code only: about 7.2; with every owner and counsel item done: 9.1.

## Owner actions (not Claude's to do)
1. Region names: the owner signed off on 2026-12-04 to show them with a visible disclaimer (Claude gives no legal advice). Disclaimer DONE 2026-12-09 (NA-L, release 99): short line in the legend, full note in Preferences (DRAFT wording, owner approval owed). Open: check the GoatCounter Region list with the walkthrough, then a slice adds the names.
2. Check that an old-address install (`samuellclemens.github.io`) receives the update (needs a phone).
3. Approve any further worktree and branch deletion lists when presented (group 1 was approved and deleted on 2026-12-04).
4. Audit 2026-12-04: browser call to the Anthropic API. DECIDED 2026-12-08: removed (release below).
5. Audit 2026-12-04: keep or remove the six tracked skill templates under `reports/usage-audit-2026-11-29/archive/skills-before/`.
6. Audit 2026-12-04: confirm that pins from a shared link are saved into the visitor's own trip (new behaviour, release 90).
7. Audit 2026-12-04: phone check of the 44 px settings chips and the dossier header (release 91).
8. Audit 2026-12-04: approve deletion of the leftover worktree `docs-zimpost-plan-14eb17` and the branch `docs/claude-md-stale-wip` (its lines are already on `main`); fast-forward the main checkout (blocked by an uncommitted `.claude/launch.json` edit).

## Decisions (owner, 2026-11-30)
- D1 Map library: keep Leaflet with keyless sources; 3D terrain deferred. DECIDED.
- D2 Data sources: free and open sources only; unverifiable items labelled `ESTIMATED`. DECIDED.
- D3 Order: the order above. DECIDED.
- D4 AI assistant: stays design only. DECIDED.
- D5 Safety ethics sign-off: the owner signs it personally before S10 merges. DECIDED, SIGNED (PR 102).
- D6 `style.css`: split by feature, not a raised ceiling. DECIDED 2026-12-03.
- D7 `#month=` stays 0 to 11 so old links keep working. DECIDED 2026-12-03.
- D8 Colour clean-up: map ramps only, plus a colour-blind-safe replacement for `RC`. DECIDED 2026-12-03.
- D9 Goal and queue (owner, 2026-12-25, CEO form, relayed by the CEO chat): goal "a free useful tool"; verdict KEEP, "fix and check only, stop adding"; safety layer wording "at its turn"; "finish the country page fix, then wait at the end of the queue". The fix shipped as release 127 (PR 199). From here: fixes and checks only, no new features. DECIDED.
- D9 exception, one time (owner, 2026-12-26, form in the CEO chat, relayed by the CEO chat), word for word: "Ship all 60". The options were: only the 20 checked (recommended), ship all 60, ship nothing now, you decide. It covers PR 202 (release 128): history for 40 new countries and the relabel of the first 20. All 60 entries show as ESTIMATED to the reader (checked on screen at 375 and 1440 px). D9 otherwise stands. DECIDED.

NA-L DONE 2026-12-09 (release 99): region-name disclaimer (legend line, Preferences note), plain visit-count notice on the welcome card, short note under the Privacy text that opting out stops further counting. Wording is DRAFT for the owner (Form 18, not reviewed by a lawyer). What "remove their info" means after opt-out is OPEN (owner desk).

## Progress and backlog, 2026-12-16 (nothing here was removed from the plan above)
DONE: NA-R1 and NA-11 (PR 157, release 101), NA-10 (PR 158, release 102), NA-M1 first pass (PR 159), NA-RETURN (PR 161, release 103), NA-M2 first pass (PR 162), NA-DEP (PR 163).
Open items added or confirmed this week:
- NA-17, fix 1: raise the smallest text to 12 px, panel by panel (measured 2026-12-15: 71 percent of text under 12 px at 1440 px against 4 percent at Nomad List). Needs the owner's yes on the look.
- NA-17, fix 2: privacy text names only the visit count; add the direct Esri tile calls and the Overpass, Open-Meteo and Nominatim calls. Wording for Omer Hanegbi or Omri Siri.
- NA-17, fix 3 and NA-M1b: confirm the search "no match" message on screen; timed runs and the back button.
- NA-M2 finish: Google Maps comparison (empty page in the pane; needs a normal browser) and the 6 unmeasured checklist points (screenshots).
- NA-M3 (engagement) and NA-M4b (30-claim sample, A7): not started.
- Chore each release: add one line to `_NA_RELEASE_NOTES` in `app-08-ui.js` so the "new since your last visit" note has text.
- Leaflet 1.9.4 CVE-2025-69993: watch for a patched release, then upgrade (see `docs/dependencies.md`). Rule: any popup content goes through `_esc()`.
- Visitor refresh PR 160 (bot, no CI run): close and re-run `refresh-visitors`, or the owner approves a merge without a run.
- Unshipped local file on the main checkout branch `docs/design-checklist` (commit 98f416f): `docs/DESIGN-CHECKLIST.md`. Ship it or drop it: owner decides.
- Unshipped local logo work on the detached worktree `design-logo-options-8eb413` (12 commits, Zimpost and Almanac logo options, PR 101 was closed): ties to "logo redesign SS5"; owner decides.

## NA-AUDIT-1 findings, 2026-12-16 (report: `docs/DESIGN-AUDIT-2026-12-16.md`, 12 of 20, release 103)
Entered here so nothing is lost. Each leaves only when shipped (note the PR) or dropped by the owner. Each shipped fix needs a release bump.
- A-F1: shipped in release 108 (NA-T2): the active month is scrolled into view; the faded edge is the scroll hint.
- A-F2 and A-F14 (open: NA-T3b, pictures first, then the owner approves): smallest text 6.5 to 9 px (bottom nav 8 px, ALL YEAR 8 px, VISA & PASSPORT 7 px); same work as NA-17 fix 1, now with the 148-of-191 declaration count (P2).
- A-F3: shipped in release 109 (NA-T3). Was: dark-theme contrast fails: Health & Safety 3.6:1, Rates as of June 2026 2.7:1, DECEMBER 3.13:1, emergency pills 4.42:1 (P1).
- A-F4: shipped in release 109 (NA-T3). Was: light-theme country panel contrast: 16 failing text elements at 375, worst DECEMBER 1.4:1 (P1; ratios approximate, see the report's limits).
- A-F5: 12 px city dots (already open as A6), 361 on the France view.
- A-F6: font sizes are `px` only; a root text-size change does nothing (P2, large; after the council).
- A-F7: shipped in release 108 (NA-T2).
- A-F8: shipped in release 108 (NA-T2).
- A-F9 and A-F10: country panel 4,485 px long at 375; landscape Layers sheet shows two rows (P2).
- A-F11: first load 18.2 MB raw (about 4.8 MB gzip for the six largest files); speed work stays stopped by the owner (2026-11-10).
- A-F12, A-F13: emoji as icons; light theme leaves the header dark (P3).
- NA-M2 finish: Google Maps comparison is now measured (4 controls at 375 px, 14 px smallest text); Atlas Obscura blocked headless Chrome (Cloudflare challenge), text read only.
- Next: design, gamer and psychology council reads section 6 of the report; then mock-ups and reworks.

## NA-AUDIT-1217 findings and next three slices, 2026-12-17 (report: `docs/AUDIT-2026-12-17.md`, 4.4 of 10, release 105)
Each line leaves only when shipped (note the PR) or dropped by the owner. Each shipped fix needs a release bump.

**Slice 1, NA-T1: shipped in release 106 (2026-12-17).** Neutral entry text, 64 stored health notes shown at 12 px, North Korea condition added, five outdated malaria notes corrected, Sri Lanka 15 August removed, no code names on a slow link. Proof: `scripts/smoke/health_notes.py`, `scripts/smoke/slow_labels.py`, `docs/audit-shots/na-t1/`.

**NA-T1b: shipped in release 107 (2026-12-17).** One source of malaria levels: `docs/malaria-sources.json` (201 rows: WHO certified list, UK 2026, Canada 2025, WHO 2021), built into `data.js` by `scripts/build_malaria.py`. It feeds the panel, the map, the legend, the hover card and the "best match" verdict of the compare tool. French Guiana and Mayotte take their own level on the map (`NA_OVERSEAS`). The second table in `data-detail.js` is gone. The twelve countries show no risk. Guard: `scripts/test_malaria_levels.py`. Five notes corrected (Yemen, Oman, Mexico, Indonesia, Venezuela). Pictures: `docs/audit-shots/na-t1b/`.

**NA-T1c: shipped in release 110 (2026-12-17).** Yellow fever certificate rules, yellow fever and dengue areas, health notes and heights come from `docs/health-sources.json` (three sources each) through `scripts/build_health.py`. Where the UK, Canadian and US lists disagree, the panel quotes each one. Of the 63 old notes, only statements with three sources stayed. The heights of 69 places in 49 countries replace one city per country. Guard: `scripts/test_health_facts.py`. Pictures: `docs/audit-shots/na-t1c/`.

**NA-T1d: what the health facts still lack (Sonnet, medium; research).**
- Yearly check, each December: the UK, Canadian and US lists (edit `docs/health-sources.json`, run `scripts/build_health.py --write`) and the malaria levels (edit `docs/malaria-sources.json`, run `scripts/build_malaria.py --write`).
- "Often advised" vaccines (173 countries) have no sources and say ESTIMATED.
- No certificate rule with three sources: Palestine, Taiwan, Vatican City, Kosovo. The panel says ESTIMATED.
- Places with fewer than three agreeing heights were left out: Lhasa, Thimphu, Sana'a, Sucre, Tunja, Toluca, Leadville and others. Summits left out because the published figures differ by more than 3 m: Elbrus, Damavand, Lenin Peak, Nevado del Ruiz.
- 22 countries and territories have no row in the health table (never had one): AD AT BE CH CZ DE DK ES FI GB GR HK HU IE IT MO NL NO PL PT RO SE. The panel says ESTIMATED for the certificate.
- Palestine: "Entry conditions depend on the crossing point" was stored as a health note. It belongs to the visa section, with sources.
- French Guiana and Mayotte, decided per layer. Malaria: own level since release 107. Yellow fever certificate: named in the France panel since release 110. Safety: needs the official advisories of three countries and the owner's sign-off on the framing (decision D5). Health care, tap water, air quality, cost, visa and the other ratings: no separate value is stored, so they stay with France, and the France panel says so. `CD_TIMEZONE` has French Guiana but not Mayotte.

**Slice 2, NA-T2: shipped in release 108 (2026-12-17).** A wrong spelling offers the nearest names; search reopens empty; Back and Escape close the newest panel and the map stays; every sheet has a 44 px close button; focus returns to the opener; `h1`, `main`, skip link and distinct navigation names; messages wrap; the active month is in view; the compare text names the real button. Code: `app-18-nav.js`. Proof: `scripts/smoke/no_dead_ends.py` (in CI), `scripts/test_no_dead_ends.py`, `docs/audit-shots/na-t2/`. The 8 new texts are machine translated into the 10 other languages and not reviewed by a person.

**Slice 3, NA-T3: shipped in release 109 (2026-12-17), except the text size.** Text colours reach WCAG AA in both themes on the main screen, in the country panel and on the sheets, the trip planner, the legend, the hover card and the filled comparison. ESTIMATED labels on the panel sections, popups, legend, hover card, ratings and lists that had none. Unsourced praise and repeated template sentences removed; 103 of 563 dated holidays moved to their own month. Guards: `scripts/test_honest_text.py`, `scripts/smoke/contrast.py` (in CI). Sample: `scripts/smoke/fact_sample.py SEED`.

**NA-T3b: text floor of 12 px.**
- Owner decision NA-T3-SIZE, 2026-12-17, relayed by the project audits session: "Yes, show me first".
- Step 1, pictures: build the 12 px floor (map and country panel) on a branch, without a release. Take before and after pictures at 375 and 1440 px of the Portugal panel and the main screen, in both themes (16 pictures). Put them on the owner desk.
- Step 2, release: only after the owner approves the pictures in words. Until then no pull request with a size change is merged and nothing goes live.
- Today 337 of 348 texts in the Portugal panel and 27 of 28 on the main screen are below 12 px. Show a before and after picture first.
- Step 1 done (2026-12-18): branch `feat/na-t3b-text-floor` (pushed, no pull request, no version bump), commits `af23f85` and `2a579e6`. Pictures: `reports/na-t3b-text-size-2026-12-17/` in the workspace (8 side-by-side, 16 single). Portugal panel below 12 px: 344 of 377 at 375 px and 341 of 377 at 1440 px before, 0 after; main screen 13 of 13 and 24 of 41 before, 0 after. Panel about 26% longer on a phone, 32% on a computer. 11 languages at 375 and 360 px: no label cut. 37 small sizes on other screens left alone (trip planner, comparison, settings lists, tour, loading screen).
- Why `contrast.py` still counts texts under 12 px on the size branch: it reads the CSS size. The 14 in the panel are the climate wheel words (SVG size 11, drawn at about 12 px); the 2 in the legend are suggestion rows and the 5 in the layers list are the traveller-type buttons, both on screens left alone.
- Owner decision NA-T3-SIZE, 2026-12-18, in the owner's words, relayed by the project audits session: "Yes, approve the 12 px text", after seeing the eight pictures and the costs (panel about 26% longer on a phone, 32% on a computer, 37 small sizes on other screens left as they are). Step 2 goes ahead. The climate wheel words still counted by `contrast.py` are a known item, not hidden.
- Step 2 must fix first: on a phone the layer key grows from 277 to 345 px tall (Weather on, France in view) and covers the middle of the map, so `interact.py` at 375 px fails "clicking France" 2 of 2 (release 112 passes, because its tap lands on the key's title row and folds the key). Make the phone key smaller, then run the full suite, then bump the version.
- Step 2 also checks: the map credit line wraps to two lines on a phone and a small box outline shows behind it (before and after); the "WEAT" badge on the Layers button at 375 px (not compared with release 112).

**Also found, kept for later slices:**
- Layer readings missing in the country panel: shipped in release 109 (found in NA-T3). With tap water, air quality, malaria, nightlife and other single-value layers active, the map coloured the country, the header could promise "data below", and the panel showed no reading.
- Altitude all-clear: shipped in release 109 (found in NA-T3). "No altitude warning" was derived from one city per country (Nepal: Kathmandu, 1,300 m). The line now gives that height and says mountain areas can be much higher. Heights of 69 places, three sources each: release 110 (NA-T1c).
- Time zones: 147 of 195 countries have none stored (`COUNTRY_TIMEZONES`), so the section is missing there (found in NA-T3).
- Press feedback: no `:active` rule exists in any stylesheet.
- Country file: duplicate rows, empty "Data not available" rows and the stray "VA" entry in the cost list: shipped in release 112 (NA-E3).
- Hard-coded English: return card (`app-08-ui.js:213`), health section, emergency labels, compare text, Trip planner. Owner decision 2026-12-17: seven core languages, machine translation flagged "reviewed by AI", safety and legal text stays English until a person signs.
- Arabic: wrong punctuation order in mixed text; about 5 percent of the country file is translated.
- Return card appears only for people with pins; add a reason to return for everybody.
- Privacy text against the network log (NA-17 fix 2): wording by the legal contacts.
- Code: dead `_STRINGS` table (`app.js:662`); duplicate window `app-05-layers.js:469` and `:556`; 87 empty `catch` blocks; 6 names declared twice; stale "ETHICS-SIGN-OFF: PENDING" comment (D5 is signed, PR 102); `CLAUDE.md` still says release 100 and 25 tests.
- Automatic pull requests (for example PR 160) are held by GitHub until a person approves their runs.
- Not yet measured: axe-core, Lighthouse on release 105, seconds to finish a task, a real phone, a screen reader.

## NA-AUDIT round two: lift plan, 2026-12-17 (report: `docs/AUDIT-2026-12-17-round-two.md`, 4.7 of 10, release 110)
Build order. One slice at a time, each with a release, proven at 375 and 1440 px. Model: Sonnet, medium. The full "Done when" of each slice is in section 6 of the report. Nothing above was removed.

1. **NA-E1, suggestions that are true. SHIPPED in release 111 (2026-12-17).** One file, `app-19-suggest.js`, holds the rule for "Surprise me", "Similar countries", "Best This Month" and "Best countries for": a missing rating is unknown, never good. Guards: `scripts/test_suggestions.py` and `scripts/smoke/suggestions.py` (the second fails on release 110).
2. **NA-E2, the export holds everything. SHIPPED in release 111 (2026-12-17).** The file also holds visited countries and the wish list. Import joins both sides and removes nothing; files from older releases still import.
3. **NA-E3, the traveller's answer first. SHIPPED in release 112 (2026-12-17).** Five lines on top of every country: when, cost, entry, safety, health, each with a jump to its section. What has no record is named in one sentence per section. The safety line is only a jump until the owner signs its wording (D5). Guards: `scripts/smoke/answer_first.py` (all 195 countries, and eight hard cases on the screen) and `scripts/test_answer_first.py`.
   - Kept for later: two sources of "best time" disagree for 23 of 48 countries (the weather model and the hand list `BEST_TRAVEL_RANGE`). The line uses the weather model, like the wheel; the hand list is shown with the wheel and says that it can differ. Three sources per country would settle it.
   - Kept for later: tap water differs between the map level and the health note for Malta, Mexico and Nicaragua. The panel shows both and says that they differ.
   - Kept for later: the month and the country name in the panel header stay English in every language.
   - Small fault since release 108, ride along with NA-E4: on an iPhone with a 59 px top edge the hidden "Skip to the map" link shows a strip under the clock (centre at y 3, `safe_area_check.py`). `style-touch.css`: the hidden position must also subtract `env(safe-area-inset-top)`.
4. **NA-E4, my countries. BUILT in release 116 (2026-12-19, PR pending).** Green outline on visited countries (`getCountryStyle`), a message with Undo after each mark or removal, a list from the legend line (`app-17-data.js`), 44 px targets, `:active` press feedback on every button, skip-link strip fixed. Machine-translated texts in 10 languages. Proof: 16 of 16 at 1440; 375 shows 15 of 16 with the known month-click failure (same on main, playbook section 7). Visited countries outlined on the map, a message after each mark, a list with undo, kept on the device. Press feedback (`:active`) on every button rides along. Covers the open line "Press feedback".
5. **NA-E5, a shorter welcome and a reason to return. BUILT in release 120 (2026-12-21, PR pending).** Welcome: one sentence and one main button ("Show me a country", the same rule as Surprise me), tour second, shown once (any dismissal latches). On every later visit a card shows one line for the current month (countries rated well on safety, cost and weather) with "Show me one"; it closes on a press elsewhere, a map move or an opened country, and never takes focus. Texts in 10 languages, machine translated. Original brief: One sentence, one main button that gives a first result (needs NA-E1), the tour second, shown once. On return everybody sees one line for the current month. The visit-count notice keeps its exact words. Covers the open line "Return card appears only for people with pins".
6. **NA-E6, measure what is unknown. DONE 2026-12-21 (`docs/MEASURE-2026-12-21.md`; findings NA-F1 to NA-F5 below).** axe-core, Lighthouse (4 or more runs), seconds for three tasks, the other loading states.

**NA-E6 measured 2026-12-21 (`docs/MEASURE-2026-12-21.md`). Findings, none fixed yet:**
- **NA-F1 FIXED 2026-12-21 (release 122, NA-DESIGN2), decorative marker pictures have no `alt` (axe `image-alt`, critical, 262 nodes at 375 px, 983 at 1440 px).** `app-03-style.js:748`, `:775`, `app-04-markers.js:320`: add `alt=""` (the wrapper carries the `aria-label`). Done when axe reports 0 `image-alt` with Portugal open at both widths.
- **NA-F2 FIXED 2026-12-21 (release 122, NA-DESIGN2; `aria-label` on the passport select, `aria-level="2"` on `#tt-name`; axe re-run owed), two smaller axe findings.** `#passport-select` has only a `title` (`label-title-only`, serious, 375 px, `index.html:852`): give it a label or `aria-label`. The country name `#tt-name` is an `h3` with no `h2` before it (`heading-order`, `app-06-tooltip.js:232`, `index.html:871`). Done when axe shows 0 violations in the four states at both widths.
- **NA-F3 FIXED 2026-12-21 (release 124, NA-DESIGN3; the button now sits in the panel header), the visited button is 5,500 px down the country panel (was 3,943 px in the audit).** About 7 screens of scrolling at 375 px. Cover with NA-E4 line "Visited button": a mark or a link near the top of the panel. Done when it is reachable without scrolling past the sections.
- **NA-F4 FIXED 2026-12-21 (release 124, NA-DESIGN3; the second failure says the map picture is unavailable), a dead tile host gives a message that promises a working map.** With every third-party host unreachable but the device online, the toast says the map "switched to Terrain" and Terrain (also Esri) fails too: 0 of 8 tiles load, no further message (`na_watchBasemap`, `app-09-boot.js:556`). Done when the second failure says plainly that the map picture is unavailable and the countries still work.
- **NA-F5, mobile speed, numbers only: owner decides whether to reopen (speed work stopped 2026-11-10).** Lighthouse mobile performance 47, LCP 7.8 s, TBT 2.3 s (noise sd 0.21 s), 5 runs; desktop 89, TBT 0.19 s. `data.js` parse and compile 362 ms. First visit on slow 4G: map 11 s, first country with its text 16 s. No slice until the owner reopens it.

**Also found in round two, no slice yet:**
- SHIPPED with NA-E1: the header covered the title of the "Best countries for" list at 375 px, and about 9 of its 76 names were visible.
- At 1440 px the country panel covers the country it describes after a deep link, and the right part of the bottom menu.
- At 1440 px the close button of the comparison sits close to the name of the third country.
- The visited button is 23 px high and 3,943 px down the panel (NA-E4).
- The fact samples pass only through the ESTIMATED label: 26 of 26, none through three sources. A future sample should count sourced facts separately.

**Ideas, unscheduled:** streaks and points (a traveller without a signal would be punished; not recommended), a shareable picture of the visited map (needs a privacy look first).

- **NA-DESIGN2, first screen. SHIPPED 2026-12-21 (release 122).** 7 persistent controls at 375 px (was 26 by the same count): month chip, search pill, five tabs. Docked country panel at 1024 px and up, light header, `docs/DESIGN.md`, guard `scripts/smoke/first_screen.py`. Still open: emoji icons in layer chips, category menus and Settings rows (A-F12, partly); the return card is heavy (critic, NA-E5 owns it); critic score 58 to 66 before the search pill, not re-scored.
- **NA-DESIGN3, icons and return strip. SHIPPED 2026-12-21 (release 124), critic score 71 (target 85 NOT reached).** Three isolated directions (A line icons 70, B medallions 62, C quiet 77); C built, fixed from the critic, re-scored 71 on the final screenshots. Done: one sprite icon set (about 60 line icons, self-hosted, own paths) in layer chips, menus, sheets, personas, theme, fact cells, pin; one-line return strip. Open (critic, next round): flags and Settings chips still emoji and sans; country panel header at 1440 (orphaned PT and month, ESTIMATED pills too loud, blank Safety row, panel meets bottom nav); satellite labels not gold serif and attribution wraps; strip blends with header; light theme header edge; Arabic month abbreviation. Emoji left on purpose are listed in the C notes (data text, markers, toasts, legend, search).

- **NA-WEATHER1, one weather rule for countries. BUILT in release 125 (2026-12-22, merged as PR 196, 1ed1a97; owner decision 2026-12-22: "Yes, same weather").** The finders, the map and the country page now use one calculation from monthly temperature and rain (`naClimateTier`, `naWeatherYear` in `app-07-sections.js`). Before, the finders used hand-made ratings and disagreed with the page in 60 of 161 countries in at least one month. Guard: `scripts/test_one_weather.py`. A poor month counts as "harsh" exactly when the country page shows a climate warning for it (extreme heat, severe cold, very heavy rain).
  - Open: cities, regions and districts keep their own hand-made or derived ratings, so zooming in can still differ from the country.
  - Open: no climate record for Macao, Puerto Rico, French Polynesia, Gaza and the West Bank. They show no weather rating until a record with three sources is added to `CD_CLIMATE`.
  - Open: the calculation knows only temperature and rain. Storm seasons are not part of it.

- **NA-VISA1, visa answers show their source and reading date. BUILT in release 126 (2026-12-24, awaiting check).**
  - Source file `docs/visa-destinations.json` (by destination), builder `scripts/build_visa.py`, guard `scripts/test_visa_destinations.py`. A covered row is never edited by hand and never inherits another passport.
  - First batch, 12 destinations: CN, GB, US, CA, AU, SG, IN, LK, AE, TW, HK, VN. Reason: each official page could be read on 2026-12-24; CN, GB, US and LK changed rules recently; the others are long-haul or gateway destinations. Visitor data covers where visitors come from, not where they go, and holds one country (IL), so it only ranks the Israeli passport first for checking.
  - Could not be read, therefore not covered and not bypassed: JP, TR, ZA, MA, PH, TH, CO (HTTP 403); NZ (bot check); KR, MY (timeout); IL, JO, NP (certificate errors).
  - Every sourced row is ESTIMATED: one official origin each. "Verified" needs three agreeing origins.
  - VN comes from the national tourism authority, not the immigration office.
  - Edge cases: own passport (no answer); EU passport inside Schengen (unchanged, none of the 12 is in Schengen); two passports (a known answer beats not known, the own country beats both, refused stays last); entry refused (unchanged); stays counted per 180 days and transit (not covered, the page link is the answer); offline (answer and date are in the app, the link needs a connection); official page gone (the reading date and the old mark after 183 days); long names and Arabic or Hebrew at 375 px (source name wraps inside `bdi`).
  - An answer needs a page that names the passport or states the rule for all others. Absence from a list is never an answer, so some passports are not known with the page link (among them IE for GB, BR for US and AU). Exception, owner decision 2026-12-25: a passport not on Singapore's "visa required" list is visa-free, ESTIMATED, with the link and date.
  - Checker fixes (2026-12-25): the earlier table's answer and stay length stay, labelled ESTIMATED, where no source contradicts them; an unknown visa never raises a combined rating (it counts as at least "visa required"); every "not known" links to an official page (the destination's own where one is on record, else GOV.UK travel advice, written for British passports; six own pages refused automatic reading and were not opened). Uncovered destinations keep their old hand rows.

