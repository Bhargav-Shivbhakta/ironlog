// One card each for Schedule, Clock, Grocery, Calendar, Notes (analytics-ten.md §3.7).
import { RULES } from '../config.js';
import { plural, nm } from '../wording.js';

const O = RULES.other, act = (id, label, params) => ({ id, label, params: params || {} });
// data.tomorrow = {plannedMin, freeMin}
export const K1 = {
  id: 'K1', app: 'schedule', topic: 'Tomorrow', question: 'Is tomorrow too full?',
  inputs: [{ key: 'tomorrow', kinds: ['routines', 'events', 'tasks'] }], privacy: { partner: 'view' }, min: O,
  measure(data) { const t = data.tomorrow; if (!t || !(t.freeMin > 0)) return { needs: 'A plan for tomorrow' }; return { t, load: t.plannedMin / (t.plannedMin + t.freeMin), n: 1 }; },
  outcomes: [
    { id: 'full', when: (f) => f.load >= O.scheduleFull, headline: 'Tomorrow is full.', support: 'Moving one thing keeps it light.', action: act('schedule.moveOne', 'Move one') },
    { id: 'ok', when: () => true, headline: 'Tomorrow looks calm.', support: 'You have room to spare.', action: act('schedule.open', 'Open your plan') },
  ],
  why: (f) => ({ numbers: [{ label: 'Planned', value: Math.round(f.t.plannedMin / 60 * 10) / 10 + ' h', app: 'schedule' }], tables: [{ title: 'Tomorrow', cols: ['', 'Hours'], rows: [['Planned', Math.round(f.t.plannedMin / 6) / 10], ['Free', Math.round(f.t.freeMin / 6) / 10]] }], note: '' }),
  basis: () => 'From your plan for tomorrow.',
};
// data.clock = {weeks, thisWeekMin, lastWeekMin}
export const K2 = {
  id: 'K2', app: 'clock', topic: 'Focus', question: 'Am I focusing more?',
  inputs: [{ key: 'clock', kinds: ['focusSessions'] }], privacy: { partner: 'view' }, min: O,
  measure(data) {
    const c = data.clock; if (!c) return { needs: 'A few focus sessions' };
    if (c.weeks < O.clockWeeks) return { needs: plural(O.clockWeeks - c.weeks, 'more week of focus', 'more weeks of focus') };
    return { c, diff: c.thisWeekMin - c.lastWeekMin, n: c.weeks };
  },
  outcomes: [
    { id: 'more', when: (f) => f.diff > 0, headline: 'A good focus week.', support: 'You focused more than last week.', action: act('clock.blockFocus', 'Block time for focus') },
    { id: 'less', when: () => true, headline: 'A lighter focus week.', support: 'Even a short block helps.', action: act('clock.blockFocus', 'Block time for focus') },
  ],
  why: (f) => ({ numbers: [{ label: 'This week', value: Math.round(f.c.thisWeekMin / 6) / 10 + ' h', app: 'clock' }, { label: 'Last week', value: Math.round(f.c.lastWeekMin / 6) / 10 + ' h', app: 'clock' }],
    tables: [{ title: 'Focus time', cols: ['', 'Hours'], rows: [['This week', Math.round(f.c.thisWeekMin / 6) / 10], ['Last week', Math.round(f.c.lastWeekMin / 6) / 10]] }], note: '' }),
  basis: (f) => 'From ' + f.n + ' weeks.',
};
// data.groceryCats = {weeks, cats:[{name, spent}]}
export const K3 = {
  id: 'K3', app: 'grocery', topic: 'Shopping', question: 'Where does the grocery money go?',
  inputs: [{ key: 'groceryCats', kinds: ['shopLines', 'shopWeeks'] }], privacy: { partner: 'view' }, min: O,
  measure(data) {
    const g = data.groceryCats; if (!g || !g.cats || !g.cats.length) return { needs: 'A few shopping trips' };
    if (g.weeks < O.groceryWeeks) return { needs: plural(O.groceryWeeks - g.weeks, 'more week of shopping', 'more weeks of shopping') };
    const sum = g.cats.reduce((s, c) => s + c.spent, 0), top = g.cats.slice().sort((a, b) => b.spent - a.spent)[0];
    return { cats: g.cats, top, share: sum > 0 ? top.spent / sum : 0, sum, n: g.weeks };
  },
  outcomes: [
    { id: 'top', when: (f) => f.share >= O.groceryShare, headline: (f) => 'Most of your money goes on ' + nm(f.top.name, 18).toLowerCase() + '.', support: 'A look at that part of the list may help.', action: act('grocery.open', 'Review the list') },
    { id: 'even', when: () => true, headline: 'Your shopping is well spread.', support: 'No one part of the list stands out.', action: act('grocery.open', 'Open your list') },
  ],
  why: (f) => ({ numbers: [{ label: f.top.name, value: Math.round(f.share * 100) + '%', app: 'grocery' }], tables: [{ title: 'Spend by part of the list', cols: ['Part', 'Spent'], rows: f.cats.map((c) => [c.name, Math.round(c.spent)]) }], note: '' }),
  basis: (f) => 'From ' + f.n + ' weeks of shopping.',
};
// data.week = {days:[{weekday: 'Thursday', events}]} the next 7 days
export const K4 = {
  id: 'K4', app: 'calendar', topic: 'This week', question: 'Which day is busiest?',
  inputs: [{ key: 'calWeek', kinds: ['events'] }], privacy: { partner: 'view' }, min: O,
  measure(data) {
    const days = (data.calWeek && data.calWeek.days) || [], total = days.reduce((s, d) => s + d.events, 0);
    if (total < O.busyEvents) return { needs: plural(O.busyEvents - total, 'more event this week', 'more events this week') };
    const top = days.slice().sort((a, b) => b.events - a.events)[0];
    return { days, top, total, n: total };
  },
  outcomes: [{ id: 'busy', when: () => true, headline: (f) => f.top.weekday + ' is your busiest day.', support: 'Keep the rest of that day light.', action: act('calendar.open', 'Open your week') }],
  why: (f) => ({ numbers: [{ label: f.top.weekday, value: f.top.events + ' events', app: 'calendar' }], tables: [{ title: 'Events by day', cols: ['Day', 'Events'], rows: f.days.map((d) => [d.weekday, d.events]) }], note: '' }),
  basis: (f) => 'From ' + f.n + ' events this week.',
};
// data.notes = {pinned, oldestPinnedDays}
export const K5 = {
  id: 'K5', app: 'notes', topic: 'Pinned notes', question: 'Are my pinned notes piling up?',
  inputs: [{ key: 'notes', kinds: ['notes'] }], privacy: { partner: 'view' }, min: O,
  measure(data) { const n = data.notes; if (!n) return { needs: 'A few notes' }; return { n: n.pinned, pinned: n.pinned }; },
  outcomes: [
    { id: 'many', when: (f) => f.pinned >= O.pinnedMany, headline: 'Your pinned notes are piling up.', support: 'Unpin the ones you are done with.', action: act('notes.tidy', 'Tidy pinned notes') },
    { id: 'ok', when: () => true, headline: 'Your pinned notes look tidy.', support: 'Just the ones that matter.', action: act('notes.open', 'Open your notes') },
  ],
  why: (f) => ({ numbers: [{ label: 'Pinned', value: String(f.pinned), app: 'notes' }], tables: [], note: '' }),
  basis: (f) => 'From ' + plural(f.pinned, 'pinned note', 'pinned notes') + '.',
};
export const OTHER = [K1, K2, K3, K4, K5];
