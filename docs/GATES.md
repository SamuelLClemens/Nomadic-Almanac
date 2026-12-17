# Gate matrix (slice S1)

> Audit method: drafted by a read-only agent on 2026-11-30 against `origin/main` `05ab0d2`; row counts recomputed by hand and 6 rows spot-checked against `app.js` (one citation corrected). Treat other `file:line` cites as leads to confirm when each slice starts.


Audit of the app at branch `docs/na-gate-matrix` against Gates 1 to 12 of `nomadic-almanac-master-build-prompt.md`. Gate 13 is ignored. Read-only audit. All line numbers are in `app.js` unless a file is named.

Method note: items marked "partial" where the implementing code was read only in part say what could not be confirmed. Map library items are judged against Leaflet equivalents. Hover tooltip cards do not exist in any layer: hover only restyles the country border (`app.js:2906-2911`). Terms tried for hover cards: `mouseover`, `bindTooltip`, `hover card`.

## Gate 1: Foundation

| Item | Verdict | Evidence (file:line) | Note |
|---|---|---|---|
| Design tokens (paper, ink, sepia, accent, water, fonts, spacing) | done | style.css:4-40 | Canonical block present; second `--na-*` block at 41-100 duplicates. |
| URL param `layer` | done | 7704-7790 | Comma list read and written. No data source. |
| URL param `month` | partial | 7704-7790 | Parsed 0-11, spec says 1-12. `#month=6` means July. |
| URL param `nat` | done | 7704-7790 | Read and written. |
| URL params `zoom`, `center` | done | 7704-7790 | Read and written. |
| URL param `compare` (max 4) | done | 7704-7790 | Restores `pinnedCountries`. |
| URL param `country` | done | app-07-sections.js `initURLState`, `_naApplyPendingCountry` | Release 69. Valid ISO2 only; unknown or malformed codes are ignored and dropped from the hash. Without `panel=open` it flies to the country. |
| URL param `panel` | done | app-07-sections.js `updateURLState` | Release 69. `panel=open` opens the dossier on load and on hashchange; closing it removes both params. Proved at 375 and 1440 px (8/8 checks). |
| Loading overlay, 3 s cap | done | index.html:324-335, style.css:209-223 | Safety valve and reduced-motion handled. |
| Period loader (rose, sepia noise, barometer, unroll) | missing | index.html:306-318 | Plain spinning compass, caption only. Grep `barometer`, `unroll`. |
| Skeleton map and period map labels in loader | missing | index.html:306-318 | Grep `skeleton`, `OCEANUS`: logo only (index.html:608). |
| 1A existing-state audit document | partial | CLAUDE.md | No audit doc; CLAUDE.md gives partial audit. |
| Map library (Leaflet equivalent) | done | 1463 | `L.map`, keyless Esri tiles. |
| Mobile 375 px | partial | CLAUDE.md smoke note | Smoke 16/16 recorded; not re-run in this audit. |

## Gate 2: Visa

| Item | Verdict | Evidence (file:line) | Note |
|---|---|---|---|
| Visa choropleth by passport | done | 2446-2458, data.js:891 | VISA_DATA, 199 destinations, 12 passport columns, undated. |
| Passport selector | done | 7122, data.js:855 | 30 passports; EU/KR/SG inherit columns (6913). |
| Colour classes (free, eta, evisa, voa, req, banned) | done | app-03-style.js `NA_BANNED_FILL` | Release 71: banned is charcoal with a dashed red border; legend and coverage bar match. |
| No-data hatching | partial | app-06-tooltip.js legend swatch | Release 71: legend swatch is hatched; the map still draws a dashed border (no SVG pattern fill yet). |
| Recolour transition 300 ms | done | style.css (Layer Lens block) | Release 70: 300 ms. |
| Hover card | missing | 2906-2911 | Border restyle only. |
| Click panel: entry type, max stay, cost | done | 6962-7110 | Fields t, d, c only; no date. |
| Click panel: validity, onward ticket, funds | missing | grep `onward`, `proof of funds` | Not in data model. |
| Processing time, where to apply, checklist | missing | grep `processing`, `checklist` | Not in data model. |
| Source date, 6-month stale banner, verified badge | partial | app-06-tooltip.js `naVisaFreshness`; scripts/test_visa_freshness.py | Release 70. Rule and badge built and tested; no row has a verification date, so every row shows ESTIMATED (D2). Per-row `v` dates or a table-wide `VISA_VERIFIED` fill it in once someone verifies. |
| Global freshness indicator | done | app-06-tooltip.js legend (`na-visa-global`) | Release 71: visa legend shows ESTIMATED / STALE / Verified for the table. |
| Passport rank widget | partial | 6962-7110 | Ranks among 30 passports, not all. |
| Always-verify disclaimer | done | 6962-7110 | Shown in visa section. |
| Passport comparison / dual nationality | missing | grep `second nationality`, `traveling together` | Not found. |
| Land, air, sea differences | missing | grep `land border`, `by sea` | Not found. |

