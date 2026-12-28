#!/usr/bin/env python3
"""NA-VISA1: visa rows come from docs/visa-destinations.json, unknown is never a fact, old rows are marked.
python3 -I scripts/test_visa_destinations.py   Standard library and JavaScriptCore. No network."""
import copy, datetime, json, os, shutil, subprocess, sys, tempfile, unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
import build_visa as bv  # noqa: E402

JSC = "/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc"
RUNNER = shutil.which("node") or (JSC if os.path.exists(JSC) else None)   # CI has node, not jsc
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
        absent = {"CN": "US CZ SG IN ZA IL", "US": "CN IN BR ZA", "AU": "CN IN BR ZA IL", "TW": "IN BR ZA",
                  "IN": "CN", "GB": "IE"}
        for dest, codes in absent.items():
            answered = " ".join(v for s in data[dest]["sources"] for v in s["answers"].values()).split()
            self.assertEqual(sorted(set(codes.split()) & set(answered)), [], dest)

    def test_singapore_treats_everyone_not_on_its_list_as_free_and_estimated(self):
        # Owner decision 2026-12-25.
        sg = bv.derive(bv.load())["SG"]
        self.assertEqual(sg["rows"]["req"], "IN")
        self.assertEqual(set(sg["rows"]["free"].split()), bv.PASSPORTS - {"IN", "SG"})
        self.assertEqual((sg["ver"], sg["old"], sg["read"]), ("", {}, "2026-12-25"))
        self.assertTrue(sg["url"].startswith("https://www.ica.gov.sg/"))

    def test_an_earlier_answer_is_kept_unless_a_source_contradicts_it(self):
        src = source("a.test", "eta")
        entry = {"sources": [src], "hand": {"free:30:0": "GB", "eta:180:5": "US BR", "req:0:0": "IN"}}
        got = bv.derive({"destinations": {"CN": entry}}, TODAY)["CN"]
        self.assertEqual(got["rows"], {"eta": "US"})
        self.assertEqual(got["old"], {"eta:180:5": "BR", "free:30:0": "GB", "req:0:0": "IN"})
        self.assertEqual(got["len"], {"180": "US"})
        src["closed"] = "eta"
        got = bv.derive({"destinations": {"CN": entry}}, TODAY)["CN"]
        self.assertEqual(got["old"], {"free:30:0": "GB", "req:0:0": "IN"})

    def test_a_length_is_dropped_when_the_source_contradicts_it(self):
        entry = {"sources": [source("a.test", "req"), source("b.test", "eta:90", codes="GB")],
                 "hand": {"free:30:0": "US", "eta:365:0": "GB"}}
        got = bv.derive({"destinations": {"CN": entry}}, TODAY)["CN"]
        self.assertEqual((got["len"], got["old"]), ({}, {}))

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
                            and (code in s["answers"].get(answer, "").split() or s.get("rest") == answer
                                 and code not in " ".join(s["answers"].values()).split())]
                    self.assertTrue(said, (dest, code, url))

    def test_data_js_matches_and_has_no_hand_rows(self):
        self.assertEqual(bv.main([]), 0)


