// Four made-up people for the 30-day simulation. No real data. A habit is {app, kind, at (minute of day)}: when this person usually does that thing themselves.
const h = (hm) => +hm.slice(0, 2) * 60 + +hm.slice(3);
export const PERSONAS = [
  { id: 'early-bird', tz: 'Europe/London', seed: 11, tone: 'gentle', cap: 4, quiet: { on: true, from: '21:30', to: '06:00' }, sleep: { bed: '21:30', wake: '06:00' }, volume: 1, respond: 0.7, focus: [],
    habits: [['training', 'workout', '06:30'], ['todo', 'digest', '07:00'], ['water', 'drink', '07:30'], ['diet', 'log', '08:15'], ['chores', 'evening', '17:00'], ['pledge', 'checkin', '20:00']] },
  { id: 'night-owl', tz: 'America/Chicago', seed: 22, tone: 'direct', cap: 5, quiet: { on: true, from: '01:00', to: '09:30' }, sleep: { bed: '01:30', wake: '09:30' }, volume: 1, respond: 0.6, focus: [['14:00', '16:00']],
    habits: [['todo', 'digest', '10:30'], ['water', 'drink', '13:00'], ['diet', 'log', '20:30'], ['training', 'workout', '19:00'], ['chores', 'evening', '22:00'], ['pledge', 'checkin', '23:30']] },
  { id: 'shift-worker', tz: 'Asia/Kolkata', seed: 33, tone: 'gentle', cap: 3, quiet: { on: true, from: '09:00', to: '17:00' }, sleep: { bed: '09:00', wake: '17:00' }, volume: 1, respond: 0.65, focus: [['22:00', '23:00']],
    habits: [['todo', 'digest', '17:30'], ['water', 'drink', '18:30'], ['diet', 'log', '19:30'], ['chores', 'evening', '08:00'], ['training', 'workout', '20:00'], ['grocery', 'list', '08:30']] },
  { id: 'busy-parent', tz: 'Europe/London', seed: 44, tone: 'direct', cap: 3, quiet: { on: true, from: '22:00', to: '06:30' }, sleep: { bed: '22:00', wake: '06:30' }, volume: 2, respond: 0.3, focus: [['09:00', '11:00'], ['14:00', '15:00']], pauseDay: 10,
    habits: [['todo', 'digest', '06:45'], ['water', 'drink', '12:30'], ['grocery', 'list', '18:15'], ['chores', 'evening', '19:30'], ['checklists', 'routine', '21:00'], ['diet', 'log', '12:45']] },
].map((p) => ({ ...p, habits: p.habits.map(([app, kind, at]) => ({ app, kind, at: h(at) })) }));
export const mulberry = (a) => () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// One day of notices the apps would send, as made-up sources. Times are minutes of day.
export function dayNotices(p, rnd, day, i) {
  const out = [], pick = (a, b) => a + Math.floor(rnd() * (b - a + 1)), ref = (x) => ({ id: `${day}:${x}` });
  const rep = (n) => Math.round(n * p.volume);
  for (let k = 0; k < rep(pick(3, 5)); k++) out.push({ app: 'todo', kind: 'task', priority: 'due', title: 'Call the plumber', ref: ref('t' + k), min: pick(8 * 60, 20 * 60) });
  for (let k = 0; k < rep(pick(1, 2)); k++) out.push({ app: 'chores', kind: 'chore', priority: 'due', title: 'Take the bins out', ref: ref('c' + k), min: pick(9 * 60, 19 * 60) });
  for (let k = 0; k < rep(pick(1, 2)); k++) out.push({ app: 'schedule', kind: 'event', priority: 'due', title: 'Team call', ref: ref('e' + k), min: pick(9 * 60, 18 * 60) });
  const [qh, qm] = p.quiet.from.split(':').map(Number), late = (qh * 60 + qm + 30) % 1440;
  out.push({ app: 'todo', kind: 'task', priority: 'due', title: 'Book the dentist', ref: ref('late'), min: late, late: true });   // lands inside quiet time, can wait until it ends
  if (i % 3 === 0) out.push({ app: 'budget', kind: 'bill', priority: 'due', title: 'Rent of 900 is due', ref: ref('b'), min: pick(9 * 60, 18 * 60), sensitive: true });
  if (rnd() < 0.12) out.push({ app: 'diet', kind: 'medicine', priority: 'safety', title: 'Take the evening tablet', ref: ref('m'), min: pick(8 * 60, 21 * 60), sensitive: true });
  for (const hb of p.habits) out.push({ app: hb.app, kind: hb.kind, priority: 'nudge', flex: true, title: 'Time for ' + hb.kind, ref: ref(hb.app + hb.kind) });
  for (let k = 0; k < rep(2); k++) out.push({ app: 'insights', kind: 'tip', priority: 'tip', flex: true, title: 'Sleep 6+ hours before gym days. You lift more when you do.', ref: ref('tip' + k) });
  if (p.volume > 1) for (let k = 0; k < 4; k++) out.push({ app: 'water', kind: 'extra' + k, priority: 'nudge', flex: true, title: 'Drink some water', ref: ref('w' + k) });
  return out;
}