## Gate 3: Cost

| Item | Verdict | Evidence (file:line) | Note |
|---|---|---|---|
| Cost choropleth | partial | data.js:24 | CD_COST 162 countries, tiers 0-3, "Numbeo/Expatistan 2024-2025" file comment only. |
| Country cost details | done | 7215-7283, data.js:801 | COST_DETAILS 200 countries, approximate USD, undated. |
| Budget and mid and luxury tiers | partial | app-07-sections.js `naCostTier` | Release 73: tier cards switch the breakdown (lodging, meals, transport, drinks), choice stored, no-data state. Labelled ESTIMATED. No comfortable tier. |
| Currency conversion | done | 607 | `_money`. |
| Daily budget slider | missing | grep `slider`, `range` in cost section | None found. |
| Price reference table | missing | grep `price table`, `reference` | Only five line items. |
| Home city comparison (localStorage) | missing | grep `home city`, `homeCity` | Not found. |
| Purchasing power, PPP | missing | grep `PPP`, `purchasing` | World Bank not used. |
| Numbeo sample size and date | missing | grep `sample`, `Numbeo` | File comment only. |
| City-level graduated circles | missing | grep `graduated`, `circleMarker` | Not found. |
| Hover card | missing | 2906-2911 | None. |

## Gate 4: Tipping

| Item | Verdict | Evidence (file:line) | Note |
|---|---|---|---|
| Tipping choropleth | partial | data.js:484 | CD_TIPPING 125 countries, 4 tiers, spec 7 tiers. |
| 7-tier classification | missing | data.js:484 | Grep `tier`, `legally`: only 0-3. |
| Legally restricted tier | missing | grep `legally`, `prohibited` | Not found. |
| Industry grid | partial | 4084-4235, data-detail.js:921 | 56 countries, 10 industries; others fallback. Undated. |
| Service charge notice, quick tip | done | 4084-4235 | `serviceCharge`, `quickTip`. |
| Min, typical, generous range | partial | app-04-markers.js | Release 72: calculator shows all three from the restaurant range text (e.g. 18-20%); the industry grid still shows one text value per industry. |
| Sit-down versus fine dining split | missing | grep `fine dining` | Not found. |
| What not to do | missing | grep `do not`, `offensive` | Not found. |
| Calculator | done | app-04-markers.js `naTipRange`, `naTipCalc`; scripts/test_tip_calc.py | Release 72: min, typical, generous and total in the country's currency code, whole minor units, five hand-checked amounts. No live USD conversion (needs a free rate source). |
| Source citation (WageIndicator) | missing | grep `WageIndicator`, `source` | Not cited. |
| Collapsible sections | missing | 4084-4235 | Not collapsible. |
| Hover card | missing | 2906-2911 | None. |

## Gate 5: History and country facts

| Item | Verdict | Evidence (file:line) | Note |
|---|---|---|---|
| Capital, population, currency, languages | done | 5832-5866, data-detail.js:1880 | COUNTRY_FACTS 195; population year shown. |
| Power, calling code, driving side, region | done | 5832-5866 | Plug and voltage as text. |
| History paragraph | partial | 5888 | Single paragraph, undated, no sources. |
| Honest complexity and origin intel | done | 4276, data-detail.js:18768 | COUNTRY_INTEL 195, editorial. |
| Timeline component | missing | grep `timeline`, `era` | Not found. |
| Area, government, head of state | missing | grep `area km`, `government` | Not in COUNTRY_FACTS. |
| GDP, HDI, life expectancy | missing | grep `HDI`, `GDP` | Not found. |
| National day, TLD, UNESCO count, firsts | missing | grep `UNESCO`, `national day` | Not found. |
| Best month to visit | partial | BEST_TRAVEL_RANGE, 6028 | About 48 countries only. |
| Dedicated history layer | missing | grep `layer.*history` | Not found. |
| Sources and dates | missing | 5832-5866 | None shown. |
| Optional live AI call | partial | 4240-4270 | Needs user key; not verified by a run. |

## Gate 6: Safety

