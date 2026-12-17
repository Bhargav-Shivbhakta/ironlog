#!/usr/bin/env python3
"""One-off provenance script: lifts the shared system CSS out of design/today-mockup.html
(the 'system' block: base, components, glass, widget frame, app shell) into design/kit/*.css, verbatim,
split by job. Mockup-only lines (Diet landing, stress demo, dock, frame-scrim, absolute sheets) are dropped.
Run from the repo root: python3 tools/design/extract_kit.py. The kit files are then the source; edit those."""
import re, pathlib
src = pathlib.Path('design/today-mockup.html').read_text().split('\n')
L = lambda a, b: src[a-1:b]           # 1-based inclusive
DROP = re.compile(r'^\s*(\.landing|\.a-hero|\.hero|\.stress|\.dock|\.frame-scrim|\.shell>\.sheet|\.shell\[data-panel="hidden"\] \.landing|\.shell:not\(\[data-panel="hidden"\]\) \.a-notice)')
def clean(lines):
    out = []
    for l in lines:
        if DROP.match(l): continue
        l = re.sub(r'\s*\.hero \.ring\{[^}]*\}', '', l)
        out.append(l)
    return out
parts = {
 'base.css': ('Base, type styles (from design/today-mockup.html "system")', L(1057, 1085)),
 'controls.css': ('Controls: button, icon button, field, select, toggle, segmented, chip, stepper', L(1086, 1161)),
 'surfaces.css': ('Surfaces: card, list row, status, tabs, empty state, rings, bars, notice, avatar, app mark',
                  L(1162, 1212) + L(1235, 1280)),
 'overlays.css': ('Overlays: glass, sheet, dialog, toast, menu', L(1213, 1234) + L(1371, 1391)),
 'widgets.css': ('Widget frame, sizes S/M/L, grid 4/8/12, container-height rows', L(1281, 1370)),
 'shell.css': ('App shell: app bar, bottom bar, rail, sidebar (container queries at 600 and 1024)', L(1392, 1479)),
}
# the final-revision overrides that are shared components (not Today-page layout): widget internals (1581-1623),
# revision 2 buttons / rings / edit mode / tab bar / list rows (1669-1716, 1721-1722, 1731-1740), the spec's tiles (1930-1950),
# the revision 3-4 widget rules, and the no-scrollbar rule (2213-2214). Today-only blocks (banner, masthead, apps grid, sky) stay out.
rev = L(1581, 1623) + L(1669, 1716) + L(1721, 1722) + L(1731, 1740) + L(1930, 1950) + L(2213, 2214)
rev += [l for l in L(1974, 2026) if re.match(r'^(\.widget|\[data-look(="\w+")?\] \.widget|\.t-big,|\.bars7|\[data-look="almanac"\] \.wl)', l)]
parts['revisions.css'] = ('Final-revision overrides of the shared components (buttons, rings, edit mode, widget internals, tiles)', rev)
for name, (title, lines) in parts.items():
    body = '\n'.join(clean(lines)).rstrip() + '\n'
    pathlib.Path('design/kit', name).write_text(f'/* {title}.\n   Extracted from design/today-mockup.html by tools/design/extract_kit.py; this file is now the source. */\n' + body)
    print(name, body.count('\n'), 'lines')
