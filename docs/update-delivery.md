# Update delivery: how a release reaches an installed copy

Written 2026-11-13, release 65. The owner's rule (every project): every update reaches every installed
copy, whenever it was installed or saved to a Home Screen; no update may make anyone lose what they
entered; information is never compromised.

## The problem

A visitor who opens the site in a fresh browser tab always gets the current files. A Home Screen icon
(or any open tab) is different: iOS keeps a closed-looking Home Screen app suspended for hours or days
and resumes the same page when it is tapped. That page never asks the server anything, so before
release 65 nothing could tell it that a newer release existed. The service worker (`sw.js`) only helps
at launch. Release 65 adds the missing step: the page asks.

## The pieces

| File | Role |
|---|---|
| `na-update.js` | Runs in every page. Asks the server for `version.json`, reloads or shows a banner, and writes the release line in Preferences. Independent of `app.js`, so a release whose `app.js` fails to start can still be replaced. |
| `na-viewport.js` | An iPhone Home Screen app whose page is shorter than the screen (below). Independent of `app.js`, runs before it. |
| `version.json` | `{"version": N}`. Never cached by the worker, always read from the network. |
| `sw.js` | Network-first for the site's own files, asking the server to revalidate (the browser's own copy lives ten minutes on GitHub Pages). Steps aside for `version.json`. `CACHE = 'nomadic-vN'`. |
| `Nomadic-Almanac/index.html` | A redirect to the app. From 2026-05-31 to 2026-11-05 `manifest.json` named `/Nomadic-Almanac/` as the start page, which is a 404 on `nomadicalmanac.com`; an icon saved in that period can still start there. Keep this file. |
| `scripts/bump_version.py` | Raises the number in `sw.js`, `version.json` and `na-update.js` together. |
| `scripts/check_update_delivery.py` | The guard (below). Tests: `scripts/test_update_delivery.py`. CI: `.github/workflows/update-delivery.yml`. |

The release number lives in three places and must be the same in all of them. Do not edit it by hand.

## Shipping a release

1. Make the change on a branch.
2. `python3 scripts/bump_version.py` (adds one; `--to N` sets a number).
3. `python3 -I scripts/check_update_delivery.py --base origin/main`, then every `python3 -I scripts/test_*.py`.
4. Open a pull request. The "Update delivery guard" check fails it if shipped files changed without a new
   number, if the three numbers differ, if a file in the worker's precache list does not exist (one missing
   file makes the worker's install fail), or if `manifest.json` names an absolute start page.
5. The owner merges. After the Pages build, `curl -s https://nomadicalmanac.com/version.json` shows the new
   number. Copies pick it up the next time they come back to the app (below).

Exempt from the bump: `docs/`, `scripts/`, `.github/`, `.claude/`, any `*.md`, `CNAME`, `_headers`, `serve.py` and
`data/visitors.json` (read on demand and refreshed weekly by a bot).

## What a copy does

| Moment | What happens |
|---|---|
| About 8 seconds after launch | Asks for `version.json`. Newer: reload at once if nothing typed is at risk, otherwise the banner. |
| Back in the app after 30 seconds or more | The same. Detected by `visibilitychange`, `pageshow`, and a 5-second heartbeat (a long gap between ticks means the page was suspended). |
| In continuous use, every 10 minutes | Banner only. It never reloads under the user's hands. |
| A new worker takes over while the page is open | Asks again; banner only. |
| Offline or `version.json` unreachable | Nothing, silently. A request that fails at once (the connection may still be waking up after the resume) is tried once more after 3 seconds; a request that gets no answer is abandoned after 12 seconds and not repeated. The next trigger asks again. |

Each check also asks the worker to look for a new `sw.js`, so the offline copy keeps up.

## Rolling back

A copy acts only on a number higher than its own, so lowering the number does nothing for copies that already
run the higher release. To undo a release, revert the change on a branch and raise the number again with
`scripts/bump_version.py`; the revert then arrives like any other release.

Before a reload the page refreshes its own address and every same-origin script and stylesheet with
`cache: 'no-cache'`, so the reload cannot be answered from a ten-minute-old browser copy and bring back
the release that is already running. A page produced by a reload less than two minutes ago is not
reloaded again (it shows the banner instead), so a stale copy somewhere cannot cause a loop.

The banner reads "Update ready" with Reload and Later. Later hides it for ten minutes. Its text is English
only; the rest of the interface has languages, the banner does not yet.

