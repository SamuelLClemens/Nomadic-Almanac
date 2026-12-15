#!/usr/bin/env python3
"""Guard for HTML sinks: python3 -I scripts/test_html_sinks.py

Every place the app writes HTML from a string (innerHTML, outerHTML, insertAdjacentHTML, document.write) is a
possible script-injection point. A sink that is an empty string or a plain literal is safe by shape. Any other
sink must be listed in scripts/html_sinks_reviewed.json after a person read its builder and confirmed that
each visitor-controlled value (pin name, journal note, link value, search text, imported file, third-party
answer) goes through _esc() or is checked against a known list. The file keys each sink by its file and the
whitespace-normalised text of its line, so a new or edited sink fails here until it is reviewed again.
Also runs _esc() on a tag string and checks the tag comes back as text. Standard library only.
"""
import json
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from app_source import app_files  # noqa: E402

SINK = re.compile(r"\.innerHTML\s*=(?!=)|\.outerHTML\s*=(?!=)|insertAdjacentHTML\s*\(|document\.write(ln)?\s*\(")
SAFE_RHS = re.compile(r"""=\s*(''|""|``)\s*;?\s*$""")
REVIEWED = os.path.join(ROOT, "scripts", "html_sinks_reviewed.json")


def norm(line):
    return re.sub(r"\s+", " ", line.strip())


def find_sinks(root=ROOT, files=None):
    """Return a list of (relative file, line number, normalised line) for sinks that are not empty-string resets."""
    found = []
    for path in (files if files is not None else app_files(root)):
        rel = os.path.relpath(path, root)
        with open(path, encoding="utf-8") as fh:
            for n, line in enumerate(fh, 1):
                code = line.split("//", 1)[0] if line.lstrip().startswith("//") else line
                if line.lstrip().startswith("//") or not SINK.search(code):
                    continue
                if SAFE_RHS.search(code):
                    continue
                found.append((rel, n, norm(line)))
    return found


def check(found, reviewed):
    """Problems: sinks not reviewed, and reviewed entries that no longer exist."""
    keys = {(f, t) for f, _n, t in found}
    have = {(e["file"], e["line"]) for e in reviewed}
    problems = []
    for f, n, t in found:
        if (f, t) not in have:
            problems.append("unreviewed HTML sink %s:%d: %s" % (f, n, t[:100]))
    for e in reviewed:
        if (e["file"], e["line"]) not in keys:
            problems.append("stale review entry (sink gone or edited): %s: %s" % (e["file"], e["line"][:100]))
    for e in reviewed:
        if not e.get("reason"):
            problems.append("review entry without a reason: %s" % e["file"])
    return problems


def escape_test():
    """Run _esc from app.js on a tag string with jsc if present (skipped with a note when no engine)."""
    src = open(os.path.join(ROOT, "app.js"), encoding="utf-8").read()
    m = re.search(r"function _esc\(s\) \{.*?\n\}\n", src, re.S)
    if not m:
        return ["_esc not found in app.js"]
    js = m.group(0) + "\nprint(_esc('<img src=x onerror=alert(1)>\"&\\''));\n"
    for engine in ("/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc", "node"):
        try:
            if engine == "node":
                out = subprocess.run([engine, "-e", js.replace("print(", "console.log(")], capture_output=True, text=True, timeout=30)
            else:
                tmp = os.path.join(ROOT, ".esc_test_tmp.js")
                with open(tmp, "w", encoding="utf-8") as fh:
                    fh.write(js)
                try:
                    out = subprocess.run([engine, tmp], capture_output=True, text=True, timeout=30)
                finally:
                    os.remove(tmp)
        except (FileNotFoundError, subprocess.TimeoutExpired):
            continue
        want = "&lt;img src=x onerror=alert(1)&gt;&quot;&amp;&#39;"
        if out.stdout.strip() != want:
            return ["_esc output %r, wanted %r" % (out.stdout.strip(), want)]
        return []
    print("note: no JavaScript engine found, _esc run skipped")
    return []


def main():
    with open(REVIEWED, encoding="utf-8") as fh:
        reviewed = json.load(fh)["sinks"]
    found = find_sinks()
    problems = check(found, reviewed) + escape_test()
    if not check(found + [("x.js", 1, "el.innerHTML = a + b;")], reviewed):
        problems.append("self-test: a new sink was not reported")
    for p in problems:
        print("FAIL", p)
    if problems:
        return 1
    print("html sinks: ok (%d reviewed, none new)" % len(found))
    return 0


if __name__ == "__main__":
    sys.exit(main())
