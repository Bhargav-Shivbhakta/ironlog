#!/usr/bin/env python3
"""Writes the Training job files: python3 tools/test/jobs/make-training-jobs.py
Each job is {name, taps, daily, steps}. A step is {click}, {fill:[sel,text]}, {expect}, {toast}. A click marked "setup" is a prerequisite
(for example a check-in first), not part of the job, and is not counted. taps = number of counted clicks from Today (typing is not a tap).
tools/test/ui-check.js runs the same file (extra keys are ignored); tools/test/training-taps.js also counts taps and fails a daily job over 2."""
import json, os
W = '.widget[data-type="training"]'
c = lambda s, setup=False: ({'click': s, 'setup': True} if setup else {'click': s})
e = lambda s: {'expect': s}
f = lambda s, t: {'type': [s, t]}      # real keystrokes (see tools/test/lib/jobs.js)
T = {'toast': True}
CK = [c(W + ' .cichip', True), c('.sheet [data-act="t.ck.save"]', True), e('Checked in')]
MORE = lambda: c(W + ' [data-act="t.sheet|more"]')
EXN = lambda: c(W + ' .exname')
def job(name, steps, daily=True, no=None, once=False):
    taps = sum(1 for s in steps if 'click' in s and not s.get('setup') and not s.get('undo'))      # an Undo tap on a toast is not part of the job (tools/test/lib/taps.js)
    steps = [{'wait': 3500}] + steps      # the full widget loads after first paint; ui-check (unlike training-taps) does not wait for it
    return {'name': (f'{no} ' if no else '') + name, 'taps': taps, 'daily': daily, **({'once': True} if once else {}), 'fresh': True, 'see': W, 'steps': steps}
