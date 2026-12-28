"""The five answer lines (NA-E3). Runs naBestRuns from app-16-facts.js in jsc, and checks that the safety line has no words
of its own: the owner signs that wording first (decision D5)."""
import json
import re
import subprocess
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
JSC = Path("/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc")
SOURCE = (ROOT / "app-16-facts.js").read_text(encoding="utf-8")


def runs(*rows):
    at = SOURCE.index("function naBestRuns")
    calls = "".join(f"print(JSON.stringify(naBestRuns({json.dumps(r)})));" for r in rows)
    with tempfile.NamedTemporaryFile("w", suffix=".js") as fh:
        fh.write(SOURCE[at:SOURCE.index("// NA-PURE-END", at)] + calls)
        fh.flush()
        out = subprocess.run([str(JSC), fh.name], capture_output=True, text=True, timeout=60).stdout
    return [json.loads(line) for line in out.splitlines()]


def year(*best):
    return ["best" if m in best else "fair" for m in range(12)]


class AnswerFirst(unittest.TestCase):
    @unittest.skipUnless(JSC.exists(), "jsc not available")
    def test_best_months(self):
        got = runs(year(), year(4), year(4, 5, 6), year(10, 11, 0, 1), year(0, 11), year(1, 2, 8, 9), ["poor"] * 12)
        self.assertEqual(got, [[], [[4, 4]], [[4, 6]], [[10, 1]], [[11, 0]], [[1, 2], [8, 9]], []])

    @unittest.skipUnless(JSC.exists(), "jsc not available")
    def test_area_follows_the_distance_unit(self):
        at = SOURCE.index("function naFactsArea")
        calls = "".join(f"print(naFactsArea({a}));" for a in ("377975, false", "377975, true", "0.44, true", "0, true"))
        with tempfile.NamedTemporaryFile("w", suffix=".js") as fh:
            fh.write(SOURCE[at:SOURCE.index("// NA-PURE-END", at)] + calls)
            fh.flush()
            out = subprocess.run([str(JSC), fh.name], capture_output=True, text=True, timeout=60).stdout.splitlines()
        self.assertEqual(out, ["377,975 km\u00b2", "145,937 mi\u00b2", "0.17 mi\u00b2", "null"])

    def test_safety_line_is_a_jump_only(self):
        self.assertEqual(re.findall(r"\bsafety: ([^}]*})", SOURCE), ["function () { return ['', false]; }"])


if __name__ == "__main__":
    unittest.main()
