# Nomadic Almanac: design and UX audit of 2026-12-16 (NA-AUDIT-1)

Docs only. Measured on release 103 (`version.json`), main at 9ea7ebe, served locally from this
checkout. Method: the five dimensions of `docs/DESIGN-CHECKLIST.md` (branch `docs/design-checklist`,
commit 98f416f), each scored 0 to 4, total out of 20. Findings are tagged with the checklist's own
words: P0 blocks a task, P1 WCAG AA failure, P2 annoyance, P3 polish. None is P0. Each has a measured
value. Screenshots are in `docs/audit-shots/` (JPEG, 375 px wide unless named).

## 1. Score

| Dimension | Score | One-line reason |
|---|---|---|
| 1 Accessibility | 2 / 4 | Names, focus rings and sheet focus are good. Text is tiny and does not scale, light-theme panels fail contrast, no h1, main or skip link. |
| 2 Performance | 2 / 4 | Layout shift is 0. First load pulls 18.2 MB raw (about 4.8 MB gzip for the six big files) and 41 local requests. Timings here are noise, so no speed claim. |
| 3 Theming and tokens | 2 / 4 | 113 custom properties and 643 `var(--)` uses, but 130 hex and 373 rgba literals remain, and the light theme breaks contrast on the country panel. |
| 4 Responsive | 3 / 4 | No sideways overflow in 7 states at 3 viewports plus 320 px and landscape. Safe-area clean. The month strip hides the active month on phones. |
| 5 Integrity and UX clarity | 3 / 4 | The look is one coherent brand and the welcome card is clear. Emoji stand in for icons, first screen has 26 controls, the country panel is 4,485 px long. |
| **Total** | **12 / 20** | Acceptable band (10 to 13). Two or three small fixes would move it to 14 or more. |

Context: `docs/SCORE-2026-12-14.md` scored layout at 375 px 7 of 10 and accessibility 8 of 10 on its own
scale (Lighthouse 100). This audit is stricter on text size, text scaling and the light theme,
which Lighthouse does not test. The two scores do not contradict each other.

## 2. What works (keep it)

- Layout shift: 0.000 over the page load and over 8 real interactions at 375 px (month tap, layers
  sheet open and close, more sheet open and close, search open and close, country click).
- Focus: all 30 tab stops checked at 375 px and at 1440 px show a 2 px solid gold outline, all
  `:focus-visible`, all on screen. Colour about rgb(200,168,75) on dark navy.
- Names: 0 buttons without an accessible name, 0 images without `alt`, `lang="en"`, zoom is not
  disabled (no `user-scalable` or `maximum-scale`).
- Dialogs: on opening the Layers, More and Preferences sheets, focus moves inside the sheet (3 of 3).
- Sideways overflow: none in welcome, main, layers, more, prefs, search and country panel at 375,
  375 with insets 47/34, and 1440; none at 320 x 568 or 812 x 375.
- Tap targets at 375: 0 controls under 44 px in all seven states, except the map's city dots (F5).
- Safe area (47 top, 34 bottom): the header clears the inset and no control lies under the clock
  (driver result: 0 problems). At the end of the Preferences scroll the last text line ends well above
  the home-indicator strip, with empty space below (`na-375-safearea-47-34-prefs-end.jpg`).
- `prefers-reduced-motion` is handled in 11 blocks across the five style files.
- Smoke suite (`interact.py`, from this checkout): 16 of 16 at 1440 and 16 of 16 at 375.
- Honesty cues are visible: "ESTIMATED" labels in the country panel, version line (v103) at the end of
  Preferences, plain privacy text.
- Map tiles: the Esri satellite tiles did load locally (16 requests to `server.arcgisonline.com`), so
  the screenshots show real tiles. Tile rendering was not judged beyond "they appear".

## 3. Findings

### P1

