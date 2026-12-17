// "When does it happen" patterns: which part of the day or week holds most of something (X6 weekend meals out, X9 focus, To-Do weekdays).
import { RULES } from '../config.js';
import { daysBetween, weekday } from '../../time/civil.js';
import { plural } from '../wording.js';

// spec: {id, app, topic, question, key, kinds, partner, cross, slotOf(item)->name, expect?:{slot: share}, minItems, minWeeks, minShare, say:{slot:{headline, support, action}}, label, unit}
// A pattern is shown only when the busiest slot has at least minShare and stands out from an even spread (z test), so a few items never make a "habit".
export function slotDef(spec) {
  const Z = RULES.slots.z, minShare = spec.minShare || RULES.slots.minShare;
  return {
    id: spec.id, app: spec.app, topic: spec.topic, question: spec.question, cross: !!spec.cross,
    inputs: [{ key: spec.key, kinds: spec.kinds }], privacy: { partner: spec.partner || 'view' }, min: { items: spec.minItems, weeks: spec.minWeeks },
    measure(data, ctx) {
      const items = data[spec.key] || [];
      if (items.length < spec.minItems) return { needs: plural(spec.minItems - items.length, 'more ' + spec.unit, 'more ' + spec.unit + 's') };
      const first = items.reduce((m, x) => (x.date < m ? x.date : m), items[0].date), weeks = Math.floor(daysBetween(first, ctx.today) / 7);
      if (weeks < spec.minWeeks) return { needs: plural(spec.minWeeks - weeks, 'more week of records', 'more weeks of records') };
      const tot = {}, w = (x) => (x.value == null ? 1 : x.value); let sum = 0;
      for (const x of items) { const s = spec.slotOf(x); tot[s] = (tot[s] || 0) + w(x); sum += w(x); }
      const names = Object.keys(spec.expect || tot), top = names.sort((a, b) => (tot[b] || 0) - (tot[a] || 0))[0], share = (tot[top] || 0) / sum;
      const p = spec.expect ? spec.expect[top] : 1 / names.length, z = ((tot[top] || 0) - sum * p) / Math.sqrt(sum * p * (1 - p));
      const clear = share >= minShare && z >= Z && !!spec.say[top];
      return { tot, sum, top, share, z, clear, n: items.length, weeks, strength: clear ? Math.min(1, share) : 0, names: Object.keys(tot) };
    },
    outcomes: [
      { id: 'pattern', when: (f) => f.clear, headline: (f) => spec.say[f.top].headline, support: (f) => spec.say[f.top].support, action: (f) => spec.say[f.top].action },
      { id: 'none', when: () => true, headline: 'No clear pattern yet.', support: 'It is spread out across the ' + (spec.spread || 'week') + '.', action: spec.noneAction || { id: 'insights.open', label: 'Keep tracking it' } },
    ],
    why: (f) => ({
      numbers: [{ label: f.top, value: Math.round(f.share * 100) + '%', app: spec.app }],
      tables: [{ title: spec.label, cols: [spec.col || 'When', spec.unit === 'session' ? 'Sessions' : 'Count'], rows: f.names.map((n) => [n, f.tot[n]]) }],
      note: spec.cross ? 'From ' + f.n + ' ' + spec.unit + 's in ' + f.weeks + ' weeks. It may be linked to the time of day.' : 'From ' + f.n + ' ' + spec.unit + 's in ' + f.weeks + ' weeks.',
    }),
    noteOnly: false, basis: (f) => 'From ' + f.n + ' ' + spec.unit + 's in ' + f.weeks + ' weeks.', early: (f) => f.weeks < spec.minWeeks + 2,
  };
}
const hr = (x) => +String(x.time || '12:00').slice(0, 2);
const WD = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'];
const wdOf = (x) => weekday(x.date);                                        // civil weekday, 0 = Sunday: no clock, no zone

export const X6 = slotDef({ id: 'X6', app: 'budget', topic: 'Spending and plan', question: 'When do my meals out add up?', key: 'eatingOut', kinds: ['transactions', 'diary'], partner: 'never', cross: true,
  slotOf: (x) => (wdOf(x) === 0 || wdOf(x) === 6 ? 'Weekend' : 'Weekdays'), expect: { Weekend: 2 / 7, Weekdays: 5 / 7 }, minItems: RULES.cross.weekend.minItems, minWeeks: RULES.cross.weekend.minWeeks, minShare: RULES.cross.weekend.minShare,
  unit: 'meal out', label: 'Meals out', say: { Weekend: { headline: 'Plan your weekend meals.', support: 'Most of your meals out fall on weekends.', action: { id: 'diet.planMeals', label: "Plan Saturday's dinner", params: { day: 'sat' } } } } });
const part = (x) => (hr(x) < 12 ? 'Morning' : hr(x) < 17 ? 'Afternoon' : 'Evening');
export const X9 = slotDef({ id: 'X9', app: 'clock', topic: 'Focus', question: 'When do I focus best?', key: 'focus', kinds: ['focusSessions', 'tasks'], partner: 'view', cross: true,
  slotOf: part, expect: { Morning: 1 / 3, Afternoon: 1 / 3, Evening: 1 / 3 }, minItems: RULES.cross.focus.minItems, minWeeks: RULES.cross.focus.minWeeks, unit: 'session', label: 'Focus by time of day', spread: 'day',
  say: { Morning: { headline: 'Block your mornings for focus.', support: 'You finish most focus time before noon.', action: { id: 'clock.blockMorning', label: 'Block 9:00 for focus', params: { time: '09:00' } } },
    Afternoon: { headline: 'Block your afternoons for focus.', support: 'You finish most focus time after lunch.', action: { id: 'clock.blockAfternoon', label: 'Block 14:00 for focus', params: { time: '14:00' } } },
    Evening: { headline: 'Block your evenings for focus.', support: 'You finish most focus time late in the day.', action: { id: 'clock.blockEvening', label: 'Block 18:00 for focus', params: { time: '18:00' } } } } });
export const O1 = slotDef({ id: 'O1', app: 'todo', topic: 'Tasks', question: 'When do I finish tasks?', key: 'doneTasks', kinds: ['tasks'], partner: 'view',
  slotOf: (x) => WD[wdOf(x)], minItems: RULES.other.todoItems, minWeeks: RULES.other.todoWeeks, unit: 'task', label: 'Tasks finished by weekday', col: 'Day',
  say: Object.fromEntries(WD.map((d) => [d, { headline: 'Plan heavy tasks on ' + d + '.', support: 'You finish the most tasks then.', action: { id: 'schedule.open', label: 'Plan the week', params: { weekday: d } } }])) });
export const SLOTS = [X6, X9, O1];
