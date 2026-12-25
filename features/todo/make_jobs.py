#!/usr/bin/env python3
"""Writes tools/test/jobs/todo-{s,m,l,wide,tall}.json and todo-upnext-{s,m,l,wide,tall}.json: the To-Do and Up next core jobs, real clicks and tap counts.
Run (from the repo root): python3 features/todo/make_jobs.py
Check: node tools/test/training-taps.js tools/test/jobs/todo-l.json --page "features/todo/dev.html?widgets=todo:L" --widths 390,820,1440
Typing and the Return key are not counted as taps (the tool's rule); focusing the field is not counted either."""
import json, os
T = '.widget[data-type="todo"] '; U = '.widget[data-type="upnext"] '
def c(sel, setup=False): return {"click": sel, **({"setup": True} if setup else {})}
def job(name, taps, daily, *steps): return {"name": name, "taps": taps, "daily": daily, "steps": list(steps)}
tail = [{"toast": True}]
ROW = lambda: c(T + '.wl:not(.done) [data-act^="td.rowmenu|"]')
def tick(s): return job(f"{s}: tick a task (Done)", 1, True, c(T + '.wl:not(.done) [data-act^="td.tick|"]:not(.blocked)'), {"expect": ".toast:has-text(\"Done\")"}, *tail)
def undo(s): return job(f"{s}: undo a tick from the toast", 2, True, c(T + '.wl:not(.done) [data-act^="td.tick|"]:not(.blocked)'), c('.toast [data-act="undo"]'), {"expect": "Undone"})
def add(s, f='L'): return job(f"{s}: add a task by typing a day, time and priority (type, Return)", 0, True, {"type": [T + f'[data-in="td.add|{f}"]', "Buy rice tomorrow 6pm !\n"]}, {"expect": "Added"}, *tail)
def see(s, text): return job(f"{s}: see what is left today, with the first thing marked (no tap)", 0, True, {"expect": text})
L = [see('L', 'Do this first'), tick('L'), undo('L'), add('L'),
  job("L: move a task to tomorrow (menu, Tomorrow)", 2, True, ROW(), c('.menu [data-act^="td.move|"][data-act$="|1"]'), {"expect": "Moved to tomorrow"}, *tail),
  job("L: move a task to a chosen day (menu, Pick a date, day)", 3, False, ROW(), c('.menu [data-act^="td.date|"]'), c('css=:is(.sheet,.t-page) [data-act="td.dt.pick|3"]'), {"expect": "Moved to"}, *tail),
  job("L: give a task to the partner (menu, Give to)", 2, True, ROW(), c('.menu [data-act^="td.give|"]'), {"expect": "Given to"}, *tail),
  job("L: delete a task, with Undo (menu, Delete)", 2, True, ROW(), c('.menu [data-act^="td.del|"]'), {"expect": "Deleted"}, *tail),
  job("L: morning check, move every overdue task to today (one tap)", 1, True, c(T + '[data-act="td.digest|today"]'), {"expect": "to today"}, *tail),
  job("L: morning check, spread the overdue tasks over the week (More, Spread)", 2, False, c(T + '[data-act="td.menu|digest|L"]'), c('.menu [data-act="td.digest|spread"]'), {"expect": "across the week"}, *tail),
  job("L: morning check, not now (More, Not now)", 2, False, c(T + '[data-act="td.menu|digest|L"]'), c('.menu [data-act="td.digest|skip"]'), {"expect": ".addf"}),
  job("L: reach a task that waits on another (1 tap: waiting list, 2: open it)", 2, False, c(T + '[data-act="td.waiting|L"]'), c(T + '.wl .tb'), {"expect": "Waiting on"}),
  job("L: snooze a task one hour (menu, Snooze)", 2, True, ROW(), c('.menu [data-act^="td.snooze|"]'), {"expect": "Snoozed"}, *tail),
  job("L: can't do it, pick a choice (menu, Can't do it, choice)", 3, False, ROW(), c('.menu [data-act^="td.cant|"]'), c('css=:is(.sheet,.t-page) [data-act^="td.cant.pick|"]'), {"expect": "Moved"}, *tail),
  job("L: open a task and mark it done (task, Mark done)", 2, True, c(T + '.wl:not(.done) .tb'), c('css=:is(.sheet,.t-page) [data-act="td.ts.done"]'), {"expect": ".toast:has-text(\"Done\")"}, *tail),
  job("L: set priority High in the task (task, High)", 2, False, c(T + '.wl:not(.done) .tb'), c('css=:is(.sheet,.t-page) [data-act="td.ts.pri|3"]'), {"expect": 'css=:is(.sheet,.t-page) [data-act="td.ts.pri|3"][aria-checked="true"]'}),
  job("L: make a task repeat on the last weekday of the month (task, More, Last weekday)", 3, False, c(T + '.wl:not(.done) .tb'), c('css=:is(.sheet,.t-page) [data-act="td.ts.rep|other"]'), c('css=:is(.sheet,.t-page) [data-act="td.ts.repon|nth:-1:w"]'), {"expect": 'css=:is(.sheet,.t-page) [data-act="td.ts.repon|nth:-1:w"][aria-pressed="true"]'}),
  job("L: add a task that repeats 10 days after it is done (type, Return)", 0, False, {"type": [T + '[data-in="td.add|L"]', "Change the filter every 10 days after done\n"]}, {"expect": "Added"}, *tail),
  job("L: put a step inside the one above (Upcoming, task, Indent)", 3, False, c(T + '[data-act="td.view|L|upcoming"]'), c(T + '.wl:has-text("Book flights") .tb'), c('css=:is(.sheet,.t-page) .wl:has-text("Check passport dates") [data-act^="td.ts.subin|"]'), {"expect": 'css=:is(.sheet,.t-page) .wl.st-l1:has-text("Check passport dates")'}),
  job("L: keep reminding every 30 min until done (task, Every 30 min)", 2, False, c(T + '.wl:has-text("Call the dentist") .tb'), c('css=:is(.sheet,.t-page) [data-act="td.ts.nag|30"]'), {"expect": 'css=:is(.sheet,.t-page) [data-act="td.ts.nag|30"][aria-pressed="true"]'}),
  job("L: add a step in the task (task, type, Return)", 1, False, c(T + '.wl:not(.done) .tb'), {"type": ['css=:is(.sheet,.t-page) [data-form="td.ts.subadd"] input', "Call first\n"]}, {"expect": "Call first"}),
  job("L: start a 25 minute focus on a task (task, Focus)", 2, False, c(T + '.wl:not(.done) .tb'), c('css=:is(.sheet,.t-page) [data-act="td.ts.focus"]'), {"expect": "Focus 25 min"}),
  job("L: add a task with all details (More details, name, Add task)", 2, False, c(T + '[data-act="td.new|L"]'), {"type": ['css=:is(.sheet,.t-page) [data-in="td.ts.n"]', "Order a cake"]}, c('css=:is(.sheet,.t-page) [data-act="td.ts.add"]'), {"expect": "Added"}, *tail),
  job("L: switch to Upcoming (tab)", 1, True, c(T + '[data-act="td.view|L|upcoming"]'), {"expect": "Renew the parking permit"}),
  job("L: show one area, every list in it (filter, area)", 2, False, c(T + '[data-act="td.menu|filter|L"]'), c('.menu [data-act^="td.filter|L|area:"]'), {"expect": ".fchip"}),
  job("L: show only one list (filter, list)", 2, False, c(T + '[data-act="td.menu|filter|L"]'), c('.menu [data-act^="td.filter|L|list:"]'), {"expect": ".fchip"}),
  job("L: search tasks (search, type)", 1, False, c(T + '[data-act="td.sheet|search"]'), {"type": ['css=:is(.sheet,.t-page) [data-in="td.search"]', "dentist"]}, {"expect": "css=:is(.sheet,.t-page) .wl:has-text(\"dentist\")"}),
  job("L: add a set of tasks from a template (More, Templates, Add)", 3, False, c(T + '[data-act="td.menu|tmore|L"]'), c('.menu [data-act="td.sheet|templates"]'), c('css=:is(.sheet,.t-page) [data-act^="td.tpl|"]'), {"expect": "Added"}, *tail),
  job("L: see the insight cards (More, Insights)", 2, False, c(T + '[data-act="td.menu|tmore|L"]'), c('.menu [data-act="td.sheet|insights"]'), {"expect": "Insights"}),
  job("L: see recently deleted tasks (More, Recently deleted)", 2, False, c(T + '[data-act="td.menu|tmore|L"]'), c('.menu [data-act="td.sheet|bin"]'), {"expect": "Recently deleted"}),
  job("L: turn reminders on (More, To-Do settings, switch)", 3, False, c(T + '[data-act="td.menu|tmore|L"]'), c('.menu [data-act="td.settings"]'), c('[data-row="remind"] input.toggle'), {"expect": '[data-row="remind"] input.toggle:checked'}),          # Settings v2: Settings › To-Do
  job("L: set To-Do\u2019s own rule to Ask me (More, To-Do settings, Ask me)", 3, False, c(T + '[data-act="td.menu|tmore|L"]'), c('.menu [data-act="td.settings"]'), c('[data-row="rule-AUT-017"] [role=radio]:text-is("Ask me")'), {"expect": '[data-row="rule-AUT-017"] [role=radio][aria-checked="true"]:text-is("Ask me")'}),
  job("L: export a backup (More, Import and export, Save a backup)", 3, False, c(T + '[data-act="td.menu|tmore|L"]'), c('.menu [data-act="td.sheet|exchange"]'), c('css=:is(.sheet,.t-page) [data-act="td.exp|json"]'), {"expect": "Saved a backup"}, *tail),
  job("L: see done today (no tap, then one)", 1, True, c(T + '[data-act="td.view|L|done"]'), {"expect": "Send the weekly report"})]