## Protecting what people typed and saved

- A reload never runs over text the user wrote and has not saved: a `textarea` or text `input` that is on
  screen and whose value differs from its original value (the Journal editor holding a draft). If the page
  cannot tell, it assumes there is something. With unsaved text the banner appears; tapping Reload says
  "Save your text first". Three kinds of field never block an update: fields nobody can see (the Journal
  hides its editor after Save or Cancel but keeps the textarea, with the text in it), throwaway fields
  (search boxes, number fields such as the tip calculator, anything marked `data-na-ephemeral`), and a
  field still holding its original value. A new field that keeps what the user writes is protected by
  default; mark it `data-na-ephemeral` only if its text is throwaway.
- Persistent storage (NA-UPD1): after the first successful save of a pin or a journal note,
  `naPersistOnce()` (`app-17-data.js`) asks the browser once to keep this site's storage
  (`navigator.storage.persist`), feature-checked, off the save path, answer in `na_persist`
  (`granted`, `denied`, `asked`, `unsupported`). Never at page load, never a prompt at boot. A browser may
  still decline; export is the second line of defence.
- Export and import (NA-UPD1): the Trip Planner panel has "Export my data" (one JSON file made on the
  device: `{app, format, release, exported, pins, journal}`, nothing sent anywhere) and "Import". Import
  accepts only this format (at most 512 KB, 200 pins, 300 notes), checks every field with `_validatePin`
  and `_validLatLng`, gives new pins fresh ids, and merges: nothing already on the device is removed. A
  note that exists on both sides with different text keeps the device's text unless the person taps
  "Use the file". Text from a file is only ever shown as text.
- The worker's activate step deletes only older caches whose name starts with `nomadic-v`; a cache of
  anything else on the same address is left alone (`scripts/test_data_export.py`).
- `na-update.js` reads and writes no `localStorage` or `sessionStorage`. Journal notes, wishlist, visited
  countries, trip pins and preferences are written only by `app.js` and are untouched by an update. The
  worker's caches hold code only (`nomadic-v<N>`), never user data.
- The only request `na-update.js` makes is a plain GET of `version.json` (no identifiers, no cookies, same
  origin). The Content-Security-Policy needed no change; `scripts/test_csp_policy.py` now scans the file.

## What it cannot do

1. **Copies already on phones have no update logic.** Release 65 reaches them the old way: on their next
   fresh launch (iOS closes a suspended app when it needs the memory, or swipe the app away once from the
   app switcher and reopen it). Nothing forces a reload, because the old page cannot say whether anything
   typed would be lost. From release 65 on, copies update themselves.
2. **Icons saved from `samuellclemens.github.io/Nomadic-Almanac/`** (before 2026-06-11). That address now
   answers `301` to `nomadicalmanac.com`. A worker script cannot be fetched through a redirect (the
   specification forbids it, not tested on a device), so the old worker there may never update, although
   the page itself loads through the redirect while online. Data saved under the old address stays in that
   address's storage; code on the new address cannot read it. Saving the icon again from
   `nomadicalmanac.com` is the clean fix. The release line in Preferences shows the address in use.
3. **The manifest is read when the icon is added.** Changes to its name, icons or start page do not reach
   installed icons (whether a newer iOS ever refreshes them is not confirmed). That is why the redirect
   page above must stay.
4. **A release published while someone is offline** arrives at their first return while online.
5. **Safari tabs** (not Home Screen apps): tracking prevention can clear a site's storage after a period
   without use. That is outside updates and is not addressed here.

## Reading what a phone runs

Preferences (the Settings button), last line: `v67 · nomadicalmanac.com`. A different address means the icon
was saved from an old address. Tapping that line shows what the phone reports about its screen: window and
screen size, the safe areas for the status bar and the home indicator, whether the page runs as a Home Screen
app, and where the top and bottom menus sit; a second line lists the other heights (`vh`, `dvh`, `svh`, `lvh`, the
page, the available screen), the system version and whether the short-window layout applies. On a phone that shows
the short-window signature a button starts the ten-second full-height try (below). Nothing is sent anywhere. It
exists because a layout problem on a real phone cannot be reproduced on a computer.

## iPhone Home Screen layout