| Id | Finding | Measured value | User impact |
|---|---|---|---|
| F3 | Contrast failures, dark theme. | "Health & Safety" 3.6:1 at 10 px (needs 4.5), "Rates as of June 2026" 2.7:1 at 9 px, "DECEMBER" 3.13:1 at 8 px, "Confirm locally: emergency numbers" 3.17:1 at 7 px (1440), General, Police, Ambulance, Fire pills 4.42:1 at 6.5 px. Counts: 1 to 5 failing text elements per state. | WCAG 1.4.3 AA fail on small text. Small size makes each of these harder to read than the ratio alone suggests. |
| F4 | Contrast failures, light theme, country panel. | 16 failing text elements at 375 and 27 at 1440. Worst: "DECEMBER" 1.4:1, "At a Glance" 1.96:1, "EUR" 1.88:1, "°C · km" 1.76:1, "Best time: May-Jul" 2.72:1. Screenshot `na-375-dossier-light.jpg`. | Gold on cream is nearly invisible. Light theme is user-selectable (Auto, Light, Dark), so this reaches real users. |

### P2

| Id | Finding | Measured value | User impact |
|---|---|---|---|
| F1 | On a phone the active month is off screen at load. (Not a WCAG failure, so P2 on the checklist's scale, kept at the top because it hides the core control's state.) | The month strip is 135 px wide for 671 px of content; `scrollLeft` is 0; DEC sits at x 603 to 648; the viewport shows JAN, FEB and half of MAR; ALL YEAR is also off screen. There is no visible scroll hint. | The app's main control hides its own state. A first-time visitor sees "JAN FEB MA" and cannot tell which month the map shows. Screenshot `na-375-main.jpg`. |
| F2 | Text is too small to read comfortably. | At 375 px main, 55 of 59 visible text elements are under 12 px. Bottom-nav labels 8 px, "ALL YEAR" 8 px, "VISA & PASSPORT" 7 px, emergency pill labels 6.5 px. In CSS, 148 of 191 `px` font-size declarations (77%) are under 12 px. | Hard to read for many users and for anyone outdoors. WCAG sets no minimum pixel size, so this is not a formal fail: P2. |
| F5 | City dots are 12 x 12 px. | 361 labelled markers at 375 on the France view, all 12 x 12 (below the 24 px WCAG 2.5.8 floor and the 44 px touch size). Already tracked as open item A6 in `docs/SCORE-2026-12-14.md`. | Hard to hit with a thumb and hard to hit by mouse. Country taps and search are the working paths. |
| F6 | Text does not scale with the text-size setting. | Setting `html { font-size: 200% }` changed nothing: the Layers sheet stayed 568 px tall, the page 375 px wide. CSS has 0 `rem` or `em` font sizes against 191 `px` (17 `var` or `clamp`). | Users who raise the browser's default font size, or use large-text settings, get no change. Page zoom still works and reflows without overflow (tested at 320 px). Strict reading of WCAG 1.4.4 is arguable, so tagged P2, not P1. |
| F7 | No `h1`, no `main` landmark, no skip link. | 0 `h1`, 0 `main`, 3 `h2` (the sheet titles). The map container has no role or label. Two `nav` elements share the label "Main navigation" (sidebar and bottom bar); at 1440 both are shown. | Screen-reader users lose page orientation and a quick way past the header. Not testable here with a real screen reader (see limits). |
| F8 | Sheets have no visible close control. | 0 close buttons in the Layers, More and Preferences sheets; the drag handle is `aria-hidden`; closing relies on the backdrop tap or Escape. | Touch users must discover that tapping the dark area closes. Escape is not available on a phone. |
| F9 | The country panel is very long. | 4,485 px of content in a 609 px panel at 375 (7.4 screens); 4,159 px in 675 px at 1440. The panel covers 75% of the screen height. | Long scroll to reach later sections; the map is mostly hidden while reading. |
| F10 | Landscape phone shows two rows of the Layers sheet. | At 812 x 375 the sheet is 263 px of 375 and its content is 390 px, so it scrolls; the persona row plus two layers are visible. Screenshot `na-812x375-layers.jpg`. | Layer choice needs scrolling in a 1-inch window. |
| F11 | Heavy first load. | 41 local requests, 18.2 MB raw before any gzip: `admin1.geojson` 8.5 MB (2.65 MB gzip), `countries.geojson` 3.5 MB (1.2 MB gzip), `data-admin2.js` 2.2 MB (437 KB gzip), `data-cities.js` 1.2 MB, `data-detail.js` 0.9 MB, `data.js` 0.5 MB. Earlier Lighthouse, phone, 2026-12-12: score 54, LCP 4.5 s (`docs/SCORE-2026-12-14.md`). Speed work is stopped by the owner (2026-11-10). | Slow first visit on a weak link. Reported for the record, not as a new request. |

