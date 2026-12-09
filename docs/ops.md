# Operations: uptime, rollback, backup

Owner-facing runbook for the Nomadic Almanac. Plain steps, in order. Legal or consent questions go to
Omer Hanegbi or Omri Siri.

## 1. Uptime check

- Workflow: `.github/workflows/uptime-check.yml` ("Uptime check" in the Actions tab).
- Schedule: every 6 hours. It can also be started by hand ("Run workflow").
- What it does: fetches only `https://nomadicalmanac.com/version.json` and compares the number with
  `version.json` on `main`. It retries for about 10 minutes, so a deploy in progress is not an alarm.
  It loads no page, so GoatCounter counts no visit. It needs no secret.
- On failure: the run turns red and one issue labelled `uptime-check` is opened (never a second while
  one is open). GitHub emails the owner.
- Known limits: GitHub pauses scheduled workflows after 60 days without repository activity (run it once
  by hand to switch it back on). It proves the release file is served; it does not prove the map works.

### When it fails

1. Open the run and read the two numbers (live and expected).
2. Live is lower than expected: the Pages deploy stalled. Only a new commit redeploys (re-running the
   same commit fails). Make a small docs-only commit through a pull request, or see section 2.
3. Live is unreadable: check https://www.githubstatus.com and open the site once by hand.
4. Close the issue when the next run is green.

## 2. Rollback of a bad release

Release means the numbered release in `version.json` (raised by `scripts/bump_version.py`).
Never commit to `main` directly; the rollback is a normal pull request.

1. Find the bad merge: `git fetch && git log --oneline -10 origin/main`. Each release is one squash commit.
2. `git checkout -b rollback-release-N origin/main`
3. `git revert --no-edit <merge-commit-sha>` (a squash commit has one parent, so no `-m` flag).
4. If the revert lowered the release number, raise it again: the update check on visitors' devices only
   moves forward. Run `python3 scripts/bump_version.py` so `version.json`, the `sw.js` cache and
   `na-update.js` carry a new, higher number. Never reuse an old number.
5. Run the guards: `python3 -I scripts/check_update_delivery.py` (the full test run is longer; CI runs it).
6. Push, open the pull request, wait for green CI, merge (squash, delete branch).
7. Wait for the Pages deploy (a few minutes), then run "Uptime check" by hand: it must be green.
8. Check on a real phone that the visible version line shows the new number and the Home Screen copy updates.

Paper test (2026-12-09): the steps above were walked against `git revert` semantics. A revert of one
squash commit produces one new commit that undoes it, keeps history, and needs no force push. Step 4 is
the only addition beyond a plain revert, and it is required by the update rules in `docs/update-delivery.md`.
Not yet rehearsed on a real bad release.

## 3. Backup

The repository is the whole product: code, data tables, `data/*.json`, self-hosted fonts and libraries.
There is no database and no server state. What exists outside the repository:

- Visitor counts: held by GoatCounter. `data/visitors.json` is generated from it by the
  `refresh-visitors` workflow and is also in the repository history.
- The GoatCounter key: in the owner's Keychain. Never write it into the repository, a file or a chat.
- The domain and its DNS: held at the domain registrar and the DNS provider (owner account).

Backup steps (do once a month, and before any hosting change):

1. A full mirror of the repository on the owner's machine:
   `git clone --mirror <repository URL> nomadic-almanac-backup.git`
   Later runs: `cd nomadic-almanac-backup.git && git remote update`.
2. Copy that folder to a second place (external disk or a private cloud folder). Two copies, two places.
3. Export the GoatCounter data from its settings page ("Export") and store the file beside the mirror.
   It holds country-level counts only; keep it private anyway.
4. Write down the DNS records currently in use (type, name, value) in the same folder.
5. Restore test, once: `git clone nomadic-almanac-backup.git restore-test`, serve it with
   `python3 -m http.server 8000 --bind 127.0.0.1` and open it. It must load as the live site does.

Restoring after a lost repository: create a new repository, push the mirror
(`git push --mirror <new URL>`), enable Pages on `main`, point the DNS records back, and check that the
GoatCounter key is still in the Keychain (it is never stored in the repository).
