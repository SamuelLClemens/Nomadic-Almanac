# app.js split (slice S2b)

## What was done
`app.js` (12,240 lines) was cut at existing section headers into ten classic scripts, each under 1,500 lines:

| File | Content |
|---|---|
| `app.js` | safe storage, state, visitor configuration, currency and language globals, i18n engine |
| `app-02-map.js` | rating palette, map init, month selector, layer and topbar buttons |
| `app-03-style.js` | transport buttons, rating helpers, styling, canvas markers, borders, choropleth |
| `app-04-markers.js` | city, glyph, border, beach, event and POI markers, rail, parks, vector roads |
| `app-05-layers.js` | road click, climate zones, tooltip, holidays, visitors layer, visit counting, delegated actions (`NA_ACTIONS`), sparkline |
| `app-06-tooltip.js` | tooltip content, units, solar, weather, dossier sections, legend, refresh, feature click, visa |
| `app-07-sections.js` | nationality, tooltip sections (cost, health, language, climate wheel, safety, journal), URL deep linking, search, discovery, legend picker |
| `app-08-ui.js` | welcome card, tutorial, tour, comparison panel, POI init, post-boot chain, data-table loaders, crime overlays, boot diagnostics |
| `app-09-boot.js` | the boot sequence and the code that follows it up to the translation tables |
| `app-10-i18n.js` | curated translation tables |

## Why this shape
The program shares top-level globals (functions and variables) across all sections, so the cut is mechanical:
the concatenation of the ten files equals the original byte for byte, apart from a `'use strict';` line added
to each file to keep strict mode. Scripts are `defer` tags in the original order, which run in document order,
so semantics are unchanged. This is deliberately NOT lazy loading: lazy loading needs module boundaries
(explicit exports and a dependency order), which is a design task per layer, not a cut.

## Rules that follow
- The order of the script tags in `index.html` and of `CORE` in `sw.js` must not change.
- A new top-level statement must not call a function defined in a LATER file at load time. Function bodies are fine.
- Guards that inspect the program read all files via `scripts/app_source.py`.

Next step: the design for lazy modules, lazy data and minify is `docs/module-design.md` (NA-08).
