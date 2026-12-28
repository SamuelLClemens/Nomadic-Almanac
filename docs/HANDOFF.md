# Handoff: 2026-12-28 (health and safety read dates, release 129; four display faults, release 130)

## Done
- Release 129 (PR 205, merged `dad09ee`): health, malaria and safety show sources, the day read (or "not recorded") and ESTIMATED. Safety wording, ratings and colours unchanged (D5 still waits for the owner).
- Release 130 (PR 206): month menu above the country panel at 375 px; panel stays on screen after narrowing the window; Area follows the unit switch; city dots no longer show visa-free without a passport.
- The three country page faults (PR 199) were checked live on 2026-12-27: all fixed.

## Verified
- Release 129: all `test_*.py`, delivery, size and history secret checks passed locally; CI green; `version.json` 129 on the live site.
- Release 130: each fault reproduced and fixed at 375 px; CI result is on PR 206.
- NOT proven: a real iPhone; live screens of 129 and 130; the STALE mark on screen; a non-free visa dot on a city.

## Open (small, fixes only)
- City with no data for a layer: fixed on branch `fix/na-city-unknown-rating` (release 131), not proven on screen; open until its PR merges.
- With no passport the city popup shows an empty "Visa requirements" heading.
- A small jump of the Time zone line at 1440 px when the Holidays section above History appears or goes.
- `data/safety.json` has no read date until `scripts/update_safety.py` runs next; Traveller guide and safety index have no named source.
- The precached files are at the byte ceiling (`test_byte_budget.py`).

## Playbook changes
- None.

---

# Handoff: 2026-12-26 (owner goal and queue; release 127 live; PR 200 merged)

## Done
- Owner answers recorded (2026-12-25, CEO form, relayed by the CEO chat): decision D9 in `docs/PLAN.md` and one line in the playbook keep list. In short: fixes and checks only, no new features; the Almanac waits at the end of the queue.
- Release 127 (PR 199, the country panel keeps your place and your unsaved note) merged as `30aecfd` on 2026-12-25. Built and checked by the earlier Almanac chat; its handoff text was not written to this file.
- PR 200 (SS9: `/safeguard` command, weekly `safeguard.yml`, `docs/safeguard.md`) merged as `11c019a` on 2026-12-26 on the owner's GitHub account. Owner answer on it (CEO form, 2026-12-26, relayed by the CEO chat): "Command only (Recommended)". This branch removes `safeguard.yml`; the command and `docs/safeguard.md` stay.

## Verified (live, 2026-12-26, analytics hosts blocked)
- `live_check.py nomadicalmanac.com 127`: 11 of 11 passed (version.json 127, worker cache `nomadic-v127`, no script error, no update banner).
- `scripts/smoke/interact.py https://nomadicalmanac.com/` (from `main` at `11c019a`): 17 of 17 at 375 px and 17 of 17 at 1440 px.

## Verified (local, 2026-12-26, this branch)
- All 41 `scripts/test_*.py` 0 failed; `check_update_delivery.py --base origin/main` ok (release 127, no bump needed); `check_file_sizes.py` ok; `check_secrets.py --history` ok.

## Open
- Country page faults that predate release 127 (also on 126) are listed in the owner's private reports folder, not in this repository. They are fixes, so they fit "fix and check only", at the Almanac's turn in the queue.
- NOT proven: a real iPhone.

## Playbook changes
- Keep list: the 2026-12-25 owner decision line. The "over 2 minutes" run time stays: the SS9 session measured 37 s on a quiet Mac; this session measured 246 s for all 41 tests plus the delivery, size and history secret checks at load average 114 to 155 (2026-12-26).

---

# Handoff: 2026-12-24 (NA-VISA1, visa sources by destination, release 126)

## Done
- 12 destinations read from their own pages (see the NA-VISA1 entry in `docs/PLAN.md`). Panel shows answer, official link, reading date, ESTIMATED, and the old mark after 183 days. Not known replaces "visa likely required".
- Five approved ideas in `docs/IDEAS.md`; NA-WEATHER1 marked merged.

## Verified (local, 2026-12-25)
- All 41 `scripts/test_*.py` 0 failed, secret scan ok; interact.py 17 of 17 at 1440 and 375; answer_first, suggestions, no_dead_ends, slow_labels, health_notes, contrast, first_screen 0 FAIL; screens at 375 without sideways scroll or script errors.
- Second check fixed: a known visa scores as on main (5,970 pairs, 31 layer combinations, 0 moved); CN to Hong Kong needs a permit; India shows the stay lengths its page states.
- NOT proven: real phone; live site; any row against three sources.

