#!/usr/bin/env python3
# One-time extraction of the approved Calendar mockup's local CSS (run from the repo root: python3 features/calendar/extract_css.py).
# Keeps the rules the kit does not hold; drops the mockup page's own chrome (stages, device frames, notes, jobs table, its own sheet layer and toasts).
# Widget selectors are re-pointed from the mockup's classes (.cw, .w-S ...) to the real widget (data-type and data-size).
import re, sys, os
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'todo'))
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'todo', 'extract_css.py')).read().split('\nrun(')[0]
exec(src)
drop = r'^(\.pv|\.ctl|\.frame|\.device|\.bhead|\.launch|\.jobs|\.stage|\.ph-stage|\.notes|\.lp-|\.bwrap|\.board|\.widget\.w-|\.sh-|\.sheet\.wsheet|\[data-look\] \.sheet\.wsheet|\.wsheet\.is-|\.cw-toasts|\.lun-big|\.sheet-index|html|body|\*|\[hidden\]|@keyframes|\[data-look="[a-z]+"\] \.(pv|stage|notes|board|ph-stage|lp-canvas)|\.\w+\.dragging|\.moon)'
dst = 'features/calendar/calendar.css'
run('design/widgets/calendar.html', 987, 1213, drop, dst)
t = open(dst).read()
t = re.sub(r'(?m)^\s*</?style[^>]*>\s*$\n?', '', t)   # no HTML in a .css file
# NOTE: this rewrites calendar.css from the mockup; the hand additions at the end (hour grid etc.) must be kept (copy them back) if you run it again.
t = re.sub(r'\.w-([SMLWT])\b', lambda m: '.widget[data-type="calendar"][data-size="%s"]' % {'S':'S','M':'M','L':'L','W':'W','T':'T'}[m.group(1)], t)
t = t.replace('.cw ', '.widget[data-type="calendar"] ')
open(dst, 'w').write(t)
