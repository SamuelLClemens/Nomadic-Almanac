# Playbook: The Nomadic Almanac

Loaded every session through `@docs/PLAYBOOK.md` in `CLAUDE.md`. It is this project's working
tool: follow it, and add to it. Max 100 lines; move detail into a `docs/` file and link it.

## How to use it
- Start: it is already in context. Follow section 1, then the read map (section 2). Do not explore.
- During: the same turn the owner states an idea, decision or rule, write it down (section 9).
- A trap hit twice, or a command that took trial and error: one dated line in section 7.
- End: `/handoff` lists what changed in this file. The owner has the final say on every decision.

## 1. Start of session
1. Model and effort: if they fit the work, say nothing and start; ask once only when clearly wrong (global rule 2, 2026-12-24).
2. Read the plan limits. Weekly use above 70 percent: say so in one line.
3. Read `docs/HANDOFF.md` and only the slice entry in `docs/PLAN.md` that the task names.
4. `git fetch`, `git branch --show-current`, `git status`. Work on a branch, never `main`.

## 2. Read map (read only this, skip the rest)
- A screen or feature: the slice in `docs/PLAN.md` (grep its heading) and the `app-NN-*.js` it names. Skip: `data*.js` tables.
- Release or update behaviour: `scripts/bump_version.py`, `docs/update-delivery.md`.
- New host or CSP: the CSP line in `index.html`, `docs/csp.md`.
- Visitors layer: `docs/visitors-layer.md`. Tiles: `scripts/check_tiles.py`.
- A design, UI or motion change: `docs/design-method.md` (website method, motion checks, outside tools, test first).
- A later idea: `docs/IDEAS.md`. Skip: `docs/archive/`, the master build prompt.

## 3. Run it locally
```bash
python3 -m http.server 8080 --bind 127.0.0.1
```
Real Chrome over CDP, not the Browser pane (always `document.hidden`). Drivers live in
`~/Library/Caches/nomadic-audit/` and need the tool sandbox off plus `--no-sandbox`.

## 4. Before any push (local, in this order)
1. Parse-check every edited JS file: `jsc -m FILE` (a runtime `document` error is expected).
2. `python3 -I scripts/test_*.py` and `python3 -I scripts/check_update_delivery.py`
   (full run is over 2 minutes: run it in the background).
3. `python3 -I scripts/check_secrets.py --history`.
4. Grep the diff for the em dash character (U+2014). None allowed.
5. Smoke suite at both widths, expected 17 of 17 each:
   `python3 scripts/smoke/interact.py http://127.0.0.1:PORT/ 1440 TAG`, then `375` (never the older copy in the cache folder).
6. Screenshot the changed screen at 375 px. A fix is done only when shown on the real screen.

## 5. Release
- Any shipped file change: `python3 scripts/bump_version.py` (raises `version.json`, the `sw.js`
  cache and `na-update.js` together).
- New root file or folder: add `!/name` to `.gitignore` and an entry in `scripts/test_tracked_paths.py`.
- New external host: update the CSP line in `index.html` and `docs/csp.md`.
- Stage named files only. Never `git add -A`.

## 6. Push, PR, merge
1. One push per finished slice (GitHub Actions budget, global rule 5b).
2. Open the PR. CI must be green and mergeable (`git fetch`, then `gh pr view`).
3. `gh pr merge N --squash --delete-branch`, plain message. Never bypass a check.
4. `git checkout main && git pull --ff-only && git fetch -p`; delete merged local branches.
5. Live check after deploy: `live_check.py nomadicalmanac.com RELEASE`. Wrap live runs with
   `--host-resolver-rules` so GoatCounter hosts are blocked and no visit is counted.