M = [see('M', 'Pay the water bill'), tick('M'), undo('M')]
S = [see('S', 'left today'), tick('S')]
Tl = [tick('Tall'), add('Tall', 'T'),
  job("Tall: give a task to the partner (menu, Give to)", 2, True, c(T + '.wl:not(.done) [data-act^="td.rowmenu|"]'), c('.menu [data-act^="td.give|"]'), {"expect": "Given to"}, *tail),
  job("Tall: take a task back (menu, Take back)", 2, True, c(T + '.wl:not(.done) [data-act^="td.rowmenu|"]', True), c('.menu [data-act^="td.give|"]', True), c(T + '.wl:has-text("Given to") [data-act^="td.rowmenu|"]'), c('.menu [data-act^="td.give|"]'), {"expect": "Taken back"}, *tail),
  job("Tall: select a task and move it to tomorrow (menu, Select, Tomorrow)", 3, False, c(T + '.wl:not(.done) [data-act^="td.rowmenu|"]'), c('.menu [data-act^="td.selectrow|"]'), c(T + '[data-act="td.bulk.move|T|1"]'), {"expect": "Moved 1 task to tomorrow"}, *tail),
  job("Tall: move a task to a list (menu, Move to list…, list)", 3, False, c(T + '.wl:not(.done) [data-act^="td.rowmenu|"]'), c('.menu [data-act^="td.menu|rowlist|"]'), c('.menu [data-act^="td.toList|"][aria-checked="false"]:not([data-act$="|"])'), {"expect": "Moved to"}, *tail),
  job("Tall: move a task down (menu, Move down)", 2, False, c('css=' + T + '.wl:not(.done) [data-act^="td.rowmenu|"] >> nth=1'), c('.menu [data-act^="td.rowmove|"][data-act$="|down"]'), {"expect": "Order saved"}, *tail),
  job("Tall: select a task and complete it (menu, Select, Complete)", 3, False, c(T + '.wl:not(.done) [data-act^="td.rowmenu|"]'), c('.menu [data-act^="td.selectrow|"]'), c(T + '[data-act="td.bulk.done|T"]'), {"expect": "Completed"}, *tail),
  job("Tall: show the finished tasks (Show done)", 1, True, c(T + '[data-act="td.tdone"]'), {"expect": "Water the plants"}),
  job("Tall: see the groups Overdue, Today, Tomorrow (no tap)", 0, True, {"expect": "Overdue"}), job("Tall: morning check, one tap", 1, True, c(T + '[data-act="td.digest|today"]'), {"expect": "to today"}, *tail)]
