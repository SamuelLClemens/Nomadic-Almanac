#!/usr/bin/env python3
"""Count which map country codes lack an entry in COUNTRY_CENTERS (audit item A1, slice NA-06).

Read-only and deterministic: reads app-07-sections.js, data.js and data/countries.geojson,
prints the counts and one line per code without a centre. With --markdown it prints the
per-code table used in docs/country-centers-gap.md. Run: python3 -I scripts/count_country_centers.py

Universe: every distinct ISO 3166-1 alpha-2 code the app resolves from data/countries.geojson
with the same rule as getIso2() in app.js (the '-99' codes of France, Norway and Kosovo and the
'CN-TW' code of Taiwan resolve by name; code-less territories do not resolve).
"""
import json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NAME_FIX = {'France': 'FR', 'Norway': 'NO', 'Kosovo': 'XK', 'Taiwan': 'TW'}


def read(p):
    with open(os.path.join(ROOT, p), encoding='utf-8') as f:
        return f.read()


def block(src, head):
    i = src.index(head)
    return src[i:src.index('\n};', i)]


def universe():
    g = json.loads(read('data/countries.geojson'))
    codes, unresolved = {}, []
    for f in g['features']:
        p = f['properties']
        c = p.get('ISO3166-1-Alpha-2') or ''
        if c == '-99' or len(c) != 2:
            c = NAME_FIX.get(p.get('name', ''), c)
        if len(c) == 2 and c != '-99':
            codes[c] = p['name']
        else:
            unresolved.append(p['name'])
    return codes, unresolved


def analyse():
    codes, unresolved = universe()
    centers = set(re.findall(r"\b([A-Z]{2}):\s*\[", block(read('app-07-sections.js'), 'const COUNTRY_CENTERS = {')))
    names = set(re.findall(r"\b([A-Z]{2}):'", block(read('app-07-sections.js'), 'const COUNTRY_NAMES = {')))
    data = read('data.js')
    cd = set(re.findall(r"^  '([A-Z]{2})': \{ weather", data[data.index('const CD = {'):], re.M))
    ev = set(re.findall(r"country:'([A-Z]{2})'", block(data, 'const SEASONAL_EVENTS = [').replace('\n];', '')))
    missing = sorted(set(codes) - centers)
    return codes, unresolved, centers, names, cd, ev, missing


def reason(c, cd, ev, names):
    has_cd = c in cd
    parts = []
    if has_cd:
        parts.append('has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip')
    else:
        parts.append('no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added')
    if c in ev:
        parts.append('has a seasonal event that cannot be placed')
    parts.append('Visitors layer falls back to the centre of the border bounds')
    return '; '.join(parts)


def main():
    codes, unresolved, centers, names, cd, ev, missing = analyse()
    print('universe (resolved codes in data/countries.geojson):', len(codes))
    print('features without a resolvable code (excluded):', len(unresolved))
    print('COUNTRY_CENTERS entries:', len(centers))
    print('COUNTRY_CENTERS codes not in the universe:', len(centers - set(codes)))
    print('codes WITHOUT a centre:', len(missing))
    print('  of which with data in CD:', len([c for c in missing if c in cd]))
    print('  of which without data in CD:', len([c for c in missing if c not in cd]))
    if '--markdown' in sys.argv:
        print('\n| Code | Name | In CD | Reason |\n|---|---|---|---|')
        for c in missing:
            print('| %s | %s | %s | %s |' % (c, codes[c], 'yes' if c in cd else 'no', reason(c, cd, ev, names)))
    else:
        for c in missing:
            print(c, codes[c])


if __name__ == '__main__':
    main()
