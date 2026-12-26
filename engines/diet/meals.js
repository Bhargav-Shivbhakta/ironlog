// Meal slots for any person of the household. A person's slots are theirs (users/{uid}/meals); writing someone else's needs their Diet edit right,
// asked of `mayEdit(uid)` here and again by the store's permit and the rules on the write. Recipes are per person too: a recipe the other person
// does not have is copied to them with the same id, so their meal can show and log it. Every change returns one undo.
import { plain } from './engine-state.js';
// TEXT(v, n): control characters to spaces, trimmed, at most n characters (engine-library.js uses this one too; diet engines import only ./, time and fieldops)
export const TEXT = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);

const blocks = (l) => (Array.isArray(l) ? l : []).map((b) => ({ wd: TEXT(b && b.wd, 12), label: TEXT(b && b.label, 80) })).filter((b) => b.wd && b.label).slice(0, 60);

export function createMeals({ store, emit = () => {}, household = () => [], mayEdit = null }) {
  const other = (p) => !!p && p !== store.me();
  const at = (p) => (other(p) ? { owner: p, source: 'server' } : {});
  async function canEdit(person) {
    if (!other(person)) return true;
    if (!household().includes(person) || !mayEdit) return false;          // fails closed
    try { return (await mayEdit(person)) === true; } catch { return false; }
  }
  // {meals, recipes} as that person sees them, or null when they do not share them with me
  async function of(person) {
    try { const [meals, recipes] = await Promise.all([store.query('meals', [], at(person)), store.query('recipes', [], at(person))]); return { meals: meals.filter((x) => !other(person) || x.profileId === person), recipes }; } catch { return null; }
  }
  // spec: {person?, id? (edit), slot?, name?, time?, recipeIds?, rule?, icon?, scheduleBlocks?}. A field left out of an edit keeps its value.
  async function save(spec = {}) {
    const person = other(spec.person) ? spec.person : null, uid = person || store.me(), owner = person ? { owner: person } : {};
    if (person && !household().includes(person)) return { ok: false, why: 'person' };
    if (!(await canEdit(person))) return { ok: false, why: 'permission' };
    try {
      const before = spec.id ? await store.get({ kind: 'meals', id: spec.id, ...owner }, at(person)) : null;
      const pick = (k, d) => (spec[k] !== undefined ? spec[k] : before && before[k] !== undefined ? before[k] : d);
      const name = TEXT(pick('name', '') || spec.slot, 40); if (!name) return { ok: false, why: 'name' };
      const data = { slot: TEXT(spec.slot || (before && before.slot) || name, 40), name, time: TEXT(pick('time', ''), 12) || '12:00 PM', icon: TEXT(pick('icon', ''), 24) || 'm',
        recipeIds: (pick('recipeIds', []) || []).map(String), rule: TEXT(pick('rule', ''), 200), scheduleBlocks: blocks(pick('scheduleBlocks', [])), profileId: uid };
      const copied = [];
      if (person && data.recipeIds.length) {
        const [mine, theirs] = await Promise.all([store.query('recipes'), store.query('recipes', [], at(person))]);
        for (const id of data.recipeIds) { const r = !theirs.some((x) => x.id === id) && mine.find((x) => x.id === id); if (!r) continue; await store.create('recipes', plain(r), { id, owner: person }); copied.push(id); }
      }
      const ref = await store.create('meals', data, { ...(spec.id ? { id: spec.id } : {}), ...owner });
      emit('nutrition.goalsChanged', {});
      const undo = async () => {
        if (before) await store.create('meals', { rule: '', scheduleBlocks: [], ...plain(before) }, { id: ref.id, ...owner });
        else await store.softDelete({ kind: 'meals', id: ref.id, ...owner });
        for (const id of copied) await store.softDelete({ kind: 'recipes', id, ...owner });
      };
      return { ok: true, id: ref.id, undo };
    } catch (e) { return { ok: false, why: e && e.code === 'permission-denied' ? 'permission' : 'failed' }; }
  }
  async function remove(id, person) {
    if (!(await canEdit(person))) return { ok: false, why: 'permission' };
    const r = { kind: 'meals', id, ...(other(person) ? { owner: person } : {}) };
    try { await store.softDelete(r); } catch (e) { return { ok: false, why: e && e.code === 'permission-denied' ? 'permission' : 'failed' }; }
    return { ok: true, undo: () => store.restore(r) };
  }
  return { canEdit, of, save, remove };
}

// Cooking yield (the live calculator): portions in a batch, and the dry/raw grams behind one cooked portion.
const round = (n, d) => Math.round(n * 10 ** d) / 10 ** d;
export function cookingYield({ raw, cooked, portion } = {}) {
  const r = +raw || 0, c = +cooked || 0, p = +portion || 0;
  return { portions: c && p ? round(c / p, 2) : 0, rawPerPortion: c ? round((r * p) / c, 1) : 0 };
}

// The port other apps call (features/diet/PORTS.md). `nameOf(uid)` gives the words in `msg`; mealCreate never throws for a refusal.
export function mealPort({ engine, me, nameOf = (id) => id }) {
  const SAY = { person: 'That person is not in your household.', name: 'Give the meal a name.', permission: 'You need their Diet edit right to do that.', failed: 'Could not create the meal. Try again.' };
  async function changeRecipes(person, mealId, edit) {
    const t = await engine.meals.of(person || me()), x = t && t.meals.find((y) => y.id === mealId);
    const r = x ? await engine.meals.save({ person, id: mealId, recipeIds: edit(x.recipeIds || []) }) : { ok: false, why: 'failed' };
    if (!r.ok) throw new Error(r.why === 'permission' ? SAY.permission : 'Could not change the meal. Try again.');   // callers report success on return, so a refusal throws
    return { ok: true, undo: r.undo };
  }
  return {
    addRecipe: (person, mealId, recipeId) => changeRecipes(person, mealId, (l) => (l.includes(recipeId) ? l : [...l, recipeId])),
    removeRecipe: (person, mealId, recipeId) => changeRecipes(person, mealId, (l) => l.filter((i) => i !== recipeId)),
    async mealPeople() {
      const out = [{ id: me(), name: nameOf(me()), me: true, canEdit: true }];
      for (const id of engine.household()) out.push({ id, name: nameOf(id), me: false, canEdit: await engine.meals.canEdit(id) });
      return out;
    },
    async mealCreate({ person, slot, name, time, recipeIds, rule, icon } = {}) {
      const r = await engine.meals.save({ person, slot, name, time, recipeIds, rule, icon });
      if (!r.ok) return { ok: false, why: r.why, msg: SAY[r.why] || SAY.failed };
      const who = person && person !== me() ? ' for ' + nameOf(person) : '';
      return { ok: true, id: r.id, msg: `${slot || name} created${who}`, undo: r.undo };
    },
  };
}
