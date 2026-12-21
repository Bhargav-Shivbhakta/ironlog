'use strict';
// "Every old field arrived" (copiers review 2, fix 5): each copied record is compared with the OLD item it came from, found through its
// `migratedFrom` pointer in the old documents themselves (not with the converter's output). Every field of the old item must be on the
// new record with the same value, except the ones each app declares here as dropped, renamed or mapped (and those are checked by the
// app views). One wrong or missing field in one record fails the row. Counts only.
const { payload } = require('../../src/migration/util');
const J = (v) => JSON.stringify(v === undefined ? null : v);
const inList = (old, docPath, id) => { const l = payload(old[docPath]); return Array.isArray(l) ? l.find((x) => x && String(x.id) === String(id)) : null; };
const byRef = (old, ref) => { const [docPath, rest] = ref.split('#'); return { docPath, rest }; };

const SPECS = {
  todo: { kinds: ['tasks'], find: (old, ref) => { const { docPath, rest } = byRef(old, ref); return inList(old, docPath, rest); }, skip: ['id', 'a', 'by', 'doneBy', 'subtasks'], also: (o, n) => (o.subtasks || []).every((x, i) => (n.subtasks || [])[i] && J(n.subtasks[i].title) === J(x.title != null ? x.title : x.text || '') && J(n.subtasks[i].done) === J(x.done)) },
  budget: { kinds: ['transactions', 'budgetCategories', 'bills', 'recurring', 'debts', 'accounts', 'investments', 'incomeSources', 'taxReturns'], find: (old, ref) => { const { docPath, rest } = byRef(old, ref); return inList(old, docPath, rest) || (payload(old[docPath]) || [])[+rest]; }, skip: ['id', 'who', 'createdAt'], rename: { createdAt: 'madeAt' } },
  diet: { kinds: ['diary', 'meals', 'recipes', 'foods'], find: (old, ref) => { const st = payload(old['apps/nourish-diet-v2/data/state']) || {}, m = /#(diary|meals|recipes|foods)\/(.+)$/.exec(ref); return m ? (st[m[1]] || []).find((x) => String(x.id) === m[2]) : null; }, skip: ['id', 'profileId', 'shared'] },
  chores: { kinds: ['chores', 'choreLog'], find: (old, ref) => { const { docPath, rest } = byRef(old, ref); return inList(old, docPath, rest) || (payload(old[docPath]) || [])[+rest]; }, skip: ['id', 'assignedTo', 'rotationMembers', 'passedBy', 'by', 'doers', 'to'] },
  training: { kinds: ['workouts', 'checkins', 'cardio', 'body'], find: (old, ref) => { const [docPath, rest] = ref.split('#'); const d = old[docPath]; if (!rest) return d; const e = (d && d.entries || [])[+String(rest).split('-').pop()]; return e ? { ...e, date: d.date || docPath.split('/').pop() } : null; }, skip: [] },
  grocery: { kinds: ['products', 'shopLines'], find: (old, ref) => { const st = payload(old['apps/grocery-v4/data/modernState']) || {}, m = /#(products|shopLines)\/(.+)$/.exec(ref); if (!m) return null;
    if (m[1] === 'products') return (st.products || []).find((x) => x.id === m[2]); const [lid, wk] = m[2].split('@'); return ((st.weeks || {})[wk] || {}).items ? st.weeks[wk].items.find((i) => i.id === lid) : null; }, skip: ['id', 'macros'] },
};
function fieldCheck(name, old, newDocs) {
  const sp = SPECS[name]; if (!sp) return [];
  let n = 0, bad = 0, lost = 0;
  for (const p of Object.keys(newDocs)) {
    const m = /^(users|households)\/[^/]+\/([^/]+)\/[^/]+$/.exec(p); if (!m || !sp.kinds.includes(m[2])) continue;
    const rec = newDocs[p], o = rec.migratedFrom && sp.find(old, rec.migratedFrom); n++;
    if (!o) { lost++; continue; }
    const okField = (k) => sp.skip.includes(k) || J(rec[k]) === J(o[k]);
    const okRename = Object.entries(sp.rename || {}).every(([from, to]) => !(from in o) || J(rec[to]) === J(o[from]));
    if (!(Object.keys(o).every(okField) && okRename && (!sp.also || sp.also(o, rec)))) bad++;
  }
  return n ? [{ name: 'Copied records that keep every old field (compared with the old item itself)', old: n, new: n - bad - lost, pass: bad + lost === 0 }] : [];
}
module.exports = { fieldCheck, SPECS };
