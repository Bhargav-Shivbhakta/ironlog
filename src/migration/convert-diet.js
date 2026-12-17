'use strict';
// Diet: apps/nourish-diet-v2/data/state { json } -> foods (household), recipes, meals, diary, goals.
const { payload, derivedId, toIso } = require('./util');

function convertDiet(docs, ctx, s) {
  const path = 'apps/nourish-diet-v2/data/state', st = payload(docs[path]); if (!st) return;
  const H = 'households/' + ctx.hid;
  (st.foods || []).forEach(f => s.put(H + '/foods/' + f.id, null, ctx.pivot, Object.assign({}, f), path + '#foods/' + f.id));
  const home = (rec, kind) => {
    const uid = ctx.uidOf(rec.profileId); const id = rec.id || derivedId(path + kind, JSON.stringify(rec).length);
    return { uid, id };
  };
  (st.recipes || []).forEach(r => {
    const { uid, id } = home(r, 'recipes'), body = Object.assign({}, r); delete body.id; delete body.profileId;
    if (uid && !r.shared) s.put('users/' + uid + '/recipes/' + id, uid, uid, body, path + '#recipes/' + id);
    else s.put(H + '/recipes/' + id, null, ctx.pivot, body, path + '#recipes/' + id);
  });
  (st.meals || []).forEach(m => {
    const { uid, id } = home(m, 'meals'); if (!uid) { s.report('mealWithoutPerson'); return; }
    const body = Object.assign({}, m); delete body.id; delete body.profileId;
    s.put('users/' + uid + '/meals/' + id, uid, uid, body, path + '#meals/' + id);
  });
  (st.diary || []).forEach(d => {
    const { uid, id } = home(d, 'diary'); if (!uid) { s.report('diaryWithoutPerson'); return; }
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