## Open
- Checker findings fixed (2026-12-25): earlier answers and stay lengths kept unless a source contradicts them; an unknown visa never raises a combined rating; every "not known" has an official link. Owner decision 2026-12-25: passports not on Singapore's "visa required" list are visa-free, ESTIMATED.
- Byte ceilings raised: core 5,985,000 (measured 5,978,510), data.js 500,000 (496,621) and 4,462 lines.
- The six own visa pages for JP, TR, ZA, MA, PH, TH refuse automatic reading: open them by hand.
- A separate check of random rows, then merge (not done by the builder).
- The "speed work is stopped" line is unchanged: no newer owner decision is recorded.

## Playbook changes
- None.

---

# Handoff: 2026-12-21 (NA-DESIGN3, icons and return strip, release 124)

## Done
- Three isolated direction builds (A, B, C), one fresh critic (C 77, A 70, B 62), C built and fixed: ~60 self-hosted line icons replace UI emoji; return card is a one-line strip (`Month: Country`, full sentence in title and aria-label), z-index under panels.
- NA-F3 (visited button in the panel header) and NA-F4 (second tile failure message).
- Byte ceilings raised in `test_byte_budget.py` (core 5,961,577; first paint 1,936,593) for the sprite and helpers.

## Verified
- interact.py 17 of 17 at 375 and 1440; first_screen, no_dead_ends, answer_first, suggestions 0 failed; contrast no FAIL; all test_*.py and check_update_delivery ok; secret scan ok.
- NOT reached: critic score 85. Final re-score 71 (flaws in PLAN, NA-DESIGN3 entry). Not done: axe re-run, real phone, offline and 200 percent text pictures.

---

# Handoff: 2026-12-21 (NA-DESIGN2, first screen, release 122)

## Done
- Phone first screen: month chip (grid of 12 months + All year under the header), labelled search pill, five tabs. 7 persistent controls (was 26). Theme moved to Settings, Share to More, Trip Planner to Journey, all layer chips, Transport, Explore, Visa and passport into the Layers sheet (`tb-row2` moves in and back), zoom buttons hidden on phones.
- Wide screens: country panel docked right (1024 px and up), map pans a pressed point out from under it. Light theme: parchment header. Trip Planner button uses an SVG icon.
- NA-F1 (`alt=""`) and NA-F2 (passport label, heading level). `docs/DESIGN.md` (first design brief). New guard `scripts/smoke/first_screen.py` in `smoke.yml`.
- Smoke tests adapted for a phone (month chip first, theme handler run directly).

## Verified
- `interact.py` 17 of 17 at 375 and 1440; `no_dead_ends`, `answer_first`, `suggestions` 0 failed at both; `first_screen.py` all passed; unit guards green after the sink review entry and the byte ceiling (1,925,000, measured 1,917,120).
- Not done: axe re-run, three isolated direction subagents (skipped for the weekly cap; one fresh critic scored 58 to 66 before the search pill, no re-score), 360 px and Arabic pictures, a real phone.

## Playbook changes
- Section 7: a phone-only chrome change needs the smoke scripts updated (they tap `#na-theme-btn`, the month strip).

---

# Handoff: 2026-12-21 (NA-E6, measurements, no release)

## Done
- `docs/MEASURE-2026-12-21.md`: axe-core 4.14.1 (4 states, 375 and 1440 px), Lighthouse 13.9.1 (5 interleaved runs each, mobile and desktop, medians, sd), 4 timed tasks (5 runs per width), loading states (fast and slow 4G, 3 runs), edge cases (first vs returning, reduced motion, no third-party network, offline return).
- Tools installed pinned and outside the repo (`~/Library/Caches/nomadic-audit/tools/`, `--ignore-scripts`, 0 audit findings). New driver `scripts/smoke/measure_e6.py` (reads axe from a path; `NA_URL` points it at the gzip server).
- Findings NA-F1 to NA-F5 added to `docs/PLAN.md`, none fixed: marker `img` without `alt` (critical), passport select label and heading order, visited button 5,500 px down the panel, misleading tile-failure toast, mobile speed numbers (owner decides on reopening).

## Verified
- Numbers come from this run only; headline: Lighthouse mobile 47 (LCP 7.8 s, TBT 2.3 s, sd 0.21 s), desktop 89; tasks answer in under 0.5 s on a fast link.
- Update-delivery guard ok (no shipped file changed, no bump), secret scan ok, no em dash, `test_tracked_paths.py` ok.

## Not done
- Reduced motion was only measured at rest; Lighthouse does not open a country; no real phone.

## Playbook changes
- Section 7: a macOS shell has no `timeout`; the "all four text tables ready" state only exists after a country opens (post-boot loading), so wait for it after `na_openCountryDossier`.

## Next
- NA-F1 and NA-F2 are small and could ride in one release; NA-F3 joins NA-E4 follow-up. Owner decides NA-F5.

---

