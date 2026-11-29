---
name: slice
description: Start a focused session on the next slice of docs/PLAN.md — read only CLAUDE.md, docs/HANDOFF.md and the slice's files, confirm the done criterion, build on a branch, verify on the real screen, then /handoff. Use when the user says "/slice", "next slice", "what's next", or "continue the project".
---

# /slice — one slice, one session

## Steps
1. **Orient cheaply.** Read the project `CLAUDE.md`, `docs/HANDOFF.md`, and the slice entry in
   `docs/PLAN.md` (or the slice number the user gave). Do not read other files until the
   slice names them. `git fetch`; check branch and status.
2. **Confirm in one message:** goal, files to touch, done criterion, out of scope, and any
   open decisions from HANDOFF.md (AskUserQuestion if any are open). If the slice is too big
   for one session, propose a split instead of starting.
3. **Branch:** `git switch -c feat/<slice-name> origin/main` (or stack on the previous
   slice's branch if it is unmerged and touches the same lines).
4. **Build.** Keep each file under the ceiling; add data as JSON; use tokens only.
5. **Verify:** `python3 scripts/check.py` passes; the done criterion is shown on the real
   screen at 375px and desktop (headless CDP screenshot); report numbers, not impressions.
6. **Commit** named files, push, open the PR.
7. **Run `/handoff`** and stop. Do not start the next slice in this session.
