'use strict';
// Report and block (App Store 1.2: a way to report content and block abusive users). Both are signed-in, rate limited, and
// write server-only docs the client cannot read back: reports/{id} (support queue) and blocks/{uid} (the blocker's list).
const { requireEntitled } = require('../lib/entitled');
const { fail } = require('../lib/errors');
const { get } = require('../lib/store');

const REASONS = ['spam', 'abuse', 'harassment', 'unsafe', 'other'];
const KINDS = ['person', 'item'];
const idOk = (s) => typeof s === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(s);

async function reportItem(ctx, req) {   // reporting and blocking never wait on a verified email (safety first)
  const { uid } = await requireEntitled(ctx, req, { allowFree: true, rate: 'report', verified: false });
  const d = req.data || {};
  if (!KINDS.includes(d.kind) || !REASONS.includes(d.reason) || !idOk(d.targetId)) fail('input.invalid');
  if (d.kind === 'person' && d.targetId === uid) fail('input.invalid');
  if (d.householdId !== undefined && !idOk(d.householdId)) fail('input.invalid');
  const note = typeof d.note === 'string' ? d.note.slice(0, 500) : '';     // free text is stored for support, never logged
  const id = `rep_${ctx.id()}`;
  await ctx.db.doc(`reports/${id}`).set({ by: uid, kind: d.kind, targetId: d.targetId, itemKind: typeof d.itemKind === 'string' ? d.itemKind.slice(0, 40) : null,
    householdId: d.householdId || null, reason: d.reason, note, status: 'open', createdAt: ctx.now() });
  ctx.log.info('report.created', { uid, outcome: 'ok', code: d.reason });
  return { id, status: 'open' };
}

async function blockUser(ctx, req) {
  const { uid } = await requireEntitled(ctx, req, { allowFree: true, rate: 'block', verified: false });
  const d = req.data || {};
  if (!idOk(d.targetUid) || d.targetUid === uid) fail('input.invalid');
  const cur = (await get(ctx.db, `blocks/${uid}`)) || { list: {} };
  if (Object.keys(cur.list).length >= 200 && !cur.list[d.targetUid]) fail('quota.exceeded');
  cur.list[d.targetUid] = ctx.now(); cur.updatedAt = ctx.now();
  await ctx.db.doc(`blocks/${uid}`).set(cur);
  await ctx.db.doc(`users/${uid}/account/blocks`).set({ count: Object.keys(cur.list).length, updatedAt: ctx.now() });
  ctx.log.info('block.added', { uid, outcome: 'ok' });
  return { blocked: true };
}
async function unblockUser(ctx, req) {
  const { uid } = await requireEntitled(ctx, req, { allowFree: true, rate: 'block', verified: false });
  const d = req.data || {}; if (!idOk(d.targetUid)) fail('input.invalid');
  const cur = await get(ctx.db, `blocks/${uid}`); if (!cur || !cur.list[d.targetUid]) return { blocked: false };
  delete cur.list[d.targetUid]; await ctx.db.doc(`blocks/${uid}`).set(cur);
  await ctx.db.doc(`users/${uid}/account/blocks`).set({ count: Object.keys(cur.list).length, updatedAt: ctx.now() });
  return { blocked: false };
}
// Used by invite/join functions (not built here): a blocked pair cannot invite or accept.
async function isBlocked(ctx, a, b) {
  const [x, y] = await Promise.all([get(ctx.db, `blocks/${a}`), get(ctx.db, `blocks/${b}`)]);
  return !!((x && x.list[b]) || (y && y.list[a]));
}
module.exports = { reportItem, blockUser, unblockUser, isBlocked, REASONS };
