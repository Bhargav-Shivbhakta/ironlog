#!/usr/bin/env python3
"""Writes tools/test/jobs/water-{s,m,l,wide,tall}.json: the Water core jobs (docs/design-system/core-jobs-2.md section 15) with real clicks and tap counts.
Run: node tools/test/training-taps.js tools/test/jobs/water-l.json --page "features/water/dev.html?widgets=water:L" --widths 390,820,1440   (the tool is generic)"""
import json, os
W = '.widget[data-type="water"] '
def c(sel, setup=False): return {"click": sel, **({"setup": True} if setup else {})}
def job(name, taps, daily, *steps): return {"name": name, "taps": taps, "daily": daily, "steps": list(steps)}
tail = [{"toast": True}]
def add(size, glass='wt.add|250|Glass'):
    return job(f"{size}: log a drink with a named button", 1, True, c(W + f'[data-act="{glass}"]'), {"expect": "logged"}, *tail)
custom = lambda size: job(f"{size}: log a custom amount (+, then Log)", 2, True, c(W + '[data-act="wt.custom"]'), c('.sheet [data-act="wt.clog"]'), {"expect": "logged"}, *tail)
drank = lambda size: job(f"{size}: mark the planned drink drunk (Drank it)", 1, True, c(W + '[data-act^="wt.plan|"]'), {"expect": "drink logged"}, *tail)
L = [add('L'), custom('L'), drank('L'),
  job("L: plan a drink at a time (plan line, Add to plan)", 2, False, c(W + '[data-act="wt.planopen"]'), c('.sheet [data-act="wt.addplan"]'), {"expect": "Planned 250"}, *tail),
  job("L: snooze the next drink", 1, True, c(W + '[data-act="wt.snooze"]'), {"expect": "moved to"}, *tail),
  job("L: skip the next drink", 1, True, c(W + '[data-act="wt.skip"]'), {"expect": "skipped"}, *tail),
  job("L: undo the last drink (Undo button)", 1, True, c(W + '[data-act="wt.undo"]'), {"expect": "Last drink removed"}, *tail),
  job("L: undo from the toast after a drink", 2, True, c(W + '[data-act="wt.add|250|Glass"]'), c('.toast [data-act="undo"]'), {"expect": "Undone"}),
  job("L: auto-plan the rest of the day", 1, False, c(W + '[data-act="wt.auto"]'), {"expect": "planned"}, *tail),
  job("L: reminders on or off (bell)", 1, False, c(W + '[data-act="wt.bell"]'), {"expect": "Reminders"}, *tail),
  job("L: see pace and streak (no tap)", 0, True, {"expect": "-day streak"}),
  job("L: see the last 30 days (7-day bars)", 1, False, c(W + '[data-act="wt.days"]'), {"expect": "Last 30 days"}),
  job("L: open the water insights (30 days, Insights)", 2, False, c(W + '[data-act="wt.days"]'), c('.sheet [data-act="wt.insights"]'), {"expect": "Did I drink enough?"}),
  job("L: change units to oz (plan, settings, oz)", 3, False, c(W + '[data-act="wt.planopen"]'), c('.sheet [data-act="wt.settings"]'), c('.sheet [data-act="wt.unit|oz"]'), {"expect": "oz"}),
  job("L: switch on the hot-day goal (plan, settings, switch): says plainly it is not available", 3, False, c(W + '[data-act="wt.planopen"]'), c('.sheet [data-act="wt.settings"]'), c('.sheet [data-act="wt.set|weatherGoal"]'), {"expect": "Not available"})]
M = [add('M'), custom('M'), drank('M')]
S = [add('S')]
S[0]["steps"][0] = c(W + '[data-act^="wt.add|"]')
T = [add('Tall'), custom('Tall'), drank('Tall'),
  job("Tall: tick a planned drink in the list", 1, True, c(W + '[data-act^="wt.ptick|"]:not([aria-pressed="true"])'), {"expect": "drink logged"}, *tail),
  job("Tall: untick a drunk drink", 1, True, c(W + '[data-act^="wt.ptick|"][aria-pressed="true"]'), {"expect": "unticked"}, *tail),
  job("Tall: plan a drink (Plan a drink, Add to plan)", 2, False, c(W + '[data-act="wt.planopen"]'), c('.sheet [data-act="wt.addplan"]'), {"expect": "Planned 250"}, *tail),
  job("Tall: see the household total (no tap)", 0, True, {"expect": "Together"}),
  job("Tall: snooze the next drink", 1, True, c(W + '[data-act="wt.snooze"]'), {"expect": "moved to"}, *tail),
  job("Tall: auto-plan", 1, False, c(W + '[data-act="wt.auto"]'), {"expect": "planned"}, *tail),
  job("Tall: reminders (bell)", 1, False, c(W + '[data-act="wt.bell"]'), {"expect": "Reminders"}, *tail)]
Wd = [add('Wide'), custom('Wide'), drank('Wide'),
  job("Wide: see the last 30 days (chart is in the widget, no tap)", 0, True, {"expect": "Goal"}),
  job("Wide: step to the earlier 30 days (chart Back)", 1, False, c(W + '[data-act="wt.dnav|1"]'), {"expect": "Goal"}),
  job("Wide: plan a drink", 2, False, c(W + '[data-act="wt.planopen"]'), c('.sheet [data-act="wt.addplan"]'), {"expect": "Planned 250"}, *tail),
  job("Wide: auto-plan", 1, False, c(W + '[data-act="wt.auto"]'), {"expect": "planned"}, *tail)]
d = os.path.dirname(os.path.abspath(__file__))
for n, j in [('s', S), ('m', M), ('l', L), ('wide', Wd), ('tall', T)]: json.dump(j, open(os.path.join(d, f'water-{n}.json'), 'w'), indent=1)
print('jobs written:', {n: len(j) for n, j in [('s', S), ('m', M), ('l', L), ('wide', Wd), ('tall', T)]})
