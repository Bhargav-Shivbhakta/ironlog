#!/usr/bin/env python3
"""Writes tools/test/jobs/chores-{s,m,l,wide,tall,setup,extra}.json: the 11 core jobs of Chores (core-jobs-2.md section 9) plus the jobs for the room setup,
fair share, rotation, reminders, automations, insights, add a chore, pause and merge, with real clicks and tap counts.
Run: python3 tools/test/jobs/make-chores-jobs.py
Then, for each size (pages are features/chores/dev.html; the same files run in ui-check --jobs):
  node tools/test/training-taps.js tools/test/jobs/chores-l.json --page "features/chores/dev.html?widgets=chores:L" --widths 390,820,1440
  node tools/test/training-taps.js tools/test/jobs/chores-setup.json --page "features/chores/dev.html?widgets=chores:L&empty=1" --widths 390,820,1440
  node tools/test/training-taps.js tools/test/jobs/chores-extra.json --page "features/chores/dev.html?widgets=chores:L&history=1&merge=1" --widths 390,820,1440
  node tools/test/training-taps.js tools/test/jobs/chores-appon.json --page "features/chores/dev.html?widgets=chores:L&history=1&svc=1&svcon=1" --widths 390,1440"""
import json, os
W = '.widget[data-type="chores"] '
def c(sel, setup=False): return {"click": sel, **({"setup": True} if setup else {})}
def e(t): return {"expect": t}
def ff(sel, t): return {"fill": [sel, t]}
def f(sel, t): return {"type": [sel, t]}
T = {"toast": True}
def job(name, daily, *steps):
    taps = sum(1 for s in steps if 'click' in s and not s.get('setup'))
    return {"name": name, "taps": taps, "daily": daily, "steps": list(steps)}
TICK = W + '.wl:not(.done) .tick'
OPEN = W + '.wl:not(.done) .rowbtn'
LATER = W + '.wl:not(.done) .lk'
MORE = lambda: c(W + '[data-act="c.menu|more"]')
SHEET = lambda a, setup=False: c('.cm-menu [data-act="' + a + '"]', setup)
DOWNLOAD = None
def common(size, tick=TICK, opener=OPEN, later=LATER):
    n = size + ': '
    J = [
     job(n + '1 See what is next and the lists', True, e('Clean the fridge')),
     job(n + '2 See late, due today and done counts', True, e('due today')),
     job(n + '3 Mark a chore done (one tap)', True, c(tick), e('done'), T),
     job(n + '5 Undo from the toast', True, c(tick, True), c('.toast [data-act="undo"]'), e('Undone')),
     job(n + '4 Done with a note (tap the chore, type, Mark done)', False, c(opener), f('#c-note', 'Used the good cloth'), c('.sheet [data-act^="c.mark|"]'), e('with your note'), T),
     job(n + '4 Done yesterday (tap the chore, Yesterday, Mark done)', False, c(opener), c('.sheet [data-act="c.when|yesterday"]'), c('.sheet [data-act^="c.mark|"]'), e('marked done yesterday'), T),
     job(n + '8 Can\'t do it: unavailable today', False, c(opener), c('.sheet [data-act$="~away"]'), e('unavailable today'), T),
     job(n + '8 Can\'t do it: missing supplies adds them to Grocery', False, c(opener), c('.sheet [data-act$="~supplies"]'), e('added to Grocery'), T),
     job(n + '8 Can\'t do it: needs a repair first', False, c(opener), c('.sheet [data-act$="~repair"]'), e('needs a repair first'), T),
     job(n + '8 Can\'t do it: pass to someone', False, c(opener), c('.sheet [data-act*="~pass:"]'), e('passed to'), T),
     job(n + '9 See how-to steps and supplies, tick a step', True, c(opener), e('How to do it'), e('Supplies'), c('.sheet [data-act^="c.step|"]'), e('1 of')),
     job(n + '9 Add the supplies to Grocery', False, c(opener), c('.sheet [data-act^="c.sup|"]'), e('added to Grocery'), T),
     job(n + '11 Do a chore early (Do it now, early)', False, c(W + '.wl:not(.done) .rowbtn', True), {"wait": 100}),
    ]
    return J[:-1]
def later_jobs(size, later=LATER):
    n = size + ': '
    return [
     job(n + '6 Move a chore to tomorrow', True, c(later), c('.cm-menu [data-act$="~1"]'), e('moved to'), T),
     job(n + '6 Move a chore to a date (menu, Pick a date, Move)', False, c(later), c('.cm-menu [data-act^="c.pick|"]'), {"fill": ['#c-date', '2026-12-30']}, c('.sheet [data-act^="c.date|"]'), e('moved to'), T),
     job(n + '6 Bring a moved chore back (undo the move)', True, c(later, True), c('.cm-menu [data-act$="~1"]', True), e('moved to'), c('.toast [data-act="undo"]'), e('Undone')),
    ]
