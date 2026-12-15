import json, os, sys
B = os.path.dirname(os.path.abspath(__file__))
R = '/home/claude/ironlog/design/widgets'
rd = lambda f: open(os.path.join(B, f)).read()
mock, local, harness, sprite, extra = rd('mock.css'), rd('local.css'), rd('harness.js'), rd('sprite.html'), rd('extra-icons.html')
sprite = sprite.replace('<!-- icons:end -->', extra + '\n<!-- icons:end -->')

PAGES = {
 'budget': dict(app='budget', title='Budget widget', h1='Budget', js='budget.js',
   intro='The Budget widget on Today, at every size, with every sheet it opens. All of Budget\'s 14 core jobs are done here: in the widget, or in a sheet that slides up from it while Today stays underneath. Each size shows only what matters now; every change ends with a toast you can undo. All names and amounts are made up.',
   today='Phone: S, M and L next to a small Water widget. Laptop: Wide (8 × 4) and Tall (4 × 8) as well. Type an amount and tap Add, pick Mine or Shared, pay a bill, settle with Sam, or tap a recent row to edit it. Drag a sheet down by its grabber, tap outside it, or press Escape to close it.',
   sheets=[('tx', '', 'Add spending or income', 'From Add spending (S, M) or More details (L). Spending or income, amount, note, all six categories, Mine or Shared, who paid, split 50 / 50 or exact, date and repeat.'),
           ('tx', '2', 'Edit a transaction', 'Tap any row in Recent. The same sheet with Save changes, Delete and Add again today; repeat it monthly or weekly.'),
           ('month', '', 'December', 'Tap the month line (L, Wide, Tall) or the big number (M). Every category against its budget and the 30-day projected balance.'),
           ('needs', '', 'Needs you', 'Tap the Needs you line. Bills due this week with Pay, what Sam and you owe each other with Settle all, and what is due later this month.')]),
 'water': dict(app='today', title='Water widget', h1='Water', js='water.js',
   intro='The Water widget on Today, at every size, with every sheet it opens. All of Water\'s 10 core jobs are done here: in the widget, or in a sheet that slides up from it while Today stays underneath. The 30-day chart is back, with Back and Next to step through earlier months. Every change ends with a toast you can undo. All amounts are made up.',
   today='Phone: S, M and L next to a small Budget widget. Laptop: Wide (8 × 4) and Tall (4 × 8) as well. Tap Glass, Bottle or Mug, tick the planned drink, snooze or skip it, plan a drink at a time, or tap the 7-day bars for the last 30 days. Drag a sheet down by its grabber, tap outside it, or press Escape to close it.',
   sheets=[('custom', '', 'Custom amount', 'The + next to the drink buttons (M, L, Wide, Tall). Pick a size or step by 50 ml, then Log.'),
           ('plan', '', 'Today\'s plan', 'Tap the Plan line (L, Wide) or + Plan a drink (Tall). Tick, snooze, skip or remove each drink; add one at a time; Auto-plan; reminders.'),
           ('days', '', 'Last 30 days', 'Tap the 7-day bars (L, Tall) or the chart (Wide). Back and Next step 30 days at a time; tap a bar for that day.')]),
}

TPL = '''<!doctype html>
<html lang="en" data-app="{app}" data-theme="light" data-look="precision">
<head>
<meta charset="utf-8">
<meta name="color-scheme" content="only light">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{title}</title>
<!-- T-202: {h1} widget and sheets (design file, sample data only). Built from design/today-mockup.html components;
     shared tokens and look skins are linked, the mockup's component CSS is inlined, local additions are marked. -->
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:opsz,wght@14..32,400..800&family=Newsreader:opsz,wght@6..72,400..600&display=swap">
<link rel="stylesheet" href="../tokens.css">
<style>
/* components:start (copied from design/today-mockup.html; do not diverge) */
{mock}
/* components:end */
</style>
<link rel="stylesheet" href="../looks.css">
<style>
{local}
</style>
</head>
<body>
{sprite}
<div class="pv">
  <header class="pv-head">
    <p class="eyebrow">T-202 · Widget and sheets · for the design critic</p>
    <h1 class="t-title-l">{h1}</h1>
    <p>{intro}</p>
  </header>
  <div class="ctl glass glass-bar" role="group" aria-label="Page controls">
    <div class="grp"><span>Look</span><div class="seg" role="radiogroup" aria-label="Look" id="c-look"><button role="radio" aria-checked="true" data-v="precision">Quiet precision</button><button role="radio" aria-checked="false" data-v="almanac">Almanac</button><button role="radio" aria-checked="false" data-v="daylight">Daylight</button></div></div>
    <div class="grp"><span>Device</span><div class="seg" role="radiogroup" aria-label="Device" id="c-dev"><button role="radio" aria-checked="true" data-v="phone">Phone</button><button role="radio" aria-checked="false" data-v="laptop">Laptop</button></div></div>
    <div class="grp"><button class="btn btn--neutral btn--s" id="c-reset" type="button">Reset sample data</button></div>
  </div>
  <nav class="pv-toc" aria-label="Sections"><a class="chip" href="#s-today">On Today</a><a class="chip" href="#s-sheets">Sheets</a><a class="chip" href="#s-jobs">Core jobs</a></nav>
  <section class="pv-sec" id="s-today" aria-labelledby="h-today">
    <header><h2 class="t-title-1" id="h-today">On Today</h2><p>{today}</p></header>
    <div class="frames" id="f-main"></div>
  </section>
  <section class="pv-sec" id="s-sheets" aria-labelledby="h-sheets">
    <header><h2 class="t-title-1" id="h-sheets">Every sheet</h2><p>Each opens from the widget itself. The buttons here open it on Today above, with the same sample data.</p></header>
    <div class="sheetlist">{sheets}</div>
  </section>
  <section class="pv-sec" id="s-jobs" aria-labelledby="h-jobs">
    <header><h2 class="t-title-1" id="h-jobs">Core jobs from the widget</h2><p>Every core job of {h1} (docs/design-system/core-jobs{cj}.md), where it is done and how many taps it takes from Today. Typing an amount is not counted as a tap.</p></header>
    <div class="pv-sum" id="jobs-sum"></div>
    <table class="jobs"><thead><tr><th>#</th><th>Core job</th><th>Where (size and control, or sheet)</th><th>Taps from Today</th></tr></thead><tbody id="jobs-body"></tbody></table>
  </section>
</div>
<script>
(function(){{
'use strict';
{harness}
{appjs}
boot();
}})();
</script>
</body>
</html>
'''
for k, P in PAGES.items():
    sheets = ''.join('<div class="pv-box"><h4>%s</h4><p>%s</p><button type="button" class="btn btn--secondary btn--s" data-open="%s|%s">Open it on Today</button></div>' % (s[2], s[3], s[0], s[1]) for s in P['sheets'])
    html = TPL.format(app=P['app'], title=P['title'], h1=P['h1'], intro=P['intro'], today=P['today'], mock=mock, local=local, sprite=sprite, sheets=sheets, harness=harness, appjs=rd(P['js']), cj='' if k == 'budget' else '-2')
    open(os.path.join(R, k + '.html'), 'w').write(html)
    print(k, len(html))