# Handoff: 2026-12-21 (NA-E5, a shorter welcome and the month line, release 120)

## Done
- Welcome card: one sentence, one main button "Show me a country" (calls `_surpriseMe`), the guided tour second, "Explore on my own" as a link. Any dismissal latches `na_hint_seen`, so it shows once.
- Every later visit: a card with one line for the current month (best group of `naSugRank` on safety, cost, weather, levels 0 and 1) and "Show me one". People with pins still get "Your trips" above it. It closes on a press elsewhere, a map move or an opened country; no focus move.
- 5 texts in 10 languages (machine translated); `i18n-completeness.md` rewritten; ceiling of `app-10-i18n.js` raised to 272,000 (measured 271,080).

## Verified
- Headless Chrome, 375 and 1440 px: `interact.py` 17 of 17; `suggestions.py`, `no_dead_ends.py`, `answer_first.py` 0 failed. Flow: fresh profile, welcome, "Show me a country" opens a dossier, second visit shows the month card and no welcome, 0 script errors.
- Secret scan ok, no em dash in the diff.
- `test_check_js_syntax.py` and `test_search_files.py` fail only from untracked workspace folders (known).

## Next
- NA-E6: measure what is unknown (axe-core, Lighthouse 4+ runs, three timed tasks).

---

# Handoff: 2026-12-18 (NA-T3b step 2, 12 px text floor, release 113)

## Done
- Owner decision NA-T3-SIZE, 2026-12-18: "Yes, approve the 12 px text" (recorded in `docs/PLAN.md` and on the owner desk).
- Phone layer key: at max-width 767 px the whole key scrolls inside a box of `calc(47vh - 160px)` (`style-shell.css`). Weather on, France in view, 375 x 812: the key is 222 px tall (top y 460), before the fix 345 px (top y 337); the map centre tap is at y 434.
- Release 113 (`bump_version.py`).

## Verified
- `interact.py` 375 px: 16 of 16 in 3 of 3 runs, France opens on the first tap (machine load average 20 to 31 on 4 cores, other sessions busy). 1440 px: 16 of 16.
- 11 languages at 375 and 360 px: no cut label after (release 112 cuts "Configuracoes" in Portuguese at 360 px).
- CI smoke on PR 177 (head 0dc716a) failed "375 safety/weather: the list in use stays open and can be pressed". Cause: the Best This Month list opens inside the short phone key box, below the colour rows, so it opened out of view. Reproduced locally 2 of 2. Fix: `_setBestOpen` (`app-07-sections.js`) scrolls the key box to the list when it opens and back to the rows when it closes. With the fix `suggestions.py` 375: 0 failed in 3 of 3, 1440: 0 failed; `interact.py` 375: 16 of 16 in 3 of 3.
- Phone pictures checked by eye: the key is compact and readable, Best This Month scrolls inside it.
- Known, not hidden: `contrast.py` still counts the 14 climate wheel words as under 12 px (SVG size 11, drawn at about 12 px).

## Next
- If this note is the newest and no PR exists for `feat/na-t3b-text-floor`: run every guard, push once, open the PR, merge on green, then `live_check.py nomadicalmanac.com 113` at 375 and 1440 px.
- No new slice after this (coordinator, weekly use 68% on 2026-12-18, stop line 70%).

# Handoff: 2026-12-18 (NA-T3b step 1, pictures of the 12 px text floor, no release)

## Done
- The 12 px floor for the map and the country panel is built on `feat/na-t3b-text-floor` (pushed, no pull request, not merged, no version bump; `check_update_delivery.py` is red there on purpose).
- 8 side-by-side pictures and 16 single pictures (Portugal panel and main screen, 375 and 1440 px, both themes, before and after) are in `reports/na-t3b-text-size-2026-12-17/` in the workspace, with a plain entry on the owner desk (`reports/owner-desk-2026-12-17.md`).

## Verified
- Headless Chrome on this Mac, interleaved before (release 112) and after: 0 texts under 12 px on the map and in the panel, at both widths and both themes, plus German, Arabic and Russian at 375 px. No sideways scroll. 11 languages at 375 and 360 px: no cut label.
- On the branch: `answer_first.py`, `no_dead_ends.py`, `slow_labels.py`, `health_notes.py`, `suggestions.py`, `contrast.py 375` 0 failed; static guards green except the update-delivery guard (no bump on purpose).
- `interact.py`: 16 of 16 at 1440 px; 15 of 16 at 375 px, "clicking France" fails 2 of 2 (release 112: 16 of 16, 2 of 2). Cause measured: the phone layer key grows from 277 to 345 px and covers the tap point. Details in `docs/PLAN.md`, NA-T3b.

