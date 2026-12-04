"""Seven tipping tiers (R6). Extracts the NA-PURE block of app-14-tipping.js and runs it in jsc.
Mapping checked by hand against the rule in the file header."""
import json, os, subprocess, tempfile, unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JSC = "/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc"


def _block():
    with open(os.path.join(ROOT, "app-14-tipping.js"), encoding="utf-8") as fh:
        src = fh.read()
    return src[src.index("// NA-PURE-START"):src.index("// NA-PURE-END")]


@unittest.skipUnless(os.path.exists(JSC), "jsc not available")
class TipTiers(unittest.TestCase):
    def js(self, exprs):
        body = _block() + "\n" + "\n".join("print(JSON.stringify(%s));" % e for e in exprs)
        with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False) as fh:
            fh.write(body)
        try:
            out = subprocess.run([JSC, fh.name], capture_output=True, text=True, timeout=60).stdout
        finally:
            os.unlink(fh.name)
        return [json.loads(line) for line in out.strip().splitlines()]

    def test_mapping(self):
        cases = [(0, False, 2), (0, True, 3), (1, False, 4), (1, True, 3), (2, False, 5), (2, True, 6), (3, False, 7), (3, True, 7)]
        got = self.js(["naTipTier(%d,%s)" % (lv, str(sc).lower()) for lv, sc, _ in cases])
        self.assertEqual(got, [t for _, _, t in cases])

    def test_invalid_levels(self):
        self.assertEqual(self.js(["naTipTier(null,false)", "naTipTier(4,false)", "naTipTier(-1,false)", "naTipTier('2',false)"]), [None] * 4)

    def test_seven_tiers_each_with_dont_lines(self):
        n, ids, dont_ok = self.js(["NA_TIP_TIERS.length", "NA_TIP_TIERS.map(t=>t.id)",
                                   "[1,2,3,4,5,6,7].every(i=>NA_TIP_DONTS[i] && NA_TIP_DONTS[i].length>=2)"])
        self.assertEqual(n, 7)
        self.assertEqual(ids, [1, 2, 3, 4, 5, 6, 7])
        self.assertTrue(dont_ok)

    def test_restricted_list_overrides(self):
        got = self.js(["(NA_TIP_RESTRICTED.push('ZZ'), naTipTier(3,false,'ZZ'))", "naTipTier(3,false,'US')"])
        self.assertEqual(got, [1, 7])


if __name__ == "__main__":
    unittest.main()