### P3

| Id | Finding | Measured value |
|---|---|---|
| F12 | Emoji stand in for icons in persona buttons (Solo, Couple, Family, Nomad), category chips and settings rows. | The checklist names this habit; emoji change shape and colour by operating system and cannot be tinted to the palette. The layer sidebar already has a custom SVG set to reuse. |
| F13 | The light theme leaves the header buttons dark and translucent. | Seen in `na-375-dossier-light.jpg`: header icons stay dark while the panel turns cream. Visual mismatch only. |
| F14 | Welcome card text is about 11 px on a dense card. | 64 of 72 text elements on the welcome screen are under 12 px; the card holds title, 3 sentences, a tip, 2 buttons, 3 links, a privacy paragraph and a link. |

Rejected (a tool reported it, a check showed it is not a defect): `safe_area_check.py` listed three
currency chips (CZK, HUF, ILS) as "under the home indicator" at y 810. They are in a scrolling
panel; at the end of the scroll the content clears the strip (see the `prefs-end` screenshot).

## 4. Dimension detail

### 4.1 Accessibility (2)
Strengths: names, focus ring, dialog focus entry, language attribute, zoom allowed, live region
present (1), reduced motion. Gaps: F2, F3, F4, F6, F7, F8. Not tested: a real screen reader, keyboard
trap exit from each sheet, RTL (Arabic, Hebrew) layout, high-contrast mode.

### 4.2 Performance (2)
CLS 0.000 is the one clean measurement. First-load weight is exact and high (F11). All timing in
this audit is unusable: the Mac's load average was 709 during the runs and four interleaved runs
gave a standard deviation of about 3.4 s on LCP (median 4.6 s at 375, range 2.1 to 10.3 s). Per
`CLAUDE.md`, no delta is quoted. A real speed reading needs a quiet machine.

### 4.3 Theming and tokens (2)
`style.css` defines 113 custom properties; the five files use `var(--)` 643 times. Against that, the
same files hold 130 literal hex colours and 373 `rgba()` literals outside `:root`
(`style-panels.css` has the most: 63 hex, 125 rgba). The light theme has 29 selectors and does
not cover the country panel's accent text (F4) or the header (F13). Scoring is about a 56/44
token-to-literal split by count, an indication and not a quality measure.

### 4.4 Responsive (3)
Strong: no overflow anywhere tested, tap size at 375 clean apart from the dots, safe area clean,
sheets between 49% (More) and 85% (Preferences) of height at 375, all with a close path.
Deductions: F1 (state hidden), F10 (landscape).

### 4.5 Integrity and UX clarity (3)
The dark retro cartographic look is consistent across map, header, sheets and panels, and the
welcome card states purpose and offers two clear starts ("Take the guided tour", "Explore on my own").
Deductions: F12, 26 visible controls on the first screen at 375 (counted by script: buttons, links and inputs on screen after
the welcome card is dismissed), F9.

## 5. Leader comparison