## Not done
- Waiting for the owner: approval of the pictures in words (NA-T3-SIZE). Nothing about text size goes live before that.
- Step 2 (after a yes): make the phone layer key smaller, full suite, version bump, pull request.
- Stopped at a clean point at the coordinator's request (weekly use 65%, everything stops at 70%).

## Next
- If the owner says yes: NA-T3b step 2 from `feat/na-t3b-text-floor` (`docs/PLAN.md`, NA-T3b). Otherwise NA-E4, my countries, with the prompt in the entry below. Both only on the coordinator's go.

---

# Handoff: 2026-12-17 (NA-E3, the traveller's answer first, release 112)

## Shipped
- Five lines on top of every country: when to go, cost, entry, safety, health. Each one opens its section, scrolls only the panel and puts the focus on the heading. The lines follow the passport and the price level at once.
- The safety line is only a jump. It has no words of its own until the owner signs them (D5); `scripts/test_answer_first.py` holds that.
- Without a passport, the visa section asks for it in place. The choice is the same one as in the menu.
- No row says "Data not available" any more. Each section names what is not recorded in one sentence.
- Told once instead of twice: plug types, currency, tap water, malaria. The "VA" entry left the cost list. The title "Honest complexity" of 20 countries is now "The difficult parts", because the section around it has the same name.
- In Arabic the two corner buttons of the country header moved to the left and no longer cover the name.
- 7 new texts in 11 languages, machine translated. The health and safety words in the lines stay English.

## Verified
- Headless Chrome on this Mac, release 112, 375 and 1440 px: `interact.py` 16 of 16 at both widths; `slow_labels.py`, `health_notes.py`, `no_dead_ends.py`, `suggestions.py`, `contrast.py` and the new `answer_first.py` with 0 failed. All local guards and the secret scan are ok (`docs/i18n-completeness.md` was stale in the first run and was written again).
- `answer_first.py` reads all 195 countries in three states and looks at eight hard cases on the screen. It fails 30 checks on release 111 at 375 px (6,974 empty rows). It is a new step in `smoke.yml`; the time limit of that job went from 15 to 20 minutes, because the job took about 9 minutes before this step.
- The text of every country was compared between 111 and 112: no fact was lost. "Other drugs" never held a value (194 of 194 were empty).
- Pictures: `docs/audit-shots/na-e3/`.
- Merged as `ba69482` (PR 175), 4 of 4 checks green; the smoke job took 9 min 46 s. This line and the skip link note are committed on `feat/na-e4-my-countries`, not pushed: they travel with NA-E4.

## Not done
- The skip link shows a strip under the clock on an iPhone with a tall top edge (since release 108). The fix rides along with NA-E4 (`docs/PLAN.md`).
- Two lists of the best months disagree for 23 of 48 countries, and tap water records differ for Malta, Mexico and Nicaragua (`docs/PLAN.md`, NA-E3). Both are shown as they are, with a note.
- No real phone, no screen reader, no native speaker.
- Text size (NA-T3b): the owner said on 2026-12-17 "Yes, show me first". Pictures come first; nothing goes live until the owner approves them in words.
- Waiting for the owner: wording of the safety line (D5). Until then it is only a jump.

## Next
- On hold since 2026-12-17: the coordinator gives the go when weekly usage allows it.
- First NA-T3b step 1, the pictures for the owner (`docs/PLAN.md`, NA-T3b). Then NA-E4, my countries (last section), which also carries the skip link fix.
- For NA-T3b use the prompt below with this first line and this "Done when"; the other rules stay the same:
  - `/slice NA-T3b step 1 in The Nomadic Almanac. Sonnet, medium. Read CLAUDE.md, the top entry of docs/HANDOFF.md and NA-T3b in docs/PLAN.md. Build the pictures only.`
  - Done when: 16 pictures (Portugal panel and main screen, 375 and 1440 px, both themes, before and after) are on the owner desk, and the size change is committed on its own branch, not merged and not released.

Prompt for the next session:

```text
/slice NA-E4 in The Nomadic Almanac. Sonnet, medium. Read CLAUDE.md, the top entry of docs/HANDOFF.md, the last section of docs/PLAN.md and section 6 of docs/AUDIT-2026-12-17-round-two.md. Build NA-E4 only.

Rules for this session:
- Model and effort: Sonnet, medium. One slice only: NA-E4. Done when: Two marks show on the map at 375 px with no layer active, and survive a reload. The state is not shown by colour alone. Undo works. No request leaves the device. Every button changes while pressed; a still version under reduced motion
- Work in your own worktree on a branch. Never commit to main. Stage named files only.
- When CI is green and the PR is mergeable: merge it yourself (squash), pull main, report the merge commit. Never bypass a check. Merge without `--delete-branch`, because it also removes the linked worktree; list what would go, then delete the merged branch by hand.
- GitHub Actions budget (section 5b): run every guard locally first, push once when the slice is finished, no push to test CI, no rerun without a reason.
- Start no other sessions. No questions in prose: write anything needed from the owner to the OWNER DESK file (the newest `reports/owner-desk-*.md` in the workspace), then keep working.
- No write to a live database, DNS or account without the owner's yes in this session.
- No secrets, tokens or personal data in code, logs or replies. No em dashes.
- Verify on the real screen (375 px too). Run /handoff when the slice ships or at 150k context.
```


