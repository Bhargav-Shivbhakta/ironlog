#!/usr/bin/env python3
"""Builds design/widgets/notes.html from notes.tpl.html, splicing in exact copies of the Today mockup's
system CSS and icon sprite (design/today-mockup.html is shared and must not be edited)."""
import pathlib, sys
here = pathlib.Path(__file__).parent
repo = pathlib.Path('/home/claude/ironlog')
m = (repo / 'design/today-mockup.html').read_text().split('\n')
def L(a, b):
    return '\n'.join(m[a - 1:b])
sysc = '\n'.join([
    '/* copied from design/today-mockup.html (system:start .. widget frame, widgets inside today, revisions 2 and 4) */',
    L(1057, 1301), L(1360, 1374), L(1413, 1427), L(1554, 1558), L(1581, 1602), L(1668, 1685), L(1708, 1716),
    L(1971, 1981), L(1988, 1988), L(2006, 2010), L(2208, 2210)])
icons = L(2245, 2335)
t = (here / 'notes.tpl.html').read_text()
t = t.replace('/*@@SYSTEM@@*/', sysc).replace('<!--@@ICONS@@-->', icons)
out = repo / 'design/widgets/notes.html'
out.write_text(t)
print('wrote', out, len(t.split('\n')), 'lines')
