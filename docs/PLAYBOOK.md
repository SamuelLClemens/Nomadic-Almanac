# Playbook: The Nomadic Almanac

Loaded at the start of every session through `@docs/PLAYBOOK.md` in `CLAUDE.md`.
It holds the repeatable procedures. Facts and hard rules stay in `CLAUDE.md`; the next
slice stays in `docs/PLAN.md`; the last session stays in `docs/HANDOFF.md`.
Keep this file under 80 lines. Change it in the same PR that changes the procedure.

## 1. Start of session
1. Model and effort question first (global rule 2). No reads before the answer.
2. Read the plan limits. Weekly use above 70 percent: say so in one line.
3. Read `docs/HANDOFF.md` and only the slice entry in `docs/PLAN.md` that the task names.
4. `git fetch`, `git branch --show-current`, `git status`. Work on a branch, never `main`.

## 2. Run it locally
```bash
python3 -m http.server 8080 --bind 127.0.0.1
```
Real Chrome over CDP, not the Browser pane (always `document.hidden`). Drivers live in
`~/Library/Caches/nomadic-audit/` and need the tool sandbox off plus `--no-sandbox`.

## 3. Before any push (local, in this order)
1. Parse-check every edited JS file: `jsc -m FILE` (a runtime `document` error is expected).
2. `python3 -I scripts/test_*.py` and `python3 -I scripts/check_update_delivery.py`
   (full run is over 2 minutes: run it in the background).
3. `python3 -I scripts/check_secrets.py --history`.
4. Grep the diff for the em dash character (U+2014). None allowed.
5. Smoke suite at both widths, expected 16 of 16 each:
   `python3 ~/Library/Caches/nomadic-audit/interact.py http://127.0.0.1:8080/ 1440 TAG`, then `375`.
6. Screenshot the changed screen at 375 px. A fix is done only when shown on the real screen.

## 4. Release
- Any shipped file change: `python3 scripts/bump_version.py` (raises `version.json`, the `sw.js`
  cache and `na-update.js` together).
- New root file or folder: add `!/name` to `.gitignore` and an entry in `scripts/test_tracked_paths.py`.
- New external host: update the CSP line in `index.html` and `docs/csp.md`.
- Stage named files only. Never `git add -A`.

## 5. Push, PR, merge
1. One push per finished slice (GitHub Actions budget, global rule 5b).
2. Open the PR. CI must be green and mergeable (`git fetch`, then `gh pr view`).
3. `gh pr merge N --squash --delete-branch`, plain message. Never bypass a check.
4. `git checkout main && git pull --ff-only && git fetch -p`; delete merged local branches.
5. Live check after deploy: `live_check.py nomadicalmanac.com RELEASE`. Wrap live runs with
   `--host-resolver-rules` so GoatCounter hosts are blocked and no visit is counted.

## 6. Traps seen before
- Pages deploys can stall; only a new commit redeploys.
- The Write tool turns typed backslash-u escapes into raw characters.
- Timing: never quote a single TBT reading. 4+ interleaved runs, medians, state the noise.
- Link values (`#nat`, `#layer`, `#zoom`, `#center`, `#pins`) and stored values are validated before use.
- Storage only through `NA_LS` / `NA_SS`.

## 7. Needs the owner
- Safety layer framing (D5), legal or consent items (Omer Hanegbi or Omri Siri), anything not
  decided: write it to the newest `reports/owner-desk-*.md` and keep working.

## 8. End of session
Run `/handoff`. Add any new lesson to section 6 here, not to a chat message.
