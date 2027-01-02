# Nomadic Almanac: ideas and undone items

Entries leave only when shipped (note the pull request) or when the owner drops them. Harvested 2026-12-09 by NA-AUD-A.

- Crime layer framing: the owner signs the framing before it merges (decision D5). Never red-dominant. Not started.
- Opt-out meaning: after "Do not count my visits", what does "remove their info" mean? Counts are anonymous totals, so one visit cannot be removed. Owner decides; the notice promises no removal today.
- Native review of the 10 non-English strings of release 99 (region note, count notice, opt-out line): they are first drafts.
- Smoke check fragility: the France tap point at 375 px sits a few pixels under the legend top. Make the check independent of legend height before the legend grows again.
- Fonts: latin-ext and other subsets were left out of the self-hosted set. Add only if a real glyph gap is reported.
- Privacy line about the font change (visitors no longer contact a font host): wording waits for the owner and counsel (Omer Hanegbi or Omri Siri).
- G1: a credential-like string was pasted into a chat on 2026-06-07. The owner names the service, never the value; rotation happens in that service's own dashboard.
- First-visit clarity: compare the first screen with Nomad List (travel layers) and Google Maps (map); 30-plus layers risk overload. Planned as NA-17.

## Harvest 2026-12-15 (NA-R1, reader labels checked against `origin/main`; not all verified)
- iPhone Home Screen: top and bottom bars sit too high or under the clock (full-height test, step 5 of the old release 68 check). Needs a phone; check with `safe_area_check.py` first.
- Dossier note does not redraw after an import (NA-UPD1 follow-up). Check in the browser, fix if true.
- Export and import strings are English only; ten languages fall back (rides with NA-14 part 1).
- Start the `uptime-check` workflow once by hand and rehearse rollback and backup (rides with NA-RB).
- First real region row: one visit from Israel, then the read-only probe in `docs/visitors-layer.md`. Owner action.
- Owner request, unmet: show the app's countries in the GoatCounter Region list (the list was set blank on purpose by PR 77). Owner decides.
- Port Nomadic Almanac items to be4now when the owner names which. Nothing ported.
- Rescue backups of 2026-12-14 (`ab27da55`, `fbbf48f0`, `fc9f1fd2`): checked 2026-12-15 against `main` a80bee0. The `uncommitted.patch` (identical in all three) only replaced em dashes in `app-10-i18n.js` and in the archived skill templates: `main` now holds no em dash (guard `test_no_em_dashes.py`). The one commit of `fc9f1fd2` (stale branch references) is already in `CLAUDE.md` and `docs/HANDOFF.md`. Nothing left to ship.
- Export and import panel text is built once at start-up, so a language switch while the planner exists leaves it in the old language until reload (found 2026-12-16, NA-14 part 1). Redraw it on language change.
- Owner request, 2026-12-19: Before launch changes run /security-review. Map app: no Scrollcraft. Slice edge cases: offline and stale data, link and stored values checked first, unsaved input on update. Source: one video (tool radar, global rules section 11), ESTIMATED; vet any plugin before install and ask the owner first.

## Suggestions saved 2026-12-22 (not decisions)

From a tool and idea review. None is planned. What other apps do, and what each tool sends over the network, is
ESTIMATED. Nothing was installed. Check licence and fit again before using a tool.

- Passport validity check from typed dates, not stored.
- "Guess the country" from three clues.
- A "last checked" date and change note on visa, health and safety facts (as GOV.UK does).
- Printable one-page country sheet (see also the print view already planned).
- Trip countdown card: days left and three things to check.
- Tools: mapshaper (MPL-2.0, check and simplify border shapes), Leaflet.markercluster (MIT, group crowded pins), Turf (MIT, distances on the device).
- A plain "What leaves your device" table.
- A "Report a wrong fact" button (to a dedicated address, never a personal one).

Already covered elsewhere: the visited map as a picture, and the "new since your last visit" note.

## Approved ideas, 2026-12-24 (in this order)

1. Source, "last checked" date and an "old or sources differ" mark on visa, health and safety facts (M). Visa for 12 destinations is built in NA-VISA1; health and safety are open.
2. Turn a budget into a number of days (S).
3. Passport and dollar budget inside "Best countries for", as part of NA-DESIGN4 (M).
4. One "why it hardly fits" line made from facts already shown (S).
5. A "better one month later" nudge (S).

## Unbuilt ideas

Carried over 2026-12-28 from the older manager chat, its takeover note and two unmerged places.

- Owner request, 2026-12-20: once this project runs on its real website, translate it fully into every language relevant to it, then run one review agent per language. Each agent reads every page in its language at 375 and 1280 px, checks that the flag icon in the top menu reaches every language and that switching keeps the same page, and reports wrong or unnatural text. Fix what it finds; only then make each language live. Same pattern as Better Volunteer BV-LANG2 and BV-LANG3.
- Design and quality checklist (`docs/DESIGN-CHECKLIST.md`) with playbook lines: written on branch `docs/design-checklist`, never merged.
- Visa check: open the six own pages that refuse automatic reading (JP, TR, ZA, MA, PH, TH) by hand, and check random visa rows.
- Safety layer (D5): `docs/PLAN.md` says signed, the project note in the vault says the wording still waits for the owner. The owner settles it.
- 2026-12-30, access and feel checks against `docs/design-method.md` (found by counting lines in `style*.css` and `app*.js`, not checked on screen): no `prefers-reduced-transparency` or `prefers-contrast` fallback although blur is used; one `:active` press rule; check whether `map.flyTo` moves respect reduced motion.
- NA-FAST1, faster local checks (owner, relayed 2027-01-01: "build the faster checks"; approved by the CEO chat, waits for a free building place): a script in `scripts/` runs only the `test_*.py` guards and the parse check that match the changed files; an unknown or shared file runs everything; the full set stays required before a push and CI does not change. With a mapping test, one line in `docs/PLAYBOOK.md` section 4, and measured times of both runs.
- NA-HONEST1 (owner, relayed 2027-01-02: "check the live screens too and also do the things that it sugggests"; queued with NA-FAST1, waits for a free building place): (1) the FAQ sentence that says safety facts are verified must agree with the ESTIMATED label on the country cards; (2) show the source for country history and living costs where one is recorded, and say so where none is.