| Item | Verdict | Evidence (file:line) | Note |
|---|---|---|---|
| Safety choropleth | partial | data.js:87 | CD_SAFETY 162, tiers 0-3, "GPI 2024" comment, undated. |
| Diverging blue to amber scale | missing | data.js:13-16 | Green to red #C62828 used; CVD palette exists. |
| Overall, solo female, scam bars | done | 7577-7650 | CD_FEMALE_SAFETY 192; undated. |
| Country notes | partial | 7577-7650 | SAFETY_NOTES 37 countries. |
| Advisory block and links | partial | 7577-7650 | Generic text plus three government links; no dates. |
| Reliability badge | partial | 7577-7650 | Derived from CD_SAFETY, not true data reliability. |
| GPI score and rank | missing | grep `GPI`, `rank` | Not shown. |
| Advisory level with date | missing | grep `advisory level` | Not found. |
| Four tabs including Context tab | missing | 7575 comment | Comment claims sign-off; no tab exists. Owner D5 unverified. |
| Crime rates, trends, scam types | missing | grep `UNODC`, `trend` | Not found. |
| Night safety, ATM guidance | missing | grep `night`, `ATM` | Not found. |
| LGBTQ detail (ILGA) | partial | CD lgbtq | 0-3 tier only. |
| Drug laws | partial | CD_CANNABIS | Cannabis tier only. |
| Hover card | missing | 2906-2911 | None. |

## Gate 7: Climate

| Item | Verdict | Evidence (file:line) | Note |
|---|---|---|---|
| Month selector recolours map | done | 1630, 1690, 2256 | CD weather 12-value arrays; undated. |
| Monthly temp and rain data | partial | data.js:1006 | CD_CLIMATE 198 countries; one mean temp, no high or low. |
| Climate wheel | partial | 7444-7575 | Bar chart, not radial. |
| Best, shoulder, avoid classes | partial | 7444-7575 | Rain percentile based; no 4 tiers. |
| Selected month highlight | partial | 7444-7575, 43 | Bug: reads `window.activeMonth` (undefined) and 1-indexed. |
| Live current weather | done | 5548 | Open-Meteo forecast. |
| Season calendar | partial | 5581 | Temperature bars only. |
| Best this month panel | partial | 8285 | About 50 countries only. |
| Humidity, crowd level, worst month | missing | grep `humidity`, `crowd` | Not found. |
| City 12-row table | missing | grep `city climate`, `table` | Derived city climate exists (356) but is not tabled. |
| Weather alert banners | missing | grep `monsoon`, `hurricane`, `typhoon` | Not found. |
| Historical API (NOAA, WMO) | missing | grep `NOAA`, `archive-api` | Not used. |

## Gate 8: Language and connectivity

| Item | Verdict | Evidence (file:line) | Note |
|---|---|---|---|
| English proficiency layer | partial | 7378, data.js CD_ENGLISH | 138 countries, tiers 0-3; no EF EPI labels. |
| Phrasebook | done | 5946, data-detail.js:7702 | 56 languages, 28-29 phrases, pronunciation. Editorial. |
| Language family, script, speaker share | missing | grep `script`, `family` | Not found. |
| Internet layer | partial | data.js CD_INTERNET | 162 countries, tier only, no Mbps. |
| SIM and connectivity notes | partial | data-detail.js:21112 | Prose in COUNTRY_EXTRA; undated. |
| Plug types and voltage | partial | 5832-5866 | Text letters only, no diagram. |
| 4G coverage, Mbps figures | missing | grep `Mbps`, `4G` | Not found. |
| Freedom House, VPN legality | missing | grep `Freedom House`, `VPN` | Not found. |

## Gate 9: Health

| Item | Verdict | Evidence (file:line) | Note |
|---|---|---|---|
| Vaccine requirements and recommendations | done | 7283-7378, data-detail.js:10 | Since release 110: `HEALTH_FACTS`, three sources each, dated and cited in the panel. The "often advised" list (VACCINE_DATA, 173) is ESTIMATED. |
| Yellow fever and dengue areas | done | `docs/health-sources.json` | Since release 110 built by `scripts/build_health.py`; the old list of 32 countries is gone. |
| Malaria level and warning | done | 7283-7378 | CD_MALARIA 137. |
| Tap water | done | 7283-7378 | CD_TAPWATER 120 plus COUNTRY_EXTRA note. |
| Healthcare quality | partial | 7283-7378 | CD_HEALTHCARE 124, tier only. |
| Altitude warning above 2,500 m | partial | 7283-7378, data.js:4348 | Capital altitude, 43 entries only. |
| Emergency numbers | done | 5869 | COUNTRY_FACTS emerg. |
| Dengue, routine vaccine reminder | missing | grep `dengue`, `routine` | Not found. |
| Food preparation guidance | missing | grep `street food`, `food safety` | Not found. |
| Insurance advice, hospital tiers | missing | grep `insurance`, `hospital` | Packing list item only (977). |
| Source citation and date (WHO, CDC, IAMAT) | missing | grep `WHO`, `CDC`, `IAMAT` | Comment only; no UI citation. |

