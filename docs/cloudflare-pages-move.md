# Trial move to Cloudflare Pages (prepared, not performed)

Written 2026-12-05. Owner decision D10 (`docs/PLAN.md`): move Nomadic Almanac to Cloudflare Pages
first, as a trial, with the old address kept working. Mekonging and Garden Moves follow only if it goes
well. Why: GitHub Pages cannot send response headers, so the live site sends 0 of the 8 security headers
(measured 2026-12-05, `reports/scores-2026-12-05/README.md`). Cloudflare Pages can.

Status: nothing has been moved. This PR adds only `_headers`, its guard test and this plan. GitHub
Pages ignores `_headers` (it serves it as a plain file), so nothing changes for visitors until the owner
does the steps below.

## Facts measured on 2026-12-05 (before any change)

| Fact | Value | How measured |
|---|---|---|
| Name servers of `nomadicalmanac.com` | `jillian.ns.cloudflare.com`, `adam.ns.cloudflare.com` | `dig NS` |
| Apex address records | 185.199.108.153, .109.153, .110.153, .111.153 (GitHub Pages) | `dig A` |
| `www.nomadicalmanac.com` | CNAME to `samuellclemens.github.io`, answers 301 to the apex | `dig`, `curl -I` |
| `http://nomadicalmanac.com/` | 301 (to https) | `curl -I` |
| `https://samuellclemens.github.io/Nomadic-Almanac/` | 301 to `https://nomadicalmanac.com/` (and `/version.json` keeps its path) | `curl -I` |
| Server on the apex | `GitHub.com`, `cache-control: max-age=600`, `access-control-allow-origin: *` | `curl -I` |
| Tracked files | 143, largest 8.5 MB (Pages limits recalled as 20,000 files and 25 MiB per file, ESTIMATED) | `git ls-files` |

The DNS zone is already in the owner's Cloudflare account, so no name-server change and no new account
are needed. The move is one Pages project plus one custom domain.

## What does not change (and why installs keep working)

- The address stays `https://nomadicalmanac.com/`. Same origin means Home Screen installs, the service
  worker (`sw.js`, scope `./`), `localStorage` (`na_*` keys) and the update check (`na-update.js` reading
  `version.json`) all carry on. Nobody loses a pin, a nationality or a wishlist.
- The same files are served. `manifest.json` keeps its relative `start_url` and `scope`.
- `Nomadic-Almanac/index.html` (the redirect page for icons saved between 2026-05-31 and 2026-11-05)
  is part of the same deploy and keeps working.
- The release number rule is unchanged: every shipped change bumps it. `_headers` is exempt (it is host
  configuration, like `CNAME`).

## The old addresses

| Old address | Today | After the move | Action |
|---|---|---|---|
| `samuellclemens.github.io/Nomadic-Almanac/` (any path) | GitHub answers 301 to the apex | Same, as long as GitHub Pages stays enabled with `CNAME` in the repo | Leave GitHub Pages ON and keep `CNAME`. Do not delete either. |
| `www.nomadicalmanac.com` | CNAME to GitHub, 301 to apex | A Cloudflare redirect rule keeps the 301 | Walkthrough step 10 |
| `nomadicalmanac.com/Nomadic-Almanac/` | Redirect page in the repo | Same file, served by Pages | None |
| `http://` forms | 301 to https | Cloudflare "Always Use HTTPS" (UNVERIFIED whether it is on by default; set it in step 12) | Check in step 12 |

UNVERIFIED and to be checked after the switch: that GitHub keeps answering its 301 once the apex no
longer points at it. GitHub documents the redirect as part of the custom-domain setting, not of DNS, but
Claude has not seen it happen. If it stops, the fallback is to keep a tiny redirect page on GitHub Pages
(the repo already has one) and tell the owner; an install saved on the `github.io` address is the one
case that needs a phone check (already an open owner item in `docs/PLAN.md`).

## Phases

1. **Prepare** (this PR, done): `_headers`, guard test, this plan.
2. **Test on a private `pages.dev` address** (owner steps 1 to 6): a copy of the site on
   `nomadic-almanac.pages.dev`. No visitor sees it. Claude then checks the 8 headers with `curl -I`, runs the
   smoke suite against it (16 of 16 at 1440 and 375) and `live_check.py`.
3. **Switch the domain** (owner steps 7 to 11), only after phase 2 passes: attach `nomadicalmanac.com`.
   Cloudflare replaces the four GitHub address records with one record to Pages; the certificate is issued
   in minutes.
4. **Verify live** (Claude): 8 of 8 headers on `/`, `/version.json`, `/sw.js`, `/data.js`; update check
   still reads the right release; old addresses redirect; smoke suite on production with the visit
   counter hosts blocked.
5. **Keep GitHub Pages as the fallback** for at least 30 days. Decide later, in words, whether to switch
   it off.

