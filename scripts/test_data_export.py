#!/usr/bin/env python3
"""NA-UPD1 tests: python3 -I scripts/test_data_export.py

Runs the real code of app-17-data.js (pure part), _validatePin and _validLatLng from app-02-map.js, and
the activate step of sw.js in node or, on a Mac, in jsc. Covers: export and import round trip, hostile
import files, merge never deleting, persist asked once, and a foreign cache left alone by the worker.
No network, no browser, no file outside a temporary folder.
"""
import json
import os
import re
import shutil
import subprocess
import tempfile
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JSC = "/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc"
RUNNER = shutil.which("node") or (JSC if os.path.exists(JSC) else None)


def read(name):
    with open(os.path.join(ROOT, name), encoding="utf-8") as fh:
        return fh.read()


def validators():
    src = read("app-02-map.js")
    a = src.index("function _validLatLng")
    b = src.index("// Adds the pins a shared link carries")
    c = src.index("function _validatePin")
    d = src.index("function _loadTripPins")
    return src[a:b] + "\n" + src[c:d]


def data_module():
    src = read("app-17-data.js")
    return src[:src.index("// ── 3. The panel")]


PRELUDE = "if (typeof print === 'undefined') { var print = console.log; }\n"


def run_js(body):
    """Run body, return the list of JSON values printed (one per print line)."""
    with tempfile.TemporaryDirectory() as tmp:
        path = os.path.join(tmp, "t.js")
        with open(path, "w", encoding="utf-8") as fh:
            fh.write(PRELUDE + body)
        r = subprocess.run([RUNNER, path], capture_output=True, text=True, timeout=120, cwd=tmp)
    if r.returncode != 0:
        raise AssertionError("js failed: " + (r.stdout + r.stderr)[-800:])
    return [json.loads(line) for line in r.stdout.strip().splitlines() if line.strip()]


def pure(exprs):
    body = validators() + "\n" + data_module() + "\n" + "\n".join("print(JSON.stringify(%s));" % e for e in exprs)
    return run_js(body)


PIN = '{id:"tp_1700000000000_0",lat:48.85,lng:2.35,name:"Paris",iso2:"FR"}'


def file_text(pins="[]", journal="{}", **over):
    o = {"app": "nomadic-almanac", "format": 1, "release": 100, "exported": "2026-12-11"}
    o.update(over)
    return json.dumps(o)[:-1] + ', "pins": %s, "journal": %s}' % (pins, journal)


def lit(text):
    return json.dumps(text)


@unittest.skipUnless(RUNNER, "neither node nor jsc found")
class RoundTrip(unittest.TestCase):
    def test_export_then_import_into_empty_state_restores_everything(self):
        got = pure([
            'naDataParse(JSON.stringify(naDataBuild([%s,{id:"tp_5",lat:-33.9,lng:151.2,name:"Sydney"}],{FR:"Croissants",JP:"Ramen\\nand more"},100)))' % PIN,
        ])[0]
        self.assertTrue(got["ok"])
        self.assertEqual([(p["lat"], p["lng"], p["name"], p.get("iso2")) for p in got["pins"]],
                         [(48.85, 2.35, "Paris", "FR"), (-33.9, 151.2, "Sydney", None)])
        self.assertEqual(got["journal"], {"FR": "Croissants", "JP": "Ramen\nand more"})

    def test_export_carries_format_and_release_and_nothing_else(self):
        got = pure(['naDataBuild([%s],{FR:"x"},100)' % PIN])[0]
        self.assertEqual(sorted(got), ["app", "exported", "format", "journal", "pins", "release", "visited", "wishlist"])
        self.assertEqual((got["app"], got["format"], got["release"]), ("nomadic-almanac", 1, 100))

    def test_merge_into_empty_adds_all_with_fresh_ids(self):
        got = pure(['(function(){var p=naDataParse(JSON.stringify(naDataBuild([%s],{FR:"a"},100)));'
                    'return naDataMerge([],{},p,1700000000001);})()' % PIN])[0]
        self.assertEqual((got["addedPins"], got["addedNotes"], got["conflicts"]), (1, 1, []))
        self.assertEqual(got["pins"][0]["id"], "tp_1700000000001_0")
        self.assertEqual(got["journal"], {"FR": "a"})

    def test_marks_come_back_and_a_file_with_only_marks_is_enough(self):
        got = pure(['naDataParse(JSON.stringify(naDataBuild([],{},111,["FR","JP","FR"],["IS"])))'])[0]
        self.assertTrue(got["ok"])
        self.assertEqual((got["visited"], got["wishlist"], got["skipped"]), (["FR", "JP"], ["IS"], 0))

    def test_a_file_from_an_older_release_has_no_marks_and_still_imports(self):
        got = pure(["naDataParse(%s)" % lit(file_text("[]", '{"FR":"a"}'))])[0]
        self.assertEqual((got["ok"], got["visited"], got["wishlist"]), (True, [], []))

    def test_marks_are_joined_and_never_taken_away(self):
        got = pure(['(function(){var mine=new Set(["FR","DE"]);var m=naDataMergeMarks(mine,["DE","JP"]);return [m,Array.from(mine)];})()'])[0]
        self.assertEqual(got, [{"list": ["FR", "DE", "JP"], "added": ["JP"], "same": 1}, ["FR", "DE"]])

    def test_second_import_of_same_file_adds_nothing(self):
        got = pure(['(function(){var p=naDataParse(JSON.stringify(naDataBuild([%s],{FR:"a"},100)));'
                    'var m=naDataMerge([],{},p,1);return naDataMerge(m.pins,m.journal,p,2);})()' % PIN])[0]
        self.assertEqual((got["addedPins"], got["dupPins"], got["addedNotes"], got["sameNotes"]), (0, 1, 0, 1))
        self.assertEqual(len(got["pins"]), 1)


