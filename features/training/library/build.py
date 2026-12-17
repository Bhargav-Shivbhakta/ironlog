#!/usr/bin/env python3
"""Builds exercises.json (compact) from yuhonas/free-exercise-db dist/exercises.json.
Source: https://github.com/yuhonas/free-exercise-db  Licence: Unlicense (public domain) for the data.
Images are NOT copied: the repo does not state where they come from, so the app links to them by URL only (a setting, off until the
owner accepts; offline or blocked shows an icon) until we replace them with our own illustrations.
Usage: python3 features/training/library/build.py /path/to/dist/exercises.json"""
import json, sys, os
src = json.load(open(sys.argv[1]))
eq, mu, lv = [], [], []
ix = lambda L, v: (L.append(v) or len(L) - 1) if v not in L else L.index(v)
rows = []
for e in src:
    rows.append([e['id'], e['name'], ix(eq, e.get('equipment') or 'other'), ix(lv, e.get('level') or 'beginner'),
                 [ix(mu, m) for m in e.get('primaryMuscles', [])], [ix(mu, m) for m in e.get('secondaryMuscles', [])],
                 e.get('mechanic') or '', e.get('force') or '', e.get('category') or '', ' '.join(e.get('instructions', [])), len(e.get('images', []))])
out = {'v': 1, 'src': 'yuhonas/free-exercise-db', 'licence': 'Unlicense (public domain)', 'imgBase': 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/', 'eq': eq, 'mu': mu, 'lv': lv, 'rows': rows}
p = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'exercises.json')
json.dump(out, open(p, 'w'), separators=(',', ':'), ensure_ascii=False)
print(len(rows), 'exercises', os.path.getsize(p), 'bytes')
