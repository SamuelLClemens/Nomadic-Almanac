# Nomadic Almanac, round two: new scores, delight, psychology and the lift plan (2026-12-17)

Scope: release 110 (`6d606b3`, live the same day), measured on this Mac at 375 px and 1440 px. Docs only: no shipped file changed, no release bump. Round one (`docs/AUDIT-2026-12-17.md`) read release 105 and gave 4.4.

**Overall now 4.7 of 10** (old ten 4.8, new six 4.6). Five releases, 106 to 110, removed dead ends, unreadable text, unlabelled facts and wrong health lines. They did not make the site more inviting: that is what this page is about.

**The most important new finding:** "Surprise me" recommends places for which we hold no rating. 31 of the 32 places it can draw have no value for safety, cost or weather, and an empty value counts as the best value.

Scale: 5 is an ordinary competent small site, 7 is good and shippable, 9 is a peer of the leader. The lower of two readings counts.

## 1. Scores again

| Id | Criterion | Release 105 | Now | Why it moved, or why it did not |
|---|---|---|---|---|
| C1 | Speed on a phone | 4 | **4** | Not measured again. Bytes at 375: 18,897,418 raw (round one: 18,394,872). Speed work stays stopped by the owner |
| C2 | Accessibility | 4 | **6** | Contrast: 0 failures on 50 surfaces, both themes, both widths (was 20 on the main screen alone). One `h1`, one `main`, a skip link, focus returns. Against: no axe-core run and no screen reader. The lower reading counts |
| C3 | Security headers | 2 | **2** | Not measured again. GitHub Pages cannot send them |
| C4 | Privacy and secrets | 6 | **6** | Secret scan clean. The privacy text still waits for the legal contacts |
| C5 | Update delivery, no data loss | 7 | **6** | Five releases arrived live, files identical to `main`. But "Export my data" writes only pins and notes (`app-17-data.js`, `naDataBuild`): visited marks and the wish list are left out, and a person who moves to a new phone loses them. Read in the code, not run. The earlier 7 was too generous |
| C6 | Layout at 375 | 6 | **6** | Fixed: the cut-off message, the hidden active month. New: the header covers the title of "Best countries for" at 375; at 1440 the country panel covers the country it describes and part of the bottom menu |
| C7 | Content completeness | 5 | **5** | Portugal: 2 empty rows (national day, UNESCO sites). 147 of 195 countries have no time zone |
| C8 | Translations | 2 | **2** | No change: no text reviewed by a person |
| C9 | Tests and guards | 7 | **7** | Both gaps named in round one now have a check in CI, which reads as 8. The lower reading holds: no test covers the suggestion tools, and the contrast check had a blind spot until release 110 |
| C10 | Owner and legal blockers | 4 | **4** | Not counted again |
| C11 | UX task flow | 5 | **6** | A wrong spelling offers the nearest names, Back closes the panel. Against: health starts 1,104 px, climate 1,763 px and safety 2,126 px down a panel that shows 606 px at once. Seconds not measured |
| C12 | Design against the leader | 1 | **2** | Two points certain: colour hierarchy, contrast. Loading: the code names are gone, but other loading states were not examined, so no point. Empty states and touch feedback: still no |
| C13 | Code quality | 5 | **5** | 18 eager scripts, 13,940 lines, largest file 1,402, 90 empty `catch` blocks |
| C14 | Security in depth | 6 | **6** | Not measured again, no open high finding known |
| C15 | Engagement | 4 | **4** | Return card only for people with pins. No next step after a country. Marking a country as visited gives no message |
| C16 | Trust and honesty | 3 | **5** | See below |

**C16 in detail.** Four fresh samples in releases 109 and 110 pass the rule. The last one: 26 of 26, **all 26 through the ESTIMATED label and none through three sources**. That shows honest labels, not checked facts. Malaria levels and the health facts now do carry sources. The score stops at 5 because the suggestion tools present missing data as the best result, and the privacy text is incomplete.

| Group | Criteria | Release 105 | Now |
|---|---|---|---|
| Design | C3, C6, C12 | 3.0 | **3.3** |
| UX | C2, C7, C8, C10, C11, C15, C16 | 3.8 | **4.5** |
| Code | C1, C4, C5, C9, C13, C14 | 5.8 | **5.6** |
| Old ten | C1 to C10 | 4.7 | **4.8** |
| New six | C11 to C16 | 4.0 | **4.6** |
| **All sixteen** | | 4.4 | **4.7** |

Averages are cut to one decimal, never rounded up.