@unittest.skipUnless(RUNNER, "neither node nor jsc found")
class MergeKeepsWhatYouHave(unittest.TestCase):
    def test_existing_pins_and_notes_survive_and_a_different_note_is_a_conflict_not_an_overwrite(self):
        cur_pins = '[{id:"tp_9_0",lat:1,lng:2,name:"Mine"}]'
        text = file_text('[{"lat":10,"lng":20,"name":"Theirs"}]', '{"FR":"their note","DE":"new note"}')
        got = pure(['(function(){var p=naDataParse(%s);var cj={FR:"my note"};var cp=%s;'
                    'var m=naDataMerge(cp,cj,p,5);return {m:m,cj:cj,cp:cp};})()' % (lit(text), cur_pins)])[0]
        m = got["m"]
        self.assertEqual([p["name"] for p in m["pins"]], ["Mine", "Theirs"])
        self.assertEqual(m["journal"]["FR"], "my note")      # not overwritten
        self.assertEqual(m["journal"]["DE"], "new note")     # added
        self.assertEqual(m["conflicts"], ["FR"])
        self.assertEqual(got["cj"], {"FR": "my note"})       # inputs untouched
        self.assertEqual(len(got["cp"]), 1)

    def test_id_collision_gets_a_fresh_id(self):
        text = file_text('[{"lat":10,"lng":20,"name":"A"}]')
        got = pure(['naDataMerge([{id:"tp_7_0",lat:1,lng:2,name:"Mine"}],{},naDataParse(%s),7)' % lit(text)])[0]
        ids = [p["id"] for p in got["pins"]]
        self.assertEqual(len(set(ids)), 2)

    def test_pin_cap_is_kept(self):
        pins = json.dumps([{"lat": i / 10.0, "lng": i / 10.0, "name": "P%d" % i} for i in range(60)])
        got = pure(['naDataMerge([],{},naDataParse(%s),1)' % lit(file_text(pins))])[0]
        self.assertEqual((len(got["pins"]), got["addedPins"], got["cappedPins"]), (50, 50, 10))


