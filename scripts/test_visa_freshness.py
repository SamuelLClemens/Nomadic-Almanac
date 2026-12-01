"""Visa freshness rule (Gate 2): unverified rows are ESTIMATED, rows older than six months are STALE.
Extracts naVisaFreshness from app-06-tooltip.js and runs it in JavaScriptCore (jsc) with fixed dates."""
import os, re, subprocess, sys, tempfile, unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JSC = "/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc"


def _block():
    with open(os.path.join(ROOT, "app-06-tooltip.js"), encoding="utf-8") as fh:
            src = fh.read()
    a = src.index("const VISA_STALE_DAYS")
    b = src.index("function _naVisaFreshnessHtml")
    return src[a:b]


@unittest.skipUnless(os.path.exists(JSC), "jsc not available")
class VisaFreshness(unittest.TestCase):
    def run_js(self, cases):
        now = "Date.parse('2026-12-01T00:00:00Z')"
        body = _block() + "\n" + "\n".join(
            "print(%s + '|' + naVisaFreshness(%s, %s).state);" % (c, c, now) for c in cases)
        with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False) as fh:
            fh.write(body)
        try:
            out = subprocess.run([JSC, fh.name], capture_output=True, text=True, timeout=60).stdout
        finally:
            os.unlink(fh.name)
        return [l.split("|")[-1] for l in out.strip().splitlines()]

    def test_states(self):
        got = self.run_js(["null", "''", "'junk'", "'2026-11-30'", "'2026-06-03'", "'2026-05-30'", "'2020-01-01'", "'2026-13-45'"])
        # 2026-06-03 is 181 days before 2026-12-01 (fresh); 2026-05-30 is 185 days (stale).
        self.assertEqual(got[:5], ["estimated", "estimated", "estimated", "verified", "verified"])
        self.assertEqual(got[5:], ["stale", "stale", "estimated"])   # impossible date counts as unverified

    def test_table_is_estimated_until_verified(self):
        with open(os.path.join(ROOT, "app-06-tooltip.js"), encoding="utf-8") as fh:
            src = fh.read()
        self.assertRegex(src, r"const VISA_VERIFIED = null;")
        self.assertIn("_naVisaFreshnessHtml(entry)", src)


if __name__ == "__main__":
    unittest.main()
