# Handoff: 2026-11-30

## Shipped
- .claude cleanup (legacy Almanac tooling removed, settings.json emptied, launch.json expanded) | feat/nav-rebuild-qa | ebba90a
- Merge of main into the branch (conflicts resolved) | feat/nav-rebuild-qa | c5b1572
- PR 83 merged into main (80033bc) | https://github.com/SamuelLClemens/Nomadic-Almanac/pull/83

## Verified
- Branch was 0 behind / 4 ahead of main after the merge; origin matched local after push (rev-list 0 0).
- .claude/launch.json parses as JSON; app.js parses under `jsc -m` (runtime `document` error at line 4772 is expected without a DOM, same as main).
- app.js is identical to main after the merge (git diff main -- app.js: 0 lines).
- Not verified: no browser run of the page.

## Not done / known issues
- No nav-rebuild code was found uncommitted; the branch name does not match its content (map fixes plus .claude cleanup) | the expected nav work may live on another worktree.
- Main's small edits (2-22 lines each) to seven deleted .claude files were dropped by keeping the deletions.
- ~30 untracked project folders at the repo root (BetterVolunteer, Mekong variants, bv-* worktrees, reports/, tools/) remain untracked on purpose.
- gh pr list returned nothing for the branch although PR 83 is open | not investigated.

## Open decisions (need the owner)
1. Browser check of the map on main (not done before PR 83 merged) | recommended: do it
2. Where is the intended nav-rebuild work? | recommended: check `git worktree list` branches

## Next session prompt
> Model: Sonnet 5.5. Effort: medium.
> Open in: /Users/zim/Claude Code
> Read CLAUDE.md and docs/HANDOFF.md. Locate the nav-rebuild work if it exists on another worktree, and browser-check the map on main.
> Done when: the nav-rebuild location is known and the map is checked at 375px.
> Out of scope: untracked BetterVolunteer and Mekong folders.
