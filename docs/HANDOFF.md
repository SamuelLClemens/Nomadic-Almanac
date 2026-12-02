# Handoff: 2026-12-02

## Shipped
- Consolidation audit only. No app code changed. This file is the only change | docs/handoff-2026-12-02.
- 85 local branches proven merged into `origin/main` and deleted with `git branch -d` (local count 106 to 22).

## Verified
- Base: `origin/main` = `cb0d3d9` (PR 95 merged). The main checkout at `/Users/zim/Claude Code` still sits on local `main` = `05ab0d2`, 20 commits behind origin. It was not touched (fast-forward it before building there).
- Open PRs: none (`gh pr list --state open` returned `[]`).
- Parse check (`jsc -m`): `app.js` and `app-02-map.js` to `app-10-i18n.js` show no SyntaxError. The only output is the expected runtime `ReferenceError` for `document`, `window` or `_I18N`.
- Real Chrome over CDP, local server on 127.0.0.1, tree at `cb0d3d9`:
  - Smoke suite `interact.py`: 16 of 16 at 1440 px and 16 of 16 at 375 px (238 choropleth polygons, four basemaps load tiles, no uncaught JS errors).
  - Measured layout, page load plus 6 s: 375 px: `scrollWidth` 375, `innerWidth` 375, no console or uncaught errors. 1440 px: `scrollWidth` 1440, `innerWidth` 1440, no errors.
  - 375 px screenshot read: header, layer chips, welcome card, bottom nav render correctly, no clipping.
- Not verified: live site (`live_check.py`), iPhone safe-area insets, real devices.

## Nav-rebuild: where it is
- No separate nav-rebuild work exists. Checked: 16 worktrees, 106 local and 42 remote branches, stash list (empty), commit messages across all refs.
- The name `feat/nav-rebuild-qa` is a reused branch label. PRs 44 to 50 and 83 merged under it (map fixes, desktop nav sizing, bottom menu inset, .claude cleanup). All of that is already in `main`.
- `feat/nav-rebuild-qa` (local and origin, `087226b`) holds one unmerged commit: the old 2026-11-30 handoff. It is superseded by this file. Safe to delete after the owner agrees.

## Left alone, and why
- `feat/gates-v2.1`: its commits are in `main`, but `git branch -d` refuses because origin still has the branch. Delete the remote branch first, or use `-D` with owner approval.
- `feature/design-overhaul-v1` (1 commit, sw.js cache bump to `nomadic-v5`, dated 2026-06) and `ui-master-build-v2` (1 commit, 6 files, June UI rework): old and stale against 68 or more releases since. Unclear, owner decides.
- `wip/lcp-tbt-experiment`: parked on purpose (speed work stopped 2026-11-10).
- `main` (stale local) and `preview/main`: not touched.
- 15 branches checked out in worktrees (all merged, plus main): cannot be deleted until their worktrees are removed. The owner approves the worktree and remote-branch deletion lists (CLAUDE.md). 37 or more remote branches remain.

## What remains
- `VERIFICATION_PROGRESS.md` is dated 2026-06-05 and is stale. It lists layers 4 to 8 as NOT STARTED: cost, climate, health, tipping, language and connectivity.
- `git log` shows cost (PR 95), tipping (PR 94) and the visa layer and UI (PRs 92, 93) merged since. `docs/PLAN.md` S8 (climate wheel and best month) and S9 (language, connectivity, health) are still open. Whether the June data audit for layers 4 to 8 was done is unknown: the file was not updated.
- Update or retire `VERIFICATION_PROGRESS.md` before relying on it.
- Open items from earlier: `month` 0-indexed vs spec (owner decision), `_findSimilarCountries` reads `ISO_A2` (dossier "Similar" never renders), safety framing sign-off (D5).

## Next session prompt
> Model: Sonnet 5.5. Effort: medium.
> Open in: /Users/zim/Claude Code
> Read CLAUDE.md, docs/HANDOFF.md, and S8 in docs/PLAN.md. Fast-forward local main first. Then start S8 (climate wheel and best month) on a branch.
> Done when: S8 ships with smoke 16/16 at 1440 and 375, release bumped.
> Out of scope: untracked BetterVolunteer and Mekong folders.