Wd = [see('Wide', 'Next 7 days'), tick('Wide'), add('Wide', 'W'),
  job("Wide: move a task to tomorrow from the list", 2, True, c(T + '.wcol:first-child .wl:not(.done) [data-act^="td.rowmenu|"]'), c('.menu [data-act^="td.move|"][data-act$="|1"]'), {"expect": "Moved to tomorrow"}, *tail)]
UL = [job("L: see the next things from every app (no tap)", 0, True, {"expect": "Lunch with Sam"}),
  job("L: tick a thing in place (Done, Ate it, Drank it)", 1, True, c(U + '.wl.un [data-act^="un.do|"]'), {"expect": "Undone"} if False else {"toast": True}),
  job("L: undo a tick from the toast", 2, True, c(U + '.wl.un [data-act^="un.do|"]'), c('.toast [data-act="undo"]'), {"expect": "Undone"}),
  job("L: later, in 30 minutes (menu, In 30 minutes)", 2, True, c(U + '.wl.un [data-act^="un.menu|ulater|"]'), c('.menu [data-act^="un.later|"][data-act$="|30"]'), {"expect": "Moved to"}, *tail),
  job("L: later, tomorrow (menu, Tomorrow)", 2, True, c(U + '.wl.un [data-act^="un.menu|ulater|"]'), c('.menu [data-act^="un.later|"][data-act$="|tom"]'), {"expect": "Moved to tomorrow"}, *tail),
  job("L: why is this here (menu, Why)", 2, False, c(U + '.wl.un [data-act^="un.menu|ulater|"]'), c('.menu [data-act^="un.why|"]'), {"expect": "Planned in"}),
  job("L: see tomorrow (Tomorrow button)", 1, True, c(U + '[data-act="un.sheet|utom"]'), {"expect": "Morning run"}),
  job("L: choose what shows (More, Choose what shows)", 2, False, c(U + '[data-act="un.menu|umore|L"]'), c('.menu [data-act="un.sheet|usrc"]'), {"expect": "What Up next shows"}),
  job("L: open the thing in its own app (title)", 1, False, c(U + '.wl.un .tb'), {"wait": 200})]
