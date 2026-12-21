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
  job("L: add a step in the task (task, type, Return)", 1, False, c(T + '.wl:not(.done) .tb'), {"type": ['css=:is(.sheet,.t-page) [data-form="td.ts.subadd"] input', "Call first\n"]}, {"expect": "Call first"}),
  job("L: start a 25 minute focus on a task (task, Focus)", 2, False, c(T + '.wl:not(.done) .tb'), c('css=:is(.sheet,.t-page) [data-act="td.ts.focus"]'), {"expect": "Focus 25 min"}),
  job("L: add a task with all details (More details, name, Add task)", 2, False, c(T + '[data-act="td.new|L"]'), {"type": ['css=:is(.sheet,.t-page) [data-in="td.ts.n"]', "Order a cake"]}, c('css=:is(.sheet,.t-page) [data-act="td.ts.add"]'), {"expect": "Added"}, *tail),
  job("L: switch to Upcoming (tab)", 1, True, c(T + '[data-act="td.view|L|upcoming"]'), {"expect": "Renew the parking permit"}),
  job("L: show only one list (filter, list)", 2, False, c(T + '[data-act="td.menu|filter|L"]'), c('.menu [data-act^="td.filter|L|list:"]'), {"expect": ".fchip"}),
  job("L: search tasks (search, type)", 1, False, c(T + '[data-act="td.sheet|search"]'), {"type": ['css=:is(.sheet,.t-page) [data-in="td.search"]', "dentist"]}, {"expect": "css=:is(.sheet,.t-page) .wl:has-text(\"dentist\")"}),
  job("L: add a set of tasks from a template (More, Templates, Add)", 3, False, c(T + '[data-act="td.menu|tmore|L"]'), c('.menu [data-act="td.sheet|templates"]'), c('css=:is(.sheet,.t-page) [data-act^="td.tpl|"]'), {"expect": "Added"}, *tail),
  job("L: see the insight cards (More, Insights)", 2, False, c(T + '[data-act="td.menu|tmore|L"]'), c('.menu [data-act="td.sheet|insights"]'), {"expect": "Insights"}),
  job("L: see recently deleted tasks (More, Recently deleted)", 2, False, c(T + '[data-act="td.menu|tmore|L"]'), c('.menu [data-act="td.sheet|bin"]'), {"expect": "Recently deleted"}),
  job("L: turn reminders on (More, Settings, switch)", 3, False, c(T + '[data-act="td.menu|tmore|L"]'), c('.menu [data-act="td.sheet|settings"]'), c('css=:is(.sheet,.t-page) [data-chg="td.set|remind.on"]'), {"expect": "Reminders show while the app is open"}),
  job("L: set an automation to Ask me (More, Settings, Ask me)", 3, False, c(T + '[data-act="td.menu|tmore|L"]'), c('.menu [data-act="td.sheet|settings"]'), c('css=:is(.sheet,.t-page) [data-act="td.auto|AUT-010|ask"]'), {"expect": 'css=:is(.sheet,.t-page) [data-act="td.auto|AUT-010|ask"][aria-checked="true"]'}),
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
d = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'tools', 'test', 'jobs')
out = {'todo-s': S, 'todo-m': M, 'todo-l': L, 'todo-wide': Wd, 'todo-tall': Tl, 'todo-upnext-s': US, 'todo-upnext-m': UM, 'todo-upnext-l': UL}
for n, j in out.items(): json.dump(j, open(os.path.join(d, n + '.json'), 'w'), indent=1)
print('jobs written:', {n: len(j) for n, j in out.items()})
