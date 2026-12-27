# Safeguard and watchdog

One health check that changes nothing: a local command.

## `/safeguard` (local)

Defined in `.claude/commands/safeguard.md`. It prints `PASS` or `FAIL` for each item, then one summary
line, and exits with an error if anything failed. It does not stop at the first failure. A full run took
27 seconds in a clean worktree on the owner's Mac at a load average of 18 to 27 (2026-12-27). Heavier
load was not measured.

- every `scripts/test_*.py`
- `scripts/check_file_sizes.py`
- `scripts/check_update_delivery.py` (without `--base`, so it does not check that a changed shipped
  file raised the release number; the pull request workflow does that)
- a `jsc -m` parse check of `app.js` and every `app-*.js` (macOS only)

Reading a result:

- A `FAIL` shows the last 15 lines of that item's output. Run the item alone for all of it.
- `test_check_js_syntax.py` skips its parse tests without node, and still reports `PASS`.
- The owner's root checkout also holds other projects. The parse check (`check_js_syntax.py`) and the
  canonical-page test (`test_search_files.py`) skip what Git ignores (`scripts/repo_files.py`).

Not part of `/safeguard`:

- The smoke suite. Serve the folder, then run it at both widths (see `CLAUDE.md`, Verify):

  ```bash
  python3 -m http.server 8080 --bind 127.0.0.1
  ```

  ```bash
  python3 scripts/smoke/interact.py http://127.0.0.1:8080/ 375 safeguard
  ```

- The secret scan: `python3 -I scripts/check_secrets.py --history`.

## No weekly workflow

PR 200 also added a weekly `.github/workflows/safeguard.yml`. It was removed on 2026-12-26: the owner
answered "Command only (Recommended)" (CEO form, 2026-12-26, relayed by the CEO chat). The scheduled
side is already covered: `guards.yml` runs the tests daily and `uptime-check.yml` compares the live
release every 6 hours and opens its own issue.
