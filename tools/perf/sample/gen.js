// 5-year sample data, made up and deterministic (no real person's data). One generator per app; each returns [{kind, id, data, owner?}]
// where owner:null means a household kind. Sizes are what a heavy user reaches after 5 years (about 1,826 days).
// Use: import { gen, YEARS5 } from './gen.js'; gen.training(today) ...
import { addDays } from '../../../engines/time/civil.js';
export const YEARS5 = 1826;
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const pick = (r, a) => a[Math.floor(r() * a.length)], int = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1)), dow = (d) => new Date(d + 'T12:00:00Z').getUTCDay();
const DAYN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const LIFTS = ['Bench press', 'Back squat', 'Deadlift', 'Overhead press', 'Barbell row', 'Pull-up', 'Leg press', 'Lat pulldown', 'Biceps curl', 'Triceps pushdown', 'Romanian deadlift', 'Cable fly'];
const WORDS = ['milk', 'bread', 'rice', 'eggs', 'apples', 'tea', 'pasta', 'beans', 'oats', 'yogurt', 'cheese', 'tomatoes', 'onions', 'soap', 'coffee', 'lentils', 'butter', 'flour', 'carrots', 'spinach'];
const days = (today, n = YEARS5) => Array.from({ length: n }, (_, i) => addDays(today, -(n - 1 - i)));
const stamp = { deleted: false };