Acceptance for the trial: 8 of 8 headers present on the home page, smoke 16 of 16 at both widths, the
three old addresses above redirect, Lighthouse phone and desktop scores not lower than 52/100/100/100 and
74/100/100/100 (2026-12-05 baseline, one run, noise a few points).

## Rollback (takes minutes)

In the Cloudflare dashboard, DNS for `nomadicalmanac.com`: delete the Pages record and add the four
GitHub address records back (values in the facts table). GitHub Pages was never switched off, so the site
returns at once. Nothing stored in anyone's browser is touched.

## Things the owner should know before starting

- Cloudflare Pages adds `access-control-allow-origin: *` by default; `_headers` removes it. Nothing reads
  the site from another address, so this is safe (same step as the ZimplyTax site, owner decision of
  2026-12-04).
- HSTS is set to 180 days for this host only, with no subdomains and no preload, so a rollback stays
  possible.
- The full Content-Security-Policy stays in `index.html` (guard `scripts/test_csp_policy.py`). The header
  adds only `frame-ancestors 'none'`, which a meta tag cannot carry. `style-src 'unsafe-inline'` stays
  (follow-up A8).
- Cloudflare Pages also publishes `docs/`, `scripts/` and `reports/` (they are in the repo), exactly as
  GitHub Pages does today. No new exposure.
- Two hosts will both receive each release while the trial runs. Only the one DNS points to is visible.
- Cost: the free plan is expected to cover this (limits recalled as 20,000 files per deployment and 500 builds a month; ESTIMATED, not
  checked against Cloudflare's current page or the owner's plan).

## Owner walkthrough (one small step at a time)

Do one step, tell Claude "done" or paste what you see, and wait for the next. Claude checks each result
itself. Claude never types your password. Screen labels in Cloudflare change from time to time: if a
button has a slightly different name, send a screenshot.

### Phase 2: a private test copy

| Step | What to do | Where | Field and value |
|---|---|---|---|
| 1 | Open Cloudflare and sign in | https://dash.cloudflare.com | Your own account (the one that holds `nomadicalmanac.com`) |
| 2 | Left menu: Workers & Pages, then Create, then the Pages tab, then Connect to Git | Dashboard | |
| 3 | Pick GitHub. If Cloudflare asks to install its GitHub app, choose "Only select repositories" and tick only `Nomadic-Almanac` | GitHub pop-up | Repository: `SamuelLClemens/Nomadic-Almanac` |
| 4 | Fill the setup form | Pages setup | Project name: `nomadic-almanac` |
| | | | Production branch: `main` |
| | | | Framework preset: `None` |
| | | | Build command: leave empty |
| | | | Build output directory: leave empty (if the form refuses, type `/`) |
| | | | Root directory: leave empty |
| 5 | Press Save and Deploy. Wait until it says Success | Pages | |
| 6 | Copy the address it shows (it ends in `.pages.dev`) and paste it to Claude | | Claude then runs the checks in phase 2 |

Stop here until Claude reports the phase 2 results. If they pass, go on.

### Phase 3: switch the domain

| Step | What to do | Where | Field and value |
|---|---|---|---|
| 7 | Open the project `nomadic-almanac`, tab Custom domains, press Set up a domain | Pages | Domain: `nomadicalmanac.com` |
| 8 | Press Continue. Cloudflare shows a change to the DNS records (the old GitHub address records are replaced by one record to the project). Press Activate domain | Pages | Accept the proposed change only if it names `nomadicalmanac.com` |
| 9 | Wait until the domain says Active (a few minutes) and tell Claude | Pages | Claude checks the 8 headers on the live site |
| 10 | Keep `www` working: DNS, change the `www` record's target from `samuellclemens.github.io` to `nomadicalmanac.com` and set Proxied (orange cloud). Then Rules, Redirect Rules, Create rule | DNS and Rules | Rule name: `www to apex` |
| | | | When: Hostname equals `www.nomadicalmanac.com` |
| | | | Then: Dynamic, expression `concat("https://nomadicalmanac.com", http.request.uri.path)`, status 301, keep the query string |
| 11 | Tell Claude "done". Claude tests the old addresses | | |
| 12 | Check once: SSL/TLS, Edge Certificates, "Always Use HTTPS" is On | Dashboard | Value: On |

### Do not do

- Do not delete the `CNAME` file in the repository and do not switch off GitHub Pages (it is the
  fallback and the source of the `github.io` redirect).
- Do not enable "preload" for HSTS anywhere.
- Do not add a build command; the site has no build step.

## After the trial

Claude records in `docs/HANDOFF.md`: the measured headers on the live site, the smoke result, the
Lighthouse figures with the noise, and the state of each old address. The owner then decides in words
whether Mekonging follows (same pattern, its own `_headers`).