---

# Handoff: 2026-12-17 (NA-E1 and NA-E2, suggestions that are true, full export, release 111)

## Shipped
- `app-19-suggest.js` (new): one rule for "Surprise me", "Similar countries", "Best This Month" and "Best countries for". A missing rating is unknown, never good, and the country is left out. Uninhabited places are never suggested.
- "Surprise me" opens the country and says why in words. "Similar" compares only ratings that both countries have. "Best This Month" says "Best: all year" when the active layers do not change by month, and shows equal countries as one group from A to Z.
- The finder opens below the layer bar at 375 px, and the monthly list no longer closes by itself while somebody uses it.
- The export file also holds visited countries and the wish list. Import joins both sides and removes nothing. Files from older releases still import. The format number stays 1.
- 24 new texts and 4 changed or new export texts in 11 languages, machine translated.
- The round-two audit report travels in the same pull request.

## Verified
- Headless Chrome on this Mac, release 111, 375 and 1440 px: `interact.py` 16 of 16 at both widths; `slow_labels.py`, `health_notes.py`, `no_dead_ends.py`, `suggestions.py` and `contrast.py` (both themes) 0 failed; all guards and the secret scan with history ok. `fact_sample.py 20261220`: 26 of 26 (run before the last small fixes, all ESTIMATED).
- Found by the full run and fixed before the push: the monthly list stayed open under a mouse at rest and covered France at 375 px; suggestion labels showed code names when the text file was late (the English words are now in `app.js`).
- `contrast.py` read text places before the picture. The key sinks when its list closes by itself, so it sometimes compared text with the bare map. It now takes the picture again when a text moved, fails when texts of a panel went away meanwhile, and reads the finder and the open country list too.
- If the France click at 375 px ever flakes: look first at the `pointermove` listener on the country list (`app-07-sections.js`); a synthetic mouse move would keep the list open.
- `scripts/smoke/suggestions.py` fails 33 checks on release 110 (31 places without a rating in 200 draws) and is a new step in `smoke.yml`.
- Arabic and the light theme were looked at in pictures. Pictures: `docs/audit-shots/na-e1/`.

## Not done
- The ratings themselves are still ESTIMATED: the tools now rank honestly, the data is not better than before.
- The level names ("Some concern", "Excellent") stay English in every language. Safety text waits for a person's signature.
- No native speaker read the translations. No real phone, no screen reader.
- The answer to "Is my data private?" does not name visited countries and the wish list. They stay on the device like the pins; the wording waits for the contacts who own privacy text.
- Waiting for the owner: text size (NA-T3b), wording of the safety line (D5).

## Next
- NA-E3, the traveller's answer first (`docs/PLAN.md`, last section).


---

# Handoff: 2026-12-17 (audit round two, docs only, release stays 110)

## Shipped
- `docs/AUDIT-2026-12-17-round-two.md`: all 16 criteria scored again on release 110 (4.7, was 4.4 on release 105), fun and delight 3, psychology 4, position against the leaders 4 (ESTIMATED), answers to the four council questions, and a lift plan of six slices.
- The six slices NA-E1 to NA-E6 and every new finding are at the end of `docs/PLAN.md`.
- Pictures: `docs/audit-shots/2026-12-17-r2/`.

## Verified
- Headless Chrome on this Mac, release 110, 375 and 1440 px. The suggestion findings were measured in the running page and then traced in the code.
- The missing visited marks and wish list in the export were read in the code, not run.

## Not done
- No shipped file changed, so none of the findings is fixed yet.
- C1, C3, C10 and C14 were not measured again. No real person, no real phone, no screen reader, no axe-core, no Lighthouse.
- Waiting for the owner: text size (NA-T3b). Waiting for the legal contacts: privacy wording.

## Next
- NA-E1, suggestions that are true: "Surprise me" can draw 32 places and 31 of them have no rating. NA-E2 (export) may share the release.

---

# Handoff: 2026-12-17 (NA-T1c, sourced health facts, release 110)