A Home Screen app runs under a translucent status bar (`apple-mobile-web-app-status-bar-style` is
`black-translucent`, with `viewport-fit=cover`). Release 65 and earlier ignored the top safe area, so the top
menu sat under the clock and could not be touched. No Chrome test showed it, because desktop Chrome has no
insets. `--header-h` now includes `env(safe-area-inset-top)` and `#na-header` pads by it. Two traps: the
header's padding is written as a shorthand in two places (the base rule and the 600px breakpoint), so both carry
the inset; and a panel that sits under the header must use `var(--header-h)`, never a fixed 56px. Landscape side
insets are not handled. The strip under the bottom menu is `--nav-safe-bottom`, the home-indicator inset minus
14 px (20 px on a notch iPhone): the labels sit closer to the screen edge and stay clear of the indicator line, and
every rule that positions something above the menu uses it, not `env(safe-area-inset-bottom)` directly (the foot of
the Preferences sheet keeps the full inset, because that sheet scrolls under the indicator). To check: `python3 ~/Library/Caches/nomadic-audit/safe_area_check.py URL LABEL` loads the
page with iPhone insets emulated (`Emulation.setSafeAreaInsetsOverride`) and lists every touchable control under
the status bar, per screen.

### The page can be shorter than the screen

Found on the owner's iPhone (release 66, 2026-11-16), read off the screen readout: window 390x797 in a screen of
390x844, safe areas 47 top and 34 bottom, the page drawn under the status bar. The page is exactly one status-bar
inset shorter than the screen, so the bottom 47px of the screen lie outside it and the bottom menu sits above the
screen edge with an empty band under it. A computer and Chrome's phone emulation cannot show this (their window is the
screen). WebKit bugs 237961 and 210009 describe the same family; no page-side fix is documented, and minor versions of
iOS 26 have behaved differently, so the page measures instead of assuming.

`na-viewport.js` (release 67):

- Signature: Home Screen app, portrait, and `max(screen.width, screen.height) - innerHeight` within 3px of the top
  inset. Not applied in a browser tab, in landscape, on a computer or on Android.
- When it matches, `--na-vp-short` (px) is set on `<html>` and `--nav-safe-bottom` subtracts it: the window already
  ends above the home indicator, so the 20px strip is no longer added on top of the missing 47px.
- The full-height layout (`html.na-fullh`, `height: var(--na-full-h)`, the screen height) is opt-in. Settings, tap the
  release line, "Try the full-height screen" applies it for 10 seconds; a tap on the bottom menu while it is on keeps it
  (`localStorage` key `na_fullh` = `1`, the only thing stored), otherwise it undoes itself. A kept choice is applied
  at load before the map is created, is switched off by a keyboard-sized or landscape window, and is removed by
  "Switch off the full-height screen". Why a try: headless Chrome cannot draw below its own window, so only a phone
  shows whether the strip below the window can be drawn on and tapped.
- Check: `python3 ~/Library/Caches/nomadic-audit/short_viewport_check.py WORKTREE` emulates the owner's numbers
  (window 797, screen 844, insets 47 and 34) and runs 28 checks: the strip, the readout, the try (undone, and kept
  with a real tap), the reload, the switch-off, a keyboard-sized window, landscape, a normal window, a browser tab and
  a computer.

## Checking a release on a real phone

Version N live, icon already on the Home Screen:

1. Swipe the app away from the app switcher and open the icon. Preferences should read `vN` (the fresh-launch
   path).
2. Open the app, press the side button to lock the phone or switch to another app for a minute, publish
   release N+1, then return. Within a few seconds the app reloads and Preferences reads `vN+1`. If a Journal
   note was being typed, the banner appears instead and the note is intact.

## Tests

- `python3 -I scripts/test_data_export.py` (node, or jsc on a Mac) runs the real export, parse and merge code
  against hostile files, the persist-once rule, and the worker's activate step against a foreign cache.
- Scenario `pins` of the real-Chrome harness seeds pins, notes and a foreign cache, types unsaved text,
  publishes the next release, and checks: no reload while text is unsaved, then the update, pins and journal
  byte-identical, foreign cache still present.
- `python3 -I scripts/test_update_delivery.py` covers the guard and the bump script with temporary trees and
  repositories.
- The real-Chrome harness is `~/Library/Caches/nomadic-audit/update_flow.py` (outside the repository, with the
  other audit drivers; needs Chrome and the tool sandbox off). It serves a copy of the site with
  GitHub-Pages-like headers (`max-age=600`, ETag, 304), registers the real worker, publishes release N+1
  while the page is open, and drives the return. Time and visibility are simulated in the page; the worker,
  fetches, reloads and input are real.
