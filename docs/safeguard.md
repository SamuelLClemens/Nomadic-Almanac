# Safeguard and watchdog

Two health checks that change nothing: a local command and a weekly GitHub workflow.

## `/safeguard` (local)

Defined in `.claude/commands/safeguard.md`. It prints `PASS` or `FAIL` for each item, then one summary
line, and exits with an error if anything failed. It does not stop at the first failure. A full run took
37 seconds on the owner's Mac (2026-12-26).

- every `scripts/test_*.py`
- `scripts/check_file_sizes.py`
- `scripts/check_update_delivery.py` (without `--base`, so it does not check that a changed shipped
  file raised the release number; the pull request workflow does that)
- a `jsc -m` parse check of `app.js` and every `app-*.js` (macOS only)

Reading a result:

- A `FAIL` shows the last 15 lines of that item's output. Run the item alone for all of it.
- `test_check_js_syntax.py` skips its parse tests without node, and still reports `PASS`.
- In the owner's root checkout, `test_check_js_syntax.py` and `test_search_files.py` can fail because
  of untracked workspace folders, not because of the site (playbook, 2026-12-19). A clean worktree
  does not have them.

Not part of `/safeguard`:

- The smoke suite. Serve the folder, then run it at both widths (see `CLAUDE.md`, Verify):

  ```bash
  python3 -m http.server 8080 --bind 127.0.0.1
  ```

  ```bash
  python3 scripts/smoke/interact.py http://127.0.0.1:8080/ 375 safeguard
  ```

- The secret scan: `python3 -I scripts/check_secrets.py --history`.

## Safeguard workflow (weekly)

`.github/workflows/safeguard.yml`, Mondays 08:47 UTC, or by hand from the Actions tab.

- `guards` job: every `scripts/test_*.py`, `check_file_sizes.py`, `check_update_delivery.py` and
  `check_js_syntax.py` (node, in place of `jsc`).
- `live` job: fetches only `https://nomadicalmanac.com/version.json` and compares the number with
  `version.json` in the checkout, with retries for about 10 minutes. No page is loaded, so no visit is
  counted and no analytics host is contacted.
- `report` job: when either job fails or runs out of time, opens one issue labelled `safeguard-check`.
  While one is open it does not open another. Close it after the fix.

It uses no secrets. Only `report` can write, and only to issues. A pull request runs it only when the
workflow file itself changes, and never opens an issue.

Overlap: `guards.yml` already runs the tests daily and `uptime-check.yml` already compares the live
release every 6 hours with its own issue. This workflow adds the update-delivery check on a schedule
and one combined weekly answer.
