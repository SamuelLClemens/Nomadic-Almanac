#!/usr/bin/env python3
"""List the globals that cross file boundaries in the page program (read-only measurement, NA-08).

    python3 -I scripts/list_cross_globals.py            # summary table per file
    python3 -I scripts/list_cross_globals.py --names    # also print every cross-file name per file
    python3 -I scripts/list_cross_globals.py --json     # machine-readable result

The page runs one shared-global program: the classic scripts in index.html, in tag order, plus the
three data tables injected after boot (data-cities.js, data-detail.js, data-admin2.js). This script
lexes each file (comments, strings, template literals and regular expressions are skipped), then:

  declares  names bound at the top level of the file (function, class, var, let, const at bracket
            depth 0) and names assigned as window.NAME anywhere;
  reads     identifiers used in the file that another file declares (not after a '.', not an
            object key);
  writes    identifiers that another file declares and this file reassigns (NAME =, NAME += and
            the like, NAME++ or ++NAME);
  mutates   identifiers that another file declares and this file changes in place (NAME.x = ...,
            NAME[k] = ..., or NAME.push/set/add/delete/clear/splice/unshift/pop/shift/sort(...)).
  guarded   identifiers that another file declares and this file tests with typeof NAME. Such a
            test turns silently false if the provider stops being a global (for example when it
            becomes an ES module), so each one must be converted or kept on window in a split.

Limits, stated so the counts are read correctly: there is no scope analysis, so a local variable or
parameter that shares a global's name is counted as a use (the counts are an upper bound); globals
reached only through window['NAME'] or eval are not seen; lib/leaflet.js is represented by its one
global, L. Standard library only; reads files, writes nothing, makes no network request.
"""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
from app_source import app_files  # noqa: E402

LAZY_TABLES = ["data-cities.js", "data-detail.js", "data-admin2.js"]
KEYWORDS = set("""break case catch class const continue debugger default delete do else export extends
finally for function if import in instanceof let new return super switch this throw try typeof var void
while with yield await async of null true false undefined static get set""".split())
# Tokens after which a '/' starts a regular expression rather than a division.
REGEX_AFTER_PUNCT = set("( , = : [ ! & | ? { } ; + - * % < > ~ ^ => == === != !== <= >= && || ?? += -= *= /= %= &= |= ^= ...".split())
REGEX_AFTER_WORD = {"return", "typeof", "instanceof", "in", "of", "new", "delete", "void", "throw", "case", "do", "else", "yield", "await"}
MUTATORS = {"push", "set", "add", "delete", "clear", "splice", "unshift", "pop", "shift", "sort", "reverse", "fill"}
ASSIGN_OPS = {"=", "+=", "-=", "*=", "/=", "%=", "**=", "<<=", ">>=", ">>>=", "&=", "|=", "^=", "&&=", "||=", "??="}
PUNCT = sorted(""">>>= ... === !== **= <<= >>= >>> &&= ||= ??= => == != <= >= && || ?? ++ -- += -= *= /= %=
&= |= ^= ** << >> ?. { } ( ) [ ] ; , < > + - * / % & | ^ ! ~ ? : = . @ #""".split(), key=len, reverse=True)
IDENT = re.compile(r"[A-Za-z_$À-￿][\w$À-￿]*")
NUMBER = re.compile(r"(?:0[xXoObB][\da-fA-F_]+n?|\d[\d_]*\.?[\d_]*(?:[eE][+-]?\d+)?n?|\.\d[\d_]*(?:[eE][+-]?\d+)?)")


