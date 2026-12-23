#!/usr/bin/env python3
"""Builds design/kit/icons.svg: the union of the <symbol> icons used by design/today-mockup.html and design/widgets/*.html
(Lucide 0.460.0, ISC, plus the house duo-tone marks). The phone status-bar art ('i-status') is left out.
Run from the repo root: python3 tools/design/build_sprite.py"""
import re, glob, pathlib, sys
files = ['design/today-mockup.html'] + sorted(glob.glob('design/widgets/*.html'))
sym, diff = {}, set()
for f in files:
    for m in re.finditer(r'<symbol id="(i-[a-z0-9-]+)".*?</symbol>', pathlib.Path(f).read_text(), re.S):
        i, s = m.group(1), m.group(0)
        if i == 'i-status': continue
        if i in sym and sym[i] != s: diff.add(i)
        sym.setdefault(i, s)
# icons the component spec names that no mockup draws yet (Lucide 0.460.0, ISC)
sym.setdefault('i-circle-alert', '<symbol id="i-circle-alert" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" /><line x1="12" x2="12" y1="8" y2="12" /><line x1="12" x2="12.01" y1="16" y2="16" /></symbol>')
# a real house (i-house is the Today sun mark): Lucide 0.460.0 house, ISC
sym.setdefault('i-home', '<symbol id="i-home" viewBox="0 0 24 24"><path d="M15 21v-8a1 1 0 0 0-1-1h-2a1 1 0 0 0-1 1v8" /><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /></symbol>')
# a folder (Notes folders) and a heading (Notes text style), Lucide 0.460.0, ISC, in the kit's line style
sym.setdefault('i-folder', '<symbol id="i-folder" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/></symbol>')
sym.setdefault('i-heading', '<symbol id="i-heading" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 12h12"/><path d="M6 20V4"/><path d="M18 20V4"/></symbol>')
# food and diet icons from Tabler Icons (MIT), kept in design/kit/icons-tabler.svg; the Lucide ids win on a clash
tab = pathlib.Path('design/kit/icons-tabler.svg').read_text()
for m in re.finditer(r'<symbol id="(i-[a-z0-9-]+)".*?</symbol>', tab, re.S):
    sym.setdefault(m.group(1), m.group(0))
out = ['<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">',
       '<!-- Icons: Lucide 0.460.0 (https://lucide.dev), ISC License. Copyright (c) Lucide Contributors 2022; portions (c) Cole Bemis 2013-2022 (Feather, MIT). Union of the symbols in the approved mockups; tools/design/build_sprite.py. -->',
       '<!-- Food and diet icons: Tabler Icons 3.59.0 (https://tabler.io/icons), MIT License, Copyright (c) 2020-2026 Paweł Kuna; source in design/kit/icons-tabler.svg. -->', '<defs>']
out += [sym[k] for k in sorted(sym)] + ['</defs>', '</svg>', '']
pathlib.Path('design/kit/icons.svg').write_text('\n'.join(out))
print(len(sym), 'icons;', 'differing duplicates:', sorted(diff))