The gap to 9 and the cheapest fix per criterion stay as written in round one, except where section 6 names a new slice.

## 2. Three more angles

| Angle | Score | For | Against | Leader, and what to take |
|---|---|---|---|---|
| Fun and delight | **3** | The map look is the site's own. The month strip repaints the world. "Surprise me", "Best countries for" and visited marks already exist | "Surprise me" is broken in its purpose (section 3). Visited marks have no map, no list and no message; the count is one 7 px line in the map key. No press feedback anywhere | The "been" apps and Polarsteps: the visited map itself is the reward. Take: colour the map of the person's own countries |
| Psychology | **4** | No account, no sign-up wall, no pressure, no streak. "Best time" stands near the top of a country | The first panel screen spends its room on calling code and internet domain. The welcome has three long sentences and makes the tour the main button; a visitor who only taps past it sees it again | Google Maps: one clear first action. Take: answer first, details after |
| Position against the leaders | **4**, ESTIMATED | Free and complete country files where Nomad List shows a sign-up wall | At 375 px (leaders counted for round one): 22 controls on our first screen against 7 (Nomad List) and 4 (Google Maps); 56 of 62 texts under 12 px against 6 of 212 at Nomad List | Overlaps with C12: a summary, not new evidence |

All 19 angles together: 87 points, **4.5 of 10**.

Our 22 controls and the 26 of round one come from two counting scripts, so they are not a before and after.

## 3. Findings on the suggestion tools

- **"Surprise me" (P1 for trust).** `_surpriseMe` (`app-07-sections.js:930`) adds a rating only when one exists, so "no rating" adds 0, the best value. Measured on 238 map places, in December with no layer switched on (the tool then uses safety, cost and weather): 74 have no safety, cost or weather rating, and all 74 count as good matches. The draw takes the best 20%: 32 places, of which only Laos has ratings. The others include Antarctica, the French Southern and Antarctic Lands, the United States Minor Outlying Islands, Western Sahara and Palestine. Some of them, for example Burundi and Benin, do hold price and climate figures, but no rating.
- The message reads "Surprise: Burundi! Score: 0/3". A reader takes 0 of 3 as bad; here it means "best". The map flies there and the country does not open (`surprise-375.jpg`).
- **"Best This Month" does not depend on the month for safety or cost.** The list covers 48 countries. Each holds one safety value and one cost value for the whole year. 18 tie for best safety, and the list shows the first seven in the order of the table. A tap flies there and does not open the country.
- **"Similar countries"** (`_findSimilarCountries`) replaces a missing rating with 1.5, a guess the screen does not mention.
- **"Best countries for"** handles missing values correctly, but gives names only, no reason, in English only (`bestfor-375.jpg`).
- The visited count is not visible on the map unless the map key is open (`visited-legend-375.jpg`: two countries marked, nothing to see).

## 4. The four council questions (`docs/DESIGN-AUDIT-2026-12-16.md`, section 6)

1. **What is the one loop, and where is the first reward?** Ask ("where is good in May, and not expensive?"), get a country **with its reason**, open it, keep it (wish list, visited, pin), and see the own map grow. The first reward is the first named country with a reason, within the first minute and without an account. Today the loop breaks twice: the suggestion has no reason, and keeping a country shows nothing.
2. **Is the welcome too much choice, and is the tour the right default?** The number of choices alone is not the problem: one review of 50 experiments finds an average effect near zero, another finds that overload appears when the choice is complex and the goal unclear. Here the goal is unclear, so one main action helps. The tour should be the second choice: in one study of 70 people, tutorials did not improve success or speed. ESTIMATED: both answers rest on few sources.
3. **Which progress signal is honest?** Countries visited, because the person states it, and it is true whether or not the site is used. Trips planned is acceptable as a plain count. "Months explored" is not: it counts clicks. No streak, no points, no badge for opening the site. Everything stays on the device.
4. **How to show missing data as honesty?** Never as a good value (section 3). Hide empty rows and say it once at the end of the section: "Not recorded yet: national day, UNESCO sites". In lists, leave out the places without a rating and say how many were left out.

## 5. Sources

Only search summaries and abstracts were read, no full papers. By the three-source rule every line here is ESTIMATED. None of these numbers may appear on the site.