def tokenize(src):
    """Yield (kind, value, newline_before). kind is 'id', 'num', 'str', 'tpl', 're' or 'p'."""
    toks = []
    i, n = 0, len(src)
    nl = False
    tpl_depth = []          # brace depth at which each open template literal's ${ began
    brace = 0

    def last_sig():
        return toks[-1] if toks else None

    def read_template(j):
        # j points just after a backtick or a closing '}' of ${...}; returns (end, closed_or_interp)
        while j < n:
            c = src[j]
            if c == "\\":
                j += 2
                continue
            if c == "`":
                return j + 1, "end"
            if c == "$" and j + 1 < n and src[j + 1] == "{":
                return j + 2, "interp"
            j += 1
        return n, "end"

    while i < n:
        c = src[i]
        if c in " \t\r\f\v﻿ ":
            i += 1
            continue
        if c == "\n" or c in "  ":
            nl = True
            i += 1
            continue
        if src.startswith("//", i):
            j = src.find("\n", i)
            i = n if j < 0 else j
            continue
        if src.startswith("/*", i):
            j = src.find("*/", i + 2)
            if j < 0:
                i = n
            else:
                if "\n" in src[i:j]:
                    nl = True
                i = j + 2
            continue
        if c in "'\"":
            j = i + 1
            while j < n and src[j] != c:
                j += 2 if src[j] == "\\" else 1
            toks.append(("str", src[i:j + 1], nl))
            nl = False
            i = j + 1
            continue
        if c == "`":
            j, how = read_template(i + 1)
            toks.append(("tpl", "`", nl))
            nl = False
            if how == "interp":
                tpl_depth.append(brace)
                brace += 1
                toks.append(("p", "(", False))   # treat ${ as an opening bracket for expressions
            i = j
            continue
        if c == "}" and tpl_depth and brace - 1 == tpl_depth[-1]:
            brace -= 1
            tpl_depth.pop()
            toks.append(("p", ")", nl))
            nl = False
            j, how = read_template(i + 1)
            if how == "interp":
                tpl_depth.append(brace)
                brace += 1
                toks.append(("tpl", "`", False))
                toks.append(("p", "(", False))
            i = j
            continue
        if c == "/":
            prev = last_sig()
            is_re = prev is None or (prev[0] == "p" and prev[1] in REGEX_AFTER_PUNCT) or \
                (prev[0] == "id" and prev[1] in REGEX_AFTER_WORD)
            if prev is not None and prev[0] == "p" and prev[1] in (")", "]", "}"):
                is_re = prev[1] == "}"
            if is_re:
                j = i + 1
                in_class = False
                while j < n and src[j] != "\n":
                    ch = src[j]
                    if ch == "\\":
                        j += 2
                        continue
                    if ch == "[":
                        in_class = True
                    elif ch == "]":
                        in_class = False
                    elif ch == "/" and not in_class:
                        break
                    j += 1
                j += 1
                m = IDENT.match(src, j)
                if m:
                    j = m.end()
                toks.append(("re", src[i:j], nl))
                nl = False
                i = j
                continue
        m = NUMBER.match(src, i) if (c.isdigit() or (c == "." and i + 1 < n and src[i + 1].isdigit())) else None
        if m:
            toks.append(("num", m.group(0), nl))
            nl = False
            i = m.end()
            continue
        m = IDENT.match(src, i)
        if m:
            toks.append(("id", m.group(0), nl))
            nl = False
            i = m.end()
            continue
        for p in PUNCT:
            if src.startswith(p, i):
                if p == "{":
                    brace += 1
                elif p == "}":
                    brace -= 1
                toks.append(("p", p, nl))
                nl = False
                i += len(p)
                break
        else:
            i += 1   # unknown character: skip
    return toks


OPEN = {"(": ")", "[": "]", "{": "}"}
CONTINUES = set("= + - * / % , ( [ { . ?. ? : && || ?? => < > <= >= == === != !== & | ^ ! ~ **".split()) | ASSIGN_OPS


def declarations(toks):
    """Top-level names: function/class/var/let/const at bracket depth 0, plus window.NAME = anywhere."""
    names = set()
    depth = 0
    k = 0
    while k < len(toks):
        kind, val, _ = toks[k]
        if kind == "p" and val in OPEN:
            depth += 1
        elif kind == "p" and val in (")", "]", "}"):
            depth -= 1
        elif kind == "id" and val == "window" and k + 3 < len(toks) and toks[k + 1][1] == "." \
                and toks[k + 2][0] == "id" and toks[k + 3][1] in ASSIGN_OPS:
            names.add(toks[k + 2][1])
        elif depth == 0 and kind == "id" and val in ("function", "class"):
            j = k + 1
            if j < len(toks) and toks[j][1] == "*":
                j += 1
            if j < len(toks) and toks[j][0] == "id":
                names.add(toks[j][1])
        elif depth == 0 and kind == "id" and val in ("var", "let", "const"):
            j = k + 1
            while j < len(toks):
                if toks[j][0] == "id" and toks[j][1] not in KEYWORDS:
                    names.add(toks[j][1])
                    j += 1
                elif toks[j][1] in ("{", "["):      # destructuring pattern: take its plain names
                    d, j = 1, j + 1
                    while j < len(toks) and d:
                        if toks[j][1] in OPEN:
                            d += 1
                        elif toks[j][1] in (")", "]", "}"):
                            d -= 1
                        elif d == 1 and toks[j][0] == "id" and toks[j + 1][1] in (",", "}", "]", "="):
                            names.add(toks[j][1])
                        j += 1
                else:
                    break
                # skip the initializer to the next declarator or the end of the statement
                d = 0
                while j < len(toks):
                    t = toks[j]
                    if t[1] in OPEN and t[0] == "p":
                        d += 1
                    elif t[0] == "p" and t[1] in (")", "]", "}"):
                        if d == 0:
                            break
                        d -= 1
                    elif d == 0 and t[1] == ";":
                        break
                    elif d == 0 and t[1] == ",":
                        j += 1
                        break
                    elif d == 0 and t[2] and j > k + 1 and toks[j - 1][1] not in CONTINUES \
                            and t[1] not in CONTINUES and t[0] != "tpl":
                        break
                    j += 1
                else:
                    break
                if toks[j - 1][1] != ",":
                    break
            k = j - 1
        k += 1
    return names


