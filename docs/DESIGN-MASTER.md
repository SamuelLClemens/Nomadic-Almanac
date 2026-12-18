# Nomadic Almanac: design master

One consolidated design document for this project. Merged 2026-12-18 from the sources listed in
section 9. It links to them and replaces none of them: every source file stays where it is.
Read order for a design slice: this file, then `CLAUDE.md`, then the one source the slice needs.

Labels: MEASURED (a figure stated by a source with its method), ESTIMATED (fewer than three
sources, or a target without a measurement), UNKNOWN (not measured). Nothing here was re-measured
in this merge; every figure is quoted from the source named next to it.

## 1. Purpose and status

- Product: static PWA, vanilla JS, no build step, Leaflet map with keyless Esri tiles, live at
  https://nomadicalmanac.com (`CLAUDE.md`).
- This file is the single place for brand rules, design method, per-screen decisions, open
  design findings, lessons and the design slice plan. Hard engineering rules stay in `CLAUDE.md`
  and win over anything here.
- Status (as the sources state it):
  - `CLAUDE.md` names release 100 (2026-12-11) as its latest. `reports/design-upgrade-plan-2026-12-18.md`
    (section 5f) says release 112 on `origin/main` on 2026-12-18. See "Conflicts" below.
  - Design audit scores of 2026-12-17 (quoted by the upgrade plan, original files not in this
    working tree): overall 4.4 of 10; "design against the leader" 2 of 10, the lowest design
    score of the seven sites.
  - The project has no `docs/DESIGN.md` yet. The upgrade plan assigns slice NA-DESIGN2 to write
    the first one. Until it exists, this master is the design brief.
  - Project sessions stopped on 2026-12-18 at 65 percent weekly use (everything stops at 70
    percent), per the upgrade plan.

### Conflicts (newest source preferred)

| Topic | Older statement | Newer statement | Kept |
|---|---|---|---|
| Latest release | `CLAUDE.md`: release 100, 2026-12-11 | Upgrade plan 5f: release 112, 2026-12-18 | 112 (newest); `CLAUDE.md` header is stale |
| AI assistant | `docs/audit-2026-12-04.md` finding 16: browser call exists, decision D4 "design only" | `docs/PLAN.md`: removed 2026-12-08 (NA-P2, D13) | Removed; `docs/ai-chat-design.md` is a design only |
| Design score of the site | `docs/audit-2026-12-04.md`: Design 8.5 of 10 after release 91 | Upgrade plan 5f: 4.4 overall, design vs leader 2 of 10 (2026-12-17) | Newer, but the rubrics differ (self-audit vs strict 20-category and leader comparison) |
| Unsafe-inline in CSP | `docs/audit-2026-12-04.md` finding 17: kept | `docs/AUDIT-2026-12-09.md` row 8: removed from `style-src` in release 94 | Removed |
| Google font hosts | `docs/audit-2026-12-04.md` and CSP then | `docs/AUDIT-2026-12-09.md` row 9: self-hosted, hosts gone (release 97) | Self-hosted |
| Order of design work across sites | "Better Volunteer first" (2026-12-17) | Owner 2026-12-18: Zimpost, Mekonging, Better Volunteer, ZimplyTax, be4now, Nomadic Almanac, Chambe House | Newer: this project is sixth |
| Performance figures in `CLAUDE.md` | LCP 2.0 s, TBT 666 ms (older lab) | Same file says UNKNOWN on release 99 and "do not quote them" | UNKNOWN |

## 2. Brand and visual language

The dark retro cartographic look is the brand. New features must match it (`CLAUDE.md`,
`docs/DESIGN-CHECKLIST.md` header, upgrade plan 5f).

### Brand non-negotiables

- Dark paper, engraved lines, serif labels. Where a map, chart or survey paper motivates a
  texture, it is allowed; a texture with no source in the subject is not (checklist section 4).
- Safety layer: never red-dominant; the owner signs the framing (decision D5, signed in PR 102).
  Its wording is not touched by design slices.
- The visit-count notice keeps its exact words (legal text; DRAFT, owner approval owed).
- Map colour ramps are CSS tokens `--na-rate-*`, colour-blind safe, guard `scripts/test_palette_cvd.py`
  (`docs/PLAN.md`, R2). Colour clean-up is limited to map ramps (D8).
