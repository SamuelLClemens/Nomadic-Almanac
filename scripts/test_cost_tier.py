"""Budget-tier maths (Gate 3). Extracts NA_COST_MULT and naCostTier from app-07-sections.js and runs them in jsc.
Hand-checked against the original formulas (budget = hostel + 3 meals + transport, and so on)."""
import json, os, subprocess, tempfile, unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JSC = "/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc"


def _block():
    with open(os.path.join(ROOT, "app-07-sections.js"), encoding="utf-8") as fh:
        src = fh.read()
    return src[src.index("const NA_COST_MULT"):src.index("function naCostTierPref")]


@unittest.skipUnless(os.path.exists(JSC), "jsc not available")
class CostTier(unittest.TestCase):
    def js(self, exprs):
        body = _block() + "\n" + "\n".join("print(JSON.stringify(%s));" % e for e in exprs)
        with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False) as fh:
            fh.write(body)
        try:
            out = subprocess.run([JSC, fh.name], capture_output=True, text=True, timeout=60).stdout
        finally:
            os.unlink(fh.name)
        return [json.loads(l) for l in out.strip().splitlines()]

    def test_tiers_for_argentina_row(self):
        d = "{hostel:12, meal:4, transport:2, coffee:2, beer:2}"
        got = self.js(["naCostTier(%s,'budget')" % d, "naCostTier(%s,'mid')" % d, "naCostTier(%s,'lux')" % d])
        # budget 12+12+2=26. mid 31.2+24+3.2+2+2=62.4 -> 62. lux 72+48+6+4+6=136.
        self.assertEqual(got[0], dict(lodging=12, meals=12, transport=2, drinks=0, total=26))
        self.assertEqual(got[1], dict(lodging=31, meals=24, transport=3, drinks=4, total=62))
        self.assertEqual(got[2], dict(lodging=72, meals=48, transport=6, drinks=10, total=136))

    def test_tiers_for_australia_row(self):
        d = "{hostel:28, meal:14, transport:6, coffee:4, beer:8}"
        got = self.js(["naCostTier(%s,'budget').total" % d, "naCostTier(%s,'mid').total" % d, "naCostTier(%s,'lux').total" % d])
        # budget 28+42+6=76. mid 72.8+84+9.6+4+8=178.4 -> 178. lux 168+168+18+8+24=386.
        self.assertEqual(got, [76, 178, 386])

    def test_total_rises_with_tier_and_missing_fields_are_zero(self):
        got = self.js(["naCostTier({}, 'mid').total", "naCostTier({hostel:10}, 'nonsense').total"])
        self.assertEqual(got, [0, 10])   # unknown tier falls back to budget


if __name__ == "__main__":
    unittest.main()
