#!/usr/bin/env python3
"""NA-VISA1: visa rows come from docs/visa-destinations.json, unknown is never a fact, old rows are marked.
python3 -I scripts/test_visa_destinations.py   Standard library and JavaScriptCore. No network."""
import copy, datetime, json, os, subprocess, sys, tempfile, unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
import build_visa as bv  # noqa: E402

JSC = "/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc"
TODAY = datetime.date(2026, 12, 24)


def read(name):
    with open(os.path.join(ROOT, name), encoding="utf-8") as fh:
        return fh.read()


def source(origin, answer, date="2026-12-24", codes="US"):
    return {"name": origin, "origin": origin, "url": "https://%s/" % origin, "read": date, "quote": "q",
            "answers": {answer: codes}}


def one(*sources):
    return bv.derive({"destinations": {"CN": {"sources": list(sources)}}}, TODAY)["CN"]


class Builder(unittest.TestCase):
    def test_verified_needs_three_different_origins_that_agree(self):
        a, b, c = source("a.test", "free:30"), source("b.test", "free:30"), source("c.test", "free:30")
        self.assertEqual(one(a, b)["ver"], "")
        self.assertEqual(one(a, b, copy.deepcopy(b))["ver"], "")
        self.assertEqual(one(a, b, c)["ver"], "US")

    def test_disagreement_shows_the_stricter_answer_and_says_so(self):
        got = one(source("a.test", "free:30"), source("b.test", "req"), source("c.test", "free:30"))
        self.assertEqual((got["rows"], got["differ"], got["ver"]), ({"req": "US"}, "US", ""))
        got = one(source("a.test", "free:90"), source("b.test", "free:30"))
        self.assertEqual((got["rows"], got["differ"]), ({"free:30": "US"}, "US"))

    def test_a_date_in_the_future_or_missing_stops_the_build(self):
        for date in ("2026-12-25", None, "soon"):
            with self.assertRaises(ValueError):
                one(source("a.test", "free", date))

    def test_the_row_date_is_the_official_reading(self):
        got = one(source("a.test", "free", "2026-10-01"), source("b.test", "free", "2026-12-24"))
        self.assertEqual(got["read"], "2026-10-01")

    def test_hand_rows_outside_the_covered_destinations_are_complete(self):
        # A removal pattern once ate the passport columns named like covered destinations (AU, CN, GB...).
        text = read("data.js")
        start = text.index("const VISA_DATA = {")
        literal = text[start:text.index("\n};", start)]
        us_rows = literal.count("US:{t:")
        for code in ("GB:{t:", "AU:{t:", "CA:{t:", "CN:{t:", "IN:{t:"):
            self.assertGreater(literal.count(code), us_rows * 0.9, code)

    def test_absence_from_a_list_is_not_an_answer(self):
        # These pages name no rule for a passport they do not list, so no answer may come from that absence.
        data = json.loads(read("docs/visa-destinations.json"))["destinations"]
        absent = {"CN": "US CZ IN ZA IL", "US": "CN IN BR ZA", "AU": "CN IN BR ZA IL", "TW": "IN BR ZA",
                  "IN": "CN", "GB": "IE", "SG": "US GB CA AU DE FR JP IL"}
        for dest, codes in absent.items():
            answered = " ".join(v for s in data[dest]["sources"] for v in s["answers"].values()).split()
            self.assertEqual(sorted(set(codes.split()) & set(answered)), [], dest)

    def test_an_old_reading_still_builds(self):
        self.assertEqual(one(source("a.test", "free", "2020-01-01"))["read"], "2020-01-01")

    def test_the_block_never_reaches_into_the_next_table(self):
        text = "const VISA_SOURCED = {\n};\n\nconst NEXT = {\n  a: 1,\n};\n"
        self.assertEqual(bv.BLOCK.findall(text), ["const VISA_SOURCED = {\n};"])

    def test_bad_codes_stop_the_build(self):
        for answer, codes in (("maybe", "US"), ("free", "XX"), ("free", "CN"), ("free", "US US")):
            with self.assertRaises(ValueError):
                one(source("a.test", answer, codes=codes))


class Tables(unittest.TestCase):
    def test_at_least_twelve_destinations_and_every_one_has_a_read_source(self):
        facts = bv.derive(bv.load())
        self.assertGreaterEqual(len(facts), 12)
        for dest, f in facts.items():
            self.assertTrue(f["url"].startswith("https://") and f["read"] and f["rows"], dest)

    def test_every_row_links_to_a_page_that_states_it(self):
        doc = bv.load()
        for dest, f in bv.derive(doc).items():
            for answer, codes in f["rows"].items():
                for code in codes.split():
                    url = next((a[1] for a in f["alt"] if code in a[3].split()), f["url"])
                    said = [s for s in doc["destinations"][dest]["sources"] if s["url"] == url
                            and code in s["answers"].get(answer, "").split()]
                    self.assertTrue(said, (dest, code, url))

    def test_data_js_matches_and_has_no_hand_rows(self):
        self.assertEqual(bv.main([]), 0)


