---
description: Run every guard, the size and update-delivery checks and a parse check; print pass or fail for each
---

Run the script below from any folder inside the repository, exactly as written, with the Bash tool.

- Give it a 600000 ms timeout. A full run took 27 seconds in a clean worktree on the owner's Mac at a
  load average of 18 to 27 (2026-12-27). Heavier load was not measured.
- Report the summary line and every `FAIL` item with its output. Do not report a pass that the output does not show.
- This command only reads and reports. Do not fix, commit or bump anything unless the user asks.
- It does not run the smoke suite or a live check (see `docs/safeguard.md`).

```bash
cd "$(git rev-parse --show-toplevel)" || exit 2

JSC=/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc
passed=0
failed=0

report() {  # report STATUS ITEM OUTPUT
  if [ "$1" -eq 0 ]; then
    passed=$((passed + 1))
    echo "PASS  $2"
  else
    failed=$((failed + 1))
    echo "FAIL  $2"
    printf '%s\n' "$3" | tail -n 15 | sed 's/^/      /'
  fi
}

for f in scripts/test_*.py scripts/check_file_sizes.py scripts/check_update_delivery.py; do
  out=$(python3 -I "$f" 2>&1)
  report $? "$f" "$out"
done

# jsc also runs the file, so a valid app file ends in "can't find variable: document" with the same
# exit code as a broken one. Only a SyntaxError in the output is a parse failure.
for f in app.js app-*.js; do
  if [ ! -x "$JSC" ]; then
    report 1 "parse $f" "jsc was not found at $JSC, so the file was not checked"
    continue
  fi
  out=$("$JSC" -m "$f" 2>&1)
  rc=$?
  status=0
  case "$out" in *SyntaxError*) status=1 ;; esac
  # 0 = ran to the end, 3 = uncaught exception. Anything else means jsc itself did not finish.
  [ "$rc" -eq 0 ] || [ "$rc" -eq 3 ] || status=1
  [ -f "$f" ] || status=1
  report "$status" "parse $f" "$out (exit $rc)"
done

echo "SAFEGUARD: $passed passed, $failed failed"
[ "$failed" -eq 0 ]
```