## Shipped
- `docs/health-sources.json` (new) holds what the WHO, UK, Canadian and US lists say per country. `scripts/build_health.py --write` derives `HEALTH_FACTS` in `data-detail.js`: yellow fever certificate, yellow fever and dengue areas, 40 notes, 69 heights in 49 countries. Three sources each or the builder stops.
- Where the official lists differ on the certificate (13 countries, for example Bolivia and Colombia), the panel quotes each list. Where they differ on dengue, the panel makes no dengue statement.
- The panel names its sources with links and the date they were read. "Often advised" vaccines have no sources and say ESTIMATED.
- Removed: the old list of 32 yellow fever countries, the "Required" chips, `ALTITUDE_DATA` (one city per country) and every old note without three sources.
- France: the certificate rules of French Guiana and Mayotte are named, and one line says that the other ratings are for the mainland.
- The "fair" months of the climate wheel have dark text (4.78:1, was 3.11:1).
- The "Disease zones" line names malaria where the level alone did not ("Malaria: Risk in Some Areas").
- Countries that never had a row (22, for example Germany and Spain) now say "No entry requirement recorded (ESTIMATED)".

## Verified
- Headless Chrome on this Mac: `health_notes.py` passes in both themes (184 countries, 40 notes, 176 certificate rules). `interact.py` 16 of 16 at both widths, `slow_labels.py`, `no_dead_ends.py` and `contrast.py 375 1440` (50 surfaces) pass. All guards pass. Fact sample, seed 20261220: 26 of 26, all through the ESTIMATED label.
- `contrast.py` now measures texts that ignore the pointer. Before, it skipped the 12 month names of the climate wheel (348 texts in the panel, now 360). The release 109 claim that every text passes was wrong for the "fair" months: 3.11:1 by calculation.
- `scripts/test_health_facts.py` (guard) fails with 6 messages on the data of release 109.
- Pictures: `docs/audit-shots/na-t1c/`.

## Not done
- NA-T1d in `docs/PLAN.md`: sources for the "often advised" vaccines, the 22 countries without a row, more heights, the yearly check of the lists.
- A summit is shown only when two published figures lie within 3 m. Elbrus, Damavand, Lenin Peak and Nevado del Ruiz fail that and are left out.
- The lists were read by machine, with hand corrections for the pages the parser misread. No health professional has reviewed the texts. They are in English only.
- No real phone and no screen reader.

## Next
- Round two of the audit: score again, fun and delight, psychology, lift plan.

---

# Handoff: 2026-12-17 (NA-T3, readable and honest text, release 109)

## Shipped
- Text colours: `--tx-*` tokens with a dark and a light value, and `naInk(colour)` for colours that come from data.
- ESTIMATED labels on panel sections, popups, the legend, the hover card, ratings and lists that had none. Parts that already carry their own label or an official source are unchanged.
- Unsourced praise and repeated template sentences removed (254 texts). 103 of 563 dated holidays were stored in the wrong month and now sit in their own month.
- The country panel now shows the reading of every active layer that colours the map. Before, layers stored as a single value (tap water, air quality, malaria, nightlife and others) had no reading there.
- "No altitude warning" is gone: it was derived from one city per country (Nepal: Kathmandu). The line gives that height and says mountain areas can be much higher. `health_notes.py` checks both points.
- `scripts/test_honest_text.py` (guard), `scripts/smoke/contrast.py` (in CI), `scripts/smoke/fact_sample.py SEED` (26 facts, by hand).

## Verified
- Headless Chrome on this Mac, final code, release 109. `contrast.py 375 1440`: 0 failures on 12 surfaces at 375 px and 13 at 1440 px, dark and light. Portugal panel: 348 texts, 374 with two layers active.
- `interact.py` 16 of 16 at both widths, `no_dead_ends.py` 71 checks, `slow_labels.py` and `health_notes.py` (173 countries, 64 notes, 4,307 layer readings) pass. All `scripts/test_*.py`, file sizes, syntax and update delivery pass.
- Fact sample: 26 of 26 on seeds 20261218 and 20261219, all through the ESTIMATED label, none through three sources. Both seeds first gave 22 of 26 because of the missing layer readings, which are now fixed.
- The first contrast runs opened the comparison and the legend empty. Filled, 19 of 52 and 9 of 24 texts failed: white text on yellow and orange chips, and a legend faded to 88 percent until hover, which a touch screen never has. Both are fixed and CI now measures them filled.
- Pictures: `docs/audit-shots/na-t3/` (the map tiles are blocked in these local runs).

## Not done
- Text size: every size is unchanged. The 12 px floor changes the look and waits for the owner (NA-T3-SIZE on the owner desk, NA-T3b in `docs/PLAN.md`).
- A label says that a fact is an estimate. It does not make the fact right: the sample measures labels and sources, not truth.
- 147 of 195 countries have no time zone data. No real phone and no screen reader.

## Next
- NA-T1c, then round two of the audit.

---

# Handoff: 2026-12-17 (NA-T2, no dead ends, release 108)

