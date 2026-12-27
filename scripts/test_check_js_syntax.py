#!/usr/bin/env python3
"""Tests for scripts/check_js_syntax.py and for the trigger wiring of the guards:
python3 scripts/test_check_js_syntax.py

The parse check must pass on a good file and fail on a deliberately broken one. Without node on this
machine the parse tests are skipped locally (the Mac has none) but are an error when CI is set.
The workflow tests read local files only: guards.yml must run on pull requests, pushes to main and a
daily schedule, and refresh-visitors.yml must start both guards for the pull request it opens.
The listing tests (which files are read) need Git but no node.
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

sys.path.insert(0, HERE)
from check_js_syntax import js_files  # noqa: E402
from repo_files import git_env  # noqa: E402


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


class Listing(unittest.TestCase):
    def tree(self, files, init=True):
        d = tempfile.TemporaryDirectory()
        self.addCleanup(d.cleanup)
        for name, body in files.items():
            path = os.path.join(d.name, name)
            os.makedirs(os.path.dirname(path), exist_ok=True)
            with open(path, "w", encoding="utf-8") as fh:
                fh.write(body)
        if init:
            self.git(d.name, "init", "-q")
        return d.name

    def git(self, root, *args):
        subprocess.run(["git", "-C", root] + list(args), check=True, capture_output=True, env=git_env())

    def listed(self, root):
        return [os.path.relpath(p, root) for p in js_files(root)]

    def test_ignored_files_are_left_out_but_new_and_tracked_ones_are_not(self):
        root = self.tree({".gitignore": "/*\n!/app.js\n!/new.js\n", "app.js": "", "new.js": "",
                          "forced.js": "", "Other/x.js": ""})
        self.git(root, "add", "-f", "app.js", "forced.js")
        self.assertEqual(self.listed(root), ["app.js", "forced.js", "new.js"])

    def test_a_deleted_file_that_git_still_tracks_is_skipped(self):
        root = self.tree({"a.js": "", "gone.js": ""})
        self.git(root, "add", "a.js", "gone.js")
        os.remove(os.path.join(root, "gone.js"))
        self.assertEqual(self.listed(root), ["a.js"])

    def test_without_a_git_answer_the_whole_folder_is_read(self):
        self.assertEqual(self.listed(self.tree({"Other/x.js": ""}, init=False)), ["Other/x.js"])
        broken = self.tree({".git": "not a git directory\n", "Other/x.js": ""}, init=False)
        self.assertEqual(self.listed(broken), ["Other/x.js"])

    def test_every_script_the_site_loads_is_read(self):
        with open(os.path.join(ROOT, "index.html"), encoding="utf-8") as fh:
            found = re.findall(r'<script\b[^>]*?\ssrc="([^"]+)"', fh.read())
        local = [s.split("?")[0] for s in found if "//" not in s]
        self.assertTrue(local, "index.html loads no local script")
        read = self.listed(ROOT)
        for s in local + ["sw.js"]:
            self.assertIn(os.path.normpath(s.lstrip("/")), read,
                          "the site loads %s but the parse check does not read it: see .gitignore" % s)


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