HARNESS = r"""
var selectedNationality = 'IL', selectedNationality2 = null, activeLayers = new Set(), map = null;
function _esc(s) { return String(s); }
var out = {};
out.solo = [!!VISA_DATA.CN.FR.solo, !!VISA_DATA.GB.CN.solo, visaCoverage('FR').total];
out.column = [!!(VISA_DATA.JP && VISA_DATA.JP.CN), visaCoverage('GB').total > 150];
const codes = t => Object.values(t).join(' ').split(' ').filter(x => x);
out.rows = Object.keys(VISA_SOURCED).every(d => Object.keys(VISA_DATA[d]).sort().join() ===
  codes(VISA_SOURCED[d].rows).concat(codes(VISA_SOURCED[d].old)).sort().join());
out.self = getVisaRating('CN', 'CN');
out.bloc = getVisaRating('FR', 'DE');
out.noRow = getVisaRating('CN', 'SG');
out.sg = ['US', 'CN', 'IL', 'ZA', 'IN'].map(p => getVisaRating('SG', p));
const w = (d, p) => { const x = _resolveVisaEntry(d, p); return x && [x.t, x.d, !!x.old, !!x.od]; };
out.kept = [w('CN', 'US'), w('US', 'CA'), w('US', 'CN'), w('US', 'BR'), w('AE', 'US'), w('CA', 'GR'), w('IN', 'US'), w('LK', 'BR')];
// Item 1: across every destination and passport, an unknown visa never lowers a combined rating.
const everyPassport = Object.keys(PASSPORT_NATIONALITIES);
out.raised = []; out.unknownPairs = 0; out.noLink = [];
const known = (lk, iso) => lk === 'safety' ? 1 : getVisaRating(iso, selectedNationality);
Object.keys(VISA_DATA).concat(['GL', 'QQ']).forEach(d => everyPassport.forEach(p => {
  selectedNationality = p; selectedNationality2 = null;
  if (naVisaIsSelf(d, p) || _resolveVisaEntry(d, p)) return;
  out.unknownPairs++;
  if (!/^https:\/\/[^ "']+$/.test(naVisaLink(d, p)[1])) out.noLink.push(d + ':' + p);
  ['visa', 'strength'].forEach(lk => {
    const got = naWithVisaFloor([lk, 'safety'], [null, 1], d);
    if (Math.max.apply(null, got) < (lk === 'visa' ? 2 : 3)) out.raised.push(d + ':' + p);
    if (naWithVisaFloor([lk], [null], d).length) out.raised.push('alone ' + d + ':' + p);
  });
}));
// Every pair, every combination of these layers: with a known visa the score is the plain one (no floor).
var activeLayers = new Set(), NA_EST_CHIP = '', activeMonth = 5;
var getRating = a => a[0], naWeatherYear = () => [1];
const SCORE_LAYERS = ['visa', 'strength', 'safety', 'cost'];
const SCORE_COMBOS = [];
for (let m = 1; m < 16; m++) SCORE_COMBOS.push(SCORE_LAYERS.filter((l, i) => m & (1 << i)));
const shown = d => { const c = buildCompositeScore(CD[d] || {}, d).match(/flex-shrink:0">(\d+)</); return c ? +c[1] : null; };
// The plain score is the same code with the floor switched off, which is how it read before NA-VISA1.
const floored = naWithVisaFloor, plain = (layers, ratings) => ratings.filter(v => v !== null);
const both = d => [shown(d), getCountryRating(d)].join();
out.moved = []; out.compared = 0;
Object.keys(VISA_DATA).forEach(d => everyPassport.forEach(p => {
  selectedNationality = p; selectedNationality2 = null;
  if (!naVisaIsSelf(d, p) && !_resolveVisaEntry(d, p)) return;
  SCORE_COMBOS.forEach(layers => {
    activeLayers = new Set(layers); out.compared++;
    const now = both(d); naWithVisaFloor = plain; const before = both(d); naWithVisaFloor = floored;
    if (now !== before) out.moved.push(d + ':' + p + ':' + layers.join('+'));
  });
}));
out.movedCount = out.moved.length; out.moved = out.moved.slice(0, 5);
const hk = (d, p) => { const x = _resolveVisaEntry(d, p); return x && [x.t, x.d, x.stay || '']; };
out.hk = hk('HK', 'CN'); out.inUS = hk('IN', 'US');
out.links = ['JP', 'DE', 'GL'].map(d => naVisaLink(d, 'IL')[1]);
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


@unittest.skipUnless(RUNNER, "node or jsc not available")
class CityDots(unittest.TestCase):
    @unittest.skipUnless(os.path.exists(JSC), "jsc not available")
    def test_a_city_visa_follows_the_passport_never_the_city_table(self):
        src = open(os.path.join(ROOT, "app-03-style.js"), encoding="utf-8").read()
        at = src.index("function naCityRating")
        code = ("var R={TH:2};function countryLayerRating(c,k){return c in R?R[c]:null}function getRating(a){return a?a[0]:null}"
                + src[at:src.index("\n}", at) + 2]
                + "var d={visa:[0],cost:[1]};print(JSON.stringify([naCityRating({country:'TH',data:d},'visa'),"
                  "naCityRating({country:'XX',data:d},'visa'),naCityRating({country:'XX',data:d},'strength'),"
                  "naCityRating({country:'TH',data:d},'cost')]))")
        with tempfile.NamedTemporaryFile("w", suffix=".js") as fh:
            fh.write(code)
            fh.flush()
            out = subprocess.run([JSC, fh.name], capture_output=True, text=True, timeout=60).stdout.strip()
        self.assertEqual(out, "[2,null,null,1]")


class App(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        tip, pp = read("app-06-tooltip.js"), read("app-15-passport2.js")
        code = "\n".join(["if (typeof print === 'undefined') { var print = console.log; }", read("data.js"), cut(tip, "// [name, url, read] of the page", "// Returns 0"),
                          cut(tip, "const _SCHENGEN", "// Combines visa access"),
                          cut(tip, "const VISA_STALE_DAYS", "function _naVisaFreshnessHtml"),
                          cut(read("app-03-style.js"), "function countryLayerRating(", "// CD_A1 lookup"),
                          cut(tip, "function getStrengthRating", "// Builds the visa detail section"),
                          cut(read("app-05-layers.js"), "function buildCompositeScore", "// Toggles the temperature unit"),
                          cut(tip, "function naVisaIsSelf", "function buildVisaSection"),
                          cut(pp, "// NA-PURE-START", "function naPassport2Valid"), HARNESS])
        with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False, encoding="utf-8") as fh:
            fh.write(code)
        try:
            run = subprocess.run([RUNNER, fh.name], capture_output=True, text=True, timeout=60)
        finally:
            os.unlink(fh.name)
        assert run.stdout.strip(), run.stderr + run.stdout
        cls.got = json.loads(run.stdout.strip().splitlines()[-1])

    def test_unknown_is_never_visa_required(self):
        self.assertEqual((self.got["noRow"], self.got["noDest"], self.got["self"], self.got["bloc"]), (None,) * 4)

    def test_singapore_visa_free_unless_listed(self):
        self.assertEqual(self.got["sg"], [0, 0, 0, 0, 2])

    def test_earlier_answers_and_lengths(self):
        self.assertEqual(self.got["kept"], [
            ["req", 0, True, False], ["free", 180, True, False], ["req", 0, True, False], None,
            ["free", 30, False, True], ["eta", 180, False, True], ["evisa", 0, False, False], ["eta", 30, False, True]])

    def test_an_unknown_visa_never_raises_a_combined_rating(self):
        self.assertGreater(self.got["unknownPairs"], 20)
        self.assertEqual(self.got["raised"], [])

    def test_a_known_visa_scores_as_without_the_floor(self):
        self.assertGreater(self.got["compared"], 50000)
        self.assertEqual((self.got["movedCount"], self.got["moved"]), (0, []))

    def test_mainland_china_passports_need_a_permit_for_hong_kong(self):
        self.assertEqual(self.got["hk"][:2], ["req", 0])

    def test_india_shows_the_stay_lengths_its_page_states(self):
        self.assertEqual(self.got["inUS"][:2], ["evisa", 0])
        for text in ("30 days", "1 year", "5 years"):
            self.assertIn(text, self.got["inUS"][2])

    def test_every_not_known_has_an_official_link(self):
        self.assertEqual(self.got["noLink"], [])
        self.assertIn("mofa.go.jp", self.got["links"][0])
        self.assertEqual(self.got["links"][1], "https://www.gov.uk/foreign-travel-advice/germany/entry-requirements")

    def test_the_composite_score_and_every_map_level_use_the_floor(self):
        self.assertIn("naWithVisaFloor(keys, ratings, iso2)", read("app-05-layers.js"))
        self.assertEqual(read("app-03-style.js").count("naWithVisaFloor(layers, layers.map"), 3)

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
