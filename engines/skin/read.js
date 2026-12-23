// The Skin read model: exactly what the widget's first screen shows, from a few windowed reads and NO writes. The routine (plan) and the day's changes, the shelf
// (products), the last days of ticks, tonight's check-in and this week's review. It uses the same pure modules as the engine (routine, progress, stock, expiry), so the
// peek and the full widget count the same way; the engine (engine.js) stays the only writer. Not here: the weekly draft, the vault, photos, insights (full app only).
import { addDays, weekStart } from './civil.js';
import * as R from './routine-core.js';
import * as G from './progress-core.js';
import * as S from './stock-pct.js';
import * as X from './expiry-core.js';

export const WINDOW_DAYS = 62, FAR_DAYS = 400, HEAT_DAYS = 28;             // the ticks read first; how far a long streak may reach back (as the engine's stats); the grid
const doc = async (store, id) => { const r = await store.get({ kind: 'skinPlan', id }); return r && r.json ? JSON.parse(r.json) : null; };
const doneLog = async (store, from, to) => {
  const log = {}; for (const r of await store.query('skinDone', [['date', '>=', from], ['date', '<=', to]])) for (const k of Object.keys(r.steps || {})) if (r.steps[k] && r.steps[k].done) log[r.date + ':' + k] = true;
  return log;
};
export const emptyNight = () => ({ feel: '', spots: 0, react: [], note: '', photos: false, saved: false });

// (the day's step and section minutes, the product names on steps, stock labels, expiry and cost per use are not drawn on the first screen: the full model adds them)
// the day, the shelf, the stats the screen shows (streak shown and the 28-day grid), tonight, this week's review: one read each
export async function readSkin(store, { today }) {
  const [plan0, over0, products, track, spots, reviews] = await Promise.all([doc(store, 'plan'), doc(store, 'over'), store.query('skinProducts', []), store.get({ kind: 'skinTracking', id: today }),
    store.query('skinCheckins', [['kind', '==', 'pimples']]), store.get({ kind: 'skinReviews', id: 'weekly' })]);
  const plan = plan0 || { v: 1, start: null, templateStart: null, goal: null, routines: [], phases: [] }, over = over0 || { byDate: {} }, overOf = (d) => (over.byDate || {})[d] || {};
  const keysFor = (d) => { const s = R.sectionsFor(plan, d, overOf(d)); return s.length ? R.keysOf(d, s) : null; };
  let log = await doneLog(store, addDays(today, -WINDOW_DAYS), today);
  const shown = (l) => { const cur = G.completion(keysFor, today, l); return cur.total > 0 && cur.pct === 100 ? G.streak(keysFor, l, today) : G.streak(keysFor, l, addDays(today, -1)); };
  if (G.streak(keysFor, log, addDays(today, -1)) >= WINDOW_DAYS - 2) log = await doneLog(store, addDays(today, -FAR_DAYS), today);    // a long streak reaches past the window: read as far as the engine does
  const state = Object.fromEntries(products.map((p) => [p.id, { capacity: p.capacity, remaining: p.remaining, refills: p.refills || 0 }]));
  const secs = R.sectionsFor(plan, today, overOf(today));
  const day = { date: today, over: overOf(today), completion: G.completion(keysFor, today, log),
    sections: secs.map((s) => ({ ...s, steps: s.steps.map((st) => ({ ...st, done: !!log[R.stepKey(today, s.key, st.id)], note: R.dueNote(st, today, plan, today) })) })) };
  const shelf = X.shelfOrder(products.filter((p) => !p.deleted), today).map((p) => ({ ...p, pct: S.pct(state, p.id) }));
  const rec = track && track.fields ? JSON.parse(track.fields) : null, night = emptyNight(), spot = spots.find((c) => c.date === today);
  if (rec) { night.feel = rec.overall || ''; night.react = rec.reactions || []; night.note = rec.observation || ''; night.photos = rec.photos === '1'; night.saved = !!rec.savedAt; }
  if (spot) night.spots = Number(spot.value) || 0; else { const prev = spots.filter((c) => c.date < today).sort((a, b) => (a.date < b.date ? 1 : -1))[0]; night.spots = prev ? Number(prev.value) : 0; night.carried = !!prev; }
  const all = reviews && reviews.json ? JSON.parse(reviews.json) : {};
  return { ready: true, sec: null, rsec: null, off: 0, days: { 0: day }, stats: { streakShown: shown(log), heat: G.heat(keysFor, log, today, HEAT_DAYS) }, shelf, night, weekly: all[weekStart(today)] || null, wdraft: {}, timer: null, adapt: [], nightPrev: null, empty: !(plan.routines || []).length };
}
