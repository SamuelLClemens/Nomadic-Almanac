# Handoff: 2026-12-05

Scores session for this project (brief from the organizing session; plan entries NA1 to NA3 and decisions
D9 to D12 are in `docs/PLAN.md`).

## Shipped
- Plan entries NA1 to NA3, decisions D9 to D12 | [PR 130](https://github.com/SamuelLClemens/Nomadic-Almanac/pull/130)
- NA1, release 92: 44 px `#na-hint-faq` and `#na-hint-privacy` on every screen; accessible names start with the visible text (logo, sidebar logo, months, All year, Passport & Visa) | [PR 131](https://github.com/SamuelLClemens/Nomadic-Almanac/pull/131), `14dd50b`
- NA2 measured and dropped (gain under the noise), recorded in `docs/PLAN.md` | [PR 132](https://github.com/SamuelLClemens/Nomadic-Almanac/pull/132)
- NA3: `_headers` (8 headers), guard `scripts/test_headers_file.py`, `docs/cloudflare-pages-move.md` with the owner walkthrough. Nothing moved | [PR 133](https://github.com/SamuelLClemens/Nomadic-Almanac/pull/133), `5f543aa`

## Verified (local lab figures, one run unless stated)
- Lighthouse 13.7.0 on a local server, before to after NA1: desktop Accessibility 96 to 100 (Best Practices 100); phone Accessibility 100, Best Practices 96 unchanged. Label-name mismatch nodes: desktop 16 to 4 (three more fixes added afterwards, not re-measured), phone 8 to 1.
- The one phone image finding is the Esri map tiles (256 px, no 2x exists); `detectRetina` would load 4x the bytes. Left as is.
- NA2: 10 interleaved A/B pairs, TBT difference 17 +- 228 ms against run noise sd 640 to 750 ms (machine load average 200 to 500). Dropped. Cause: the data tables were already out of the first-paint path.
- Smoke suite on release 92 code: 16 of 16 at 1440 px and at 375 px. 20 tests plus update-delivery and file-size checks pass (22 ok); CI green on all four PRs.
- Live: `live_check.py nomadicalmanac.com 92` (counter hosts blocked): 11 of 11. Production serves the new labels and CSS.
- Old address: `https://samuellclemens.github.io/Nomadic-Almanac/` answers 301 to the apex (curl, 2026-12-05).

## Not done / known issues
- The move to Cloudflare Pages itself (owner steps in `docs/cloudflare-pages-move.md`).
- Live security headers stay 0 of 8 until that move; a live Lighthouse re-run was not done (machine overloaded, figures would be noise).
- Language flag button in the welcome hint still has an accessible name that does not start with its visible text (flag emoji plus name; i18n string).
- Earlier items unchanged: R9, R10, A1 to A8 in `docs/PLAN.md`.

## Open decisions (owner)
1. Start the Cloudflare Pages trial: walkthrough steps 1 to 6 first (private test copy).
2. Earlier list from 2026-12-04 still stands (Anthropic API call from the browser, skill templates under `reports/`, shared-link pins, region disclaimer wording, leftover worktree and branch, `style-src 'unsafe-inline'`).

## Next session prompt
> Model: Sonnet 5.5. Effort: high. Open in the Nomadic Almanac folder (make a worktree from origin/main).
> Read CLAUDE.md, docs/HANDOFF.md and docs/cloudflare-pages-move.md. If the owner has finished walkthrough step 6, run phase 2 (curl the 8 headers on the pages.dev address, smoke 16 of 16 at 1440 and 375, live_check with the counter hosts blocked). Otherwise run /slice for R9. Start no other sessions.
