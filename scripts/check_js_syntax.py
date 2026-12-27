#!/usr/bin/env python3
"""Parse check for every shipped .js file: python3 scripts/check_js_syntax.py [ROOT]

Why: the other guards read JavaScript as text, so a syntax error in app code passes all of them
(a missing bracket would ship and blank the page). This runs `node --check` on each file, which parses
without running it. Files are checked as classic scripts, the way index.html loads them.

Scope: the .js files under ROOT that Git tracks, plus new ones it does not ignore, so other projects in
the same folder are not read. Where Git cannot answer, every .js file under ROOT. .git, .claude and
node_modules are left out in both cases.
Exit 0 when all parse, 1 when one fails (each failure is printed), 2 when no node is found
(a guard that cannot run must not pass; GitHub's ubuntu runner has node installed).
"""
import os
import shutil
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from repo_files import git_files  # noqa: E402

SKIP_DIRS = {".git", ".claude", "node_modules"}


def js_files(root):
    listed = git_files(root)
    if listed is not None:
        paths = (os.path.join(root, *p.split("/")) for p in sorted(listed)
                 if p.endswith(".js") and not SKIP_DIRS.intersection(p.split("/")[:-1]))
        return [p for p in paths if os.path.isfile(p)]  # the index still lists a deleted file
    found = []
    for base, dirs, files in os.walk(root):
        dirs[:] = sorted(d for d in dirs if d not in SKIP_DIRS)
        found += [os.path.join(base, f) for f in sorted(files) if f.endswith(".js")]
    return found


def check_file(node, path):
    """None when the file parses, else the parser's message."""
    r = subprocess.run([node, "--check", path], capture_output=True, text=True, timeout=120)
    return None if r.returncode == 0 else (r.stderr or r.stdout).strip()


def main(argv):
    root = os.path.abspath(argv[1]) if len(argv) > 1 else os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    node = shutil.which("node")
    if not node:
        print("check_js_syntax: node was not found, so nothing was checked", file=sys.stderr)
        return 2
    files = js_files(root)
    if not files:
        print("check_js_syntax: no .js files under %s" % root, file=sys.stderr)
        return 1
    bad = 0
    for path in files:
        err = check_file(node, path)
        if err:
            bad += 1
            print("FAIL %s\n%s" % (os.path.relpath(path, root), err))
    print("check_js_syntax: %d files, %d failed" % (len(files), bad))
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
