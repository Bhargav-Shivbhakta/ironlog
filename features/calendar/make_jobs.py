#!/usr/bin/env python3
"""Writes tools/test/jobs/calendar-{s,m,l,wide,tall,more}.json: the Calendar core jobs, real clicks and tap counts.
Run (from the repo root): python3 features/calendar/make_jobs.py
Check: node tools/test/training-taps.js tools/test/jobs/calendar-l.json --page "features/calendar/dev.html?widgets=calendar:L" --widths 390,820,1440
Typing and the Return key are not counted as taps (the tool's rule). The dev page's sample day is Monday 14 December, 9:40; the pretend server has no keys unless ?keys=1."""
import json, os
C = '.widget[data-type="calendar"] '
def c(sel, setup=False): return {"click": sel, **({"setup": True} if setup else {})}
def job(name, taps, daily, *steps): return {"name": name, "taps": taps, "daily": daily, "steps": list(steps)}
tail = [{"toast": True}]
MORE = lambda s='L': c(C + f'[data-act="cal.menu|more|{s}"]')
ITEM = lambda title: c(C + f'.ev:has-text("{title}")')
def see(s, text): return job(f"{s}: see today's next things (no tap)", 0, True, {"expect": text})
L = [see('L', 'Team call'),
  job("L: pick another day (week strip)", 1, True, c(C + '.weekstrip button:nth-child(2)'), {"expect": "Tomorrow, 15 December"}),
  job("L: next week, then see it (arrow)", 1, True, c(C + '[data-act="cal.wk|1"]'), {"expect": "Monday 21 December"}),
  job("L: back to today after moving (arrows)", 2, True, c(C + '[data-act="cal.wk|1"]'), c(C + '[data-act="cal.wk|-1"]'), {"expect": "Today, 14 December"}),
  job("L: switch to the Month view (tab)", 1, True, c(C + '[data-act="cal.view|L|month"]'), {"expect": "December 2026"}),
  job("L: switch to the Week view (tab)", 1, True, c(C + '[data-act="cal.view|L|week"]'), {"expect": "Dentist"}),
  job("L: switch to the Day view (tab)", 1, True, c(C + '[data-act="cal.view|L|day"]'), {"expect": "Dinner with Sam"}),
  job("L: whose calendar, Me only (segment)", 1, True, c(C + '[data-act="cal.who|me"]'), {"expect": "Team call"}),
  job("L: whose calendar, the partner's (segment)", 1, True, c(C + '[data-act="cal.who|partneronly"]'), {"expect": "Wednesday 16 December"}),
  job("L: open an event and see it (tap the row)", 1, True, ITEM("Team call"), {"expect": "text=meet.example.com/team"}),
  job("L: open a video call event, Join is there (tap the row)", 1, True, ITEM("Team call"), {"expect": '.sheet [data-act^="cal.join|"]'}),
  job("L: add an event in plain words (Add, type, Add)", 2, True, c(C + '[data-act="cal.add"]'), {"type": ['.sheet #f-quick', "Lunch with Alex Friday at noon at Park Place"]}, c('.sheet [data-act="cal.f.save"]'), {"expect": "Added"}, *tail),
  job("L: add an event by the form (Add, title, Add)", 2, True, c(C + '[data-act="cal.add"]'), {"type": ['.sheet #f-title', "Team lunch"]}, c('.sheet [data-act="cal.f.save"]'), {"expect": "Added"}, *tail),
  job("L: see a clash warning while adding (Add, time)", 1, True, c(C + '[data-act="cal.add"]'), {"type": ['.sheet #f-start', "15:30"]}, {"expect": "Clashes with Team call"}),
  job("L: share a new event with the partner (Add, switch, Add)", 3, False, c(C + '[data-act="cal.add"]'), {"type": ['.sheet #f-title', "Movie"]}, c('.sheet [data-chg="cal.f.shared"]'), c('.sheet [data-act="cal.f.save"]'), {"expect": "Added"}, *tail),
  job("L: add a birthday only for me (Add, Only me, Add)", 3, False, c(C + '[data-act="cal.add"]'), {"type": ['.sheet #f-quick', "Pat birthday 3 Mar"]}, c('.sheet [data-act="cal.f.set|scope|me"]'), c('.sheet [data-act="cal.f.save"]'), {"expect": "Added"}, *tail),
  job("L: share a milestone with a circle (Add, circle, Add)", 3, False, c(C + '[data-act="cal.add"]'), {"type": ['.sheet #f-title', "Project demo"]}, c('.sheet [data-act="cal.f.set|circleId|c1"]'), c('.sheet [data-act="cal.f.save"]'), {"expect": "Shared with Study group"}, *tail),
  job("L: Day view is an hour grid with the now-line (tab)", 1, True, c(C + '[data-act="cal.view|L|day"]'), {"expect": ".tg-now"}),
  job("L: add a birthday (Add, kind, name, Add)", 3, False, c(C + '[data-act="cal.add"]'), c('.sheet [data-act="cal.f.set|type|reminder"]'), {"type": ['.sheet #f-title', "Pat"]}, c('.sheet [data-act="cal.f.save"]'), {"expect": "Added"}, *tail),
  job("L: edit an event (open, Edit, Save)", 3, False, ITEM("Team call"), c('.sheet [data-act^="cal.edit|"]'), c('.sheet [data-act="cal.f.save"]'), {"expect": ".toast"}),
  job("L: move an event one hour later (open, +1 hour)", 2, True, ITEM("Team call"), c('.sheet [data-act^="cal.move|"][data-act*="|hour"]'), {"expect": "Moved"}, *tail),
  job("L: move an event to tomorrow (open, Tomorrow)", 2, True, ITEM("Team call"), c('.sheet [data-act^="cal.move|"][data-act*="|day"]'), {"expect": "Moved"}, *tail),
  job("L: cancel one day of a repeating event (open, Delete, Cancel this one)", 3, False, ITEM("Team call"), c('.sheet [data-act^="cal.sheet|cancel|"]'), c('.sheet [data-act^="cal.cancel.one|"]'), {"expect": "Cancelled"}, *tail),
  job("L: invite someone by email (open, Invite, type)", 2, False, ITEM("Team call"), c('.sheet [data-act^="cal.sheet|invite|"]'), {"type": ['.sheet #inv-email', "pat@example.com\n"]}, {"expect": "pat@example.com"}),
  job("L: find a time for both (More, Find a time)", 2, False, MORE(), c('.menu [data-act="cal.sheet|find"]'), {"expect": "Times that work"}),
  job("L: pick a found time, the form opens filled in (More, Find, Use this)", 3, False, MORE(), c('.menu [data-act="cal.sheet|find"]'), c('.sheet [data-act="cal.find.use|0"]'), {"expect": ".sheet #f-title"}),
  job("L: plan a task from the tray (More, Plan tray, Plan it)", 3, False, MORE(), c('.menu [data-act="cal.sheet|plan"]'), c('.sheet [data-act^="cal.plan.it|"]'), {"expect": "Planned"}, *tail),
  job("L: accept a suggested time before a deadline (More, Suggested, Accept)", 3, False, MORE(), c('.menu [data-act="cal.sheet|suggest"]'), c('.sheet [data-act="cal.sug.accept|0"]'), {"expect": "Planned"}, *tail),
  job("L: see the deadlines (More, Deadlines)", 2, False, MORE(), c('.menu [data-act="cal.browse|deadlines"]'), {"expect": ".sheet .ev:has-text(\"Water bill due\")"}),
  job("L: search for a word (More, Search, type)", 2, False, MORE(), c('.menu [data-act="cal.sheet|search"]'), {"type": ['.sheet #cal-q', "dentist"]}, {"expect": ".sheet .ev:has-text(\"Dentist\")"}),
  job("L: search for a date (More, Search, type)", 2, False, MORE(), c('.menu [data-act="cal.sheet|search"]'), {"type": ['.sheet #cal-q', "dec 24"]}, {"expect": "Go to Thursday 24 December"}),
  job("L: see a public holiday on its day (More, Search)", 2, False, MORE(), c('.menu [data-act="cal.sheet|search"]'), {"type": ['.sheet #cal-q', "christmas"]}, {"expect": ".sheet .ev:has-text(\"Christmas\")"}),
  job("L: choose what shows (More, Show, switch)", 3, False, MORE(), c('.menu [data-act="cal.sheet|show"]'), c('.sheet [data-chg="cal.show|task"]'), {"expect": '.sheet [data-chg="cal.show|task"]'}),
  job("L: see the insight cards (More, Insights)", 2, False, MORE(), c('.menu [data-act="cal.sheet|insights"]'), {"expect": "Insights"}),
  job("L: set an automation to Off (More, Settings, Off)", 3, False, MORE(), c('.menu [data-act="cal.sheet|settings"]'), c('.sheet [data-act="cal.auto|CAL-02|off"]'), {"expect": '.sheet [data-act="cal.auto|CAL-02|off"][aria-checked="true"]'}),
  job("L: turn alerts on (More, Settings, switch)", 3, False, MORE(), c('.menu [data-act="cal.sheet|settings"]'), c('.sheet [data-chg="cal.set|reminders.on"]'), {"expect": ".sheet [data-chg=\"cal.set|reminders.on\"]:checked"}),
  job("L: save a calendar file (More, Backup, Download)", 3, False, MORE(), c('.menu [data-act="cal.sheet|backup"]'), c('.sheet [data-act="cal.exp|ics"]'), {"expect": "Saved a backup"}, *tail),
  job("L: see recently deleted (More, Recently deleted)", 2, False, MORE(), c('.menu [data-act="cal.sheet|bin"]'), {"expect": "Recently deleted"}),
  job("L: make a private subscribe link (More, Share, Make a link)", 3, False, MORE(), c('.menu [data-act="cal.sheet|share"]'), c('.sheet [data-act="cal.link.make"]'), {"expect": "Make a new link"}),
  job("L: add the public holidays of a country (More, Calendars, type)", 2, False, MORE(), c('.menu [data-act="cal.sheet|calendars"]'), {"type": ['.sheet #hol-cc', "IN\n"]}, {"expect": "Public holidays"}),
]
VIEW = lambda v: c(C + f'[data-act="cal.view|L|{v}"]')
L += [
  job("L: tap a day in the month, see that day (Month, day)", 2, True, VIEW('month'), c(C + '[data-act="cal.lday|2026-12-18"]'), {"expect": "text=Movie night"}),
  job("L: back to today with the Today button (arrow, Today)", 2, True, c(C + '[data-act="cal.wk|1"]'), c(C + '[data-act="cal.today"]'), {"expect": "Today, 14 December"}),
  job("L: open a day from the week (Week, day)", 2, True, VIEW('week'), c(C + '[data-act="cal.lday|2026-12-16"]'), {"expect": ".tg"}),
  job("L: see everything on a busy day of the week (Week, +n)", 2, True, VIEW('week'), c(C + '.wkd-more'), {"expect": ".sheet .ev:has-text(\"Morning run\"), .sheet .ev:has-text(\"Dinner with Sam\")"}),
  job("L: add from the month (Month, +, title, Add)", 3, False, VIEW('month'), c(C + '[data-act="cal.add"]'), {"type": ['.sheet #f-title', "Picnic"]}, c('.sheet [data-act="cal.f.save"]'), {"expect": "Added"}, *tail),
  job("L: the week as an hour grid (Week, More, switch)", 3, False, VIEW('week'), MORE(), c('.menu [data-act="cal.grid"]'), {"expect": ".tg-week"}),
  job("L: see all birthdays and yearly days (More, Birthdays)", 2, False, MORE(), c('.menu [data-act="cal.sheet|yearly"]'), {"expect": "Our anniversary"}),
  job("L: add a kind of yearly day (More, Birthdays, type, Add)", 3, False, MORE(), c('.menu [data-act="cal.sheet|yearly"]'), {"type": ['.sheet #kind-in', "Memorial"]}, c('.sheet form[data-form="cal.kind.add"] button'), {"expect": "text=Memorial"}),
  job("L: delete a yearly day (More, Birthdays, delete)", 3, False, MORE(), c('.menu [data-act="cal.sheet|yearly"]'), c('.sheet [data-act^="cal.yearly.del|"]'), {"expect": "Deleted"}, *tail),
  job("L: add an event with a second alert (Add, title, 1 day before, Add)", 3, False, c(C + '[data-act="cal.add"]'), {"type": ['.sheet #f-title', "Flight home"]}, c('.sheet [data-act="cal.f.alert|1440"]'), {"expect": '.sheet [data-act="cal.f.alert|1440"][aria-checked="true"]'}, {"expect": '.sheet [data-act="cal.f.alert|10"][aria-checked="true"]'}, c('.sheet [data-act="cal.f.save"]'), {"expect": "Added"}, *tail),
  job("L: an event with no alert (Add, title, None, Add)", 3, False, c(C + '[data-act="cal.add"]'), {"type": ['.sheet #f-title', "Quiet walk"]}, c('.sheet [data-act="cal.f.alert|none"]'), {"expect": '.sheet [data-act="cal.f.alert|none"][aria-checked="true"]'}, c('.sheet [data-act="cal.f.save"]'), {"expect": "Added"}, *tail),
  job("L: add an event in a colour (Add, title, colour, Add)", 3, False, c(C + '[data-act="cal.add"]'), {"type": ['.sheet #f-title', "Swim"]}, c('.sheet [data-act="cal.f.set|color|#E0574E"]'), c('.sheet [data-act="cal.f.save"]'), {"expect": "Added"}, *tail),
  job("L: add an event on the partner's calendar (Add, title, Sam, Add)", 3, False, c(C + '[data-act="cal.add"]'), {"type": ['.sheet #f-title', "Errand"]}, c('.sheet [data-act="cal.f.set|whose|partner"]'), c('.sheet [data-act="cal.f.save"]'), {"expect": "Added"}, *tail),
  job("L: a weekly event with an end day (Add, week, type, Add)", 3, False, c(C + '[data-act="cal.add"]'), {"type": ['.sheet #f-title', "Swim lesson"]}, c('.sheet [data-act="cal.f.set|rep|weekly"]'), {"type": ['.sheet #f-until', "24 December"]}, c('.sheet [data-act="cal.f.save"]'), {"expect": "Added"}, *tail),
  job("L: show everything again (More, Show, Show all)", 3, False, MORE(), c('.menu [data-act="cal.sheet|show"]'), c('.sheet [data-act^="cal.showall|"]'), {"expect": "text=Show all"}),
  job("L: open a task in To-Do (Day, task, Open in To-Do)", 3, False, VIEW('day'), c(C + '.tg-a:has-text("Call the plumber")'), c('.sheet [data-act^="cal.app|todo|"]'), {"expect": '.sheet [data-act^="cal.app|todo|"]'}),
]
M = [see('M', 'Team call'), job("M: pick another day (week strip)", 1, True, c(C + '.weekstrip button:nth-child(2)'), {"expect": "Dentist"}), job("M: add an event in plain words (+, type, Add)", 2, True, c(C + '[data-act="cal.add"]'), {"type": ['.sheet #f-quick', "Coffee tomorrow 10am"]}, c('.sheet [data-act="cal.f.save"]'), {"expect": "Added"}, *tail), job("M: open an event (tap the row)", 1, True, ITEM("Team call"), {"expect": "Video call"})]
S = [see('S', 'Team call'), job("S: open the next event (tap)", 1, True, c(C + '.s-next'), {"expect": ".sheet .src-line"})]
Wd = [see('Wide', 'Next') if False else see('Wide', 'Week 51'), job("Wide: open an event from the week (tap)", 1, True, c(C + '.wc:has-text("Dentist")'), {"expect": "Harbour Dental"}), job("Wide: pick a day (day header)", 1, True, c(C + '.wcol-h:has-text("Wed")'), {"expect": "Pottery class"}), job("Wide: back to today (arrow, Today)", 2, True, c(C + '[data-act="cal.wk|1"]'), c(C + '[data-act="cal.today"]'), {"expect": "Week 51"}), job("Wide: next week (arrow)", 1, True, c(C + '[data-act="cal.wk|1"]'), {"expect": "Week 52"}),
  job("Wide: delete an event, then undo (open, Delete, Undo)", 3, False, c(C + '.wc:has-text("Dentist")'), c('.sheet [data-act^="cal.del|"]'), c('.toast [data-act="undo"]'), {"expect": "Undone"}),
  job("Wide: move an event one hour later (open, +1 hour)", 2, True, c(C + '.wc:has-text("Dentist")'), c('.sheet [data-act^="cal.move|"][data-act*="|hour"]'), {"expect": "Moved"}, *tail),
  job("Wide: edit an event (open, Edit, Save)", 3, False, c(C + '.wc:has-text("Dentist")'), c('.sheet [data-act^="cal.edit|"]'), c('.sheet [data-act="cal.f.save"]'), {"expect": ".toast"}),
  job("Wide: see a clash warning when editing (open, Edit, time)", 2, False, c(C + '.wc:has-text("Call with the bank")'), c('.sheet [data-act^="cal.edit|"]'), {"expect": "Clashes with Dentist"}), job("Wide: add an event in plain words (Add, type, Add)", 2, True, c(C + '[data-act="cal.add"]'), {"type": [".sheet #f-quick", "Lunch with Alex Friday at noon at Park Place"]}, c('.sheet [data-act="cal.f.save"]'), {"expect": "Added"}, {"toast": True}), job("Wide: search (search icon, type)", 1, True, c(C + '[data-act="cal.sheet|search"]'), {"type": ['.sheet #cal-q', "yoga"]}, {"expect": ".sheet .ev:has-text(\"Yoga\")"})]
Tl = [see('Tall', 'December 2026'), job("Tall: pick a day in the month", 1, True, c(C + '.mgrid button:has-text("15")'), {"expect": "Dentist"}), job("Tall: next month (arrow)", 1, True, c(C + '[data-act="cal.mo|1"]'), {"expect": "January 2027"}), job("Tall: add an event (More, Find)", 2, False, c(C + '[data-act="cal.menu|more|T"]'), c('.menu [data-act="cal.sheet|find"]'), {"expect": "Times that work"}), job("Tall: open an event from Coming up (tap)", 1, True, c(C + '.ev:has-text("Dentist")'), {"expect": "Harbour Dental"})]
d = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'tools', 'test', 'jobs')
Wd.append(job("Wide: show the week as an hour grid (More, switch)", 2, False, MORE('W'), c('[data-act="cal.grid"]'), {"expect": ".tg-b"}))
out = {'calendar-s': S, 'calendar-m': M, 'calendar-l': L, 'calendar-wide': Wd, 'calendar-tall': Tl}
for n, j in out.items(): json.dump(j, open(os.path.join(d, n + '.json'), 'w'), indent=1)
print('jobs written:', {n: len(j) for n, j in out.items()})