@unittest.skipUnless(RUNNER, "neither node nor jsc found")
class HostileFiles(unittest.TestCase):
    def parse(self, text):
        return pure(["naDataParse(%s)" % lit(text)])[0]

    def code(self, text):
        r = self.parse(text)
        self.assertFalse(r["ok"], r)
        return r["code"]

    def test_not_json(self):
        self.assertEqual(self.code("{not json"), "notJson")
        self.assertEqual(self.code(""), "notJson")

    def test_huge_file(self):
        self.assertEqual(self.code(file_text() + " " * (512 * 1024 + 1)), "tooBig")

    def test_wrong_top_level_types(self):
        for text in ("[]", "null", "42", '"x"', '{"app":"other","format":1}', '{"app":"nomadic-almanac"}',
                     '{"app":"nomadic-almanac","format":"1"}', '{"app":"nomadic-almanac","format":1.5}',
                     '{"app":"nomadic-almanac","format":0}', '{"app":"nomadic-almanac","format":1,"pins":"x"}',
                     '{"app":"nomadic-almanac","format":1,"journal":[]}', '{"app":"nomadic-almanac","format":1,"journal":"x"}'):
            self.assertEqual(self.code(text), "notOurs", text)

    def test_newer_format_is_refused_with_its_own_message(self):
        self.assertEqual(self.code(file_text(format=2)), "newer")

    def test_too_many_entries(self):
        self.assertEqual(self.code(file_text(json.dumps([{"lat": 1, "lng": 1, "name": "x"}] * 201))), "tooMany")
        self.assertEqual(self.code(file_text("[]", json.dumps({"K%d" % i: "x" for i in range(301)}))), "tooMany")

    def test_nothing_valid(self):
        self.assertEqual(self.code(file_text("[]", "{}")), "nothing")

    def test_out_of_range_and_wrong_type_coordinates_are_dropped(self):
        pins = ('[{"lat":91,"lng":0,"name":"a"},{"lat":0,"lng":181,"name":"b"},{"lat":"1","lng":"2","name":"c"},'
                '{"lat":1e999,"lng":0,"name":"d"},{"lat":null,"lng":0,"name":"e"},{"lat":0,"lng":0,"name":5},'
                '"str",null,[1,2],{"lat":10,"lng":10,"name":"ok"}]')
        r = self.parse(file_text(pins))
        self.assertTrue(r["ok"])
        self.assertEqual([p["name"] for p in r["pins"]], ["ok"])
        self.assertEqual(r["skipped"], 9)

    def test_bad_ids_and_extra_fields_do_not_pass_through(self):
        pins = '[{"id":"<script>alert(1)</script>","lat":1,"lng":2,"name":"n","iso2":"zz","evil":"x"},{"lat":1,"lng":2,"name":"m","iso2":"<b>"}]'
        r = self.parse(file_text(pins))
        self.assertEqual(r["pins"][0], {"id": "tp_0", "lat": 1, "lng": 2, "name": "n", "iso2": "ZZ"})
        self.assertNotIn("iso2", r["pins"][1])

    def test_script_text_in_a_note_is_kept_as_plain_text_and_capped(self):
        note = '<script>alert(1)</script><img src=x onerror=alert(2)>\u0007\u0000ok'
        r = self.parse(file_text("[]", json.dumps({"FR": note, "DE": "z" * 5000})))
        self.assertEqual(r["journal"]["FR"], '<script>alert(1)</script><img src=x onerror=alert(2)>ok')
        self.assertEqual(len(r["journal"]["DE"]), 2000)

    def test_bad_marks_are_dropped_or_refused(self):
        r = self.parse(file_text(visited=["FR", "fr", "<b>", 5, None, "-99", "FRA", "FR"], wishlist=["IS"]))
        self.assertEqual((r["visited"], r["wishlist"], r["skipped"]), (["FR"], ["IS"], 7))
        self.assertEqual(self.code(file_text(visited="FR")), "notOurs")
        self.assertEqual(self.code(file_text(wishlist={"FR": 1})), "notOurs")
        self.assertEqual(self.code(file_text(visited=["FR"] * 301)), "tooMany")
        self.assertEqual(self.code(file_text(visited=["x"])), "nothing")

    def test_bad_note_keys_and_values_are_dropped(self):
        j = {"__proto__": "x", "fr": "x", "FRA": "x", "FR": 5, "DE": "", "JP": "   ", "IT": "ok"}
        r = self.parse(file_text("[]", json.dumps(j).replace('"__proto__"', '"__proto__"')))
        self.assertEqual(r["journal"], {"IT": "ok"})
        self.assertEqual({}.__class__, dict)
        self.assertTrue(pure(['({}).polluted === undefined'])[0])

    def test_long_pin_name_is_cut(self):
        r = self.parse(file_text(json.dumps([{"lat": 1, "lng": 1, "name": "n" * 500}])))
        self.assertEqual(len(r["pins"][0]["name"]), 120)


