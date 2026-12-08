#!/usr/bin/env python3
"""Tests for scripts/check_js_syntax.py and for the trigger wiring of the guards:
python3 scripts/test_check_js_syntax.py

The parse check must pass on a good file and fail on a deliberately broken one. Without node on this
machine the parse tests are skipped locally (the Mac has none) but are an error when CI is set.
The workflow tests read local files only: guards.yml must run on pull requests, pushes to main and a
daily schedule, and refresh-visitors.yml must start both guards for the pull request it opens.
"""
import os
import re
import shutil
import subprocess
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SCRIPT = os.path.join(HERE, "check_js_syntax.py")
NODE = shutil.which("node")
WF = os.path.join(ROOT, ".github", "workflows")


def run(root):
    return subprocess.run([sys.executable, "-I", SCRIPT, root], capture_output=True, text=True)


def text(name):
    with open(os.path.join(WF, name), "rb") as fh:
        return fh.read().decode("utf-8")


class Parse(unittest.TestCase):
    def setUp(self):
        if not NODE:
            if os.environ.get("CI"):
                self.fail("node is required in CI")
            self.skipTest("no node on this machine")

    def project(self, files):
        d = tempfile.TemporaryDirectory()
        self.addCleanup(d.cleanup)
        for name, body in files.items():
            with open(os.path.join(d.name, name), "w", encoding="utf-8") as fh:
                fh.write(body)
        return d.name

    def test_good_files_pass(self):
        r = run(self.project({"a.js": "var x = 1;\nfunction f(){ return x; }\n", "b.js": "const y = [1,2];\n"}))
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)

    def test_a_syntax_error_fails_and_is_named(self):
        r = run(self.project({"good.js": "var x = 1;\n", "broken.js": "function f( {\n  return 1;\n"}))
        self.assertEqual(r.returncode, 1, r.stdout + r.stderr)
        self.assertIn("FAIL broken.js", r.stdout)
        self.assertNotIn("FAIL good.js", r.stdout)

    def test_the_real_repository_parses(self):
        r = run(ROOT)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)


class Wiring(unittest.TestCase):
    def test_guards_triggers(self):
        head = text("guards.yml").split("permissions:")[0]
        self.assertRegex(head, r"(?m)^  pull_request:\n    branches: \[main\]")
        self.assertRegex(head, r"(?m)^  push:\n    branches: \[main\]")
        self.assertRegex(head, r"(?m)^  schedule:\n    - cron: '[^']+'")
        self.assertRegex(head, r"(?m)^  workflow_dispatch:")

    def test_guards_runs_the_parse_check(self):
        self.assertIn("scripts/check_js_syntax.py", text("guards.yml"))

    def test_refresh_dispatches_both_guards_on_the_new_branch(self):
        t = text("refresh-visitors.yml")
        for wf in ("guards.yml", "update-delivery.yml"):
            self.assertRegex(t, r'gh workflow run %s --repo "\$GITHUB_REPOSITORY" --ref "\$branch"' % re.escape(wf))
        self.assertRegex(t.split("  propose:")[1].split("  report:")[0], r"actions: write")
        self.assertNotRegex(t.split("  propose:")[0], r"actions: write")


if __name__ == "__main__":
    unittest.main()