HARNESS = r"""
var selectedNationality = 'IL', selectedNationality2 = null, activeLayers = new Set(), map = null;
function _esc(s) { return String(s); }
var out = {};
out.solo = [!!VISA_DATA.CN.FR.solo, !!VISA_DATA.GB.CN.solo, visaCoverage('FR').total];
out.column = [!!(VISA_DATA.JP && VISA_DATA.JP.CN), visaCoverage('GB').total > 150];
out.rows = Object.keys(VISA_SOURCED).every(d => Object.keys(VISA_DATA[d]).sort().join() ===
  Object.values(VISA_SOURCED[d].rows).join(' ').split(' ').sort().join());
out.self = getVisaRating('CN', 'CN');
out.bloc = getVisaRating('FR', 'DE');
out.noRow = getVisaRating('CN', 'SG');
out.noDest = getVisaRating('QQ', 'IL');
out.coveredFR = _resolveVisaEntry('CN', 'FR').t;
out.noInherit = _resolveVisaEntry('CN', 'CZ');
out.named = getVisaRating('GB', 'CN');
selectedNationality = 'CN'; selectedNationality2 = 'IE'; out.knownBeatsUnknown = naEffectivePassport('GB');
selectedNationality = 'IE'; selectedNationality2 = 'CN'; out.unknownLosesToKnown = naEffectivePassport('GB');
selectedNationality = 'CN'; selectedNationality2 = 'GB'; out.ownBeatsKnown = naEffectivePassport('GB');
var e = _resolveVisaEntry('CN', 'DE');
out.sourced = [e.r, !!e.ver];
var at = d => Date.parse(d + 'T12:00:00Z');
out.fresh = naVisaRowState(e, at('2026-12-25')).state;
out.old = naVisaRowState(e, at('2027-06-27')).state;
out.future = naVisaRowState(e, at('2026-12-01')).state;
out.oldText = naVisaRowState(e, at('2027-06-27')).note;
out.oldLabel = naVisaRowState(e, at('2027-06-27')).label;
print(JSON.stringify(out));
"""


def cut(text, a, b):
    i = text.index(a)
    return text[i:text.index(b, i)]


@unittest.skipUnless(os.path.exists(JSC), "jsc not available")
class App(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        tip, pp = read("app-06-tooltip.js"), read("app-15-passport2.js")
        code = "\n".join([read("data.js"), cut(tip, "// [name, url, read] of the page", "// Returns 0"),
                          cut(tip, "const _SCHENGEN", "// Combines visa access"),
                          cut(tip, "const VISA_STALE_DAYS", "function _naVisaFreshnessHtml"),
                          cut(tip, "function naVisaIsSelf", "function buildVisaSection"),
                          cut(pp, "// NA-PURE-START", "function naPassport2Valid"), HARNESS])
        with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False, encoding="utf-8") as fh:
            fh.write(code)
        try:
            run = subprocess.run([JSC, fh.name], capture_output=True, text=True, timeout=60)
        finally:
            os.unlink(fh.name)
        assert run.stdout.strip(), run.stderr + run.stdout
        cls.got = json.loads(run.stdout.strip().splitlines()[-1])

    def test_unknown_is_never_visa_required(self):
        self.assertEqual((self.got["noRow"], self.got["noDest"], self.got["self"], self.got["bloc"]), (None,) * 4)

    def test_covered_destinations_do_not_inherit_another_passport(self):
        self.assertEqual((self.got["coveredFR"], self.got["noInherit"], self.got["named"]), ("free", None, 2))

    def test_two_passports(self):
        self.assertEqual((self.got["knownBeatsUnknown"], self.got["unknownLosesToKnown"], self.got["ownBeatsKnown"]),
                         ("CN", "CN", "GB"))

    def test_no_later_table_overwrites_a_covered_row(self):
        self.assertTrue(self.got["rows"])

    def test_hand_columns_survive_and_passports_without_one_are_not_counted(self):
        self.assertEqual(self.got["solo"], [True, False, 0])
        self.assertEqual(self.got["column"], [True, True])

    def test_read_date_states(self):
        self.assertEqual(self.got["sourced"], ["2026-12-24", False])
        self.assertEqual((self.got["fresh"], self.got["old"], self.got["future"]), ("estimated", "stale", "estimated"))
        self.assertIn("more than six months ago", self.got["oldText"])
        self.assertEqual(self.got["oldLabel"], "STALE, ESTIMATED")


if __name__ == "__main__":
    unittest.main()
