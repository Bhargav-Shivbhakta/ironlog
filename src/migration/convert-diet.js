'use strict';
// Diet: apps/nourish-diet-v2/data/state { json } -> foods (household), recipes, meals, diary, goals.
const { payload, derivedId, toIso } = require('./util');

function convertDiet(docs, ctx, s) {
  const path = 'apps/nourish-diet-v2/data/state', st = payload(docs[path]); if (!st) return;
  const H = 'households/' + ctx.hid;
  (st.foods || []).forEach(f => s.put(H + '/foods/' + f.id, null, ctx.pivot, Object.assign({}, f), path + '#foods/' + f.id));
  // an item without an id gets one from its list and POSITION (not its length: two items of the same length would collide; review L)
  const home = (rec, kind, i) => {
    const uid = ctx.uidOf(rec.profileId); const id = rec.id || derivedId(path + kind, i);
    if (!rec.id) s.report('dietItemWithoutId');
    return { uid, id };
  };
  (st.recipes || []).forEach((r, i) => {
    const { uid, id } = home(r, 'recipes', i), body = Object.assign({}, r); delete body.id; delete body.profileId;
    if (uid && !r.shared) s.put('users/' + uid + '/recipes/' + id, uid, uid, body, path + '#recipes/' + id);
    else s.put(H + '/recipes/' + id, null, ctx.pivot, body, path + '#recipes/' + id);
  });
  (st.meals || []).forEach((m, i) => {
    const { uid, id } = home(m, 'meals', i); if (!uid) { s.report('mealWithoutPerson'); return; }
    const body = Object.assign({}, m); delete body.id; delete body.profileId;
    s.put('users/' + uid + '/meals/' + id, uid, uid, body, path + '#meals/' + id);
  });
  (st.diary || []).forEach((d, i) => {
    const { uid, id } = home(d, 'diary', i); if (!uid) { s.report('diaryWithoutPerson'); return; }
    const body = Object.assign({}, d); delete body.id; delete body.profileId;
    s.put('users/' + uid + '/diary/' + id, uid, uid, body, path + '#diary/' + id, toIso(d.date));
  });
  Object.keys(st.profiles || {}).forEach(p => {
    const uid = ctx.uidOf(p); if (!uid || !st.profiles[p].goals) return;
    s.put('users/' + uid + '/goals/nutrition', uid, uid, Object.assign({}, st.profiles[p].goals), path + '#profiles/' + p);
  });
  // The Training override wins where present (4.2).
  for (const p of Object.keys(docs)) {
    const m = p.match(/^profiles\/([^/]+)\/meta\/dietTargetsOverride$/); if (!m) continue;
    const uid = ctx.uidOf(m[1]), g = uid && s.out['users/' + uid + '/goals/nutrition']; if (!g) continue;
    Object.keys(docs[p]).filter(k => typeof docs[p][k] === 'number').forEach(k => { g[k] = docs[p][k]; });
  }
}
module.exports = { convertDiet };