UM = [job("M: see the next things (no tap)", 0, True, {"expect": "Deep work"}), job("M: tick a thing in place", 1, True, c(U + '.wl.un [data-act^="un.do|"]'), {"toast": True})]
US = [job("S: see the next thing (no tap)", 0, True, {"expect": "Deep work"}), job("S: do it in place (button)", 1, True, c(U + '.wfoot [data-act^="un.do|"]'), {"toast": True})]
# The real doors (app/todo, and Today with ?widgets=todo:L). A door starts with no tasks of mine, so each job first makes what it needs
# (typing is not a tap). Selectors take any widget size: the To-Do door draws L on a phone and W on a laptop.
NEW = {"type": [T + '[data-in^="td.add|"]', "Buy rice today 11pm\n"]}
ROWM = lambda **k: c(T + '.wl:not(.done):has-text("Buy rice") [data-act^="td.rowmenu|"]', **k)
SH = 'css=:is(.sheet,.t-page) '
gone = {"expect": 'css=body:not(:has(.sheet))'}
# the door jobs run on the widget (phone, and the Today board) and on the laptop page (app/todo, 701 px and wider): only what is on screen is tapped
A = 'css=:is(.widget[data-type="todo"],.td-lap) '
ANEW = {"type": [A + '[data-in^="td.add|"]:visible', "Buy rice today 11pm\n"]}
AROW = 'css=:is(.widget[data-type="todo"] .wl,.td-lap .trw):not(.done):has-text("Buy rice"):visible '
AMENU = c(AROW + ':is([data-act^="td.rowmenu|"],.dhandle)')
D = [job("Door: add a task (type, Return)", 0, True, ANEW, {"expect": "Added"}, *tail),
  job("Door: tick a task", 1, True, ANEW, c(AROW + '[data-act^="td.tick|"]'), {"expect": ".toast:has-text(\"Done\")"}, *tail),
  job("Door: undo a tick from the toast", 2, True, ANEW, c(AROW + '[data-act^="td.tick|"]'), c('.toast:has-text("Done") [data-act="undo"]'), {"expect": "Undone"}),
  job("Door: move a task to tomorrow", 2, True, ANEW, AMENU, c('.menu [data-act^="td.move|"][data-act$="|1"]'), {"expect": "Moved to tomorrow"}, *tail),
  job("Door: delete a task", 2, True, ANEW, AMENU, c('.menu [data-act^="td.del|"]'), {"expect": 'css=.toast:has-text("Deleted")'}, *tail),
  job("Door: give a task to the partner", 2, True, ANEW, AMENU, c('.menu [data-act^="td.give|"]'), {"expect": 'css=.toast:has-text("Given to")'}, *tail),
  job("Door: open New task and cancel it", 2, False, c(A + '[data-act^="td.new|"]:visible'), c(SH + '[data-act="td.sheet.close"]'), {"wait": 700}, gone),
  job("Door: open Search and close it", 2, False, c(A + '[data-act="td.sheet|search"]:visible'), c('css=:is(.sheet [data-act="sheet.close"],.t-page-head [data-act="td.sheet.close"])'), {"wait": 700}, {"expect": 'css=body:not(:has(.sheet, .t-page))'}),
  job("Door: add a task with all details (More details, name, Add task)", 2, False, c(A + '[data-act^="td.new|"]:visible'), {"type": [SH + '[data-in="td.ts.n"]', "Order a cake"]}, c(SH + '[data-act="td.ts.add"]'), {"expect": "Added"}, *tail),
  job("Door: turn reminders on (More, To-Do settings, switch)", 3, False, c(A + ':is([data-act^="td.menu|tmore|"],[data-act^="td.menu|lapmore|"]):visible'), c('.menu [data-act="td.settings"]'), c('[data-row="remind"] input.toggle'), {"expect": '[data-row="remind"] input.toggle:checked'})]
d = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'tools', 'test', 'jobs')
# the full To-Do page on its own door (CEO 2026-12-24: phone and laptop, with the Month tab); the page starts with no tasks, so each job types what it needs
G = 'css=.td-lap '
GNEW = lambda t: {"type": [G + '[data-in="td.add|P"]', t + "\n"]}
PG = [job("Page: add a task (type, Return)", 0, True, GNEW("Buy rice today 11pm"), {"expect": "Added"}, *tail),
  job("Page: tick a task", 1, True, GNEW("Buy rice today 11pm"), c(G + '.trw:has-text("Buy rice") [data-act^="td.tick|"]'), {"expect": '.toast:has-text("Done")'}, *tail),
  job("Page: open a task and close it (task, Close)", 2, True, GNEW("Buy rice today 11pm"), c(G + '.trw:has-text("Buy rice") [data-lap^="open|"]'), {"expect": G + '.insp'}, c(G + '[data-lap="close"]'), {"expect": G + '.main1'}),
  job("Page: open the Month tab (Month)", 1, False, c(G + '[data-lap="tab|month"]'), {"expect": G + '.mgrid .mcell.today'}),
  job("Page: Month, pick a day and see its tasks (Month, day)", 2, False, GNEW("Call the dentist tomorrow"), c(G + '[data-lap="tab|month"]'), c(G + '.mcell:has(.mdots i):not(.today) .mnum'), {"expect": G + '.mday .trw:has-text("Call the dentist")'}),
  job("Page: Month, move a task to tomorrow (Month, task, Tomorrow)", 3, False, GNEW("Call the dentist today"), c(G + '[data-lap="tab|month"]'), c(G + '.mday .trw:has-text("Call the dentist") [data-lap^="open|"]'), c(G + '.insp [data-act^="td.move|"][data-act$="|1"]'), {"expect": 'Moved to tomorrow'}, *tail),
  job("Page: Month, the next month and back (next, Today)", 2, False, c(G + '[data-lap="tab|month"]', setup=True), c(G + '[data-lap="month|next"]'), c(G + '[data-lap="month|today"]'), {"expect": G + '.mcell.today'}),
  # the last tabs of the sideways row (the phone row scrolls; the open tab stays in view) and the one New task (on the phone: the add row's details button)
  job("Page: the Board tab, last in the row (Board)", 1, False, c(G + '[data-lap="tab|board"]'), {"expect": G + '.board .bq'}),
  job("Page: the Done tab (Done)", 1, False, c(G + '[data-lap="tab|done"]'), {"expect": G + '.tdtabs [aria-current][data-lap="tab|done"]'}),
  job("Page: a task with all details (type, details, Add task)", 2, False, {"type": [G + '[data-in="td.add|P"]', "Order a cake"]}, c(G + '[data-act="td.new|P"]:visible'), {"expect": SH + '[data-in="td.ts.n"]'}, c(SH + '[data-act="td.ts.add"]'), {"expect": "Added"}, *tail)]
out = {'todo-s': S, 'todo-m': M, 'todo-l': L, 'todo-wide': Wd, 'todo-tall': Tl, 'todo-upnext-s': US, 'todo-upnext-m': UM, 'todo-upnext-l': UL, 'todo-door': D}
out['todo-page'] = PG
only = os.environ.get('ONLY')        # ONLY=todo-page writes that file alone (the others carry hand edits that are not in this script)
for n, j in out.items():
    if not only or n in only.split(','): json.dump(j, open(os.path.join(d, n + '.json'), 'w'), indent=1)
print('jobs written:', {n: len(j) for n, j in out.items()})
