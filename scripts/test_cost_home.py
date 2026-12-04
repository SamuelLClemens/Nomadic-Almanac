"""Home comparison and budget fit maths (R5). Extracts the NA-PURE block of app-13-cost.js plus the tier maths
from app-07-sections.js and runs them in jsc. Hand-checked: budget day = hostel + 3 meals + transport.
Row A (10, 3, 2) gives 21; row B (30, 14, 8) gives 80."""
import json, os, subprocess, tempfile, unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JSC = "/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc"


def _read(name):
    with open(os.path.join(ROOT, name), encoding="utf-8") as fh:
        return fh.read()


def _block():
    tiers = _read("app-07-sections.js")
    tiers = tiers[tiers.index("const NA_COST_MULT"):tiers.index("function naCostTierPref")]
    home = _read("app-13-cost.js")
    home = home[home.index("// NA-PURE-START"):home.index("// NA-PURE-END")]
    return tiers + "\n" + home


@unittest.skipUnless(os.path.exists(JSC), "jsc not available")
class CostHome(unittest.TestCase):
    def js(self, exprs):
        body = _block() + "\n" + "\n".join("print(JSON.stringify(%s));" % e for e in exprs)
        with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False) as fh:
            fh.write(body)
        try:
            out = subprocess.run([JSC, fh.name], capture_output=True, text=True, timeout=60).stdout
        finally:
            os.unlink(fh.name)
        return [json.loads(line) for line in out.strip().splitlines()]

    A = "{hostel:10,meal:3,transport:2,coffee:2,beer:2}"   # budget 21
    B = "{hostel:30,meal:14,transport:8,coffee:4,beer:7}"  # budget 80

    def test_ratio_changes_with_home(self):
        r1, r2 = self.js(["naCostCompare(%s,%s,'budget')" % (self.A, self.B), "naCostCompare(%s,%s,'budget')" % (self.A, self.A)])
        self.assertEqual((r1["dest"], r1["home"]), (21, 80))
        self.assertAlmostEqual(r1["ratio"], 21 / 80)
        self.assertEqual(r1["pct"], -74)
        self.assertEqual(r2["pct"], 0)           # same home as destination: ratio 1

    def test_empty_states(self):
        out = self.js(["naCostCompare(null,%s,'mid')" % self.A, "naCostCompare(%s,null,'mid')" % self.A,
                       "naCostCompare(%s,{hostel:0,meal:0,transport:0,coffee:0,beer:0},'budget')" % self.A,
                       "naCostBudgetFit(null,50)"])
        self.assertEqual(out, [None, None, None, None])

    def test_budget_fit(self):
        short, bud, mid, lux = self.js(["naCostBudgetFit(%s,%d)" % (self.A, b) for b in (15, 21, 60, 400)])
        self.assertEqual(short["fit"], "short")
        self.assertEqual(short["shortBy"], 6)
        self.assertEqual(bud["fit"], "budget")
        self.assertEqual(mid["fit"], "mid")
        self.assertEqual(lux["fit"], "lux")

    def test_clamp(self):
        self.assertEqual(self.js(["naCostClampBudget(3)", "naCostClampBudget(1000)", "naCostClampBudget('abc')", "naCostClampBudget(62)"]),
                         [10, 400, 60, 60])


if __name__ == "__main__":
    unittest.main()
