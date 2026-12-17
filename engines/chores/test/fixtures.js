// Made-up sample data for the Chores engine tests. No personal values.
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const PEOPLE = ['Alex', 'Sam'];
const NAMES = ['Mop the floor', 'Sweep the hall', 'Dust the shelves', 'Take out the bins', 'Laundry', 'Deep clean the oven', 'Wash the dishes', 'Cook dinner', 'Clean the bathroom', 'Wipe the counters', 'Grocery order', 'Restock the pantry', 'Water the plants', 'Change the sheets', 'Clean the windows', 'Basin scrub', 'Washroom', 'Recycling'];
const pad = (n) => String(n).padStart(2, '0');
export const key = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
export function addDaysUTC(k, n) { const [y, m, d] = k.split('-').map(Number), t = new Date(Date.UTC(y, m - 1, d + n)); return key(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()); }
// n random chores around `today`, every field the live code reads
export function randomChores(r, today, n = 40, people = PEOPLE) {
  const pick = (a) => a[Math.floor(r() * a.length)], out = [];
  for (let i = 0; i < n; i++) {
    const ft = pick(['daily', 'everyNDays', 'everyNDays', 'specificDays', 'asNeeded']);
    const c = { id: 'c' + i, name: pick(NAMES) + (i > 17 ? ' ' + i : ''), freqType: ft, assignedTo: r() < 0.2 ? people.slice() : [pick(people)], lastCompleted: r() < 0.3 ? null : addDaysUTC(today, -Math.floor(r() * 40)), notes: null };
    if (ft === 'everyNDays') c.freqDays = 1 + Math.floor(r() * 20);
    if (ft === 'specificDays') c.days = [0, 1, 2, 3, 4, 5, 6].filter(() => r() < 0.3);
    if (r() < 0.15) c.dueOverride = addDaysUTC(today, Math.floor(r() * 10) - 3);
    if (r() < 0.2) c.startDate = addDaysUTC(today, Math.floor(r() * 60) - 30);
    if (r() < 0.25) c.dueTime = pick(['07:30', '09:00', '12:15', '18:00', '23:45']);
    if (r() < 0.25) c.snoozedUntil = addDaysUTC(today, Math.floor(r() * 6) - 2);
    if (r() < 0.2) c.estimatedMinutes = pick([5, 10, 15, 25, 40]);
    if (r() < 0.2) c.scheduleSync = { profile: pick(people), keyword: r() < 0.5 ? pick(['laundry', 'bins']) : ['laundry', 'dishes'], ...(r() < 0.4 ? { requireWeekParity: Math.floor(r() * 2) } : {}) };
    if (r() < 0.15) { c.rotationEnabled = true; c.rotationMembers = people.slice(); c.rotationIndex = Math.floor(r() * 2); c.assignedTo = [c.rotationMembers[c.rotationIndex]]; }
    if (r() < 0.1) c.passedBy = { by: pick(people), date: addDaysUTC(today, -1), reason: 'Passing to someone else' };
    out.push(c);
  }
  return out;
}
export function randomTemplates(r, people = PEOPLE) {
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], acts = ['Laundry', 'Dishes', 'Gym', 'Take bins out', 'Deep clean', 'Study'], out = {};
  for (const p of people) { out[p] = {}; for (const d of days) out[p][d] = acts.filter(() => r() < 0.3).map((a) => ({ start: '09:00', end: '10:00', activity: a })); }
  return out;
}
export function randomHistory(r, chores, today, n = 120, people = PEOPLE) {
  const pick = (a) => a[Math.floor(r() * a.length)], out = [];
  for (let i = 0; i < n; i++) {
    const c = pick(chores), by = r() < 0.15 ? people.join(' & ') : pick(people);
    const h = { id: 'log-' + i, choreId: c.id, date: addDaysUTC(today, -Math.floor(r() * 45)), task: c.name, by, rating: pick([null, null, 'good', 'ok', 'poor']), notes: null, recordedBy: by };
    if (r() < 0.08) { h.kind = pick(['issue', 'reassigned']); h.to = pick(people); h.reason = 'Unavailable today'; }
    out.push(h);
  }
  return out;
}
