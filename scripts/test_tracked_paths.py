#!/usr/bin/env python3
"""Guard for what this public repository may hold: python3 scripts/test_tracked_paths.py

The repository root is also the owner's workspace folder. Other projects, private notes and reports
sit next to the site files, and one broad "git add" there would publish them. Two layers stop that:
  1. .gitignore ignores everything at the root except the site's own files and folders;
  2. this test fails when a tracked path lies outside that same allowlist, so a file that was forced
     in (git add -f) or added before a rule existed is caught in CI.

It reads `git ls-files` and .gitignore only. It makes no network request.
"""
import fnmatch
import os
import subprocess
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# Root entries that belong to the site. Folders end with "/". Keep in step with .gitignore.
ALLOWED_DIRS = frozenset([".github", ".claude", "Nomadic-Almanac", "assets", "data", "docs", "lib", "scripts"])
ALLOWED_FILES = (
    ".gitignore", "CLAUDE.md", "CNAME", "_headers", "index.html", "manifest.json", "version.json", "serve.py",
    "sw.js", "robots.txt", "sitemap.xml", "app.js", "app-[0-9][0-9]-*.js", "na-*.js", "data.js", "data-*.js", "style.css",
    "style-*.css", "apple-touch-icon.png", "icon-192.png", "icon-512.png",
)
# Tracked before the allowlist existed (six skill templates, no personal data, read 2026-12-04).
# Nothing else under reports/ may be tracked: cross-project reports are private to the workspace.
LEGACY_PREFIXES = ("reports/usage-audit-2026-11-29/archive/skills-before/",)
# Only shared tooling under .claude/ is tracked; session data and worktrees never are.
CLAUDE_ALLOWED = frozenset([".claude/launch.json", ".claude/settings.json", ".claude/commands/safeguard.md"])


def tracked():
    out = subprocess.run(["git", "-C", ROOT, "ls-files", "-z"], check=True, stdout=subprocess.PIPE).stdout
    return [p for p in out.decode("utf-8").split("\0") if p]


def allowed(path):
    if path.startswith(LEGACY_PREFIXES):
        return True
    top, sep, _rest = path.partition("/")
    if sep:
        if top == ".claude":
            return path in CLAUDE_ALLOWED
        return top in ALLOWED_DIRS
    return any(fnmatch.fnmatchcase(path, pattern) for pattern in ALLOWED_FILES)


class TrackedPaths(unittest.TestCase):
    def test_every_tracked_path_is_a_site_path(self):
        outside = [p for p in tracked() if not allowed(p)]
        self.assertEqual(outside, [], "tracked paths outside the site allowlist (private or foreign files?)")

    def test_the_rule_itself_rejects_foreign_paths(self):
        for bad in ("BetterVolunteer/app.js", "BV-outreach/contacts.csv", "WORKING_WITH_CLAUDE.md",
                    "Nomadic Almanac.jpeg", "reports/usage-audit-2026-11-29/notes.md", "notes.txt",
                    ".claude/projects/x.json", ".claude/worktrees/a/index.html", "application.js"):
            self.assertFalse(allowed(bad), bad)
        for good in ("index.html", "app-07-sections.js", "na-update.js", "data/facts.json", "docs/PLAN.md",
                     "style-touch.css", ".github/workflows/guards.yml", ".claude/launch.json"):
            self.assertTrue(allowed(good), good)

    def test_gitignore_ignores_the_root_by_default(self):
        with open(os.path.join(ROOT, ".gitignore"), encoding="utf-8") as fh:
            lines = [line.strip() for line in fh]
        self.assertIn("/*", lines, ".gitignore must ignore every root entry by default")
        for name in sorted(ALLOWED_DIRS):
            self.assertIn("!/%s/" % name, lines, "allowlisted folder missing from .gitignore")
        for pattern in ALLOWED_FILES:
            self.assertIn("!/%s" % pattern, lines, "allowlisted file missing from .gitignore")
        self.assertLess(lines.index("/*"), lines.index("!/index.html"), "the allowlist must follow '/*'")


if __name__ == "__main__":
    unittest.main()