def uses(toks, wanted):
    """Return (reads, writes, mutates, guarded) among the names in wanted."""
    reads, writes, mutates, guarded = set(), set(), set(), set()
    for k, (kind, val, _) in enumerate(toks):
        if kind != "id" or val not in wanted:
            continue
        prev = toks[k - 1] if k else None
        nxt = toks[k + 1] if k + 1 < len(toks) else ("", "", False)
        if prev and prev[1] in (".", "?."):
            continue
        if nxt[1] == ":" and prev and prev[1] in ("{", ","):
            continue                      # object key, not a use
        if prev and prev[0] == "id" and prev[1] in ("function", "class", "var", "let", "const"):
            continue                      # a local declaration that shadows the global
        reads.add(val)
        if prev and prev[1] == "typeof":
            guarded.add(val)
        if nxt[1] in ASSIGN_OPS or nxt[1] in ("++", "--") or (prev and prev[1] in ("++", "--")):
            writes.add(val)
        elif nxt[1] in (".", "["):
            # find the end of the member chain NAME.a.b[...] and look at what follows
            j, d = k + 1, 0
            while j < len(toks):
                t = toks[j]
                if t[1] == "[":
                    d += 1
                elif t[1] == "]":
                    d -= 1
                elif d == 0 and t[1] not in (".", "?.") and t[0] != "id":
                    break
                j += 1
            after = toks[j][1] if j < len(toks) else ""
            last = toks[j - 1][1] if j - 1 > k else ""
            if after in ASSIGN_OPS or after in ("++", "--") or (after == "(" and last in MUTATORS):
                mutates.add(val)
    return reads, writes, mutates, guarded


def page_order():
    """The scripts in index.html tag order, the inline block, then the lazily injected tables."""
    html = open(os.path.join(ROOT, "index.html"), encoding="utf-8").read()
    files = []
    m = re.search(r"<script>\s*(.*?)</script>", html, re.S)
    inline = m.group(1) if m else ""
    for src in re.findall(r'<script[^>]*\bsrc="([^"]+)"', html):
        files.append(src)
    assert set(os.path.relpath(p, ROOT) for p in app_files(ROOT)) <= set(files), "app file missing from index.html"
    return files + LAZY_TABLES, inline


def measure():
    order, inline = page_order()
    sources = {}
    for rel in order:
        if rel == "lib/leaflet.js":
            continue
        with open(os.path.join(ROOT, rel), "rb") as fh:
            sources[rel] = fh.read().decode("utf-8")
    sources["index.html#inline"] = inline
    toks = {rel: tokenize(src) for rel, src in sources.items()}
    decl = {rel: declarations(t) for rel, t in toks.items()}
    decl["lib/leaflet.js"] = {"L"}
    owner = {}
    dupes = {}
    for rel in ["lib/leaflet.js"] + list(toks):
        for name in decl[rel]:
            if name in owner and owner[name] != rel:
                dupes.setdefault(name, [owner[name]]).append(rel)
            else:
                owner.setdefault(name, rel)
    rows = []
    for rel, t in toks.items():
        foreign = {nm for nm, o in owner.items() if o != rel and nm not in decl[rel]}
        r, w, mu, g = uses(t, foreign)
        by_provider = {}
        for nm in r:
            by_provider.setdefault(owner[nm], []).append(nm)
        used_elsewhere = set()
        for other, t2 in toks.items():
            if other == rel:
                continue
            r2 = uses(t2, decl[rel] - decl[other])[0]
            used_elsewhere |= r2
        rows.append({
            "file": rel, "lines": sources[rel].count("\n") + 1, "declares": sorted(decl[rel]),
            "exported": sorted(used_elsewhere), "reads": sorted(r), "writes": sorted(w),
            "mutates": sorted(mu), "guarded": sorted(g), "providers": {k: sorted(v) for k, v in sorted(by_provider.items())},
        })
    return rows, dupes


def main(argv):
    rows, dupes = measure()
    if "--json" in argv:
        print(json.dumps({"files": rows, "declared_in_two_files": dupes}, indent=1))
        return 0
    print("| File | Lines | Declares | Used by other files | Reads from others | Reassigns | Mutates in place | typeof-guarded | Provider files |")
    print("|---|---:|---:|---:|---:|---:|---:|---:|---:|")
    tot = [0, 0, 0, 0, 0, 0, 0]
    for r in rows:
        vals = [len(r["declares"]), len(r["exported"]), len(r["reads"]), len(r["writes"]), len(r["mutates"]), len(r["guarded"]), len(r["providers"])]
        tot = [a + b for a, b in zip(tot, vals)]
        print("| `%s` | %d | %s |" % (r["file"], r["lines"], " | ".join(str(v) for v in vals)))
    print("| total | | %s |" % " | ".join(str(v) for v in tot))
    if dupes:
        print("\nDeclared in more than one file: " + ", ".join("%s (%s)" % (k, ", ".join(v)) for k, v in sorted(dupes.items())))
    if "--names" in argv:
        for r in rows:
            print("\n## %s" % r["file"])
            print("used by other files: " + ", ".join(r["exported"]))
            print("reassigns: " + ", ".join(r["writes"]))
            print("mutates: " + ", ".join(r["mutates"]))
            print("typeof-guarded: " + ", ".join(r["guarded"]))
            for prov, names in r["providers"].items():
                print("from %s (%d): %s" % (prov, len(names), ", ".join(names)))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
