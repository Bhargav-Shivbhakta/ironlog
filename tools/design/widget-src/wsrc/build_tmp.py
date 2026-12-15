#!/usr/bin/env python3
# Assembles design/widgets/<app>.html from the fragments in this folder plus the shared system CSS and icon sprite
# copied out of design/today-mockup.html (read only). Usage: python3 build.py clock photos
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__))
REPO = '/home/claude/ironlog'
mock = open(REPO + '/design/today-mockup.html', encoding='utf-8').read().split('\n')
def lines(a, b):  # 1-based inclusive
    return '\n'.join(mock[a - 1:b])
system = lines(1057, 1478)
widgets = '\n'.join([lines(1554, 1558), lines(1581, 1623), lines(1668, 1685), lines(1929, 1949), lines(1978, 1981), lines(2006, 2010)])
sprite = lines(2244, 2335)
extra_icons = open(HERE + '/icons.svg', encoding='utf-8').read()
core_css = open(HERE + '/core.css', encoding='utf-8').read()
core_js = open(HERE + '/core.js', encoding='utf-8').read()
for app in sys.argv[1:]:
    src = open(HERE + '/' + app + '.src.html', encoding='utf-8').read()
    out = (src.replace('/*@SYSTEM@*/', '/* copied from design/today-mockup.html (system:start..end, widget frame, revision 2 buttons, tiles) */\n' + system + '\n' + widgets)
              .replace('/*@CORECSS@*/', core_css)
              .replace('/*@COREJS@*/', core_js)
              .replace('<!--@SPRITE@-->', sprite + '\n' + extra_icons + '\n</defs></svg>'))
    open('/tmp/claude-0/-home-claude/55cf15d4-84c0-565e-b024-e280841ef272/scratchpad/rb/' + app + '.html', 'w', encoding='utf-8').write(out)
    print('wrote', app, len(out.split('\n')), 'lines')
