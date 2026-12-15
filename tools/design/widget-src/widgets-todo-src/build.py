import os
D=os.path.dirname(os.path.abspath(__file__))
R=lambda f:open(os.path.join(D,f)).read()
tpl=R('template.html')
def chip(act,label,icon):return '<button class="chip" data-act="launch|%s">'%act+'<svg class="icon" aria-hidden="true"><use href="#i-%s"/></svg>'%icon+label+'</button>'
P={
 'todo':dict(APP='todo',TITLE='To-Do',
  INTRO='Every core job of the To-Do app, done from its widget on Today or from a sheet that slides up from it. Each size shows only what matters now: Small the count and the first task, Medium today’s tasks, Large the add field, views and the list. Sample data is made up (Alex and Sam).',
  BOARDNOTE='Tick a circle, type in the add field (try “call Sam fri 6pm #errands @call !”), tap a task for its sheet, or use … and press and hold on a row. Every change shows a toast with Undo. Tap outside a sheet, drag it down, or press Esc to close it.',
  LAUNCH=''.join([chip('task','Task sheet','pencil'),chip('blocked','Task waiting on another','lock'),chip('newtask','New task with details','plus'),chip('row','Row menu','ellipsis'),chip('date','Pick a date','calendar-days'),chip('views','More views','list'),chip('filter','Filter by list or tag','list-filter'),chip('search','Search','search'),chip('select','Select tasks','square-check-big'),chip('templates','Templates','layers'),chip('tmore','Header menu','ellipsis'),chip('focus','Focus strip','timer'),chip('tall','Select in place on Tall','square-check-big')]),
  JOBSNOTE='All 18 core jobs from docs/design-system/core-jobs.md (section 3). Daily jobs take one or two taps, weekly jobs at most three.',
  SUM='<div><b>18 / 18</b><span>core jobs from the widget</span></div><div><b>≤ 2</b><span>taps for every daily job</span></div><div><b>3</b><span>taps for weekly jobs (bulk, templates, a date)</span></div>',
  STAYS='Stays in the To-Do app (setup and deep history, as agreed): choosing whose list and the theme, creating and deleting lists, saving and deleting templates and tags, the order map, stats, backup, sticky notes (in the Notes widget).'),
 'upnext':dict(APP='schedule',TITLE='Up next',
  INTRO='One list of what is next across every app. Do the next thing in place (tick, Ate it, Drank it), move it later, open it in its app, and see how tomorrow starts. Sample data is made up (Alex and Sam).',
  BOARDNOTE='Tap a circle to do the item: its colour is the app it comes from. Tap the words to open it in its app (a To-Do item opens its task sheet here). Use … or press and hold for Later. Every change shows a toast with Undo.',
  LAUNCH=''.join([chip('ulater','Later menu','clock'),chip('utom','Tomorrow','sunrise'),chip('umore','Header menu','ellipsis'),chip('usrc','What Up next shows','settings')]),
  JOBSNOTE='All 5 core jobs from docs/design-system/core-jobs-2.md (section 16).',
  SUM='<div><b>5 / 5</b><span>core jobs from the widget</span></div><div><b>≤ 2</b><span>taps for every job</span></div>',
  STAYS='Which apps feed the list is setup; it is here too, in the header menu › Choose what shows, so nothing needs the full app.'),
}
for k,v in P.items():
  h=tpl.replace('%%PAGE%%',k)
  for kk in ['APP','TITLE','INTRO','BOARDNOTE','LAUNCH','JOBSNOTE','SUM','STAYS']:h=h.replace('%%'+kk+'%%',v[kk])
  h=h.replace('%%SYSTEM%%',R('system.css')).replace('%%LOCAL%%',R('local.css')).replace('%%ICONS%%',R('icons.svg')+R('extra-icons.svg')).replace('%%JS%%',R('app.js'))
  open('/home/claude/ironlog/design/widgets/%s.html'%k,'w').write(h)
  print(k,len(h.splitlines()))