- Keyless tiles only (D1, D2). CARTO free tiles are dead; `scripts/check_tiles.py` detects it.
- No decorative or misleading content; claims need three sources or the label ESTIMATED.
- One icon set: self-hosted SVG in the engraved style, each with a text label or accessible name.
  No emoji or Unicode glyph standing in for an icon (checklist section 4; finding A-F12).
- Themes: dark is the identity, a light theme exists. The light theme must not leave the header
  dark (finding A-F13, from the upgrade plan; the original audit file is not in this tree).

### Tokens and files in use

- Style cascade, in this order: `style-fonts.css`, `style.css`, `style-shell.css`,
  `style-panels.css`, `style-touch.css` (`CLAUDE.md`). `style.css` was split by feature in R1.
- Fonts: 8 `@font-face` rules (latin subset), 8 woff2 files, 5 OFL licence files, SHA-256 pinned
  by `scripts/test_font_pins.py`. Cormorant Garamond is not hosted (unused). Latin-ext only on a
  real glyph gap (`docs/PLAN.md`, NA-P9; `docs/AUDIT-2026-12-09.md`).
- Rating tokens `--na-rate-*`; default, high-contrast and safety ramps measured at minimum pair
  delta E above 20 for deuteranopia and protanopia (23.2 and 28.5 default; `docs/PLAN.md` R2).
- Hex literals in JS outside the map ramps: 283 (`docs/QA-S14.md` via `docs/audit-2026-12-04.md`
  finding 23); D8 limits clean-up to the ramps.

### Layout rules

- iOS Home Screen uses `viewport-fit=cover` with `black-translucent`: every fixed bar needs
  `env(safe-area-inset-*)`. Test with insets 47 and 34 (`safe_area_check.py`, `CLAUDE.md`).
- Touch targets 44 by 44 px; WCAG floor 24 by 24 (checklist section 3).
- Text of 12 px or more on new controls (upgrade plan 5f; existing text is owned by NA-T3b).
- Every new string exists in all 11 languages (machine translation, flagged); no cut label at 375
  and 360 px; Arabic mirrored and checked on screen (upgrade plan 5f).

## 3. Method

### 3.1 Leaders as the model

Owner rules 2026-12-04 and 2026-12-10: for any design question study the leader in that field
first, name what was taken from it, copy no brand, artwork or text (memory
`design-model-best-designed-sites`; `reports/design-leaders-2026-12-10.md`).

| Area of this project | Leader | What is taken |
|---|---|---|
| Map and first screen | Google Maps | One search field that answers first; a bottom sheet for a place; layers behind one button (`docs/PLAN.md` design leaders, upgrade plan 5f) |
| Travel layers and filters | Nomad List | One score per place with its source; filters as chips |
| Module loading | Large map apps (Google Maps, Mapbox, others) | Core map first, layers loaded by trigger; see `docs/module-design.md` section 9 |
| General principles | GOV.UK, Apple Reminders, CARROT Weather | Plain words, one main action per screen, large calm text, the glance gives facts and a tap gives detail (`reports/design-leaders-2026-12-10.md` section 4, principles 1, 2, 3, 6, 7) |
| Empty and first-run states | NN/g, Duolingo, Headspace | Skippable, brief, one direct path (same file, principles 11 and 12) |

Reference numbers (`reports/design-leaders-2026-12-10.md` section 3): body 16 to 19 px on a phone,
touch target 44 pt (Apple) and WCAG 2.5.8 at 24 px AA, contrast 4.5 to 1 text and 3 to 1 large
text and UI parts, text enlargement to 200 percent, motion about 100 ms feedback and 200 to 300 ms
for large changes, disclosure depth at most 2 levels. Robinhood's red and green cue is not taken
(safety rule). Leaders marked ESTIMATED in that file are not used as authority.

### 3.2 The design loop (standing method, upgrade plan section 3)

1. Read this master, `docs/DESIGN-CHECKLIST.md` and the leaders file.
2. Evidence audit: screenshots of the main journey at 1440 and 375, each problem marked
   CONFIRMED, SUSPECTED or UNTESTED.
3. Three directions from three isolated subagents (Sonnet, medium), each a rendered screenshot of
   the same real page, each naming the leader learned from and what was not copied.
