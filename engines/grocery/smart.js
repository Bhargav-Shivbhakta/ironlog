// The smart list from meals: one line per ingredient (repeats merged, units converted), what the pantry already has is skipped and shown,
// busy evenings swap to a quick meal (Keep / Why), allergy hits start unticked. Pure builder + the Diet adapter; E.smart writes.
import { toPurchase, UNIT_BASE, UNIT_KIND, pantryFull, pantryStatus, round } from './units.js';
import { matchItem } from './addtext.js';
import { checkForPeople } from './allergens.js';
import { remaining, newLine, itemStore } from './lines.js';
import { sectionOf } from './aisle.js';
import { placeOf } from './places.js';
import { findFood } from '../diet/nutrition.js';
import { cookSlots } from './cook.js';
import { addDays, weekday } from '../time/civil.js';

export const QUICK_MIN = 20;
export const minutesOf = (r) => (r.minutes ? +r.minutes : [...String(r.method || '').matchAll(/(\d+)\s*min/gi)].reduce((s, m) => s + +m[1], 0) || null);
const DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// one recipe as a meal for n plates
export function mealOfRecipe(S, r, plates = 1) {
  const items = (r.items || []).map((it) => { const f = findFood(S, it.foodId); return { productId: (f && f.groceryProductId) || null, name: f ? f.name : it.foodId, qty: (it.qty / (r.servings || 1)) * plates, unit: it.unit || (f && f.unit) || '' }; });
  return { recipeId: r.id, name: r.name, minutes: minutesOf(r), items };
}
// Diet's meal slots repeat each day: the next `days` days, one meal per recipe per slot, plates = the people who eat it
export function mealsFromDiet(S, { from, days = 7 } = {}) {
  const out = [];
  for (let i = 0; i < days; i++) { const date = addDays(from, i);
    for (const slot of cookSlots(S.meals)) { const plates = new Map();
      for (const m of (S.meals || []).filter((x) => x.slot === slot)) for (const id of m.recipeIds || []) (plates.get(id) || plates.set(id, []).get(id)).push(m.profileId);
      for (const [id, people] of plates) { const r = (S.recipes || []).find((x) => x.id === id); if (r) out.push({ date, slot, people, source: 'diet', ...mealOfRecipe(S, r, people.length) }); } } }
  return out;
}