L = [
 job('See today\'s workout and whether it is logged', [e(W + ' .exname'), e(W + ' .setrow')], no=1),
 job('See readiness and its reasons', CK + [c(W + ' .rchip'), e('Why'), e('.sheet .row-title:has-text("Sleep")')], no=2),
 job('Preview the whole workout', [EXN(), e('Tap an exercise to go to it'), e('Overhead press')], no=3),
 job('Swap today for another day', [MORE(), c('.sheet [data-act="t.sheet|swap"]'), c('.sheet [data-act^="t.swap|"]'), e('Today is now'), T], daily=False, no=4),
 job('Take a rest day', [MORE(), c('.sheet [data-act="t.sheet|swap"]'), c('.sheet [data-act="t.restday"]'), e('rest day'), T], daily=False, no=4),
 job('Back to the plan after a swap', [MORE(), c('.sheet [data-act="t.sheet|swap"]', True), c('.sheet [data-act="t.restday"]', True), e('rest day'), c(W + ' [data-act="t.plan"]'), e('Back to the plan')], daily=False, no=4),
 job('Daily check-in, filled in from yesterday, then Save', [c(W + ' .cichip'), e('#ck-w'), c('.sheet [data-act="t.ck.save"]'), e('Checked in'), T], no=5),
 job('See today\'s goals', CK + [c(W + ' .rchip'), e('Today\'s goals'), e('Protein')], no=6),
 job('See own and partner\'s streak', CK + [c(W + ' .rchip'), e('.sheet >> text=Streaks'), e('.sheet >> text=Sam')], no=7),
 job('Log a set', [c(W + ' .setrow.cur .tick'), e('set 1 logged'), T], no=8),
 job('Log effort for the set', [c(W + ' .setrow.cur .tick'), c(W + ' [data-act="t.eff|Good"]'), e('good'), T], no=9),
 job('See last time and set dots', [e(W + ' .dots'), e(W + ' .exname small')], no=10),
 job('Add a set, take it away', [c(W + ' [data-act="t.addset"]'), e('Set 5 added'), c(W + ' [data-act="t.rmset"]'), e('Set 5 removed')], no=11),
 job('Next exercise', [c(W + ' [data-act="t.go|1"]'), e(W + ' .exname[aria-label^="Overhead press"]')], no=12),
 job('Save with sets missing: warning, Save anyway, finished sheet', [c(W + ' .setrow.cur .tick', True), c(W + ' [data-act="t.save"]'), e('Save now?'), c('.sheet [data-act="t.save.force"]'), e('Next time'), T], no=13),
 job('Switch an exercise to lb', [EXN(), c('.sheet [data-act="t.unit|lb"]'), e('in lb'), T], daily=False, no=14),
 job('New best on a set', [f(W + ' .setrow.cur input[data-chg^="w|"]', '200'), c(W + ' .setrow.cur .tick'), e('New best'), T], no=15),
 job('Start, finish and see the summary with next-time tips', [c(W + ' .setrow.cur .tick', True), c(W + ' [data-act="t.save"]'), c('.sheet [data-act="t.save.force"]'), e('Push day done'), e('Next time')], no=15),
 job('Rest timer starts, +15 s', [c(W + ' .setrow.cur .tick'), e(W + ' .rest [data-rest]'), c(W + ' [data-act="t.rest.add"]'), e(W + ' [data-rest]')], no=16),
 job('Rest timer: skip', [c(W + ' .setrow.cur .tick', True), c(W + ' [data-act="t.rest.skip"]'), e(W + ' [data-act="t.addset"]')], no=16),
 job('Plate calculator', [EXN(), c('.sheet [data-act="t.sheet|plates"]'), e('Each side'), e('bar 20 kg')], daily=False, no=17),
 job('Skip an exercise', [c(W + ' [data-act="t.skip"]'), e('skipped today'), T], no=18),
 job('Remove an exercise for today', [EXN(), c('.sheet [data-act="t.remove"]'), e('removed for today'), T], no=18),
 job('Add a custom exercise for today', [EXN(), c('.sheet [data-act="t.sheet|add"]'), f('#ad-n', 'Lateral raise'), c('.sheet [data-act="t.add.save"]'), e('added to today'), T], daily=False, no=19),
 job('Warm-up checklist', [c(W + ' .wl.warm'), c('.sheet [data-act="t.warm|0"]'), e('Warm-up 1 of'), T], no=20),
 job('Change a target (steps)', CK + [c(W + ' .rchip'), c('.sheet [data-act="t.tg|Steps"]'), f('#tg-v', '12000'), c('.sheet [data-act="t.tg.save"]'), e('Steps target is now 12,000'), T], daily=False, no=31),
 job('Move the programme start date', [MORE(), c('.sheet [data-act="t.sheet|start"]'), {'fill': ['#st-d', '2026-01-05']}, c('.sheet [data-act="t.st.save"]'), e('Programme starts'), T], daily=False, no=30),
 job('Period plan after the check-in', [c(W + ' [data-act="t.sheet|checkin"]'), c('.sheet [data-act="t.ck.seg|Night"]', True), c('.sheet [data-act="t.ck.period"]', True), c('.sheet [data-act="t.ck.save"]'), e('Checked in'), T], daily=False, no=61),
 job('Create a programme day (set-up, once)', [MORE(), c('.sheet [data-act="t.sheet|programme"]'), c('.sheet [data-act="t.pg.day|Saturday"]'), f('#pd-n', 'Full body'), f('#pd-e', 'Goblet squat'), c('.sheet [data-act="t.pg.exadd"]'), e('Goblet squat'), c('.sheet [data-act="t.sheet|programme"]'), c('.sheet [data-act="t.pg.save"]'), e('saved'), T], daily=False, no=70, once=True),
 job('Swap an exercise for a like-for-like one', [EXN(), c('.sheet [data-act^="t.pick.go|"]'), e('swapped for'), T], daily=False, no=6),
 job('Find an exercise in the library and read how', [MORE(), c('.sheet [data-act="t.sheet|library"]'), c('.sheet [data-act^="t.lib.open|"]'), e('How to'), T], daily=False, no=71),
 job('Quick workout for 20 minutes', [MORE(), c('.sheet [data-act="t.sheet|quick"]'), c('.sheet [data-act="t.quick|20"]'), e('Quick workout: about'), T], daily=False, no=73),
 job('Export my workouts as a file', [MORE(), c('.sheet [data-act="t.sheet|csv"]'), c('.sheet [data-act="t.csv.x|lift"]'), e('rows saved as'), T], daily=False, no=74),
 job('Turn on Strava import (off until keys)', [MORE(), c('.sheet [data-act="t.sheet|connect"]'), c('.sheet [data-act^="t.provider|strava"]'), e('Waiting for keys'), T], daily=False, no=75),
 job('See my circle', [MORE(), c('.sheet [data-act="t.sheet|circle"]'), e('My circle'), T], daily=False, no=72),
 job('Log cardio, filled in from last time', [c(W + ' [data-act="t.sheet|cardio"]'), e('About'), c('.sheet [data-act="t.cd.save"]'), e('saved'), T], no=21),
 job('Remove a cardio session logged today', [c(W + ' [data-act="t.sheet|cardio"]', True), c('.sheet [data-act="t.cd.save"]', True), e('saved'), {'wait': 9000}, c(W + ' [data-act="t.sheet|cardio"]'), c('.sheet [data-act="t.cd.rm|0"]'), e('removed'), T], no=21),
 job('Guided session opens', [MORE(), c('.sheet [data-act="t.sheet|guided"]'), e('Log set 1'), e('Exercise 1 of 5')], no=22),
 job('Log a set in the guided session', [MORE(), c('.sheet [data-act="t.sheet|guided"]', True), c('.sheet [data-act="t.fl.log"]'), e('logged'), T], no=22),
 job('Set type: warm-up', [c(W + ' .setrow.cur button.n'), c('.sheet [data-act="t.settype|warmup"]'), e('warm-up'), T], no='new'),
 job('Set effort number (RPE)', [c(W + ' .setrow.cur button.n'), c('.sheet [data-act="t.rpe|8"]'), e('RPE 8'), T], no='new'),
 job('Superset with the next exercise', [EXN(), c('.sheet input[data-act^="t.superset"]'), e('are a superset'), T], no='new'),
 job('Next weights prefilled, with the reason', [EXN(), e('Next time'), e('Keep')], no='new'),
 job('Insights: plain advice', [MORE(), c('.sheet [data-act="t.sheet|insights"]'), e('Take it easy today.'.replace('Take it easy today.', 'Strength')), e('Why?')], no='new'),
 job('Insights: numbers behind Why?', [MORE(), c('.sheet [data-act="t.sheet|insights"]', True), c('.sheet [data-act="t.why|strength"]'), e('Warm-up sets left out')], daily=False, no='new'),
 job('Undo the last set', [c(W + ' .setrow.cur .tick'), c('.toast [data-act="undo"]'), e('Undone')], no='new'),

 job('Log a past day\'s workout', [MORE(), c('.sheet [data-act="t.sheet|day"]'), c('.sheet [data-act^="t.day.open|"]'), e(W + ' [data-act="t.day.today"]')], daily=False, no=60),
 job('Cool-down, rules and next-time tags in the workout', [EXN(), e('Cool-down'), e('Compound')], no=83),
 job('Steps breakdown under cardio', [c(W + ' [data-act="t.sheet|cardio"]', True), c('.sheet [data-act="t.cd.save"]', True), e('saved'), c(W + ' [data-act="t.sheet|cardio"]'), e('Steps breakdown')], no=106),
 job('Watch details with pace, effort and notes', [c(W + ' [data-act="t.sheet|cardio"]'), c('.sheet [data-act="t.cd.watch"]'), f('#cd-el', '40'), f('#cd-pa', '11:00 /km'), f('#cd-no', 'felt fine'), c('.sheet [data-act="t.cd.save"]'), e('saved'), T], daily=False, no=103),
 job('Delete a set in the middle', [c(W + ' .setrow.cur button.n'), c('.sheet [data-act^="t.delset|"]'), e('Set 1 deleted'), T], no=67),
 job('Guided: change unit, clear, add a set', [c(W + ' [data-act="t.sheet|more"]', True), c('.sheet [data-act="t.sheet|guided"]', True), c('.sheet [data-act="t.unit|lb"]'), c('.sheet [data-act="t.fl.clear"]'), c('.sheet [data-act="t.fl.add"]'), e('Set 5 added')], daily=False, no=123),
 job('Guided: end without saving asks first', [MORE(), c('.sheet [data-act="t.sheet|guided"]', True), c('.sheet [data-act="t.fl.log"]', True), c('.sheet [data-act="t.fl.end"]'), e('End without saving?'), c('.sheet [data-act="t.fl.end.force"]'), e('Session ended'), T], daily=False, no=121),
 job('Add a timed exercise every week', [EXN(), c('.sheet [data-act="t.sheet|add"]'), f('#ad-n', 'Plank'), c('.sheet [data-act="t.add.set|unit|sec"]', True), c('.sheet [data-act="t.add.set|keep|every"]', True), c('.sheet [data-act="t.add.save"]'), e('added every'), T], daily=False, no=79),
 job('Remove an exercise for good, and undo', [EXN(), c('.sheet [data-act="t.remove.good"]'), e('removed from'), c('.toast [data-act="undo"]'), e('Undone')], daily=False, no=81),
 job('Preview another day without swapping', [MORE(), c('.sheet [data-act="t.sheet|swap"]'), c('.sheet [data-act^="t.sheet|preview|"]'), e('Do this today')], daily=False, no=34),
 job('Check in for a past day', CK[:0] + [c(W + ' .cichip'), {'fill': ['.sheet [data-chg="ck.date"]', '2026-01-10']}, {'wait': 500}, c('.sheet [data-act="t.ck.save"]'), e('Saved for'), T], daily=False, no=40),
 job('Undo the check-in', [c(W + ' .cichip', True), c('.sheet [data-act="t.ck.save"]', True), c('.toast [data-act="undo"]'), e('Undone'), e(W + ' .cichip')], no=52),
 job('Back up everything', [MORE(), c('.sheet [data-act="t.sheet|csv"]'), c('.sheet [data-act="t.bk.x"]'), e('records saved as'), T], daily=False, no=210),
]
M = [
 job('M: Check in, then Save', [c(W + ' [data-act="t.sheet|checkin"]'), c('.sheet [data-act="t.ck.save"]'), e('Checked in'), T], no='M'),
 job('M: Start guided in one tap (after the check-in)', [c(W + ' [data-act="t.sheet|checkin"]', True), c('.sheet [data-act="t.ck.save"]', True), e('Checked in'), {'wait': 8000}, c(W + ' [data-act="t.sheet|guided"]'), e('Log set 1')], no='M'),
 job('M: Log set in one tap', [c(W + ' [data-act="t.sheet|checkin"]', True), c('.sheet [data-act="t.ck.save"]', True), e('Checked in'), c(W + ' [data-act="t.sheet|guided"]', True), c('.sheet [data-act="t.fl.log"]', True), c('.sheet [data-act="sheet.close"]', True), c(W + ' [data-act="t.logset"]'), e('logged'), T], no='M'),
 job('M: Preview', [c(W + ' [data-act="t.sheet|workout"]'), e('Tap an exercise to go to it')], no='M'),
 job('M: Goals from the ring', [c(W + ' .ringbtn'), e('Today\'s goals')], no='M'),
]
S = [
 job('S: Check in, then Save', [c(W + ' [data-act="t.sheet|checkin"]'), c('.sheet [data-act="t.ck.save"]'), e('Checked in'), T], no='S'),
 job('S: Start (after the check-in)', [c(W + ' [data-act="t.sheet|checkin"]', True), c('.sheet [data-act="t.ck.save"]', True), e('Checked in'), {'wait': 8000}, c(W + ' [data-act="t.sheet|guided"]'), e('Log set 1')], no='S'),
]
TALL = [
 job('Tall: goal rings open the goals', [c(W + ' .goal'), e('Today\'s goals')], no='T'),
 job('Tall: logger and up-next list on the page', [e(W + ' .goals'), e(W + ' .setrow.cur'), e(W + ' .streak'), c(W + ' .setrow.cur .tick'), e('set 1 logged')], no='T'),
 job('Tall: jump to an exercise in the list', [c(W + ' .jump.xr-on'), e(W + ' .exname[aria-label^="Overhead press"]')], no='T'),
]
WIDE = [
 job('Wide: readiness line opens the check-in', [c(W + ' .rline'), e('Check in')], no='W'),
 job('Wide: list on the left, logger on the right', [e(W + ' .wide-l'), e(W + ' .wide-r .setrow.cur'), c(W + ' .wide-r .setrow.cur .tick'), e('set 1 logged')], no='W'),
 job('Wide: ⋯ is there', [c(W + ' [data-act="t.sheet|more"]'), e('Preview the workout')], no='W'),
]
out = os.path.dirname(os.path.abspath(__file__))
for n, v in (('training-core', L), ('training-m', M), ('training-s', S), ('training-tall', TALL), ('training-wide', WIDE)):
    json.dump(v, open(f'{out}/{n}.json', 'w'), indent=1)
print({n: len(v) for n, v in (('core', L), ('m', M), ('s', S), ('tall', TALL), ('wide', WIDE))})