4. Pick by fit to the main task; put the three pictures on the owner desk with a recommendation;
   continue with it unless the owner picks another.
5. Build the main journey first, with every state (loading, empty, error, success).
6. A fresh-context critic that did not build it scores screenshots with the scorecard, at most
   3 rounds. The builder never grades its own work.
7. Record lessons in the project design brief.

Scorecard (0 to 5 each, weights): main task finishable 20; easy to understand and use 15; looks
like itself, not machine-made 15; information organised around the user 10; controls, feedback
and motion 10; phone experience at 375 px 10; accessibility 5; speed 5; trust 5; reliability 5.
Pass is 85 of 100 or more with no serious fault in the main journey. The score is a working tool,
not proof that users like the site. Under 85 after 3 rounds: do not merge, write the scores and the
remaining gap to the owner desk.

### 3.3 Proof

- Real Chrome, not the Browser pane (always `document.hidden`): headless Chrome over CDP with the
  drivers in `~/Library/Caches/nomadic-audit/`, or the in-repo `scripts/smoke/interact.py URL 1440|375`.
  Expected 16 of 16 at both widths (measured release 99, `docs/NA-01-proof-release-99.md`).
- 375 px is a required width for every design claim, plus iPhone insets 47/34.
- Live runs wrapped with `--host-resolver-rules` so no visit is counted; local runs are safe.
- Timing: single TBT readings are noise (A/A sd about 0.55 s). Use 4 or more interleaved runs,
  medians and the noise figure. No speed claim without them.
- Parse check each edited JS file with `jsc -m`. Guards green is not a parse check.
- Before any UI slice ships, walk `docs/DESIGN-CHECKLIST.md`: contrast, spacing, type, depth,
  motion, states, browser surfaces, copy, coverage, then the 5-part technical audit scored 0 to 4
  (accessibility, performance, theming, responsive, integrity). Findings are tagged P0 to P3.

### 3.4 Library and dependency discipline (memory `design-brief-and-choiceful-libraries`; `reports/ui-libraries-lessons-2026-12-17.md`)

- A named, tested part beats agent improvisation: name the native part used (`<dialog>`,
  `popover`, `<details>`) or the in-house part. Single source video, so ESTIMATED.
- Before adopting any dependency: last release, licence, weight, a native alternative tried first.
  Agent suggestions are not evidence.
- No MCP connector or outside component gallery without the owner's decision. This project already
  forbids new hosts, fonts, libraries and analytics inside a design slice (CSP rule, `CLAUDE.md`).
- React and Tailwind libraries from the video do not fit this vanilla, no-build site. The patterns
  (stacking toast, command search, drawers) can be written as small vanilla parts only where a
  slice needs one. At most one quiet flair touch per page.

## 4. Per-screen and per-feature decisions

Each row: the decision in force and the source path.