- Choice: https://abcwest.cogs.indiana.edu/pmwiki/pdf/scheibehenne.options.2010.pdf (average effect near zero) , https://www.kellogg.northwestern.edu/faculty/research/detail/2015/when-product-assortment-leads-to-choice-overload-a-conceptual (four conditions) , https://pmc.ncbi.nlm.nih.gov/articles/PMC11111947/
- Progress: https://msbfile03.usc.edu/digitalmeasures/jnunes/intellcont/Endowed%20Progress%20Effect-1.pdf , https://business.columbia.edu/sites/default/files-efs/pubfiles/1200/goalgradient.pdf . Two papers on loyalty cards; I found no independent repeat.
- Tutorials: https://www.nngroup.com/articles/mobile-tutorials/ , https://www.nngroup.com/articles/mobile-app-onboarding/ (one organisation).
- Game elements: https://link.springer.com/article/10.1007/s11423-023-10337-7 (small effect on inner motivation).
- Looking forward to a trip: https://www.psychologicalscience.org/news/releases/anticipating-experience-based-purchases-more-enjoyable-than-material-ones.html , https://news.cornell.edu/node/283533 (the same study).
- Visited maps: https://apps.apple.com/us/app/680148327 , https://play.google.com/store/apps/details?id=pro.brouwer.been , https://apps.apple.com/us/app/polarsteps/id947925763 (the makers' own texts).

## 6. Lift plan, in order (one slice at a time)

| # | Slice | Lifts | Done when |
|---|---|---|---|
| 1 | **NA-E1, suggestions that are true.** One shared rule "rating or unknown" for all four tools; unknown never counts as good. "Surprise me" opens the country and says why in words | C16, Fun, C11 | In 200 draws, 0 places with a missing rating and 0 without inhabitants. The message names the reason and the country opens, at 375 and 1440 px. "Similar" compares only ratings that both countries have. The monthly list says "best all year" when the active layers do not change by month, and a tie is not shown as a ranking. A check in CI fails on release 110 |
| 2 | **NA-E2, the export holds everything.** Visited marks and wish list join the file (small: may ship in one release with slice 1) | C5 | Export, clear the storage, import: pins, notes, visited and wish list are the same as before. A file from an older release still imports. A person with only visited marks can export |
| 3 | **NA-E3, the traveller's answer first.** Five short lines on top of the country: when, cost, entry, safety, health, each with its label and a jump to its section. Empty rows become one sentence, doubled rows go | C11, C7, C12, Psychology | At 375 px the five lines are visible without scrolling. 0 "Data not available" rows. No fact removed. The safety line is only a jump to the section until the owner signs its wording (D5) |
| 4 | **NA-E4, my countries.** Visited countries get an outline on the map, a message after each mark ("3 countries so far"), and a list where a mark can be removed. Press feedback on every button rides along | Fun, C15, C12 | Two marks show on the map at 375 px with no layer active, and survive a reload. The state is not shown by colour alone. Undo works. No request leaves the device. Every button changes while pressed; a still version under reduced motion |
| 5 | **NA-E5, a shorter welcome and a reason to return.** One sentence, one main button that gives a first result (needs slice 1), the tour second. It appears once. On return everybody, not only people with pins, sees one line for the current month | C15, C11, Psychology | A new visitor reaches a named country with a reason in two taps. The second visit does not repeat the welcome. The notice about the visit count keeps its exact words (legal text) |
| 6 | **NA-E6, measure what is still unknown.** axe-core, Lighthouse, seconds for three tasks, the other loading states | C1, C2, C11, C12 become certain | A dated file with the numbers, 4 or more runs and the noise figure |

Expected after slices 1 to 5 (ESTIMATED): Fun 3 to 6, Psychology 4 to 6, C15 4 to 6, C16 5 to 6, C11 6 to 7, C12 2 to 4, C5 6 to 7.

Why this order: slice 1 comes first because it is a wrong statement on a live site, small, and slices 4 and 5 build on it. Slice 2 protects what people entered. The rest adds something new.

**Not ranked, because a person decides first:** text of at least 12 px (NA-T3b, waits for the owner), security headers (C3, Cloudflare move), translations (C8), privacy wording (legal contacts).

**Kept as ideas, not planned:** streaks and points (a traveller without a signal would be punished), a shareable picture of the visited map (it would leave the device only if the person sends it; needs a privacy look).

## 7. Limits

No real person was watched. No real phone, no screen reader, no axe-core, no Lighthouse. Map pictures are from headless Chrome with a fresh profile. Scores are one reader's judgement against the anchors. The 1440 px run followed the 375 px run in the same browser, so its request count was partly from the cache and is not given here.

Pictures: `docs/audit-shots/2026-12-17-r2/`.
