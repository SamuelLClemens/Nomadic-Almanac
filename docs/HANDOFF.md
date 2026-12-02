# Session board: Nomadic Almanac (master, 2026-12-02)

One master session holds this board. One sub-session, "Nomadic Almanac: outstanding work", works the outstanding list below in order. Base: `origin/main` `feed88c` (release 73, PR 96). Sources: `docs/PLAN.md`, the 2026-12-02 portfolio inventory (16 sessions). Out of scope: the game and Max-Capacity projects, and every untracked folder in the repo root.

## Sessions (16 found)
Status key: finished = work merged or superseded; archived = owner archived it, no merged PR; active = running now.

| Session id | Title | Status | Evidence |
|---|---|---|---|
| local_fc9f1fd2-3132-4abb-b4e0-b9e4190c51fd | Locate nav work, check map | finished | PR 96 merged |
| local_cb80b0a8-b1e9-4091-88a5-68cecf37bacf | Full remaining plan and start | finished | PR 95 merged |
| local_4998d590-ffbc-4b2e-8e85-7ae21a85d911 | Map completion | archived | archived by owner, no PR |
| local_9877142b-2b7e-448b-a15f-28ea3613c0b7 | Build next steps | archived | archived by owner, no PR |
| local_862d917f-a910-454a-bef0-e04c0b91d7af | English options and expert site review | archived | archived by owner, no PR |
| local_4c9dba06-47f3-462d-9070-2840c3c07612 | Map night mode launch and emoji | archived | archived by owner, no PR |
| local_c42585d9-8a46-4cd5-ba02-bb6047364f15 | Redesign | archived | archived by owner, no PR; June UI work, see stale branches |
| local_dee0067d-538f-430d-a1fa-11cc9c95dbeb | Build documentation (fork) | finished | docs superseded by `CLAUDE.md` and `docs/PLAN.md` |
| local_2cd0d541-ff26-4766-b317-81611e492ea8 | Build documentation | finished | same |
| local_676a02d4-9eb0-45a8-b38e-7f1ff924e889 | Multi-layer mapping system architecture | finished | layers shipped (cost, elevation, english, health, nomad, safety, tipping, weather) |
| local_e79ad736-d78e-46e9-a7ec-1063b0c3db7a | Development | archived | archived by owner, no PR |
| local_066e9813-c623-46cc-b7fe-6fdc8b27924a | Admin-2 county/municipality choropleth | finished | `data/admin2` and `data-admin2.js` in `main` |
| local_20b49fe3-08ce-40ba-9389-6c9ecec82925 | Development | archived | archived by owner, no PR |
| local_63d7f977-0ec4-4e82-873c-a4b2c6d4beba | Map development | archived | archived by owner, no PR |
| local_9c91555c-af93-46c1-ba87-a6d029aa7fb1 | Travel map | archived | archived by owner, no PR |
| local_11b73b69-7dbf-4b59-94b8-3f6788b9fb3a | Travel map | archived | archived by owner, no PR |

The 10 "archived" sessions (formerly "unresolved") are old map work, now archived in the app (checked: the first of them, `local_4998d590`, reads `isArchived: true`; the other nine were matched by the earlier "unresolved" label, not re-read one by one). Their commits are most likely already in `main` (85 merged branches were deleted on 2026-12-02), but no per-session proof exists. The owner may archive them; nothing is lost because the code is in git.
The two statuses marked "finished" without a PR rest on the evidence column, not on a transcript read.
Active now: this master session; the sub-session once started.

## Outstanding, in priority order
1. S3 Release 67 phone follow-up. Owner action first: Settings, tap the last line, "Try the full-height screen", report what the bottom menu did. Then decide release 68.
2. S8 Gate 7: DONE, PR 98 (release 74, CI green). Climate wheel, best and worst month, `#month=` round-trips (0-indexed, deliberate deviation from the spec). Merge pending (owner).
3. S9 Gates 8 and 9: DONE, PR 99 (release 75, stacked on PR 98 because both bump the `sw.js` cache). Always-on language, connectivity and health panels. Open data gaps listed in the PR body (phrasebook missing for 46 territories and EE, GE, AZ, AM, SI; 67 countries without vaccine rows; altitude list 43 countries; connectivity missing for 24). PR 98 and PR 99 are merged.
4. S10 Gate 6 safety with ethics mandate: BUILT, PR 102 (release 76), NOT MERGED. Waiting on owner sign-off of the framing text (D5), which is posted as a comment on the PR. Two dated advisories (US, UK); Australia not collected (source unreachable).
5. S11 Gate 5 history layer (20 countries first, three sources per claim or ESTIMATED).
6. S12 Gate 10 terrain (keyless tile or DEM source with licence named).
7. S13 Gates 11 and 12 verification (planner, compare).
8. S14 Gate 13 sweep (nine QA passes).
9. Remaining pieces of S5 visa, S6 tipping, S7 cost (data work, free sources, ESTIMATED).

Small items, any time:
- `month` is 0-indexed in the URL hash, the spec says 1 to 12. Owner decision; changing it breaks old links.
- `_findSimilarCountries` reads `ISO_A2` but data uses `ISO3166-1-Alpha-2`, so the dossier "Similar" row never renders.
- Safety framing sign-off (D5).
- Retire or update `VERIFICATION_PROGRESS.md` (dated 2026-06-05, stale).
- `scripts/test_visitors_changed.py` fails on main (see `docs/PLAN.md`, standing items).

## Cleanup list (owner approves before any deletion; nothing deleted by this session)
- Branches: `feat/nav-rebuild-qa` (one superseded handoff commit), `feature/design-overhaul-v1`, `ui-master-build-v2` (both June, stale), merged `feat/gates-v2.1` (remote branch must go first, or `-D`).
- 15 branches checked out in worktrees (all merged) and about 37 remote branches.
- Leftover worktree `.claude/worktrees/docs-zimpost-plan-14eb17`: belongs to this repo, Zimpost work is done.
- `wip/lcp-tbt-experiment` stays parked on purpose.

## Unverified
Live site (`live_check.py`), iPhone safe-area insets, real devices.

---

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
