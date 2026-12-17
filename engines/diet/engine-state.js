// Loads the Diet state the pure modules work on from the store, and writes back only what changed (by record id).
// Kinds: foods (household), recipes, meals, diary (window), goals (fixed ids 'targets', 'setup', 'pace', 'proposal').
import { RESERVED_FIELDS } from './keys.js';
import { fv } from '../../data/store/fieldops.js';
import { addDays } from '../time/civil.js';

export const plain = (r) => { const o = {}; for (const k of Object.keys(r)) if (k !== 'id' && !RESERVED_FIELDS.includes(k)) o[k] = r[k]; return o; };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export const goalsOf = (t) => (t ? { calories: t.kcal, protein: t.protein, carbs: t.carbs, fat: t.fat } : { calories: 2000, protein: 120, carbs: 220, fat: 65 });

// Loads {foods, recipes, meals, diary, profiles, pantry} for one person. `owner` reads the partner (server, cold cache; the store's permit decides).
export async function loadState(store, { owner = null, today, days = 14, partnerUid = null } = {}) {
  const me = owner || store.me(), o = owner ? { owner, source: 'server' } : {}, from = addDays(today, -days);
  const [foods, recipes, meals, diary, targets] = await Promise.all([
    store.query('foods'), store.query('recipes'), store.query('meals', [], o), store.query('diary', [['date', '>=', from]], o), store.get({ kind: 'goals', id: 'targets', owner: owner || undefined }, o),
  ]);
  const profiles = { [me]: { goals: goalsOf(targets) } };
  if (partnerUid && partnerUid !== me) {
    try { const t = await store.get({ kind: 'goals', id: 'targets', owner: partnerUid }, { source: 'server' }); profiles[partnerUid] = { goals: goalsOf(t) }; } catch { /* not shared: the pot split falls back to one person */ }
  }
  return { me, S: { foods, recipes, meals, diary, profiles, pantry: [] }, targets };
}
export const snapshot = (S) => JSON.parse(JSON.stringify({ diary: S.diary, recipes: S.recipes, meals: S.meals }));

// Operations to turn `before` (a snapshot) into S, for the kinds a log call can change.
export function diffOps(before, S, kinds = ['diary', 'recipes', 'meals']) {
  const ops = [];
  for (const kind of kinds) {
    const was = new Map((before[kind] || []).map((r) => [r.id, r])), now = new Map((S[kind] || []).map((r) => [r.id, r]));
    for (const [id, r] of now) {
      const old = was.get(id);
      if (!old) { ops.push({ op: 'create', kind, id, data: plain(r) }); continue; }
      const a = plain(old), b = plain(r), fields = {};
      for (const k of Object.keys(b)) if (!same(a[k], b[k])) fields[k] = b[k];
      for (const k of Object.keys(a)) if (!(k in b)) fields[k] = fv.del();
      if (Object.keys(fields).length) ops.push({ op: 'update', ref: { kind, id }, fields });
    }
    for (const id of was.keys()) if (!now.has(id)) ops.push({ op: 'softDelete', ref: { kind, id } });
  }
  return ops;
}
