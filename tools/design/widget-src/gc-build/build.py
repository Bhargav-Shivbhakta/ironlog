#!/usr/bin/env python3
"""Builds design/widgets/grocery.html and cook.html (T-202, Grocery and Cook together builder) from the kit + app parts.
System CSS and the icon sprite are copied from design/today-mockup.html (read only)."""
import pathlib, sys
B = pathlib.Path(__file__).parent
R = pathlib.Path('/home/claude/ironlog')
mk = (R / 'design/today-mockup.html').read_text().split('\n')
def at(pred, start=0):
    for i in range(start, len(mk)):
        if pred(mk[i]): return i
    raise SystemExit('marker not found')
a0 = at(lambda l: l.startswith('/* system:start')); a1 = at(lambda l: l.startswith('/* looks:start'), a0)
b0 = at(lambda l: l.startswith('/* looks:end'), a1); b1 = at(lambda l: l.startswith('</style>'), b0)
s0 = at(lambda l: l.startswith('<svg width="0"'), b1); s1 = at(lambda l: '<!-- icons:end -->' in l, s0)
sys_css = '\n'.join(mk[a0:a1]) + '\n' + '\n'.join(mk[b0+1:b1])
sprite = '\n'.join(mk[s0:s1+1])
extra_icons = '''<symbol id="i-package" viewBox="0 0 24 24"><path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z"/><path d="M12 22V12"/><path d="m3.3 7 7.703 4.734a2 2 0 0 0 1.994 0L20.7 7"/><path d="m7.5 4.27 9 5.15"/></symbol>
<symbol id="i-scale" viewBox="0 0 24 24"><path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="M7 21h10"/><path d="M12 3v18"/><path d="M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2"/></symbol>
<symbol id="i-arrow-right" viewBox="0 0 24 24"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></symbol>'''
sprite = sprite.replace('<!-- icons:end -->', extra_icons + '\n<!-- icons:end -->')
BIG = ('sys_css', 'kit_css', 'app_css', 'sprite', 'kit_js', 'app_js')
PAGE = '''<!doctype html>
<html lang="en" data-app="{app}" data-theme="light" data-size="large" data-look="precision">
<head>
<meta charset="utf-8">
<meta name="color-scheme" content="only light">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{title}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:opsz,wght@14..32,400..800&family=Newsreader:opsz,wght@6..72,400..600&display=swap">
<link rel="stylesheet" href="../tokens.css">
<style>
/* system: a copy of design/today-mockup.html's base, components, widget frame and Today craft (read only there) */
{sys_css}
</style>
<link rel="stylesheet" href="../looks.css">
<style>
{kit_css}
/* ===== {name} ===== */
{app_css}
</style>
</head>
<body>
{sprite}
</defs></svg>
<div class="pv">
  <header class="pv-head">
    <p class="eyebrow">T-202 · Widget and sheets · for the design critic</p>
    <h1 class="t-title-l">{name}</h1>
    <p>{intro}</p>
  </header>
  <div class="ctl glass glass-bar" role="group" aria-label="Page controls">
    <div class="grp"><span>Device</span><div class="seg" role="radiogroup" aria-label="Device" id="c-dev"><button role="radio" aria-checked="true" data-v="phone">Phone 390</button><button role="radio" aria-checked="false" data-v="laptop">Laptop 1440</button></div></div>
    <div class="grp"><span>Look</span><div class="seg" role="radiogroup" aria-label="Look" id="c-look"><button role="radio" aria-checked="true" data-v="precision">Quiet precision</button><button role="radio" aria-checked="false" data-v="almanac">Almanac</button><button role="radio" aria-checked="false" data-v="daylight">Daylight</button></div></div>
    {extra_ctl}
    <div class="grp"><button class="btn btn--neutral btn--s" id="c-reset" type="button">Reset sample data</button></div>
  </div>
  <section class="pv-sec" aria-labelledby="h-today">
    <header><h2 class="t-title-1" id="h-today">On Today</h2><p>{today_p}</p></header>
    <div class="stage stage--phone" id="stage"><div id="device"></div><aside class="guide" id="guide" aria-label="Sheets and sizes"></aside></div>
  </section>
  <section class="pv-sec" aria-labelledby="h-jobs">
    <header><h2 class="t-title-1" id="h-jobs">Every core job, from the widget</h2><p>{jobs_p}</p></header>
    <div id="jobs"></div>
  </section>
</div>
<div class="lap-host"></div>
<div class="toast-layer" id="toasts" aria-live="polite"></div>
<script>
var KEY='{key}',APP='{app}';
{kit_js}
{app_js}
boot();
</script>
</body>
</html>
'''
for a in (sys.argv[1:] or ['grocery', 'cook']):
    meta = {}
    exec((B / (a + '_meta.py')).read_text(), meta)
    vals = dict(app=meta['APP'], title=meta['TITLE'], name=meta['NAME'], intro=meta['INTRO'], today_p=meta['TODAY_P'],
                jobs_p=meta['JOBS_P'], extra_ctl=meta.get('EXTRA_CTL', ''), key='t202-' + a,
                sys_css=sys_css, kit_css=(B / 'kit.css').read_text(), app_css=(B / (a + '.css')).read_text(), sprite=sprite,
                kit_js=(B / 'kit.js').read_text(), app_js=(B / (a + '.js')).read_text())
    out = PAGE
    for k, v in vals.items():
        if k not in BIG: out = out.replace('{' + k + '}', v)
    for k in BIG: out = out.replace('{' + k + '}', vals[k], 1)
    (R / 'design/widgets' / (a + '.html')).write_text(out)
    print('wrote', a, len(out.split('\n')), 'lines', len(out), 'bytes')
