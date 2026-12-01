"""Tip calculator maths (Gate 4): five hand-checked amounts plus parsing and rejection cases.
Extracts naTipRange and naTipCalc from app-04-markers.js and runs them in JavaScriptCore (jsc)."""
import json, os, subprocess, tempfile, unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JSC = "/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc"


def _block():
    with open(os.path.join(ROOT, "app-04-markers.js"), encoding="utf-8") as fh:
        src = fh.read()
    return src[src.index("function naTipRange"):src.index("function _buildTippingTooltip")]


@unittest.skipUnless(os.path.exists(JSC), "jsc not available")
class TipCalc(unittest.TestCase):
    def js(self, exprs):
        body = _block() + "\n" + "\n".join("print(JSON.stringify(%s));" % e for e in exprs)
        with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False) as fh:
            fh.write(body)
        try:
            out = subprocess.run([JSC, fh.name], capture_output=True, text=True, timeout=60).stdout
        finally:
            os.unlink(fh.name)
        return [json.loads(l) for l in out.strip().splitlines()]

    def test_five_hand_checked_amounts(self):
        got = self.js([
            "naTipCalc(100, 18, 20)",      # 18.00 / 19.00 / 20.00, total 119.00
            "naTipCalc(45.5, 10, 15)",     # 4.55 / 5.69 (5.6875) / 6.83 (6.825 rounds up), total 51.19
            "naTipCalc(1000, 10, 10)",     # 100 across the board, total 1100
            "naTipCalc(12.34, 12, 12)",    # 148.08 cents -> 1.48, total 13.82
            "naTipCalc(87.2, 15, 20)",     # 13.08 / 15.26 (17.5%) / 17.44, total 102.46
        ])
        want = [
            dict(min="18.00", typical="19.00", generous="20.00", total="119.00"),
            dict(min="4.55", typical="5.69", generous="6.83", total="51.19"),
            dict(min="100.00", typical="100.00", generous="100.00", total="1100.00"),
            dict(min="1.48", typical="1.48", generous="1.48", total="13.82"),
            dict(min="13.08", typical="15.26", generous="17.44", total="102.46"),
        ]
        self.assertEqual(got, want)

    def test_rejects_bad_input(self):
        got = self.js(["naTipCalc(0, 10, 15)", "naTipCalc(-5, 10, 15)", "naTipCalc(NaN, 10, 15)", "naTipCalc(50, 20, 10)"])
        self.assertEqual(got, [None, None, None, None])

    def test_range_parsing(self):
        got = self.js(["naTipRange('18-20%')", "naTipRange('10\\u201315%')", "naTipRange('12%')",
                       "naTipRange('$1-2/drink')", "naTipRange(null)"])
        self.assertEqual(got, [dict(lo=18, hi=20), dict(lo=10, hi=15), dict(lo=12, hi=12), None, None])


if __name__ == "__main__":
    unittest.main()