Opened on 2026-12-16. Two ways were used: headless Chrome with the same counters as for our app
(`leaders.py` in the session notes; screenshots kept in the notes folder, not in this repo), and a
read of the pages in the built-in browser (pane hidden, so nothing seen as a picture). Counters:
visible controls on the first screen (buttons, links, inputs), smallest text size, body text size.

| Product | 375 px | 1440 px | Notes |
|---|---|---|---|
| Nomadic Almanac (this audit, welcome dismissed) | 26 controls; smallest text 7 px; 55 of 59 text elements under 12 px; body 16 px | not counted the same way; smallest text 7 px | Counted by `t3.py`. |
| Google Maps (`?hl=en`, headless, no sign-in) | 4 controls (menu, search box, search, directions); smallest text 14 px (1 text element) | 7 controls; smallest text 12 px | Measured. Real map view at load, no consent page. |
| Wikivoyage, France (headless, desktop skin) | 104 controls; smallest text 11.2 px; 32 of 131 text elements under 12 px; body 16 px | 92 controls; same text sizes | Measured. The page sets `viewport=width=1120`, so the 375 run rendered at 1120 px. A text page, not a map app. |
| Atlas Obscura | Not measurable headless: Cloudflare returned an "Attention Required" challenge page. It was not bypassed. | same | Text read in the built-in browser: one hero line ("The World's Hidden Wonders"), one action ("Search the Atlas"), "Place of the Day", editor picks by city with place counts (London 580), member tiles showing "places been to". Visual and size points ESTIMATED. |

What to take: a dominant first action and few controls (Google Maps 4 against our 26, measured
the same way at the same width); text that starts at 11 to 16 px (Wikivoyage 11.2 px smallest, Google
Maps 14 px at 375) against our 7 to 8 px labels; a predictable section order (Wikivoyage's
Understand, Get in, See, Do, Eat) like our country panel's job; and the "been to" loop (Atlas Obscura,
ESTIMATED from text only).

Where we differ on purpose: a month control that recolours the whole map by season is something none
of the three has. It is the product's core idea, which is why F1 (the month hidden at load) matters
more than its tag suggests. Our app also shows far more data per screen than a base map does, so a higher
control count is not a defect by itself; F9 and the 26 controls are about order and size, not a target of 4.

## 6. Emotional and engagement read (for the later gamer and psychology council)

What follows separates what was observed from what is inferred. It is not a measurement of any real
visitor.

Observed
- First 10 seconds: a welcome card with the promise ("Your interactive atlas of where to go and when"),
  two starts (guided tour, explore alone), links to How it works and FAQ, a language picker, and a
  privacy sentence. The map is visible and live behind it.
- Playful hooks present: month strip recolours the map ("watch the seasons change"); layers each paint the
  world; persona buttons (Solo, Couple, Family, Nomad); Compare countries; Best this month; pins and a
  journey that persist, with export and import since release 100; a Visitors layer showing where the
  site's own visitors come from (country level, floor 10).
- Tone: retro cartographic, gold on night navy, serif small caps. Reads as "explorer's field almanac",
  calm and serious rather than playful. Safety content is not red-dominant, by owner rule.
- Honesty cues in view: "ESTIMATED", "Data not available" rows, freshness and version lines.
- Missing or unmeasured: no visible progress ("countries seen", "months explored"), no goal beyond
  a pin, no reward moment after the first successful task, no stated reason to return (this is C15
  in `docs/SCORE-2026-12-14.md`, still UNKNOWN). "Data not available" appears in several panel rows
  (France: national day, UNESCO sites), which may deflate trust on first use.

Inferred (to test, not facts)
- The hidden active month (F1) and 7 to 8 px labels may cost the first "aha" for a new phone user, who
  can't see what the control is doing.
- Dense first screen (26 controls, against 4 measured on Google Maps at 375 px) points toward overload for
  a visitor with no task yet; Atlas Obscura (read as text, ESTIMATED) and Google Maps both lead with one action.
