# Nomadic Almanac: design brief

First design brief of this project (NA-DESIGN2, 2026-12-21). Read it before any design slice. The wider
history, audits and slice plan are in `docs/DESIGN-MASTER.md`; hard engineering rules stay in `CLAUDE.md`.

## Brand (does not change)
- Dark retro cartographic: dark paper, engraved gold lines, serif labels. The light theme is parchment.
- Safety layer never red-dominant; its wording and the visit-count notice are not touched by design slices.
- Keyless tiles only. No new host, font or library for a design change.

## The first screen (phone, 375 px)
- Controls that stay: one month chip (`#na-month-pill`), one search button, five bottom tabs. Seven in all
  (the map, the attribution link and the dismissible return card are not counted). Guard:
  `scripts/smoke/first_screen.py` fails above 8.
- The twelve months and "All year" open from the chip as a grid under the header (same buttons as the strip
  on wide screens, so drag, keys and links work as before).
- Where the rest went (each is 2 taps or fewer):

  | Was on the first screen | Now |
  |---|---|
  | Layer chips, Transport, Explore, Visa Access, passport, units, currency | Layers tab, lower part of the sheet |
  | Theme | Settings tab |
  | Share | More tab, "Share" |
  | Trip Planner button | Journey tab |
  | Zoom buttons | pinch or double tap (a keyboard or pointer user has them on wide screens) |
  | Header layers button | Layers tab (it did the same) |

- The header mark is a picture on a phone (no sidebar to collapse), not a control.

## Wide screens (1024 px and up)
- The country panel docks at the right edge under the header. If the point that was pressed would lie under
  it, the map moves that point out to the left. It never sits on the country it describes, and it ends above
  the bottom menu.

## Themes
- Light theme: the header is parchment like the bottom bar (finding A-F13), same gold accents, same crimson
  month mark.

## Icons
- Self-hosted SVG from the sprite in `index.html` (`#icon-*`), each with a text label or `aria-label`.
  The Trip Planner button now uses `#icon-planner`. NA-DESIGN3 (release 124): layer chips, category menus, sheets, personas, theme and fact cells use the sprite
  through `naIcon` / `naIconHtml` (app.js, map `NA_ICON_FOR`); Settings rows carry no icon (text only). Emoji remain only
  in data text, map markers, toasts, legend, search, flags.

## Rules for new controls
- Text 12 px or more (`scripts/test_font_floor.py`), targets 44 px or more, labels in all languages
  (`data-i18n`, `scripts/i18n_completeness.py --write`), colours through the `--tx-*` tokens.
- Fixed bars use `env(safe-area-inset-*)`.