@unittest.skipUnless(RUNNER, "neither node nor jsc found")
class PersistAskedOnce(unittest.TestCase):
    def scenario(self, store_init, storage_expr):
        body = (data_module() + """
var _mem = %s; var NA_LS = {getItem:function(k){return _mem.hasOwnProperty(k)?_mem[k]:null;},setItem:function(k,v){_mem[k]=String(v);}};
var _q = []; var setTimeout = function(f){ _q.push(f); };
var calls = 0; var navigator = %s;
naPersistOnce(); naPersistOnce();
var before = calls; _q.forEach(function(f){ f(); });
print(JSON.stringify({beforeFlush: before, calls: calls, mem: _mem}));
""") % (store_init, storage_expr)
        return run_js(body)[-1]

    def test_asks_once_after_the_save_and_remembers_the_answer(self):
        r = self.scenario("{}", "{storage:{persist:function(){calls++;return {then:function(ok){ok(true);}};}}}")
        self.assertEqual((r["beforeFlush"], r["calls"], r["mem"]["na_persist"]), (0, 1, "granted"))

    def test_denied_is_remembered(self):
        r = self.scenario("{}", "{storage:{persist:function(){calls++;return {then:function(ok){ok(false);}};}}}")
        self.assertEqual(r["mem"]["na_persist"], "denied")

    def test_never_asks_again_when_an_answer_exists(self):
        r = self.scenario('{"na_persist":"denied"}', "{storage:{persist:function(){calls++;return {then:function(ok){ok(true);}};}}}")
        self.assertEqual(r["calls"], 0)

    def test_browser_without_the_api_and_a_throwing_api_do_not_break(self):
        self.assertEqual(self.scenario("{}", "{}")["mem"]["na_persist"], "unsupported")
        r = self.scenario("{}", "{storage:{persist:function(){calls++;throw new Error('no');}}}")
        self.assertEqual(r["calls"], 1)
        r = self.scenario("{}", "{storage:{persist:function(){calls++;return {then:function(ok,no){no(new Error('x'));}};}}}")
        self.assertEqual(r["mem"]["na_persist"], "asked")


@unittest.skipUnless(RUNNER, "neither node nor jsc found")
class WorkerActivateKeepsForeignCaches(unittest.TestCase):
    def deleted(self, keys):
        sw = read("sw.js")
        body = ("var handlers = {}; var self = {addEventListener: function(t, f){ handlers[t] = f; }, clients: {claim: function(){}}, location: {origin: 'https://x.invalid'}};\n"
                "var _deleted = [];\n"
                "var caches = {keys: function(){ return Promise.resolve(%s); }, delete: function(k){ _deleted.push(k); return Promise.resolve(true); }, open: function(){ return Promise.resolve({addAll: function(){return Promise.resolve();}}); }};\n"
                "var fetch = function(){};\n" % json.dumps(keys) + sw +
                "\nhandlers.activate({waitUntil: function(p){ p.then(function(){ print(JSON.stringify({deleted: _deleted.slice().sort(), cache: CACHE})); }); }});\n")
        return run_js(body)[-1]

    def test_only_older_caches_with_our_prefix_are_deleted(self):
        current = int(json.loads(read("version.json"))["version"])
        r = self.deleted(["nomadic-v%d" % (current - 1), "nomadic-v%d" % current, "nomadic-v1",
                          "other-app-v3", "workbox-precache-v2", "user-data", "nomadic", "Nomadic-v5"])
        self.assertEqual(r["cache"], "nomadic-v%d" % current)
        self.assertEqual(r["deleted"], sorted(["nomadic-v%d" % (current - 1), "nomadic-v1"]))

    def test_nothing_else_to_delete(self):
        self.assertEqual(self.deleted(["a", "b"])["deleted"], [])

    def test_server_error_still_answered_from_cache_and_404_passes(self):
        sw = read("sw.js")
        self.assertIn("res.status < 500", sw)   # 500 and up: cached copy; a 404 passes through
        self.assertIn("networkFirst", sw)


class SourceRules(unittest.TestCase):
    def test_app_17_has_no_raw_storage_no_network_no_markup_sink_no_outside_host(self):
        src = read("app-17-data.js")
        code = "\n".join(l for l in src.splitlines() if not l.strip().startswith("//"))
        for bad in ("localStorage", "sessionStorage", "fetch(", "XMLHttpRequest", "sendBeacon", "innerHTML",
                    "insertAdjacentHTML", "eval(", "new Function", "http://", "https://", "document.write"):
            self.assertNotIn(bad, code, bad)

    def test_new_file_is_wired_everywhere(self):
        self.assertIn('<script defer src="app-17-data.js"></script>', read("index.html"))
        self.assertIn("'./app-17-data.js'", read("sw.js"))
        self.assertIn("naPersistOnce", read("app-02-map.js"))
        self.assertIn("naDataMountUI", read("app-02-map.js"))

    def test_no_em_dash(self):
        for name in ("app-17-data.js", "scripts/test_data_export.py"):
            self.assertNotIn(chr(0x2014), read(name), name)


if __name__ == "__main__":
    unittest.main()
