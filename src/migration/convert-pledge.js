'use strict';
// Pledge: apps/pledge-v3/data/state {json: {version:3, pledges:[{id, owner (name), ...}]}} -> U pledges/lg-<id> of each owner, using the NEW
// Pledge engine's own one-time move (engines/pledge/portio.js `migrate` + `fromLive`, the same code as its migrateOld), so a record is
// exactly what the app would write. A pledge the old app had deleted is copied as a deleted record (as migrateOld soft-deletes it).
// Prize photos: the old app kept them inside the pledge as a data URL; they are copied as they are (`prize.image`, imageRef null) and
// nothing is uploaded or changed. P = the portio module.
const path = require('path');
const { pathToFileURL } = require('url');
const { payload } = require('./util');
const STATE = 'apps/pledge-v3/data/state';
const loadPledge = () => import(pathToFileURL(path.join(__dirname, '..', '..', 'engines', 'pledge', 'portio.js')).href);

function convertPledge(docs, ctx, s, P) {
  const st = payload(docs[STATE]); if (!st || typeof st !== 'object') return;
  const people = Object.keys(ctx.people || {}).map((name) => ({ uid: ctx.people[name], name }));
  const m = P.migrate(st, people);
  const cut = (st.pledges || []).filter((p) => p && (String(p.title || '').length > 120 || String(p.why || '').length > 300)).length;
  if (cut) s.report('pledgeTextCut', cut);                                                   // the engine keeps 120 / 300 characters (portio.js fromLive)
  if (m.skipped) s.report('pledgeWithoutTitleOrStart', m.skipped);                       // the engine skips these too
  if (m.unmatched.length) s.report('pledgeOwnerUnknown', (st.pledges || []).filter((p) => p && p.start && p.title && m.unmatched.includes(p.owner || '(no owner)')).length);
  const seen = new Set();
  for (const r of m.records) {
    const p = 'users/' + r.uid + '/pledges/' + r.id;
    if (seen.has(p)) { s.report('pledgeIdTwice'); continue; } seen.add(p);
    s.put(p, r.uid, r.uid, Object.assign({}, r.data, r.deleted ? { deleted: true } : {}), STATE + '#' + r.data.legacyId);
  }
}
// Old-side numbers from the old document: pledges per owner (live / deleted), ticked days, claimed prizes, prize photos.
function pledgeOld(docs, ctx) {
  const st = payload(docs[STATE]) || {}, out = {};
  for (const p of st.pledges || []) {
    if (!p || !p.start || !p.title) continue; const uid = ctx.uidOf(String(p.owner || '').trim()); if (!uid) continue;
    const o = out[uid] = out[uid] || { live: 0, deleted: 0, days: 0, claimed: 0, photos: 0 };
    o[p.deleted ? 'deleted' : 'live']++; o.days += Object.keys(p.log || {}).length; if (p.claimed) o.claimed++; if (p.prize && p.prize.image) o.photos++;
  }
  return out;
}
function pledgeNew(out) {
  const res = {};
  for (const k of Object.keys(out)) {
    const m = /^users\/([^/]+)\/pledges\//.exec(k); if (!m) continue; const p = out[k], o = res[m[1]] = res[m[1]] || { live: 0, deleted: 0, days: 0, claimed: 0, photos: 0 };
    o[p.deleted ? 'deleted' : 'live']++; o.days += Object.keys(p.log || {}).length; if (p.claimed) o.claimed++; if (p.prize && p.prize.image) o.photos++;
  }
  return res;
}
module.exports = { convertPledge, pledgeOld, pledgeNew, loadPledge, STATE };
