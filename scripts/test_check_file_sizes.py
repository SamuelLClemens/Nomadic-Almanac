#!/usr/bin/env python3
"""Tests for scripts/check_file_sizes.py: python3 -I scripts/test_check_file_sizes.py"""
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import check_file_sizes as cfs  # noqa: E402


class Check(unittest.TestCase):
    def test_small_files_pass(self):
        self.assertEqual(cfs.check({"a.js": 10, "b.css": 1500}, debt={}), [])

    def test_unlisted_large_file_fails(self):
        self.assertTrue(cfs.check({"a.js": 1501}, debt={}))

    def test_listed_file_may_stay_or_shrink(self):
        self.assertEqual(cfs.check({"a.js": 2000}, debt={"a.js": 2000}), [])
        self.assertEqual(cfs.check({"a.js": 1900}, debt={"a.js": 2000}), [])

    def test_listed_file_may_not_grow(self):
        self.assertTrue(cfs.check({"a.js": 2001}, debt={"a.js": 2000}))

    def test_listed_file_at_the_limit_must_leave_the_list(self):
        self.assertTrue(cfs.check({"a.js": 1500}, debt={"a.js": 2000}))

    def test_stale_entry_fails(self):
        self.assertTrue(cfs.check({}, debt={"gone.js": 2000}))

    def test_the_repository_passes(self):
        counts = {p: cfs.line_count(p) for p in cfs.tracked_files()}
        self.assertEqual(cfs.check(counts), [])


if __name__ == "__main__":
    unittest.main()