function swapBusy(meals, { busy = [], quick = [], keep = {} }) {
  const swaps = [], list = meals.slice();
  for (const b of busy) { if (b.at && b.at < '17:00') continue;
    const i = list.findIndex((m) => m.date === b.date && m.slot === 'Dinner' && m.minutes > QUICK_MIN); if (i < 0 || swaps.some((s) => s.date === b.date)) continue;
    const from = list[i], to = quick.filter((q) => q.minutes && q.minutes <= QUICK_MIN && q.recipeId !== from.recipeId).sort((a, b2) => a.minutes - b2.minutes)[0]; if (!to) continue;
    const day = DAY[weekday(b.date)], on = keep[b.date] !== false, plates = (from.people || []).length || 1;
    swaps.push({ date: b.date, slot: from.slot, day, keep: on, from: { name: from.name, recipeId: from.recipeId }, to: { name: to.name, recipeId: to.recipeId, minutes: to.minutes },
      why: day + ' has ' + (b.title || 'something on') + (b.at ? ' at ' + b.at : '') + ' in Schedule, so dinner swaps to ' + to.name + ' (' + to.minutes + ' minutes).' });
    if (on) list[i] = { ...from, ...to, date: from.date, slot: from.slot, people: from.people, items: to.items.map((x) => ({ ...x, qty: x.qty * plates })) };
  }
  return { list, swaps };
}
const fmtQ = (n) => String(round(n, n < 10 ? 1 : 0));
const andList = (a) => (a.length < 2 ? a[0] || '' : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
const level = (have, p) => { const s = pantryStatus(have, pantryFull(have, p.purchaseQty || 1)); return s === 'full' || s === '75' ? 'plenty' : s === 'half' ? 'some' : 'low'; };

// meals + the state -> {meals, rows, skipped, swaps, count}
export function buildSmart(meals, { products, pantry, weekLines, people = [], busy, quick, keep }) {
  const { list, swaps } = swapBusy(meals, { busy, quick, keep }), agg = new Map(), byId = new Map(products.map((p) => [p.id, p]));
  for (const m of list) for (const it of m.items || []) {
    const p = (it.productId && byId.get(it.productId)) || matchItem({ name: it.name, qty: 1 }, products).product || null;
    const kind = UNIT_KIND[it.unit] || it.unit || '', key = p ? p.id : 'n:' + String(it.name).trim().toLowerCase() + '|' + kind;
    const a = agg.get(key) || agg.set(key, { key, p, name: p ? p.name : it.name, need: 0, unit: p ? p.purchaseUnit : UNIT_KIND[it.unit] ? kind : it.unit || '', unknown: false, meals: [] }).get(key);
    const q = p ? toPurchase(it.unit, it.qty, p) : UNIT_KIND[it.unit] ? it.qty * UNIT_BASE[it.unit] : it.qty;
    if (q == null) a.unknown = true; else a.need += q;
    if (!a.meals.includes(m.name)) a.meals.push(m.name);
  }
  const rows = [], skipped = [];
  for (const a of agg.values()) {
    const p = a.p, per = p ? p.purchaseQty || 1 : 1, inv = p ? pantry[p.id] : null, have = (inv && inv.onHand) || 0;
    const listed = p ? weekLines.filter((x) => x.productId === p.id).reduce((s, x) => s + remaining(x), 0) * per : weekLines.filter((x) => !x.productId && String(x.name || '').toLowerCase() === a.name.toLowerCase() && remaining(x) > 0).length;
    const short = p ? (a.unknown && !a.need ? (have > 0 || listed > 0 ? 0 : per) : a.need - have - listed) : listed ? 0 : a.need || 1;
    const u = a.unit === 'piece' ? '' : ' ' + a.unit, needText = a.need ? fmtQ(a.need) + u : 'some';
    const base = { key: a.key, productId: p ? p.id : null, name: a.name, meals: a.meals, merged: a.meals.length > 1, need: round(a.need, 3), have: round(have, 3), store: p ? p.store : 'Other', section: sectionOf(p ? p.category : 'food'), price: p ? p.price || 0 : 0 };
    if (short <= 1e-9) { const why = have > 0 && have + 1e-9 >= a.need ? placeOf(p, inv) + ' · ' + level(have, p) : listed ? 'Already on the list' : placeOf(p, inv) + ' · ' + level(have, p);
      skipped.push({ ...base, qty: Math.max(1, Math.ceil(round((a.need || per) / per, 6))), why }); continue; }
    const qty = p ? Math.max(1, Math.ceil(round(short / per, 6))) : 1;
    const label = !p ? needText : per === 1 && p.purchaseUnit === 'piece' ? String(qty) : (qty > 1 ? qty + ' × ' : '') + fmtQ(per) + (p.purchaseUnit === 'piece' ? ' pack' : ' ' + p.purchaseUnit);
    const c = p && people.length ? checkForPeople(p, people) : null, hit = c ? c.people.filter((x) => x.hits.length && ['stop', 'avoid', 'flag'].includes(x.level)) : [];
    const warn = hit.length ? [...new Set(hit.flatMap((x) => x.hits.map((h) => h.label)))].join(', ') + ' · ' + hit.map((x) => x.name).join(', ') : null;
    const why = andList(a.meals) + (a.meals.length > 1 ? ' need ' : ' needs ') + needText + (have ? '. You have ' + fmtQ(have) + u : '') + (listed && p ? '. ' + fmtQ(listed) + u + ' is already listed' : '') + '.';
    rows.push({ ...base, qty, label, why, warn, picked: !warn });
  }
  const order = (x, y) => x.section.localeCompare(y.section) || x.name.localeCompare(y.name);
  return { meals: [...new Set(list.map((m) => m.name))], rows: rows.sort(order), skipped: skipped.sort(order), swaps, count: rows.filter((r) => r.picked).length };
}

export function createSmart(E) {
  const week = async () => (await E.settings()).activeWeek;
  return {
    build: async (meals, o = {}) => buildSmart(meals, { products: await E.products(), pantry: await E.pantryMap(), weekLines: (await E.ensureWeek(await week(), { preview: true })).lines, ...o }),
    add: async (result, { off = [], back = [] } = {}) => {
      const w = await week(); await E.ensureWeek(w);
      const rows = result.rows.filter((r) => (r.picked ? !off.includes(r.key) : back.includes(r.key))).concat(result.skipped.filter((r) => back.includes(r.key)));
      if (!rows.length) return { error: 'Nothing picked' };
      const t = E.journal.tx('meals'), lines = await E.linesOf(w); let n = 0;
      for (const r of rows) {
        const x = lines.find((l) => remaining(l) > 0 && (r.productId ? l.productId === r.productId : !l.productId && String(l.name).toLowerCase() === r.name.toLowerCase()));
        const note = 'For ' + r.meals.join(', ');
        if (x) await t.put('shopLines', x.id, { plannedQty: x.plannedQty + r.qty, note });
        else { const id = 'meals-' + w + '-' + E.now().toString(36) + n; await t.put('shopLines', id, newLine({ week: w, productId: r.productId, ...(r.productId ? {} : { name: r.name, store: 'Other', category: 'food' }), plannedQty: r.qty, unitPrice: r.price, source: 'meals', note, ord: 2e5 + n })); E.emit('shop.lineAdded', { lineId: id, productId: r.productId }); }
        n++;
      }
      return t.done('Added ' + n + ' from your meals', { count: n });
    },
    // where this week's lines came from
    sources: async (w) => { const lines = await E.linesOf(w || (await week())), out = { meals: 0, staples: 0, skin: 0, other: 0 };
      for (const x of lines) out[x.source === 'meals' || x.source === 'plan' ? 'meals' : x.source === 'schedule' || x.source === 'staples' ? 'staples' : x.source === 'skin' ? 'skin' : 'other']++;
      return out; },
    storeOf: (x, products) => itemStore(x, products),
  };
}
