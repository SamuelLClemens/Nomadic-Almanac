"""Two-passport pick rule (R7). Extracts the NA-PURE block of app-15-passport2.js and runs it in jsc."""
import json, os, subprocess, tempfile, unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JSC = "/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc"


def _block():
    with open(os.path.join(ROOT, "app-15-passport2.js"), encoding="utf-8") as fh:
        src = fh.read()
    return src[src.index("// NA-PURE-START"):src.index("// NA-PURE-END")]


@unittest.skipUnless(os.path.exists(JSC), "jsc not available")
class PassportPick(unittest.TestCase):
    def run_js(self, exprs):
        body = _block() + "\n" + "\n".join("print(JSON.stringify(%s));" % e for e in exprs)
        with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False) as fh:
            fh.write(body)
        try:
            out = subprocess.run([JSC, fh.name], capture_output=True, text=True, timeout=60).stdout
        finally:
            os.unlink(fh.name)
        return [json.loads(line) for line in out.strip().splitlines()]

    def test_single_passport_always_first(self):
        self.assertEqual(self.run_js(["naPickPassport(3,0,false)", "naPickPassport(null,0,false)"]), [1, 1])

    def test_better_tier_wins_tie_keeps_first(self):
        got = self.run_js(["naPickPassport(2,0,true)", "naPickPassport(0,2,true)", "naPickPassport(1,1,true)", "naPickPassport(3,1,true)"])
        self.assertEqual(got, [2, 1, 1, 2])

    def test_own_country_counts_as_best(self):
        got = self.run_js(["naPickPassport(null,0,true)", "naPickPassport(2,null,true)", "naPickPassport(null,null,true)"])
        self.assertEqual(got, [1, 2, 1])


if __name__ == "__main__":
    unittest.main()