fit = lambda size: [job(size + ': 7 Plan my time (30 min)', True, c(W + '[data-act="c.fit|30"]'), e('Your plan')), job(size + ': 7 Plan my time: 2 h, then clear it', True, c(W + '[data-act="c.fit|120"]'), c(W + '.planline [data-act^="c.fit|"]'), e('I have'))]
people = lambda size: [job(size + ': 10 See the other people\'s chores and who did what', True, e('Sam')), job(size + ': 10 Open Done today and moved', True, c(W + '[data-act="c.lists.open"]'), e('Moved to later'), e('Done today'))]
find = lambda size: [job(size + ': 11 Find a chore and do it early (search, tap it, Do it now)', False, c(W + '[data-act="c.all.open"]'), f('#all-q', 'bath'), c('.sheet .rowbtn[data-act^="c.open|"]'), c('.sheet [data-act^="c.mark|"]'), e('done'), T)]

out = {}
S = [job('S: 1 See your next chore and how many are left', True, e('Clean the fridge'), e('left')), job('S: 3 Mark it done (Done)', True, c(W + '.wfoot [data-act^="c.done|"]'), e('done'), T),
     job('S: 5 Undo from the toast', True, c(W + '.wfoot [data-act^="c.done|"]', True), c('.toast [data-act="undo"]'), e('Undone')),
     job('S: 4 Done with a note (tap the chore, type, Mark done)', False, c(W + '.nown'), f('#c-note', 'Used the good cloth'), c('.sheet [data-act^="c.mark|"]'), e('with your note'), T),
     job('S: 9 See how-to steps and supplies', True, c(W + '.nown'), e('How to do it'), e('Supplies'))]
out['s'] = S
M = common('M') + later_jobs('M'); out['m'] = M
L = common('L') + later_jobs('L') + fit('L') + people('L') + find('L'); out['l'] = L
Wd = common('Wide', TICK.replace('.wl:not', '.pcol .wl:not'), OPEN.replace('.wl:not', '.pcol .wl:not'), LATER.replace('.wl:not', '.pcol .wl:not')) + later_jobs('Wide', LATER.replace('.wl:not', '.pcol .wl:not')) + fit('Wide') + people('Wide') + find('Wide'); out['wide'] = Wd
T_ = common('Tall') + later_jobs('Tall') + [job('Tall: 10 See the other people\'s chores (Due for Sam, Done today)', True, e('Due for Sam'), e('Done today')), job('Tall: 10 Open Done and moved (More, Done today and moved)', True, c(W + '[data-act="c.menu|more"]'), c('.cm-menu [data-act="c.lists.open"]'), e('Moved to later'))] + fit('Tall') + [
  job('Tall: 6 Bring back (Moved to later list)', True, c(W + '[data-act^="c.back|"]'), e('is back for today'), T),
  job('Tall: 11 Find a chore: All chores tab, search, tap it, Do it now', False, c(W + '[data-act="c.tab|all"]'), f('#tall-q', 'bath'), c(W + '#tall-res .rowbtn'), c('.sheet [data-act^="c.mark|"]'), e('done'), T)]
out['tall'] = T_
# first run: no chores yet; pick rooms, tick, add (3 taps)
out['setup'] = [job('Setup: first run, pick your rooms, tick the kitchen, add the chores', False, c(W + '[data-act="c.setup.open"]'), c('.sheet [data-act="c.rm|kitchen"]'), e('Add '), c('.sheet [data-act="c.setup.save"]'), e('chores added'), T),
  job('Setup: the chores appear as soon as a room is ticked', False, c(W + '[data-act="c.setup.open"]'), c('.sheet [data-act="c.rm|bathroom"]'), e('Clean the toilet'), e('Bathroom')),
  job('Setup: add a chore by hand (First run, Add a chore, name, Add chore)', False, c(W + '[data-act="c.add.open"]'), f('#ad-n', 'Sweep the porch'), c('.sheet [data-act="c.add.save"]'), e('Sweep the porch added'), T)]
