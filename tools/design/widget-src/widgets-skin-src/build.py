import sys,os
D=os.path.dirname(os.path.abspath(__file__))
def r(n): return open(os.path.join(D,n)).read()
EXTRA='''<symbol id="i-gift" viewBox="0 0 24 24"><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/></symbol>
<symbol id="i-rotate-ccw" viewBox="0 0 24 24"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></symbol>
<symbol id="i-package" viewBox="0 0 24 24"><path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z"/><path d="M12 22V12"/><path d="m3.3 7 7.703 4.734a2 2 0 0 0 1.994 0L20.7 7"/><path d="m7.5 4.27 9 5.15"/></symbol>
<symbol id="i-calendar-check" viewBox="0 0 24 24"><path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/><path d="m9 16 2 2 4-4"/></symbol>
</defs></svg>'''
def build(key,title,desc,intro,out):
    sprite=r('sprite.html').replace('</defs></svg>',EXTRA)
    html='''<!doctype html>
<html lang="en" data-app="%(key)s" data-theme="light" data-size="compact" data-look="precision">
<head>
<meta charset="utf-8">
<meta name="color-scheme" content="only light">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>%(title)s</title>
<meta name="description" content="%(desc)s">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:opsz,wght@14..32,400..800&family=Newsreader:opsz,wght@6..72,400..600&display=swap">
<link rel="stylesheet" href="../tokens.css">
<style>
/* copied from design/today-mockup.html (system: base, components, widget frame, glass, app shell; Today mockup parts). Do not edit here: change the mockup. */
%(system)s
%(after)s
</style>
<link rel="stylesheet" href="../looks.css">
<style>
%(common)s
%(appcss)s
</style>
</head>
<body>
%(sprite)s
<div class="pv">
<header class="pv-head"><p class="eyebrow">T-202 · widget and sheets · sample data (Alex and Sam)</p><h1>%(title)s</h1><p>%(intro)s</p></header>
<div class="ctl" role="toolbar" aria-label="Page controls"><div class="grp"><span id="l-look">Look</span><div class="seg" id="c-look" role="radiogroup" aria-labelledby="l-look"><button type="button" role="radio" data-v="precision" data-act="look|precision">Quiet precision</button><button type="button" role="radio" data-v="almanac" data-act="look|almanac">Almanac</button><button type="button" role="radio" data-v="daylight" data-act="look|daylight">Daylight</button></div></div><div class="grp"><span id="l-dev">Device</span><div class="seg" id="c-dev" role="radiogroup" aria-labelledby="l-dev"><button type="button" role="radio" data-v="phone" data-act="dev|phone">Phone 390</button><button type="button" role="radio" data-v="laptop" data-act="dev|laptop">Laptop 1440</button></div></div><button type="button" class="btn btn--neutral btn--s" data-act="reset">%(reseticon)sReset sample data</button></div>
<section class="pv-sec" aria-labelledby="h-today"><header><h2 id="h-today">On Today</h2><p>Everything in the frame works: ticks, buttons, sheets and Undo. Sheets slide up over Today (drag the grabber or header down, tap outside or press Escape to close); on the laptop they open from the side.</p></header><div id="stage"></div></section>
<section class="pv-sec" aria-labelledby="h-sheets"><header><h2 id="h-sheets">Sheets</h2><p>Each sheet opens from the widget; here you can also open it straight into the frame above.</p></header><div class="sheetlist" id="sheets"></div></section>
<section class="pv-sec" aria-labelledby="h-jobs"><header><h2 id="h-jobs">Core jobs from the widget</h2><p>Every core job of the app, where it is done and how many taps it takes from Today (phone; the laptop's Wide and Tall sizes need the same or fewer).</p></header><div id="jobs"></div></section>
</div>
<div class="toast-layer" id="toasts" aria-live="polite"></div>
<script>
(function(){'use strict';
%(commonjs)s
%(appjs)s
start();
})();
</script>
</body>
</html>
'''%dict(key=key,title=title,desc=desc,intro=intro,system=r('system.css'),after=r('after.css'),common=r('common.css'),appcss=r(key+'.css'),sprite=sprite,commonjs=r('common.js'),appjs=r(key+'.js'),reseticon='<svg class="icon icon--s" aria-hidden="true"><use href="#i-refresh-cw"/></svg>')
    open(out,'w').write(html)
which=sys.argv[1:] or ['skin','pledge']
if 'skin' in which: build('skin','Skin widget','The Skin widget at every size, with its sheets and a tap count for every core job.','Follow the routine, tick steps, run the wait timer, log tonight and the weekly check-in, and keep products stocked, all from Today. Small and Medium show the next step; Large adds the section switch and tonight’s check-in; on the laptop, Wide and Tall show the whole evening at once.','/home/claude/ironlog/design/widgets/skin.html')
if 'pledge' in which and os.path.exists(os.path.join(D,'pledge.js')): build('pledge','Pledge widget','The Pledge widget with all pledges in one place, its sheets and a tap count for every core job.','Every active pledge in one widget: check in, fix a past day, see the streak and the prize, claim it, or start over, all from Today.','/home/claude/ironlog/design/widgets/pledge.html')