- A "been to" collection (Atlas Obscura shows this on its home page) could turn pins into a progress
  loop. Our pins already persist, so the data exists.
- The guided tour is an existing onboarding path; whether people take it, finish it or skip it is not
  measured (no event data is collected, by design).

Questions for the council
1. Gamer lens: what is the one repeatable loop (pick a month, find a place, save a pin, see progress) and
   where does the first reward land?
2. Psychology lens: does the card of 3 sentences plus tip plus 5 links create choice overload, and is
   the tour the right default?
3. Both: which of "countries seen", "months explored" or "trips planned" is an honest progress signal
   that respects the privacy rules (nothing leaves the device)?
4. Both: how should unavailable data be shown so it reads as honesty and not as emptiness?

## 7. Method and limits

Method: Google Chrome headless over CDP with the stdlib drivers in `~/Library/Caches/nomadic-audit/`
(`cdp.py`, `interact.py`, `tap_audit.py`, `safe_area_check.py`) and three probes written for this audit
(contrast, overflow, small targets, panel heights, layout-shift observer, Tab walk, 200% text, 320 px,
landscape, load weights). The probes are saved with the session notes, outside the repo. Viewports:
375 x 812 (mobile emulation), 375 x 812 with `Emulation.setSafeAreaInsetsOverride` 47 top and 34 bottom,
1440 x 900, plus 320 x 568, 375 x 667 and 812 x 375. Served by `python3 -m http.server` on 127.0.0.1;
only localhost and `server.arcgisonline.com` were contacted, so no GoatCounter request was made and
no production page was loaded by the drivers.

A first set of runs was discarded: the chosen port was already held by another session's server, so
the first numbers did not come from this checkout. Everything above was measured again on a private
port from this checkout.

Limits:
- Emulated phone in desktop Chrome, not a real iPhone or Android. No real device was used.
- Contrast is computed from CSS colours composed against the nearest opaque background. Text over
  imagery or translucent panels over the map is not fully resolved (a panel's own translucent fill is
  composed over the page's opaque background, not over the map beneath it, so the exact ratios, the
  light-theme ones in F4 above all, are approximate; the screenshot shows the same weakness): 4 elements at 375 (13 at 1440)
  had an unresolved background and are counted as "unknown", not as passes or fails. Emoji
  glyphs were excluded. Only text visible in the seven sampled states was tested, not every screen.
- Light theme was sampled on the country panel only. Languages other than English and right-to-left
  layouts were not tested.
- No screen reader, no switch control, no voice control.
- All timing is unusable (load average 709, standard deviation about 3.4 s); byte counts are exact,
  gzip sizes are computed with level 6 on this machine, GitHub Pages' own compression may differ.
- Leader counts come from one headless load each, from this machine's location, with a desktop
  Chrome user agent and no sign-in; they are single readings of the first view. Atlas Obscura blocked the
  headless browser, so only the text read in the built-in browser exists for it (ESTIMATED). Leaders'
  pages change; these are readings of 2026-12-16.
- One control under 24 px at 1440 (and 3 on the country panel) was counted but not identified.
  Desktop month buttons are 28 px tall, above the 24 px floor.
- Tile rendering was not judged beyond "tiles appear" (tiles loaded; no check of tile alignment).

## 8. Suggested next slices (not started)

Listed for the council and the owner to rank; no app code was changed by this audit.

1. F1: scroll the active month into view at load and add a visible scroll hint. Small.
2. F2, F3: raise the 6.5 to 9 px labels to at least 11 px and lift the five low-ratio colours. Medium.
3. F4: light-theme accents for the country panel. Small.
4. F7, F8: add an `h1`, a `main` landmark, a skip link and a visible close button on sheets. Small.
5. F6: move font sizes to `rem` through tokens. Large; do after the council.

Open items F1 to F14 are also entered in `docs/PLAN.md` (backlog). Each fix needs a release bump (`scripts/bump_version.py`) because shipped files change.