export const gen = {
  training(today) {
    const r = rng(1), out = [];
    days(today).forEach((d, i) => {
      out.push({ kind: 'checkins', id: d, data: { ...stamp, date: d, weight: +(78 + Math.sin(i / 60) * 2 + r()).toFixed(1), sleep: +(6 + r() * 2.5).toFixed(1), energy: int(r, 3, 9), steps: int(r, 3000, 14000) } });
      if (dow(d) % 7 !== 0 && dow(d) !== 3) { const day = DAYN[dow(d)], n = int(r, 4, 6);
        out.push({ kind: 'workouts', id: `${d}:regular:${day}`, data: { ...stamp, date: d, mode: 'regular', day, sessionDurationSec: int(r, 2400, 4800), exercises: Array.from({ length: n }, (_, k) => ({ id: 'e' + k, name: LIFTS[(k + dow(d) * 2) % LIFTS.length], unit: 'kg', sets: Array.from({ length: 3 + (k % 2) }, (_, s) => ({ weight: 40 + k * 8 + Math.floor(i / 40), reps: 12 - s - (k % 3), effort: 6 + (s % 3) })) })) } }); }
      if (i % 5 === 0) out.push({ kind: 'cardio', id: 'c' + i, data: { ...stamp, date: d, machine: 'Treadmill', duration: int(r, 10, 40), speed: 5.5 } });
    });
    out.push({ kind: 'trainingPlan', id: 'plan', data: { ...stamp, week: Object.fromEntries(DAYN.map((n, k) => [n, { status: k === 0 || k === 3 ? 'Rest' : 'Train' }])) } });
    return out;
  },
  diet(today) {
    const r = rng(2), out = [];
    days(today).forEach((d, i) => { for (let m = 0; m < 4; m++) out.push({ kind: 'diary', id: `y${i}m${m}`, data: { ...stamp, date: d, meal: ['breakfast', 'lunch', 'dinner', 'snack'][m], status: 'eaten', name: pick(r, WORDS) + ' meal', nutrition: { calories: int(r, 200, 900), protein: int(r, 5, 45), carbs: int(r, 10, 90), fat: int(r, 3, 40) } } });
      out.push({ kind: 'water', id: d, data: { ...stamp, date: d, goalMl: 2500, sips: Array.from({ length: 8 }, () => ({ ml: 250 })) } }); });
    for (let i = 0; i < 600; i++) out.push({ kind: 'foods', id: 'f' + i, owner: null, data: { ...stamp, name: pick(r, WORDS) + ' ' + i, per: 100, calories: int(r, 20, 500), protein: int(r, 0, 30) } });
    for (let i = 0; i < 150; i++) out.push({ kind: 'meals', id: 'm' + i, data: { ...stamp, name: 'Meal ' + i, items: [] } });
    out.push({ kind: 'goals', id: 'targets', data: { ...stamp, kcal: 2200, protein: 130 } });
    return out;
  },
  budget(today) {
    const r = rng(3), out = [], cats = ['Groceries', 'Eating out', 'Transport', 'Home', 'Fun', 'Health'];
    cats.forEach((c, k) => out.push({ kind: 'budgetCategories', id: 'c' + k, data: { ...stamp, name: c, budget: 200 + k * 50, limit: 200 + k * 50, color: '#2A78D6' } }));
    days(today).forEach((d, i) => { const n = int(r, 1, 5); for (let k = 0; k < n; k++) { const shared = r() < 0.3; out.push({ kind: 'transactions', id: `t${i}_${k}`, owner: shared ? null : undefined, data: { ...stamp, amount: +(r() * 90 + 1).toFixed(2), type: 'expense', categoryId: 'c' + int(r, 0, 5), who: shared ? 'alex' : null, note: pick(r, WORDS) + ' shop', date: d, madeAt: i * 1000 + k } }); } });
    for (let i = 0; i < 12; i++) out.push({ kind: 'bills', id: 'b' + i, data: { ...stamp, name: 'Bill ' + i, amount: 40 + i, dueDay: 1 + i, freq: 'monthly', nextDue: addDays(today, i + 1) } });
    out.push({ kind: 'accounts', id: 'a1', data: { ...stamp, name: 'Checking', type: 'Checking', balance: 1800 } });
    return out;
  },
  todo(today) {
    const r = rng(4), out = [];
    days(today).forEach((d, i) => { for (let k = 0; k < 8; k++) { const done = i < YEARS5 - 25 || r() < 0.4; out.push({ kind: 'tasks', id: `k${i}_${k}`, owner: r() < 0.2 ? null : undefined, data: { ...stamp, title: `${pick(r, WORDS)} ${pick(r, WORDS)} task`, listId: 'l' + int(r, 0, 5), priority: int(r, 0, 3), tags: ['t' + int(r, 0, 9)], notes: 'made-up note ' + i, done, doneAt: done ? d + 'T10:00:00Z' : null, completedOn: done ? d : null, due: addDays(d, int(r, 0, 5)), addedOn: d, order: k } }); } });
    return out;
  },
  chores(today) {
    const r = rng(5), out = [];
    for (let c = 0; c < 24; c++) out.push({ kind: 'chores', id: 'ch' + c, owner: null, data: { ...stamp, name: 'Chore ' + c, freqType: c % 3 ? 'weekly' : 'daily', assignedTo: [c % 2 ? 'alex' : 'sam'], lastCompleted: today, estimatedMinutes: 10 } });
    days(today).forEach((d, i) => { for (let k = 0; k < 4; k++) out.push({ kind: 'choreLog', id: `ch${(i + k) % 24}_${d}_${k}`, owner: null, data: { ...stamp, choreId: 'ch' + ((i + k) % 24), date: d, by: k % 2 ? 'alex' : 'sam', minutes: 10, effort: 2 } }); });
    return out;
  },
  grocery(today) {
    const r = rng(6), out = [];
    for (let p = 0; p < 400; p++) out.push({ kind: 'products', id: 'p' + p, owner: null, data: { ...stamp, name: pick(r, WORDS) + ' ' + p, category: p % 9 === 0 ? 'snacks' : 'pantry', aisle: 'A' + (p % 12), unit: 'each' } });
    for (let w = 1; w <= 261; w++) { out.push({ kind: 'shopWeeks', id: String(w), owner: null, data: { ...stamp, week: w, completed: w < 261 } }); for (let l = 0; l < 40; l++) out.push({ kind: 'shopLines', id: `w${w}l${l}`, owner: null, data: { ...stamp, week: w, productId: 'p' + int(r, 0, 399), name: pick(r, WORDS), qty: 1, purchasedQty: w < 261 ? 1 : 0, boughtAt: w < 261 ? addDays(today, -(261 - w) * 7 + (l % 7)) + 'T10:00:00Z' : null, ord: l, actualPrice: +(r() * 8).toFixed(2) } }); }
    return out;
  },
  schedule(today) {
    const r = rng(7), out = [];
    DAYN.forEach((n, k) => out.push({ kind: 'routines', id: 'main_' + n, data: { ...stamp, weekday: n, blocks: Array.from({ length: 8 }, (_, b) => ({ id: 'b' + b, start: `${String(6 + b * 2).padStart(2, '0')}:00`, end: `${String(7 + b * 2).padStart(2, '0')}:00`, label: 'Block ' + b })) } }));
    days(today).forEach((d, i) => { for (let b = 0; b < 6; b++) out.push({ kind: 'blockDone', id: `${d}_b${b}`, data: { ...stamp, date: d, blockId: 'b' + b, done: r() < 0.8 } });
      if (i % 2 === 0) out.push({ kind: 'events', id: 'ev' + i, data: { ...stamp, title: 'Event ' + i, start: { date: d, time: '10:00' }, end: { date: d, time: '11:00' } } });
      if (i % 3 === 0) out.push({ kind: 'focusSessions', id: 'fs' + i, data: { ...stamp, date: d, startedAt: d + 'T09:00:00Z', minutes: int(r, 10, 50) } }); });
    return out;
  },
  home(today) {                                                      // the rest of what Insights reads
    const r = rng(8), out = [];
    days(today, 365 * 5).forEach((d, i) => { if (i % 10 === 0) out.push({ kind: 'skinCheckins', id: d, data: { ...stamp, date: d, pimples: int(r, 0, 8) } }); out.push({ kind: 'skinDone', id: d, data: { ...stamp, date: d, steps: { a: { done: true }, b: { done: r() < 0.5 } } } }); });
    for (let i = 0; i < 40; i++) out.push({ kind: 'notes', id: 'n' + i, data: { ...stamp, title: 'Note ' + i, pin: i % 7 === 0 } });
    for (let i = 0; i < 8; i++) out.push({ kind: 'pledges', id: 'pl' + i, data: { ...stamp, name: 'Pledge ' + i, log: Object.fromEntries(days(today, 1000).map((d) => [d, r() < 0.7])) } });
    return out;
  },
};
// Writes records straight into a device's cache through the backend, in chunks (the same path a sync takes), session {uid:'alex', hid:'home'}.
export async function load(store, records, chunk = 400) {
  const be = store._backend, s = { uid: 'alex', hid: 'home' }; let ops = [];
  const flush = async () => { if (ops.length) { be.commit(ops); ops = []; await Promise.resolve(); } };
  for (const rec of records) {
    const personal = rec.owner === undefined; const hh = rec.owner === null; const path = hh ? `households/${s.hid}/${rec.kind}/${rec.id}` : `users/${s.uid}/${rec.kind}/${rec.id}`;
    ops.push({ op: 'set', path, data: rec.data, merge: false }); if (ops.length >= chunk) await flush(); void personal;
  }
  await flush();
}