| Screen or feature | Decision | Source |
|---|---|---|
| First screen after welcome (header, search, layer controls, bottom menu, panel opening) | Target 8 or fewer controls at 375 px (ESTIMATED from leaders' 4 and 7; 22 measured on 2026-12-17); each moved control reachable in 2 taps; links `#nat`, `#layer`, `#zoom`, `#center`, `#pins` unchanged | `reports/design-upgrade-plan-2026-12-18.md` 5f |
| Country panel at 1440 | Must not cover the selected country or the bottom menu | same, 5f |
| Welcome card | Shorter welcome and a reason to return are slice NA-E5; visit-count notice keeps its words | same; `docs/PLAN.md` NA-L |
| Text size | At least 12 px: slice NA-T3b, built on a branch, waits for the owner's yes to the before and after pictures | upgrade plan 5f; `reports/na-t3b-text-size-2026-12-17/` (16 single-screen and 8 pair images, filenames only read) |
| My countries, press feedback | Slice NA-E4 | upgrade plan 5f |
| Dossier header | Three buttons (including Compare) share one top edge, measured at 375 and 1440 (A5, finding 28) | `docs/PLAN.md` A5; `docs/audit-2026-12-04.md` |
| Map markers and city dots | City dots 12 px: hit area 24 px or more without enlarging the drawn dot, or a written reason (A6); markers named for assistive tech (done, release 91) | `docs/PLAN.md` A6; `docs/audit-2026-12-04.md` 14, 15, 27 |
| Layers (cost, elevation, english, health, nomad, safety, tipping, weather, visitors) | Hover card on desktop only (R3); no-data hatch drawn on the map (R4); cost home-country comparison and daily budget slider (R5); tipping 7 tiers and collapsible sections (R6); two-passport visa comparison (R7) | `docs/PLAN.md` Round 2 |
| Facts | Area, government, domain from Wikidata; national day and UNESCO count say "Data not available" until a source is found | `docs/PLAN.md` R8 |
| Visitors layer | Country level, floor 10 (region floor 25), no raw IPs; region names wait on the disclaimer and owner check | `CLAUDE.md`; `docs/visitors-layer.md`; `docs/PLAN.md` owner action 1 |
| Trip planner and data export | Export and import of pins and journal in the Trip Planner panel; merge only; persist asked once after the first saved pin or note; a note open in a dossier does not redraw after import until reopened | `docs/HANDOFF.md`; `docs/PLAN.md` NA-UPD1 |
| Language | 11 languages; the 10 non-English are first drafts; new strings fall back to English via `_t`; RTL (Arabic, Hebrew) checked on screen at 375 | `docs/AUDIT-2026-12-09.md` rows 15 and NA-14 |
| Updates | Version line visible, check on return to the app, never reload with unsaved input, redirect page for the old address kept on purpose | `CLAUDE.md`; `docs/update-delivery.md` |
| AI travel assistant | Not shipped. Browser call removed (D13). Future design only: server-side Cloudflare Worker proxy, collapsible 300 px right panel on desktop, bottom sheet about 50 vh on mobile, context chip ("Asking about: country, month, layer"). Any ship needs an owner decision and a security pass on the proxy | `docs/ai-chat-design.md` sections 2 and 5; `docs/PLAN.md` D4, D13 |
| Code and loading shape (affects what a design change can touch) | Target is classic scripts with one loader, then lazy data per layer; first slice NA-16a (`data-detail.js` to `data/detail.json`); ES modules later; a replaced file stays deployed one release | `docs/module-design.md` sections 5, 10, 11 |
| Hosting and headers | Move to Cloudflare Pages is a trial; `_headers` prepared; moves the security headers from 0 of 8 | `docs/cloudflare-pages-move.md` (named by `docs/PLAN.md` D10, not read here) |

## 5. Open audit findings, ranked

Ranking uses the checklist severity: P0 blocks a task, P1 WCAG AA failure or data loss, P2 an
annoyance, P3 polish. Design findings first, then the findings that constrain design work.
Several sources are older than the releases that fixed items; the status column reflects the
newest source that mentions each.

| Rank | Id | Finding | Severity (my mapping) | Status | Source |
|---|---|---|---|---|---|
| 1 | C12 and 5f | First screen has 22 controls (Nomad List 7, Google Maps 4); design against the leader scores 2 of 10 | P1 for usability | Open: slice NA-DESIGN2 | upgrade plan 5f |
| 2 | 5f | 56 of 62 texts under 12 px at 375 (Nomad List 6 of 212) | P1 | Built on a branch (NA-T3b), waits for the owner | upgrade plan 5f |
| 3 | A-F12 | Emoji used as icons | P2 | Open (NA-DESIGN2) | upgrade plan 5f |
| 4 | A-F13 | Light theme leaves the header dark | P2 | Open (NA-DESIGN2) | upgrade plan 5f |
| 5 | 5f | At 1440 the country panel covers the selected country and part of the bottom menu | P1 | Open (NA-DESIGN2) | upgrade plan 5f |
| 6 | cat 1 | Speed on a phone, score 3 of 10 | P1 | UNKNOWN on release 99 (no measurement file); NA2 dropped (17 ms gain against 640 to 750 ms noise); real fix needs module boundaries (NA-16) | `docs/AUDIT-2026-12-09.md`; `docs/PLAN.md` NA2 |
| 7 | cat 7 | Security headers 0 of 8 on GitHub Pages | P1 (not visual) | Open, needs the Cloudflare move (owner steps) | `docs/AUDIT-2026-12-09.md` |
| 8 | cat 12 | Code structure: 16 eager scripts, `app-09-boot.js` 1,464 of 1,500 lines, four data tables over the limit | P2 | Open, plan in `docs/module-design.md` | same |
| 9 | cat 14 | Content accuracy: A1, A7, R9, R10 open; national day and UNESCO count missing | P2 | Open | same |
| 10 | cat 15 | 10 non-English languages are drafts; completeness per language not measured | P2 | Open (NA-07, NA-14) | same |
| 11 | cat 8 | 63 `innerHTML` sinks, escaping by convention | P2 | Open (NA-11) | same |
| 12 | A2 | Overpass fetches do not check `res.ok` | P2 | Open | `docs/PLAN.md` |
| 13 | A4 | Lazy `data/*.json` not precached, layers not opened are missing offline | P2 | Open, owner decides precache or "needs a connection" | `docs/PLAN.md`; `docs/audit-2026-12-04.md` 25 |
| 14 | A5, A6 | Compare button 2 to 3 px lower than neighbours (seen, not measured); city dots 12 px | P3 | Open | `docs/PLAN.md` |
| 15 | A3 | Legacy `_STRINGS` block and first `_t` in `app.js` look dead | P3 | Open, delete only after proof | `docs/PLAN.md` |
| 16 | 27 | 208 targets under 24 px at 1440 (map dots follow map convention) and one 62 by 13 px inline link | P3 | Open, accepted for dots | `docs/audit-2026-12-04.md` |
| 17 | cat 18 | Docs hygiene: stale header figures, 10 extra worktrees, PR 135 held, six unrelated templates tracked under `reports/usage-audit-2026-11-29/` | P3 | Partly refreshed in NA-02; the rest needs owner approval | `docs/AUDIT-2026-12-09.md` |

Fixed and not to be reopened (evidence in `docs/audit-2026-12-04.md`): touch targets under 44 px at
375 went from 76 to 6, unnamed controls from 204 to 0; no sideways scroll in 10 states; 69 Tab stops
with 0 lacking a focus ring; safe-area check 0 problems (all measured on release 89 or 91).
Accessibility rose to 7 on release 95 (flag button name), capped there until Lighthouse is re-run.

## 6. Skills and knowledge learned

- A builder is poor at grading its own output. Use isolated direction makers and a fresh-context
  critic on real screenshots (upgrade plan section 1; memory `design-loop-fresh-critic`). The
  "Council" skill from the source video is not installed (owner, 2026-12-18); the workspace "council
  this" rule and the critic are used instead.
- A named, tested part and a written design system steer an agent better than a free prompt
  (`reports/ui-libraries-lessons-2026-12-17.md`, one source, ESTIMATED).
- Quantify the gap against a leader (control count, text under 12 px) before redesigning; the
  first-screen brief is built on counts, not taste.
- A refinement keeps look, copy and behaviour. If the idea is wrong, redesign is its own slice
  (checklist section 1).
- A speed change under the noise floor is dropped (NA2: 17 ms against 640 to 750 ms). Moving a load
  trigger does not cut boot work; only real module boundaries do (`docs/PLAN.md` NA2).
- A guard that reads `typeof X` silently turns false if X stops being a global; keep `window`
  publishing and add a `--check` guard before any ES module step (`docs/module-design.md` risk R1).
- Typed backslash-u escapes are decoded by the Write tool; build special characters with `chr()`.
- Pins and stored values are validated before use (`_naKnownNationality`, `_validLatLng`,
  `_validatePin`); any new link or stored field needs the same.
- Fixed-bar layout must be tested with iPhone insets; desktop Chrome has none.
- Two phone checks (old-address install, Home Screen, Round 2 screens) cannot be done by an agent;
  they sit on the owner desk (`docs/audit-2026-12-04.md` finding 30).
- Habits to avoid, from `docs/DESIGN-CHECKLIST.md` section 4 (adapted from public Impeccable files,
  Apache-2.0, wording is ours): equal icon-heading-text card grids, hero-metric blocks, gradient
  text, decorative blur, side-stripe boxes, emoji icons, monospace as costume, needless modals,
  untethered textures, claims not from supplied data.

## 7. Plan: ordered slices

Release-touching slices are stacked: one open PR at a time, because they share `version.json`,
`sw.js` and `na-update.js` (decision D4 of `docs/AUDIT-2026-12-09.md`; memory
`stack-branches-sharing-a-hot-line`). Docs-only and workflow-only slices may run in parallel.
Status column is the newest source's statement; "not read" means the slice file was named by a
source I read but is not in this tree.

### 7.1 Design slices (in order)

| Id | Goal | Done when | Status |
|---|---|---|---|
| NA-T3b | All text 12 px or more | Owner approves the before and after pictures; pictures exist in `reports/na-t3b-text-size-2026-12-17/` | Built on a branch, PR 177 open, waits for the owner |
| NA-DESIGN2 | First screen: 8 or fewer controls at 375, self-hosted SVG icons, light header, country panel not covering at 1440, first `docs/DESIGN.md` | Critic 85 of 100 or more at 375 and 1440 in both themes; control count guarded; merged on green CI; live check with `live_check.py`; `docs/DESIGN.md` exists; A-F12 and A-F13 marked in `docs/PLAN.md` | Brief written 2026-12-18, no session started; sixth in site order; stacked behind NA-T3b step 2, NA-E4 and NA-E5 |
| NA-E4 | My countries, press feedback | not stated in the sources read | Owned elsewhere; status UNKNOWN here |
| NA-E5 | Shorter welcome and a reason to return | not stated | Owned elsewhere; UNKNOWN |
| NA-E6 | Measurements | not stated | Owned elsewhere; UNKNOWN |
| A5, A6 | Compare button alignment, city dot hit area | Measured at 375 and 1440 | Open (grouped as NA-10 in the 2026-12-09 plan) |
| NA-17 | First-visit review against Google Maps and Nomad List, fix the top three problems | Three recorded problems fixed, screenshots at 375 | Open; likely absorbed by NA-DESIGN2, ESTIMATED |

### 7.2 Non-design slices that constrain design (from `docs/AUDIT-2026-12-09.md`, 18 slices)

| Id | Goal | Status as of the newest source |
|---|---|---|
| NA-01 | Read-only proof on release 99 (smoke, safe area, tap targets) | Done: `docs/NA-01-proof-release-99.md` |
| NA-02 | Refresh PLAN header and CLAUDE figures | Done for PLAN header (`docs/PLAN.md` 2026-12-09); `CLAUDE.md` release line is behind (see Conflicts) |
| NA-03 | Worktree and template cleanup | Waits for the owner's yes |
| NA-04 | Smoke suite in CI | Done 2026-12-12 as NA-P1 (PR 154) |
| NA-05 | Uptime check and rollback notes | Workflow `uptime-check` listed in `CLAUDE.md`; rollback notes UNKNOWN |
| NA-06, NA-12 | A1 centres and A7 data accuracy | Open |
| NA-07, NA-14 | Language completeness and fill | Open |
| NA-08 | Module and minify design | Done: `docs/module-design.md` |
| NA-09 | Cloudflare Pages move | Owner steps |
| NA-10, NA-11 | A2, A5, A6; innerHTML sinks | Open, stacked |
| NA-13 | R9 history batch 2, R10 gaps | Open |
| NA-15 | A4 offline JSON, error log, old-address proof | Open, owner decides A4 |
| NA-16 (a to j) | Module split, lazy data, minify, ceilings | Open, strictly one at a time, first is NA-16a |
| NA-18 | Counsel and sign-off pack | Owner and counsel |

Also open from the 2026-12-12 council plan (`docs/PLAN.md`, `docs/HANDOFF.md`): NA-P2 onward waited
for the plan-limit reset; NA-P3, P5 to P10 need the owner or the legal contacts. Borders for
Gaza, West Bank and Golan: OPEN, framing questions go to Omer Hanegbi or Omri Siri.
Border crossing status: partly built (curated 206 crossings plus OSM-inferred status, no dated
status per crossing). Logo redesign: SS5 in `docs/SUBSESSIONS.md` (not read), no design named.

Ceiling estimate if no owner step is taken: average about 7.5 of 10 (ESTIMATED by the 2026-12-09
audit from the 2026-12-08 ceilings).

## 8. Open owner decisions

Legal, consent and privacy wording goes to Omer Hanegbi or Omri Siri through the owner; Claude
gives no legal advice and records the owner's decision with its date.

1. NA-T3b: approve or change the text-size before and after pictures (upgrade plan 5f).
2. NA-DESIGN2: choose among the three directions when pictures arrive; otherwise the recommended
   one is built (upgrade plan section 3, step 4).
3. Visit-count notice and region-name disclaimer: DRAFT wording, owner approval owed (NA-L); what
   "remove their info" means after opt-out is open. Counsel: Omer Hanegbi or Omri Siri.
4. Privacy line about the font change (visitors no longer contact a font host): counsel.
5. Crime-layer framing (D5 signed once; new framing waits for the owner's signature).
6. Borders for Gaza, West Bank, Golan: owner and counsel.
7. A4: precache small lazy JSON or show "needs a connection".
8. Cloudflare Pages trial steps (D10): owner walkthrough.
9. Module system and deploy path: D1 build and deploy (committed output recommended), D2 module
   system (classic scripts with one loader now, recommended), D3 keep a replaced file one release
   (yes, recommended) from `docs/module-design.md` section 11.
10. AI assistant: whether to build the server-side proxy design at all (D4 says design only).
11. Cleanup approvals: 10 extra worktrees, the held PR 135, six tracked skill templates under
    `reports/usage-audit-2026-11-29/` (audit findings 18 and 8).
12. Phone checks: old-address install receives the update, Home Screen bottom bar, Round 2 screens,
    44 px settings chips, backup export and import on a real phone.
13. G1 key rotation list (service named by the owner, never the value).
14. Whether to install the "Council" skill: decided no on 2026-12-18; the owner may reopen.
15. Whether the first `docs/DESIGN.md` is written as a separate file or this master is promoted in
    its place (ESTIMATED recommendation: write `docs/DESIGN.md` short, link here for detail).

## 9. Source index

All paths are relative to `/Users/zim/Claude Code`. Nothing is deleted or moved.

Read in full or in the parts needed:
- `docs/DESIGN-CHECKLIST.md` (76 lines, full): review aid, scoring and habits to avoid.
- `docs/audit-2026-12-04.md` (106 lines, full): 30 findings, fixes in PRs 126 to 128.
- `docs/AUDIT-2026-12-09.md` (84 lines, full; the task named `AUDIT-2026-12-09.md` at the root, it
  lives in `docs/`): Score 1 of 5.93, 18 slices NA-01 to NA-18.
- `docs/module-design.md` (460 lines; sections 1 and 10, 11 read, the rest by heading only).
- `docs/ai-chat-design.md` (398 lines; sections 1, 2, 5 read, the rest by heading only).
- `docs/PLAN.md` (203 lines; header, Round 2, audit follow-ups, council and owner decisions read).
- `docs/HANDOFF.md` (32 lines, full): NA-P0, P1, NA-UPD1.
- `CLAUDE.md` (project, from context).
- `reports/design-upgrade-plan-2026-12-18.md` (662 lines; sections 1 header, 3, 4, 5f and 6 read).
  Private and untracked: copy nothing from `reports/` into a commit.
- `reports/design-leaders-2026-12-10.md` (96 lines, full), private.
- `reports/ui-libraries-lessons-2026-12-17.md` (31 lines, full), private.
- `reports/na-t3b-text-size-2026-12-17/` (24 JPG and PNG files; filenames listed, images not
  viewed), private.
- Memory notes: `design-brief-and-choiceful-libraries.md`, `design-loop-fresh-critic.md`,
  `design-model-best-designed-sites.md` in
  `/Users/zim/.claude/projects/-Users-zim-Claude-Code/memory/`.

Named by sources but NOT read in this merge (their content is not restated above beyond what the
sources quote): `docs/DESIGN-AUDIT-2026-12-16.md`, `docs/AUDIT-2026-12-17-round-two.md` (neither
is in this working tree; the brief says they are on `origin/main`), `docs/app-split.md`,
`docs/csp.md`, `docs/update-delivery.md`, `docs/visitors-layer.md`, `docs/QA-S14.md`,
`docs/IDEAS.md`, `docs/SUBSESSIONS.md`, `docs/cloudflare-pages-move.md`, `docs/GATES.md`,
`reports/audit-2026-12-08/nomadic-almanac.md`, `reports/scores-2026-12-05/README.md`.

Ignored on purpose: sibling project folders and `.claude/worktrees`.