## Gate 10: Terrain

| Item | Verdict | Evidence (file:line) | Note |
|---|---|---|---|
| Elevation overlay | partial | 2015-2030 | OpenTopoMap tiles, shows shading and contours as imagery only. |
| Hypsometric tint | missing | grep `hypsometric`, `tint` | Not found. |
| Hillshade | missing | grep `hillshade`, `shade` | Not found. |
| Combined mode | missing | grep `combined` | Not found. |
| Contour lines (own) | missing | grep `contour` | Tile imagery only. |
| Point elevation query | partial | 5468 | `fmtElev` formats capital altitude only. |
| Elevation profile, peak database, trenches | missing | grep `profile`, `trench`, `peak` | Not found. |
| 3D terrain | deferred | n/a | Owner decision D1. |

## Gate 11: Trip planner

| Item | Verdict | Evidence (file:line) | Note |
|---|---|---|---|
| Pin-based planner and list | done | 1256-1296 | Lat/lng pins, not country plus dates. |
| Budget estimator | partial | 948 | Days per pin; uses COST_DETAILS, undated. |
| Packing list | partial | 977 | Static lists; not climate driven (not confirmed). |
| Route panel | partial | 1034 | Read only in summary. |
| Share link with pins | done | 462, 7704 | `pins` URL param. |
| Field Dossier per stop | partial | 5803 | `_buildPlanBook` exists; per-stop rows not confirmed. |
| Cross-trip summary (visa-free count, vaccine gaps) | missing | grep `vaccine gaps`, `visa-free` | Not found. |
| Date input, climate conflicts | missing | grep `date`, `conflict` | Not found. |
| Print view | missing | grep `window.print`, `print` | Not found. |

## Gate 12: Compare

| Item | Verdict | Evidence (file:line) | Note |
|---|---|---|---|
| Pin up to four countries | done | 8761 | `MAX_PINNED`; shift click. |
| Compare panel | done | 8795-9040, 9043 | Rating chips per layer; tier data, undated. |
| Compare URL share | done | 8784, 7704 | `compare` param. |
| Layer rows (weather, safety, cost, internet, healthcare, English and others) | done | 8795-9040 | Rows listed at about 8995-9010. |
| Verdict and insight row | done | 8795-9040 | Computed from tier scores. |
| Visa row for chosen passport | partial | 8795-9040 | Not confirmed in row list read. |
| Health, crowds, disaster, road scores | partial | 8795-9040 | Keys declared with null source; likely empty. |
| Compare button in dossier | done | 6019 | `tt-pin-btn`. |
| Side-by-side detail (costs, tipping, climate) | missing | grep `tipping` in compare | Tier chips only. |

## Summary

| Gate | Items | Done | Partial | Missing | Deferred |
|---|---|---|---|---|---|
| 1 Foundation | 14 | 7 | 3 | 4 | 0 |
| 2 Visa | 15 | 4 | 4 | 7 | 0 |
| 3 Cost | 11 | 2 | 2 | 7 | 0 |
| 4 Tipping | 12 | 1 | 3 | 8 | 0 |
| 5 History | 12 | 3 | 3 | 6 | 0 |
| 6 Safety | 14 | 1 | 6 | 7 | 0 |
| 7 Climate | 12 | 2 | 6 | 4 | 0 |
| 8 Language | 8 | 1 | 4 | 3 | 0 |
| 9 Health | 11 | 5 | 2 | 4 | 0 |
| 10 Terrain | 8 | 0 | 2 | 5 | 1 |
| 11 Trip planner | 9 | 2 | 4 | 3 | 0 |
| 12 Compare | 9 | 6 | 2 | 1 | 0 |

Counts are computed from the tables above (partial includes items where code was only partly read).

## Largest gaps

1. No hover tooltip card on any layer (Gates 2 to 6); hover only restyles borders.
2. No per-row source dates, verification badges or ESTIMATED labels in any data table; tier data is 0-3 throughout.
3. Gate 10 terrain is mostly absent beyond one tile overlay (3D deferred by D1).
4. `month` URL param is 0-indexed against the spec's 1-12 (left unchanged so old shared links keep working; owner decision). `country` and `panel` shipped in release 69.
5. Safety lacks the Context tab, GPI figures and advisory dates; the "ETHICS-SIGN-OFF" code comment is unverified against owner decision D5.
