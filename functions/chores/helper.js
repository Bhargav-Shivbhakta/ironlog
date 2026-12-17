'use strict';
// Chores: the helper link for a cleaner or a child (no account). Client: engines/chores/services.js + helper.js. Flag adapters.helper.enabled; secret HELPER_SIGNING_KEY; flags.publicBaseUrl (where the static page lives).
//   choreHelperCreate {label, choreIds, days 1..90} -> {id, url, expiresAt}     a member of the household with the Home bundle
//   choreHelperRevoke {id}                           -> {ok:true}                stops the link at once (any member of the household; no bundle needed to stop it)
//   choreHelperPage  (public HTTPS, POST {token})    -> {label, expiresAt, now, chores:[{id, name, room, minutes, steps, supplies}]}   read-only, expiring, revocable
// The token is `id.expiry.signature`: HMAC-SHA256 over the id and expiry with HELPER_SIGNING_KEY, so a forged or edited link is refused before any database read, and the document is the truth for
// "revoked" and for the earlier of the two expiry times. The link goes in the page's # part, which the browser never sends to a server (and no log holds it); the page sends it in a POST body.
// What the page can see: only the chores on the link, only the allow-listed fields above (no notes, no names of people, no points, no history). What it cannot do: change anything.
// NOT built here: the helper's TICK. engine.helper.accept({linkId, choreId}) needs the household to receive a tick from a person with no account; where that tick lands and who may write it is a decision
// for the lead (see functions/README.md "Open"). Today the page is a read-only list.
const { fail } = require('../lib/errors'); const { requireEntitled } = require('../lib/entitled'); const store = require('../lib/store');
const { hmacHex, safeEqual, randomToken } = require('../lib/crypto'); const base = require('../adapters/base'); const links = require('../lib/links');
const DAY = 86400e3; const ID = /^[A-Za-z0-9_-]{1,64}$/;
const clean = (t, n) => String(t == null ? '' : t).replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const sign = (ctx, id, exp) => hmacHex(ctx.secret('HELPER_SIGNING_KEY'), `helper1|${id}|${exp}`).slice(0, 32);
async function hidOf(ctx, uid) { const u = await store.get(ctx.db, `users/${uid}`); const hid = u && u.householdId; if (!hid || !(await store.exists(ctx.db, `households/${hid}/members/${uid}`))) fail('household.none'); return hid; }

async function create(ctx, req) {
  const d = req.data || {}; const label = clean(d.label, 40); const days = d.days;
  if (!label || !Number.isInteger(days) || days < 1 || days > ctx.plans.LINKS.helperMaxDays || !Array.isArray(d.choreIds) || !d.choreIds.length || d.choreIds.length > ctx.plans.LINKS.helperMaxChores || !d.choreIds.every((x) => typeof x === 'string' && ID.test(x))) fail('input.invalid');
  const { uid } = await requireEntitled(ctx, req, { bundle: 'h', rate: 'helper' }); await base.requireOn(ctx, 'helper', 'helper', ['HELPER_SIGNING_KEY']); const root = await links.publicBase(ctx, 'helper.off'); const hid = await hidOf(ctx, uid);
  const ids = [...new Set(d.choreIds)]; for (const c of ids) { const r = await store.get(ctx.db, `households/${hid}/chores/${c}`); if (!r || r.deleted) fail('input.invalid'); }   // only chores of this household
  const live = (await ctx.db.collection('choreHelpers').where('hid', '==', hid).limit(100).get()).docs.filter((x) => !x.data().revoked && x.data().expiresAt > ctx.now()).length; if (live >= ctx.plans.LINKS.helperMaxLive) fail('helper.limit');
  const id = randomToken(9); const exp = ctx.now() + days * DAY;
  await ctx.db.doc(`choreHelpers/${id}`).create({ uid, hid, label, choreIds: ids, expiresAt: exp, revoked: false, createdAt: ctx.now(), expireAt: ctx.ts(exp + 30 * DAY) });   // expireAt: TTL policy removes the record 30 days after it ends
  ctx.log.info('helper link made', { fn: 'choreHelperCreate', uid, count: ids.length, outcome: 'ok' });
  return { id, url: `${root}/helper/#${id}.${exp.toString(36)}.${sign(ctx, id, exp)}`, expiresAt: exp };
}
async function revoke(ctx, req) {
  const id = (req.data || {}).id; if (typeof id !== 'string' || !ID.test(id)) fail('input.invalid');
  const { uid } = await requireEntitled(ctx, req, { allowFree: true, rate: 'helper' }); const hid = await hidOf(ctx, uid); const rec = await store.get(ctx.db, `choreHelpers/${id}`); if (!rec || rec.hid !== hid) fail('not.found');
  if (!rec.revoked) await ctx.db.doc(`choreHelpers/${id}`).set({ revoked: true, revokedAt: ctx.now(), revokedBy: uid }, { merge: true });
  ctx.log.info('helper link stopped', { fn: 'choreHelperRevoke', uid, outcome: 'ok' }); return { ok: true };
}
// Public. Refuses with the same plain 404 for a forged, unknown or malformed token (nothing to learn); a real link that ended or was stopped says so.
async function page(ctx, { body }) {
  await base.requireOn(ctx, 'helper', 'helper', ['HELPER_SIGNING_KEY']); const token = body && typeof body.token === 'string' ? body.token : ''; const m = /^([A-Za-z0-9_-]{8,16})\.([0-9a-z]{6,12})\.([0-9a-f]{32})$/.exec(token); if (!m) fail('not.found');
  const exp = parseInt(m[2], 36); if (!Number.isFinite(exp) || !safeEqual(m[3], sign(ctx, m[1], exp))) fail('not.found');
  await links.publicHit(ctx, m[1]); const rec = await store.get(ctx.db, `choreHelpers/${m[1]}`); if (!rec) fail('not.found');
  if (rec.revoked) fail('helper.stopped'); if (Math.min(rec.expiresAt, exp) <= ctx.now()) fail('helper.ended');
  const chores = []; for (const c of rec.choreIds.slice(0, ctx.plans.LINKS.helperMaxChores)) { const r = await store.get(ctx.db, `households/${rec.hid}/chores/${c}`); if (!r || r.deleted) continue;
    chores.push({ id: c, name: clean(r.name, 80), room: clean(r.room, 40), minutes: Number.isFinite(r.estimatedMinutes) ? Math.round(r.estimatedMinutes) : null, steps: (Array.isArray(r.steps) ? r.steps : []).slice(0, 12).map((x) => clean(x, 120)).filter(Boolean), supplies: clean(r.supplies, 120) }); }
  ctx.log.info('helper page', { fn: 'choreHelperPage', count: chores.length, outcome: 'ok' }); return { body: { label: rec.label, expiresAt: Math.min(rec.expiresAt, exp), now: ctx.now(), chores } };
}
module.exports = { create, revoke, page, sign };
