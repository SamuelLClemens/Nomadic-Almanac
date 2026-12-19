# Design and quality checklist

Use before any UI slice ships. It is a review aid, not a rule set: the brand (dark retro
cartographic look) and the hard rules in `CLAUDE.md` always win over anything here.

Source: paraphrased and adapted from the public reference files `craft-floor.md`, `audit.md` and
`polish.md` of the Impeccable project (https://github.com/pbakaus/impeccable, Apache-2.0).
No code, binary or hook from that project is used. Wording here is our own.

## 1. Before you touch the UI

- Read the neighbouring screens and `style*.css` tokens first. Follow what exists.
- Refinement keeps the current look, copy and behaviour. If the idea itself is wrong, say so
  and propose a redesign as its own slice. Never slip a redesign into a polish pass.
- Classify each inconsistency: missing token, one-off that a shared component should replace,
  mismatch with a comparable screen, or a plain local defect. Fix at the narrowest correct level.
- Ask the owner before changing factual copy or adding a claim (data rule: three sources or ESTIMATED).

## 2. Verify on the real screen (1440 and 375 px)

| Area | Check | Pass when |
|---|---|---|
| Contrast | Body and placeholder text, then large text | At least 4.5:1, large text at least 3:1; secondary text tinted from its surface, not plain grey |
| Spacing | Related items close, groups clearly apart, more space above a heading than below | Computed values checked, not eyeballed |
| Type | Line length, wrapping, real copy at every width | Body about 65 to 75 characters per line; no overflow at 375 px or 200 percent zoom |
| Depth | One way to show elevation per surface | Border or shadow, not both stacked; shadows have offset and soft blur |
| Motion | One purposeful moment, not scattered effects | Ease-out, interruptible, nothing blocks reading or tapping |
| States | Hover, focus, active, disabled, loading, error, empty | Each exists and is visible; keyboard focus ring always shown |
| Browser surfaces | Selection colour, caret, scrollbars, focus ring | Themed from the palette, not browser default |
| Copy | Controls name their action; errors name problem and recovery | Plain words in the product's own voice |
| Coverage | Every requirement of the slice present | Findable within a few seconds |

## 3. Technical audit (score each 0 to 4)

1. Accessibility: contrast, `prefers-reduced-motion` with a useful alternative (not a blanket
   0 ms kill), labels and roles, focus order, no keyboard traps, heading order and landmarks,
   real buttons instead of divs, alt text, labelled form fields.
2. Performance: no layout thrash, no layout-property animation, lazy images, `will-change`
   only on known expensive animations, no unused code. Speed claims need 4+ interleaved runs
   (see `CLAUDE.md`, "Verify").
3. Theming: colours come from tokens, no hard-coded values, nothing breaks on theme change.
4. Responsive: no fixed widths that break phones, no sideways scroll, touch targets at least
   44 by 44 px (WCAG floor is 24 by 24), text scaling holds, custom drag surfaces work under
   touch (`touch-action` set, drag state cleared on cancel, blur and lost capture).
5. Integrity: the screen reads as this product, with no decorative or misleading content and
   no drift from the design system.

Rating: 18 to 20 excellent, 14 to 17 good, 10 to 13 acceptable, 6 to 9 poor, 0 to 5 critical.
Tag every finding P0 (blocks a task), P1 (WCAG AA failure, fix before release), P2 (annoyance,
next pass) or P3 (polish). Explain the user impact. Keep P3s few. Note what works well too.

## 4. Habits to avoid (defaults, not bans; the brief can earn them)

- Same-size icon, heading and text card grids as the whole page structure; cards inside cards.
- Big-number hero-metric blocks; section numbers where order carries no meaning.
- Gradient text; blur or glass used as decoration; a coloured bar down one side of a rounded box.
- Emoji or Unicode glyphs standing in for icons. Use one consistent icon set.
- Monospace used as a "technical" costume rather than for code or data.
- Modals for tasks that need neither interruption nor protected focus.
- Textured backgrounds that do not come from the subject (here: map, chart, survey paper).
- Light or dark chosen by category instead of the real use setting.
- Claims or sample values that are not from supplied data; label illustrations honestly.

## 5. Project-specific additions (not in the source)

- Fixed bars use `env(safe-area-inset-*)`; test with the 47 and 34 px insets (`CLAUDE.md`).
- Safety layer: never red-dominant; the owner signs the framing (decision D5).
- Storage only through `NA_LS` and `NA_SS`; link and stored values validated before use.
- New external host: update the CSP line in `index.html` and `docs/csp.md`.
- Updates never lose typed input; every shipped file change needs `scripts/bump_version.py`.
- No em dashes in text the owner reads.

## 5b. Apple principles lens (added 2026-12-19, owner request)

Source: a 41-second Short by "Chris | DeepTech" (https://youtube.com/shorts/fQG0YVW3pdg). Only its
description was readable (no transcript): an "Apple design skill" loads Apple's design principles
into Claude, audits an existing site's typography, spacing, hierarchy, layout and interactions, then
applies targeted fixes. Its stated point: use the principles behind Apple's polish, do not copy
Apple's look. Corroboration: community skills such as https://github.com/dickwu/apple-design-skill
and https://justbeingresourceful.com/2026/10/25/apple-design-skill-for-claude-how-to-audit-your-website-with-apples-design-rules/,
and Apple's https://developer.apple.com/design/human-interface-guidelines/design-principles
(clarity, deference, depth). Third-party skills are not official and nothing is installed (rule 11).
Status: ESTIMATED (one video, one guide, Apple's own page; the video gives no specifics).

How we use it, as a review pass inside section 2, never a restyle:

- Clarity: text legible at every size, icons precise, decoration minimal.
- Deference: the map and the data stay the hero; chrome, panels and effects stay quiet.
- Depth: layers and motion show hierarchy (panel over map), one elevation style per surface.
- Audit order: typography, spacing, hierarchy, layout, interactions. Propose targeted fixes, each
  tied to a token or shared component, in a separate polish slice.
- The dark retro cartographic brand wins over any Apple look. Do not copy Apple visuals.

## 6. Finish

Walk the whole path again with mouse, keyboard and touch. Check console health and layout
shift. Leave a clean diff with no debug code, dead styles or temporary files.
