# S14 QA sweep (Gate 13), 2026-12-02

Base: `origin/main` after PR 105 (release 78). Local headless Chrome at 375 px, tool-run, one pass each. A line is PASS (proof), FAIL (measured, remedy named) or NOT DONE (reason). Nothing here was checked on a real phone or the live site.

| Pass | Result | Proof or reason |
|---|---|---|
| QA-1 Interaction | PASS (smoke) | `interact.py` 16 of 16 at 1440 and 375 px on every PR this session. Not a per-control audit of all layers |
| QA-2 States | PARTIAL | Dossier opens with no error for Western Sahara, Taiwan, Kosovo, Palestine, Antarctica, India, China at 375 px, no page error, `scrollWidth` 375. Ocean click, null nationality with the Visa layer: no error. Offline and error UI not exercised |
| QA-3 Copy | PARTIAL | Zero TODO, FIXME, lorem ipsum or "[country name]" in `app*.js`, `index.html`, `style.css`, `na-*.js` (the "todo" hits are Spanish words in `app-10-i18n.js`). Typos and tone not read string by string |
| QA-4 Mobile 375 | PARTLY FIXED (release 80, see follow-up) | No horizontal overflow on the views above. But 24 of 50 visible controls are under 44 x 44 px: header logo 28x28, search, theme, layers and share buttons 36x36, map zoom 30x30, units, currency and language chips 27 to 35 x 19, passport select 190x32, Trip Planner button 97x31, welcome links 13 to 24 high, bottom menu items 40 to 43 x 44. Remedy: a CSS pass (`style.css` is at its size ceiling, so it needs the file split or a ceiling decision first) |
| QA-5 Colours | FAIL | `style.css` holds 155 hex literals against 538 `var(--` uses; `app-*.js` holds 283 hex literals (map ramps, inline styles). Not "zero hardcoded". Remedy: move ramps to tokens, owner decides the scope |
| QA-6 Edge cases | PARTIAL | See QA-2. Dead Sea and Death Valley elevation: terrain tap reads the DEM, not checked below sea level. Year-boundary trip dates not exercised |
| QA-7 Data accuracy | NOT DONE | Needs three independent sources per claim for 20 countries. S11 history is labelled ESTIMATED on screen for this reason. Reason written, not proven |
| QA-8 Code quality | PARTIAL | `console.log`: 0. `console.warn` or `error`: 9 (`app-03-style.js` 6, `app-04-markers.js` 1, `app-09-boot.js` 1, `na-boot.js` 1). Secrets scan (key, token and password patterns, AWS, GitHub, OpenAI, Slack, private-key headers): 0 hits across tracked file types. Dead code and listener leaks not audited |
| QA-9 Accessibility | PARTIAL | Controls without an accessible name: 0 of those visible. Colour-blind simulation (Machado matrices, CIE76 delta E, minimum pair): safety ramp 22.2 deuteranopia, 24.0 protanopia, 27.0 tritanopia; the older red-green ramp `RC` 14.4, 14.9, 17.9, so green against red is weak for red-green colour blindness. Contrast ratios against the dark panel: gold 8.6, body text 14.7, light blue 9.8 (all above AA 4.5). `prefers-reduced-motion`: 9 rules exist, but under emulated reduce two entrance animations still run (`na-search-in` 0.3 s, `na-hint-in` 0.45 s). Keyboard order and screen-reader text for map layers not tested |

## Open work, in order of value
1. Touch targets (QA-4): mostly done in release 80 (`style-touch.css`); six header month pills stay 1 to 2 px short of 44 so three months stay visible.
2. Reduced motion: DONE in release 80 (running animations under the preference 2 before, 0 after).
3. Old `RC` ramp for non-safety layers: add a second cue (pattern or label) or a safer ramp.
4. QA-7 sample of 20 countries with three sources each.
5. Performance with all layers on, measured on a real phone (60 fps claim is unmeasured; only the terrain modes were measured, in desktop headless Chrome).

## Follow-up: touch targets and reduced motion (release 80)
New `style-touch.css` (own file because `style.css` is at its ceiling), applied under 768 px or on coarse pointers; desktop mouse layout unchanged. At 375 px the visible controls under 44 px fell from 24 to 7: six month pills (42 to 43 x 44) and the geoBoundaries attribution link (inline text, 62x13). A first attempt with 44 px pills pushed March out of the header (smoke 13 of 16), so the pills keep their width. Reduced motion: `na-search-in` and `na-hint-in` now stop under the preference. Smoke 16 of 16 at 1440 and 375 px. Not measured: a real phone.