## 7. Traps and lessons (dated, newest last; entries before 2026-12-18 are undated)
- Pages deploys can stall; only a new commit redeploys.
- The Write tool turns typed backslash-u escapes into raw characters.
- Timing: never quote a single TBT reading. 4+ interleaved runs, medians, state the noise.
- Link values (`#nat`, `#layer`, `#zoom`, `#center`, `#pins`) and stored values are validated before use.
- Storage only through `NA_LS` / `NA_SS`.
- 2026-12-19: `scripts/test_html_sinks.py` fails on any new `innerHTML =` line until it is added to `scripts/html_sinks_reviewed.json`. `scripts/i18n_completeness.py --write` after new i18n keys.
- 2026-12-19: `test_csp_policy.py` fails on a `NA_ACTIONS` entry whose name no literal markup uses; for DOM built with `createElement`, use `addEventListener`, not a new action. The root also holds other projects (2026-12-27): a guard that walks folders asks `scripts/repo_files.py` which files are the site's.
- 2026-12-19: Before launch changes run /security-review. Map app: no Scrollcraft. Slice edge cases: offline and stale data, link and stored values checked first, unsaved input on update. Source: one video (tool radar, global rules section 11), ESTIMATED; vet any plugin before install and ask the owner first.
- 2026-12-19: smoke at 375 showed 15 of 16 on main in one council run ("clicking a month changes activeMonth", 11 -> 11); not reproduced on release 115 (16 of 16, month strip scrolled first). NA-D3 added a 17th check: the bottom nav stays tappable with a dossier open.
- 2026-12-19: text floor is 12 px (0.75rem), enforced by `scripts/test_font_floor.py` (style*.css, inline `font-size:` in app*.js and index.html). Never add a smaller size; the allowlist in that file is empty on purpose.
- 2026-12-21: a `position: fixed` element has `offsetParent === null`; test visibility with `getClientRects().length`. A card that shows on every visit must not take focus (skip link stays the first Tab stop) and must close itself, or `answer_first.py` fails. A byte ceiling in `test_byte_budget.py` is raised in the same PR with the measured value and reason.
- 2026-12-21: macOS has no `timeout` command. The four text tables load after boot, only when a country opens: measure them after `na_openCountryDossier`. Measurement tools (axe-core, Lighthouse) live in `~/Library/Caches/nomadic-audit/tools/`; results in `docs/MEASURE-2026-12-21.md`; driver `scripts/smoke/measure_e6.py`.
- 2026-12-21: hiding a phone control breaks smoke scripts that tap it (`#na-theme-btn`, the month strip): update `interact.py` and `no_dead_ends.py` in the same PR. `first_screen.py` guards the control count.
- 2026-12-22: `CD[iso2].weather` is replaced at load by the calculation (`app-07-sections.js`): editing a country's `weather:` row in `data.js` changes nothing; edit `CD_CLIMATE`. Guard: `test_one_weather.py`.
- 2026-12-26: BBC (robots.txt forbids agentic AI use) and Britannica (403) are not sources; read a site's robots.txt before citing it. History sources: free and open only (Wikipedia, US State Department, countrystudies.us, official pages). Local Python has no certificates: fetch with `curl`.

## 8. Needs the owner
- Safety layer framing (D5), legal or consent items, anything not decided: send it to the CEO session
  (global rules section 3, 2026-12-24) and keep working; the newest `reports/owner-desk-*.md` is only the backup.
- The owner decides everything. Legal, HR or contract points: Claude gives no advice, presents neutral options, and the decision is recorded with its date (section 9).

## 9. Keep list (never lose anything)
- Backlog file: `docs/IDEAS.md`. Every idea or feature the owner mentions is written there in the same
  turn. An entry leaves only when it ships (note the PR) or the owner drops it in words.
- Decisions (date, decision):
  - 2026-12-18: every project has this playbook; the owner has the final say on every decision (global rules).
  - 2026-12-04: Claude merges its own PR once CI is green (owner rule).
  - 2026-11-10: speed work stopped; reopen only on real user reports.
  - D1/D2: keyless tile sources only (CARTO free tiles are dead).
  - D5: the owner signs the safety-layer framing before it merges.
  - 2026-12-19: privacy text lists each outside host per feature (`NA_OUTSIDE_HOSTS` in `app-08-ui.js`, guard `test_privacy_hosts.py`; a new host in the CSP needs a line there). Claude gives no legal advice; the wording is the owner's to edit.
  - 2026-12-19: liability line = the FAQ sentence, a footer on every dossier (`doss.footer`) and a short label on visa, health and safety (`doss.infoOnly`). Visit counting stays, with opt-out. The live host is GitHub Pages.
  - 2026-12-19: no government-form field (raw Wikidata labels dropped); the jsDelivr Natural Earth fallback was removed (it never served a file above 20 MB); raw GitHub is pinned to a commit.
  - 2026-12-22: one weather rule: finders, map and country page use the same calculation from temperature and rain (owner: "Yes, same weather").
  - 2026-12-22: old score and audit files live in the owner's private folder `reports/old-score-files-2026-12-22/almanac/`, not in this repository. A document that names one means that copy. Never commit a new score or audit report here.
- 2026-12-25 (owner, CEO form, relayed by the CEO chat): goal "a free useful tool"; KEEP, "fix and check only, stop adding"; safety wording "at its turn"; after the country page fix (release 127) the Almanac waits at the end of the queue.
- 2026-12-25: on a risky release (updates, saved data or security) two reviewers who cannot see each other must both pass it (owner picked "all").
- Open threads: none recorded yet.

## 10. End of session
Run `/handoff`. Put new lessons in section 7, new decisions in section 9, and name each change in
the handoff under "Playbook changes".