out['extra'] = [
  job('Fair share: see the split (More, Fair share)', False, MORE(), SHEET('c.fair.open'), e('Last 4 weeks'), e('Rotation')),
  job('Fair share: either person can hide it (More, Fair share, Hide)', False, MORE(), SHEET('c.fair.open'), c('.sheet [data-act="c.fair.hide|1"]'), e('hidden for you')),
  job('Fair share: show it again', False, MORE(), SHEET('c.fair.open', True), c('.sheet [data-act="c.fair.hide|1"]', True), c('.sheet [data-act="c.fair.hide|0"]'), e('Last 4 weeks')),
  job('Rotation: suggest fair rotation (needs the others to agree)', False, MORE(), SHEET('c.fair.open'), c('.sheet [data-act="c.rot.propose"]'), e('It starts when everyone agrees'), e('Not yet'), T),
  job('Reminders: switch off the reminder before due', False, MORE(), SHEET('c.rem.open'), c('.sheet [data-act="c.rem|before.on~0"]'), e('After it is due')),
  job('Reminders: change to remind 1 h before', False, MORE(), SHEET('c.rem.open'), c('.sheet [data-act="c.rem|before.minutes~60"]'), e('Quiet hours')),
  job('Automations: change a rule to Ask me', False, MORE(), SHEET('c.am.open'), c('.sheet [data-act="c.am|AUT-052~ask"]'), e('Rules')),
  job('Insights: see the three cards and open Why?', False, MORE(), SHEET('c.ins.open'), c('.sheet [data-act="c.why|C1"]'), e('Effort by week')),
  job('Add a chore (More, Add a chore, name, Add chore)', False, MORE(), SHEET('c.add.open'), f('#ad-n', 'Sweep the porch'), c('.sheet [data-act="c.add.save"]'), e('Sweep the porch added'), T),
  job('Add a chore with time, steps, supplies and a note (More, Add a chore, fill, Add chore)', False, MORE(), SHEET('c.add.open'), f('#ad-n', 'Wipe the shelf'), ff('#ad-t', '18:00'), ff('#ad-st', 'Clear it\nWipe it'), ff('#ad-su', 'Cloth, spray'), ff('#ad-no', 'Blue cloth'), c('.sheet [data-act="c.add.save"]'), e('Wipe the shelf added'), T),
  job('Edit a chore (tap it, Edit, change the name, Save changes)', False, c(W + '.wl:not(.done) .rowbtn'), c('.sheet [data-act^="c.edit.open|"]'), f('#ad-n', 'Defrost the big fridge'), c('.sheet [data-act="c.add.save"]'), e('saved'), T),
  job('Delete a chore, then Undo (tap it, Delete, Undo)', False, c(W + '.wl:not(.done) .rowbtn'), c('.sheet [data-act^="c.del|"]'), e('deleted'), c('.toast [data-act="undo"]'), e('Undone')),
  job('Pause chores for a trip (More, Pause, dates, Pause)', False, MORE(), SHEET('c.hold.open'), {"fill": ['#hd-f', '2026-12-20']}, {"fill": ['#hd-t', '2026-12-27']}, c('.sheet [data-act="c.hold.save"]'), e('Chores paused'), T),
  job('Merge the old lists (More, Merge old lists, Merge)', False, MORE(), SHEET('c.merge.open'), e('Your older Schedule list'), c('.sheet [data-act="c.merge.go"]'), e('Lists merged'), T),
]
# the app pages (History, People, Points, Seasons, Weather, Helper links, Link to Schedule, Connections), reached from More; run with ?history=1&svc=1&merge=1
PG = '.c-page '
def pc(a, setup=False): return c(PG + '[data-act="' + a + '"]', setup)
def once(j): j['once'] = True; return j
HIST = lambda: [MORE(), SHEET('c.page|history')]
HUB = lambda p: [MORE(), SHEET('c.page|hub'), pc('c.page|' + p)]
LOG = lambda: HIST() + [pc('c.hist.tab|log')]
PG_ = None
out['app'] = [
  job('History: performance, consistency and the heat map (More, History)', False, *HIST(), e('Consistency'), e('Activity'), e('Best day')),
  job('History: household pulse and room health (More, History)', False, *HIST(), e('Household pulse and room health')),
  job('History: weeks of consistency (8 to 12)', False, *HIST(), pc('c.hist.weeks|12'), e('12 weeks')),
  job('History: the completion log (More, History, Log)', False, *LOG(), e('Completion log'), e('Everyone')),
  job('History: search the log (More, History, Log, type)', False, *LOG(), ff('#hl-q', 'fridge'), e('.c-page .c-page-body :text("Clean the fridge")')),
  job('History: search by a person\'s name', False, *LOG(), ff('#hl-q', 'Sam'), e('.c-page .c-page-body :text("Sam")')),
  once(job('History: filter by person (Sam)', False, *LOG(), pc('c.hist.person|sam'), e('Completion log'))),
  job('History: filter by From and To dates', False, *LOG(), {"fill": ['#hl-f', '2026-12-01']}, {"fill": ['#hl-t', '2026-12-10']}, e('Completion log')),
  once(job('History: edit a record (Log, pencil, change the note, Save)', False, *LOG(), c(PG + '[data-act^="c.hist.edit|"]'), e('Edit this record'), ff('#he-n', 'Checked twice'), pc('c.hist.esave'), e('Record saved'), T)),
  once(job('History: delete one record, then Undo', False, *LOG(), c(PG + '[data-act^="c.hist.del|"]'), e('Record deleted'), c('.toast [data-act="undo"]'), e('Undone'))),
  once(job('History: select several and delete them, then Undo', False, *LOG(), pc('c.hist.select'), c(PG + '[data-act^="c.hist.pick|"]'), pc('c.hist.delsel'), e('deleted'), c('.toast [data-act="undo"]'), e('Undone'))),
  job('People: who I am, the look, everyone in the home (More, tools, People)', False, *HUB('people'), e('You are Alex'), e('Follows the Hub'), e('People in this home')),
  once(job('People: hand over Sam\'s chores, then Undo', False, *HUB('people'), pc('c.hand.pick|sam'), pc('c.hand.go|sam~alex'), e('handed to'), c('.toast [data-act="undo"]'), e('Undone'))),
  once(job('People: invite someone', False, *HUB('people'), pc('c.invite'), e('Invite code'))),
  once(job('Backup: save a copy (More, tools, Backup)', False, *HUB('backup'), pc('c.backup.save'), e('Backup saved'), T)),
  job('Backup: nothing to undo until a restore', False, *HUB('backup'), e('Nothing to undo')),
  once(job('Points: switch on, see them, switch the leaderboard on', False, *HUB('points'), pc('c.pts.on|1'), e('Leaderboard'), pc('c.pts.board|1'), e('This week'))),
  once(job('Seasons: give a chore a season, then Undo', False, *HUB('season'), ff('#ss\\.pick-q', 'fridge'), pc('c.ss.pick|c1'), pc('c.ss.preset|summer'), pc('c.ss.save'), e('rests out of season'), c('.toast [data-act="undo"]'), e('Undone'))),
  once(job('Seasons: add a project spread over weeks', False, *HUB('season'), ff('#pj-n', 'Autumn clean-up'), ff('#pj-j', 'Gutters'), {"fill": ['#pj-f', '2027-01-04']}, {"fill": ['#pj-t', '2027-02-20']}, e('1 job over'), pc('c.pj.add'), e('added over'), T)),
  once(job('Weather: Connections off, switch it on (More, tools, Connections)', False, *HUB('services'), e('Weather'), pc('c.svc.weather|1'), e('Switched on'), T)),
  job('Link to Schedule: open from the chore (tap it, Link to Schedule)', False, c(W + '.wl:not(.done) .rowbtn'), c('.sheet [data-act^="c.link.open|"]'), e('Blocks (tick every one that applies)'), e('Tidy up')),
  once(job('Link to Schedule: tick a block and save, then Undo', False, c(W + '.wl:not(.done) .rowbtn'), c('.sheet [data-act^="c.link.open|"]'), pc('c.link.tog|Alex~b1'), pc('c.link.save'), e('Link saved'), T, c('.toast [data-act="undo"]'), e('Undone'))),
]
out['appon'] = [
  once(job('Points: add a reward', False, *HUB('points'), ff('#rw-n', 'Movie night'), ff('#rw-c', '5'), pc('c.rw.add'), e('Movie night added'), T)),
  once(job('Weather: set the place, see what to move', False, *HUB('weather'), ff('#wx-a', '51.5'), ff('#wx-o', '-0.12'), pc('c.wx.place'), e('Outdoor chores'))),
  job('Helper links: the list (More, tools, Helper links)', False, *HUB('helpers'), e('Live links')),
  once(job('Helper links: make a link', False, *HUB('helpers'), ff('#hl-n', 'Cleaner'), c(PG + '[data-act^="c.hl.tog|"]'), pc('c.hl.create'), e('Link ready'), T)),
]
here = os.path.dirname(os.path.abspath(__file__))
for k, v in out.items():
    json.dump(v, open(os.path.join(here, f'chores-{k}.json'), 'w'), indent=1)
print({k: len(v) for k, v in out.items()})
