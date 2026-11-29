---
name: handoff
description: End a session cleanly — record what shipped, how it was verified, open decisions, and a ready-to-paste prompt for the next session in docs/HANDOFF.md. Use when the user says "/handoff", "wrap up", "done for today", "end session", when a slice ships, or when a session passes ~40 turns.
---

# /handoff — close the session, keep the next one cheap

Why: 97.8% of all tokens were re-reads of long conversations. Ending a session with a short
written handoff and starting fresh costs a fraction of continuing.

## Steps
1. `git fetch`, then collect facts — never from memory of the conversation alone:
   `git branch --show-current`, `git status --short`, `git log --oneline -10`, open PRs
   (`gh pr list` if authenticated, else the compare link).
2. Rewrite `docs/HANDOFF.md` (replace, do not append — history lives in git) with:

```markdown
# Handoff — <YYYY-MM-DD>

## Shipped
- <slice / change> — <branch> — <commit sha or PR link>

## Verified
- <what was checked, how (CDP screenshot 375px, check.py, manual), result with numbers>

## Not done / known issues
- <item> — <why> (only real ones)

## Open decisions (need the user)
1. <question> — recommended: <option>

## Next session prompt
> Read CLAUDE.md and docs/HANDOFF.md. Run /slice for slice <N>: <goal>.
> Done when: <observable criterion>. Out of scope: <list>.
```

3. If the slice roadmap in `docs/PLAN.md` changed, mark the slice done / update the list.
4. If a lesson is project-specific, add it to the project `CLAUDE.md` "gotchas" (one line).
   Only cross-project lessons go to memory.
5. Commit `docs/HANDOFF.md` (+ PLAN/CLAUDE edits) on the current feature branch, staging
   named files only. Push.
6. Reply with: the open decisions (if any) and the next-session prompt in a code block, and
   recommend starting a new session.
