'use strict';
// `migrate-app.js --admin`: the same copy (migrate-core.js: copy-only, create-only in one transaction per chunk, verify after, field check)
// with the Admin SDK instead of the owners' passwords (release workflow, docs/RELEASE-BROWSER.md). The Admin SDK skips the security
// rules, so the limits the rules put on a signed-in owner are enforced HERE, on every write, before it is sent:
//   - only through a transaction that read the target first (no batch, update, delete or merge: the session has no such method),
//   - only a path this app may write (apps.js `writes`) and never a NEVER path (old tree, shares, members, the user doc),
//   - a personal record only into the writer's own tree (users/<writer>/…), a household record only into the owners' household,
//     written by a member of it,
//   - the writer stamps (createdBy / updatedBy) are the writer's uid: the record looks exactly as if that owner had written it.
// Anything else throws `admin guard:` and nothing of that transaction is written.
const { APPS, NEVER } = require('./apps');

function guardFor(app, uid, cfg) {
  return function guard(path, data, opts) {
    const why = (m) => { throw new Error('admin guard: ' + m + ' (' + String(path).split('/').slice(0, 3).join('/') + '/…)'); };
    if (opts !== undefined) why('only plain create-only sets are allowed');
    if (typeof path !== 'string' || NEVER.test(path) || !app.writes.test(path)) why('not a path this app writes');
    const p = path.split('/');
    if (p[0] === 'users' && p[1] !== uid) why('a personal record outside the writer\'s own tree');
    if (p[0] === 'households' && (p[1] !== cfg.hid || !(cfg.members || []).includes(uid))) why('a household record outside the owners\' household or by a non-member');
    if (p[0] !== 'users' && p[0] !== 'households') why('unknown space');
    if (!data || data.createdBy !== uid || data.updatedBy !== uid) why('writer stamps must be the writer');
  };
}

// One guarded session per person, all on the one admin Firestore. Same shape migrate-core.js uses with the web SDK: db.doc(p).get(),
// db.collection(p).get(), db.runTransaction(fn) with tx.get / tx.set.
function adminSessions(adb, appName, cfg) {
  const app = APPS[appName]; if (!app) throw new Error('unknown app ' + appName);
  const out = {};
  for (const uid of new Set(Object.values(cfg.people))) {
    const guard = guardFor(app, uid, cfg);
    const db = {
      doc: (p) => adb.doc(p),
      collection: (p) => adb.collection(p),
      runTransaction: (fn) => adb.runTransaction(async (tx) => fn({
        get: (ref) => tx.get(ref),
        set: (ref, data, opts) => { guard(ref.path, data, opts); return tx.set(ref, data); },
      })),
    };
    out[uid] = Object.freeze({ db: Object.freeze(db), uid, admin: true });
  }
  return out;
}

// Before anything is read: every --people uid is a real account, the old account has a household, and every owner is a member of it
// (what the owner setup made; the web mode learns the same by signing in and by the rules).
async function preflight({ auth, adb }, cfg) {
  for (const [name, uid] of Object.entries(cfg.people)) {
    try { await auth.getUser(uid); } catch (e) { throw new Error('--people ' + name + ': no such account in Firebase Authentication (' + (e.code || 'error') + ')'); }
  }
  const me = await adb.doc('users/' + cfg.oldUid).get(), hid = me.exists ? (me.data() || {}).householdId : '';
  if (!hid) throw new Error('no household for this account yet: run tools/release/owner-setup.js first (docs/RELEASE.md step 2)');
  const members = []; (await adb.collection('households/' + hid + '/members').get()).forEach((d) => members.push(d.id));
  const out = Object.entries(cfg.people).filter(([, u]) => !members.includes(u)).map(([n]) => n);
  if (out.length) throw new Error('not in the owners\' household: ' + out.join(', ') + ' (run the owner setup first)');
  return { hid, members };
}
module.exports = { adminSessions, guardFor, preflight };
