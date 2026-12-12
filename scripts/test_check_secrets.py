"""Tests for scripts/check_secrets.py. Fake credentials are built from pieces at run time so this file
itself never contains a full key shape. Run: python3 -I scripts/test_check_secrets.py"""
import importlib.util
import os
import subprocess
import sys
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("check_secrets", os.path.join(HERE, "check_secrets.py"))
cs = importlib.util.module_from_spec(spec)
spec.loader.exec_module(cs)

FAKES = {
    "aws-access-key-id": "AK" + "IA" + "ABCDEFGHIJKLMNOP",
    "github-token": "gh" + "p_" + "a" * 36,
    "github-fine-grained-token": "github" + "_pat_" + "A" * 60,
    "anthropic-api-key": "sk" + "-ant-" + "x" * 30,
    "google-api-key": "AI" + "za" + "B" * 35,
    "slack-token": "xo" + "xb-" + "1234567890-abcdef",
    "private-key-block": "-----BEGIN " + "RSA PRIVATE KEY-----",
    "url-with-password": "https://user:" + "hunter22" + "@example.org/x",
}


class SecretScan(unittest.TestCase):
    def test_each_shape_is_found(self):
        for rule, text in FAKES.items():
            self.assertIn(rule, cs.scan_line("x = " + text), rule)

    def test_assigned_secret(self):
        line = "API_" + "KEY = '" + "abcdefghijklmnopqrstuvwx" + "'"
        self.assertIn("assigned-secret", cs.scan_line(line))

    def test_plain_prose_and_short_values_pass(self):
        for line in ("the password field is optional", "token = 'abc'", "sk-learn is a library",
                     "https://nomadicalmanac.com/path", "version 1.2.3", "AKIA is a prefix"):
            self.assertEqual(cs.scan_line(line), [], line)

    def test_allow_marker_and_placeholder(self):
        self.assertEqual(cs.scan_line(FAKES["github-token"] + "  # secret-scan: allow"), [])
        self.assertEqual(cs.scan_line("TOKEN = 'tok_TEST_not_a_real_key_0123456789'"), [])

    def test_repository_tree_is_clean(self):
        out = subprocess.run([sys.executable, "-I", os.path.join(HERE, "check_secrets.py")],
                             stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
        self.assertEqual(out.returncode, 0, out.stdout.decode())


if __name__ == "__main__":
    unittest.main()
