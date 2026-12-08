# Handoff: 2026-12-08 (NA-P8, search and sharing)

## Shipped
- Release 96: `robots.txt` (allow all, names the sitemap), `sitemap.xml` (apex page only), `assets/share-card.png` (1200x630, 44 KB), og:image width, height, type and alt, `twitter:card` `summary_large_image`, service worker bypass for `/robots.txt` and `/sitemap.xml`, guard `scripts/test_search_files.py` | [PR 141](https://github.com/SamuelLClemens/Nomadic-Almanac/pull/141), `f12490e`
- Audit claims checked first: robots 404 and sitemap 404 confirmed by curl; canonical link and OG/Twitter tags already existed (card was the 512 px icon, now the 1200x630 image).

## Verified
- Local: all 28 `scripts/test_*.py` plus `check_update_delivery.py` pass; `jsc -m` parses `sw.js` and `na-update.js` (runtime `self` and `window` errors expected); smoke 16 of 16 at 1440 and at 375 px; local server returns text/plain, application/xml, image/png.
- CI on PR 141: guard and guards green.
- Live (counter hosts blocked): `live_check.py nomadicalmanac.com 96` 11 of 11; curl of robots.txt (200, text/plain), sitemap.xml (200, application/xml), share-card.png (200, image/png, 43949 bytes); with the worker in control, fetch and navigation to both text files return their own content, not the app shell.

## Not done
- JSON-LD (WebApplication): the CSP guard counts every inline script block, a JSON-LD block would need its own hash. Left out on purpose.
- Social platform preview tools (Facebook, X) were not run: they need an external service.

## Next
P9 (self-host fonts) or the next stacked slice in `docs/PLAN.md`. Start no other sessions.