## Shipped
- `app-18-nav.js` (new): keeps the list of open panels, newest last. Escape and Back close the newest one, focus returns to the control that opened it. Each open panel has one history entry, which is taken away when the panel is closed by hand, so no press of Back is wasted.
- Search: accents, other names (USA, Holland, Cote d'Ivoire) and spelling slips. "Portugl" offers Portugal. The search opens empty each time. The search box on the map uses the same matcher.
- Close buttons of 44 px on the More, Layers, Preferences and Search sheets. Skip link, one `h1`, one `main`, distinct navigation names.
- The active month is scrolled into view, messages wrap, the compare text names the real button.

## Verified
- Headless Chrome on this Mac, final code: `no_dead_ends.py` 71 checks pass (375 and 1440 px), `interact.py` 16 of 16 at both widths, `slow_labels.py` and `health_notes.py` pass. All `scripts/test_*.py`, file sizes, syntax and update delivery pass.
- Pictures: `docs/audit-shots/na-t2/`.
- `interact.py` now swipes the month strip to the wanted month before it clicks, because the strip opens at the current month.
- One 375 px run froze during the proof. Cause: the display of the Mac had switched off. With the display going off, release 107 failed 3 of 3 runs; with the display on, both releases pass in about 42 s. Run local proofs under `caffeinate -u -d`.

## Not done
- No real phone and no screen reader. The 8 new texts are machine translated, not reviewed by a person.
- Text size and contrast are NA-T3.

## Next
- NA-T3, then NA-T1c.

---

# Handoff: 2026-12-17 (NA-T1b, one source of malaria levels, release 107)

## Shipped
- `docs/malaria-sources.json` and `scripts/build_malaria.py`: levels derived from the WHO certified list, the UK list 2026 and the Canadian list 2025. 112 countries and territories no risk, 9 very low or local, 35 some areas, 45 most areas. 37 carry the label ESTIMATED (fewer than three lists support the level).
- Panel, map, legend and hover card read the same level. The compare tool uses it in its "best match" verdict only (it has no malaria row). The second table in `data-detail.js` is removed.
- French Guiana and Mayotte are drawn inside France, so they showed "no risk". The malaria layer now rates them apart (`NA_OVERSEAS` in `app-03-style.js`), and the France panel and hover card name them.
- Wording says what the lists advise. "Prophylaxis is essential" and similar advice is gone. The panel says when the UK and Canadian lists differ (23 countries).
- Notes corrected: Yemen (cholera dated October 2026), Oman, Mexico, Indonesia, Venezuela.
- Brunei stays at "very low or local" although it is certified (1987): the UK list 2026 and the Canadian list still report a risk.

## Verified
- `scripts/test_malaria_levels.py` fails on release 106 (8 findings) and passes on release 107.
- Real Chrome at 375 and 1440 px: panel, map, legend and hover text; the compare verdict (malaria plus health care, Sri Lanka and Thailand); the colours of French Guiana and Mayotte at world and region zoom. The district file holds mainland France and Corsica only. Pictures in `docs/audit-shots/na-t1b/`.
- All 29 `scripts/test_*.py`, the size, syntax, release and secret checks pass locally.

## Not done
- The other stored health notes still carry no source: NA-T1c in `docs/PLAN.md`.
- The wording is English only. No real phone and no screen reader.

## Next
- NA-T2, then NA-T3.

---

# Handoff: 2026-12-17 (NA-T1, health and first-screen truth, release 106)

## Shipped
- Country panel: the green "None required for entry" is gone from 145 of 173 countries. A neutral text replaces it, and the 64 stored health notes are shown at 12 px, labelled ESTIMATED.
- Data: North Korea has its yellow fever condition. The outdated malaria sentence is removed for Sri Lanka, China, Argentina, Egypt and Azerbaijan (WHO, UK and Canada agree; links in `docs/PLAN.md`, NA-T1b). Sri Lanka's "National Heroes Day" on 15 August is removed, no replacement date.
- Labels: `navInit` waits for `DOMContentLoaded`, which comes after the last deferred script; `na_applyI18n` keeps the existing text when a key has no translation.
- Two new CI checks in `smoke.yml`: `scripts/smoke/health_notes.py` and `scripts/smoke/slow_labels.py`.

## Verified
- `slow_labels.py`, texts 3 s late and texts missing (404): before 46 code names (11 visible at 375 px, 35 at 1440 px), after 0 in all four runs.
- `health_notes.py`: the old panel fails (64 notes missing, 145 false all-clears), the new one passes in both themes.
- Pictures of Kenya, Brazil and North Korea at 375 px: `docs/audit-shots/na-t1/`.

## Not done
- Malaria levels are still wrong for at least twelve countries: NA-T1b in `docs/PLAN.md` (P1).
- No real phone and no screen reader. Health text is English only until a person signs translations.

## Next
- NA-T1b, then NA-T2 and NA-T3.

---

# Handoff: 2026-12-17 (NA-AUDIT-1217, design, UX and code audit, docs only)

## Shipped
- `docs/AUDIT-2026-12-17.md`: 16 scores, overall 4.4 of 10 (Design 3.0, UX 3.8, Code 5.8), fact sample 6 of 26, top ten fixes. Pictures in `docs/audit-shots/2026-12-17/`. No shipped file changed, no release bump.
- PR 167 (design checklist) merged as `5810bf7`.

## Verified
- 33 of 33 local guards exit 0. Headless Chrome at 375 and 1440, dark and light theme, Arabic, 200 percent zoom. Raw labels reproduced in 4 of 4 slowed runs.

## Not done
- No axe-core, no Lighthouse today, no real phone, no screen reader, no timing (machine load too high).
- PR 160 left open: content is safe, but its runs wait for approval on GitHub (owner desk).

## Next
- NA-T1 in `docs/PLAN.md` (health notes that are never shown, labels shown as code names), then NA-T2 and NA-T3.

---

# Handoff: 2026-12-16 (NA-AUDIT-1, design and UX audit, docs only)

## Shipped
- `docs/DESIGN-AUDIT-2026-12-16.md` (score 12 of 20, 14 findings F1 to F14, leader comparison, engagement read for the council) and 11 small JPEGs in `docs/audit-shots/`. No shipped file changed, so no release bump (`check_update_delivery.py`: ok, release 103).

## Verified
- Headless Chrome over CDP at 375, 375 with insets 47/34, 1440, 320, 375 x 667 and 812 x 375; smoke 16 of 16 at 1440 and 375; layout shift 0.000; all guards run locally.
- Not usable: timing (machine load average 709, standard deviation about 3.4 s). Byte counts are exact.

## Not done
- No real device, no screen reader, no languages other than English, light theme only on the country panel. Atlas Obscura blocked headless Chrome (Cloudflare), text read only.
- Findings are entered in `docs/PLAN.md` (NA-AUDIT-1 section); no app code was changed.

## Next
- Council on section 6 of the report, then the small fixes (A-F1, A-F3, A-F4, A-F7, A-F8) as one release.

---

# Handoff: 2026-12-12 (NA-P0 and NA-P1, council plan)

## Shipped
- [PR 154](https://github.com/SamuelLClemens/Nomadic-Almanac/pull/154), merge commit `ab7945f`, no release bump (no shipped file changed).
- NA-P0: backlog check in `docs/PLAN.md` (each wishlist line checked against the code: timezone colours built; border crossing status partly built; disputed borders and logo noted; no kept remote branches left).
- NA-P1: `scripts/check_secrets.py` (+ tests) and `secret-scan.yml`; the smoke driver moved into the repo (`scripts/smoke/`) with `smoke.yml`; timeouts and concurrency blocks.

## Verified
- Local: 30 of 30 guards and tests; secret scan clean on tree and full history; smoke 16 of 16 at 1440 and 375 px, exit code 1 on a broken page.
- Real green run on the PR: guards, update delivery, secret scan (26 s) and smoke (1 m 32 s) all pass; CI smoke 16 of 16 at both widths, no WARN lines.
- Weekly plan limit read at 87% before starting.

## Not done
- NA-P2 onward waits (reset 2026-12-14 15:00 UTC); NA-P3, P5, P6, P7, P8, P9, P10 need the owner or the legal contacts as listed in the council plan.
- The smoke suite in CI skips nothing locally; third-party tile checks only WARN in CI.

---

# Handoff: 2026-12-11 (NA-UPD1, pins and journal can never be lost)

## Shipped
- Release 100. `app-17-data.js` (new, after `app-16-facts.js`): persist asked once after the first saved pin or note (`na_persist`); "Export my data" and "Import" in the Trip Planner panel, merge only, a differing note is replaced only on the person's choice. `sw.js` activate deletes only older `nomadic-v*` caches. `na-update.js` sets `window.NA_RELEASE` for the export file.
- Tests: `scripts/test_data_export.py` (28, runs under node or jsc). `docs/i18n-completeness.md` regenerated (19 new English keys).
- Real-Chrome proof: scenario `pins` added to `~/Library/Caches/nomadic-audit/update_flow.py` (outside the repo).

## Not done / known issues
- Real phone and live site not verified (OWNER DESK check written).
- New strings exist in English only; the other 10 languages fall back through `_t`.
- A note open in a dossier does not redraw after an import until the dossier is reopened.

## Next session prompt
> Model: Sonnet. Effort: medium. Read CLAUDE.md and docs/HANDOFF.md, then /slice for the next slice in docs/AUDIT-2026-12-09.md.
