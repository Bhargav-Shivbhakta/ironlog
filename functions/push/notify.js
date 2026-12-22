'use strict';
// notifyMember (Pledge, round 5): one short fixed message to someone who is not me. Request {toUid, type, pledgeId, name?}; answer {ok:true, delivered:boolean}.
// `type` is one of three; the text is written HERE per type, so there is no free text to abuse. `name` is the sender's first name (letters, spaces, ' . - only, at most 40) and
// is the only thing of the sender's that travels ("Sam cheered you on"). Checks, in order, and every refusal after sign-in is the same `not.found`:
//   App Check, signed in, verified email, Pledge bundle (Body), 30 sends an hour per sender (`notify`), then
//   the person must exist and be a household member of the sender, OR share a circle with the sender, OR be the other side of a pledge's supporter link (pledgeShares, or pledges.supporters),
//   and neither may have blocked the other; then at most 5 an hour from this sender to this person and 20 a day to the person from everyone.
// The person's own settings/notify wins: notifications off, Pledge off, that kind off, paused today -> no push, no record, delivered:false; inside quiet hours -> the record is
// written (the person sees it in the app) but no push rings. `delivered:false` is never an error. Logs hold ids, the type and the outcome only; never the name.
const { fail } = require('../lib/errors');
const { requireEntitled, bundlesActive } = require('../lib/entitled'); const store = require('../lib/store'); const limit = require('../lib/limit');
const { isBlocked } = require('../data-rights/safety'); const { deliver } = require('./send'); const quiet = require('./quiet'); const tzu = require('./tz');
const { doorTokens } = require('./reminders');
const ID = /^[A-Za-z0-9_-]{1,128}$/; const NAME = /^[\p{L}\p{M}][\p{L}\p{M}' .-]{0,39}$/u;
const TYPES = Object.freeze({
  'pledge.cheer': (n) => ({ title: `${n} cheered you on`, body: 'Open Pledge to see it.' }),
  'pledge.nudge': (n) => ({ title: `${n} is thinking of you`, body: 'A little nudge about your pledge. Open Pledge when you are ready.' }),
  'pledge.invite.cancel': (n) => ({ title: 'A pledge invitation was withdrawn', body: `${n} is no longer asking you to support a pledge.` }),
});
const MAX_DEVICES = 5; const DAY = 86400000;

async function inCircle(ctx, a, b) {   // a and b are both members of one circle that is not closed
  const refs = await ctx.db.collection(`users/${a}/circleRefs`).get();
  for (const r of refs.docs.slice(0, 20)) { if (r.data().closing) continue; if (await store.exists(ctx.db, `circles/${r.id}/members/${b}`)) { const c = await store.get(ctx.db, `circles/${r.id}`); if (c && c.state !== 'closed') return true; } }
  return false;
}
const supports = (rec, uid) => !!rec && !rec.deleted && ((rec.supporter && rec.supporter.uid === uid && rec.supporter.state !== 'stopped') || (Array.isArray(rec.supporters) && rec.supporters.includes(uid)));
async function related(ctx, uid, to, pledgeId) {
  const [u, t] = await Promise.all([store.get(ctx.db, `users/${uid}`), store.get(ctx.db, `users/${to}`)]); if (!t) return false;
  const hid = u && u.householdId; if (hid && t.householdId === hid && (await store.exists(ctx.db, `households/${hid}/members/${uid}`)) && (await store.exists(ctx.db, `households/${hid}/members/${to}`))) return true;
  if (await inCircle(ctx, uid, to)) return true;
  const [mine, theirs, mineP] = await Promise.all([store.get(ctx.db, `users/${uid}/pledgeShares/${pledgeId}`), store.get(ctx.db, `users/${to}/pledgeShares/${pledgeId}`), store.get(ctx.db, `users/${uid}/pledges/${pledgeId}`)]);
  return supports(mine, to) || supports(theirs, uid) || supports(mineP, to);
}
// The person's own switches (settings/notify as the Notifications engine saves it: on, apps, kinds, pausedDay; plus quiet and tz). Returns 'off' | 'quiet' | null.
function gate(ctx, s, type) {
  if (s.on === false || (s.apps && s.apps.pledge === false) || (s.kinds && (s.kinds[type] === false || s.kinds.pledge === false))) return 'off';
  const tz = tzu.okTz(s.tz); if (s.pausedDay && s.pausedDay === tzu.localDay(ctx.now(), tz)) return 'off';
  return quiet.inQuiet(ctx.now(), s.quiet, tz) ? 'quiet' : null;
}
async function notifyMember(ctx, req) {
  const { uid, ent, nowMs } = await requireEntitled(ctx, req, { allowFree: true, rate: 'notify' });   // any paid plan may nudge (Pledge is Body; Chores and Grocery, Home, nudge too)
  if (!bundlesActive(ent, nowMs).length) fail('entitlement.required');
  const d = req.data || {}; const make = typeof d.type === 'string' && Object.prototype.hasOwnProperty.call(TYPES, d.type) ? TYPES[d.type] : null;
  if (!make || typeof d.toUid !== 'string' || !ID.test(d.toUid) || typeof d.pledgeId !== 'string' || !ID.test(d.pledgeId)) fail('input.invalid');
  let name = 'Someone'; if (d.name !== undefined && d.name !== null && d.name !== '') { const n = typeof d.name === 'string' ? d.name.trim() : ''; if (!NAME.test(n)) fail('input.invalid'); name = n; }
  const to = d.toUid; if (to === uid || !(await related(ctx, uid, to, d.pledgeId)) || (await isBlocked(ctx, uid, to))) fail('not.found');
  await limit.hit(ctx, to, `notifyFrom_${uid}`, { limit: 5, windowSec: 3600 }); await limit.hit(ctx, to, 'notifyIn', { limit: 20, windowSec: 86400 });
  const s = (await store.get(ctx.db, `users/${to}/settings/notify`)) || {}; const held = gate(ctx, s, d.type);
  if (held === 'off') { ctx.log.info('notified', { fn: 'notifyMember', uid, kind: d.type, outcome: 'off' }); return { ok: true, delivered: false }; }
  const m = make(name); const id = `m${ctx.id().replace(/-/g, '').slice(0, 20)}`; const now = ctx.now(); let delivered = 0;
  if (!held) {
    const subs = (await ctx.db.collection(`users/${to}/pushSubscriptions`).get()).docs.map((x) => ({ id: x.id, ...x.data() }));
    for (const sub of doorTokens(subs, 'pledge').slice(0, MAX_DEVICES)) {
      const res = await deliver(ctx, sub, { title: m.title, body: m.body, route: 'pledge', door: 'pledge', rid: id, link: 'pledge', actions: [], snoozeMin: null, sourceKind: 'pledge', sourceId: d.pledgeId });
      if (res.ok) delivered++; else if (res.drop) await ctx.db.doc(`users/${to}/pushSubscriptions/${sub.id}`).delete();
    }
  }
  await ctx.db.doc(`users/${to}/reminders/${id}`).set({ owner: to, kind: 'notice', title: m.title, body: m.body, link: 'pledge', door: 'pledge', sourceKind: 'pledge', sourceId: d.pledgeId, from: uid, type: d.type,
    state: 'sent', sentAt: now, delivered, held: held || null, createdAt: now, expireAt: ctx.ts(now + 7 * DAY) });
  ctx.log.info('notified', { fn: 'notifyMember', uid, kind: d.type, count: delivered, outcome: delivered ? 'sent' : held || 'nodevice' });
  return { ok: true, delivered: delivered > 0 };
}
module.exports = { notifyMember, TYPES };
