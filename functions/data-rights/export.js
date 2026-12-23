'use strict';
// Data export (GDPR access/portability; docs/architecture/08-server.md data-rights row).
// requestExport (callable, 2 per week) -> job doc + task -> runExport (task): walks the whole users/{uid} tree, writes ONE JSON
// file to private storage, signs a 7-day link, sends it through ctx.mail (the mail port resolves the address; no address is read,
// logged or stored here). Images are not copied into the file: their storage paths are listed so the client can offer them.
const { requireEntitled } = require('../lib/entitled');
const { fail } = require('../lib/errors');
const { get } = require('../lib/store');
const community = require('./community');
const { signedUrl } = require('../lib/signing');

const LINK_TTL_SEC = 7 * 86400;
const SKIP = new Set(['pushSubscriptions']);       // device tokens are not the person's content
const MAX_DOCS = 200000;

// listDocuments(), not get(): get() returns only documents that exist, so a parent with no fields of its own (users/u/diet/days, the old
// Hub's apps/hub, profiles/<name>) hid everything under it (launch audit B5). listDocuments() also returns those "missing" parents; each one
// is read (getAll, 100 at a time), written to the file only if it exists, and always walked into. deletion.js walks the same way.
async function walk(ref, out, budget, prefix) {
  const cols = await ref.listCollections();
  for (const c of cols) {
    if (SKIP.has(c.id)) continue;
    const refs = await c.listDocuments();
    for (let i = 0; i < refs.length; i += 100) {
      const part = refs.slice(i, i + 100), db = part[0].firestore;
      const snaps = db && typeof db.getAll === 'function' ? await db.getAll(...part) : await Promise.all(part.map((r) => r.get()));
      for (const d of snaps) {
        if (--budget.left < 0) fail('server.error');
        if (d.exists) out[`${prefix}${c.id}/${d.id}`] = d.data();
        await walk(d.ref, out, budget, `${prefix}${c.id}/${d.id}/`);
      }
    }
  }
}

async function requestExport(ctx, req) {
  // an unverified account may export too (GDPR access; LAUNCH-READINESS LG-13) with a sign-in from the last 10 minutes; its link is
  // NOT mailed (the address is not proven to be theirs): it waits in the app (users/{uid}/account/export), which only they can read
  const { uid, flags, verified } = await requireEntitled(ctx, req, { allowFree: true, rate: 'export', feature: 'export', verified: false, recentIfUnverified: true });
  const jobId = `export_${ctx.id()}`;
  await ctx.db.doc(`jobs/${jobId}`).set({ uid, kind: 'export', status: 'queued', mail: verified, createdAt: ctx.now(), expireAt: ctx.ts(ctx.now() + 30 * 86400) });
  await ctx.db.doc(`users/${uid}/account/export`).set({ status: 'queued', jobId, requestedAt: ctx.now() });
  await ctx.tasks.enqueue({ name: jobId, queue: 'data-rights', atMs: ctx.now(), data: { jobId } });
  ctx.log.info('export.requested', { uid, outcome: 'queued', degraded: (flags.degradeStep || 0) >= 3 });
  return { jobId, status: 'queued' };
}

async function runExport(ctx, { jobId }) {
  const job = await get(ctx.db, `jobs/${jobId}`);
  if (!job || job.kind !== 'export' || job.status === 'done') return { skipped: true };
  const flags = (await ctx.flags()) || {};
  if ((flags.degradeStep || 0) >= 3) return { deferred: true };       // ladder step 3: exports queued, not run (retried by the queue)
  const uid = job.uid; const data = {};
  const userDoc = await get(ctx.db, `users/${uid}`); if (userDoc) data[`users/${uid}`] = userDoc;
  await walk(ctx.db.doc(`users/${uid}`), data, { left: MAX_DOCS }, `users/${uid}/`);
  for (const x of await community.mine(ctx.db, uid)) data[`community/${x.kind}/items/${x.id}`] = x.data;      // what they shared in the Skin community
  const ent = await get(ctx.db, `entitlements/${uid}`);
  if (ent) data[`entitlements/${uid}`] = { effective: ent.effective, grants: ent.grants };   // plan facts only, no provider ids
  const images = ctx.storage.list ? await ctx.storage.list(`users/${uid}/`) : [];
  const path = `exports/${uid}/${jobId}.json`;
  await ctx.storage.put(path, JSON.stringify({ exportedAt: ctx.now(), format: 1, documents: data, images }), 'application/json');
  let url;
  try { url = await signedUrl(ctx, path, LINK_TTL_SEC); } catch (e) {        // signing refused (IAM, launch audit B6): the app says the export failed
    if (e.code === 'storage.signingRefused') {
      await ctx.db.doc(`jobs/${jobId}`).set({ status: 'failed', code: e.code, failedAt: ctx.now(), path }, { merge: true });
      await ctx.db.doc(`users/${uid}/account/export`).set({ status: 'failed', jobId, code: e.code, failedAt: ctx.now() });
    }
    throw e;
  }
  let mailed = job.mail !== false;
  if (mailed) { try { await ctx.mail.send({ uid, template: 'export', url, expiresAt: ctx.now() + LINK_TTL_SEC * 1000 }); } catch (e) { mailed = false; ctx.log.warn('export.mailFailed', { uid, outcome: 'error' }); } }
  await ctx.db.doc(`jobs/${jobId}`).set({ status: 'done', doneAt: ctx.now(), path }, { merge: true });
  await ctx.db.doc(`users/${uid}/account/export`).set({ status: 'ready', jobId, mailed, url, readyAt: ctx.now(), expiresAt: ctx.now() + LINK_TTL_SEC * 1000 });
  ctx.log.info('export.done', { uid, count: Object.keys(data).length, outcome: 'ok' });
  return { done: true, count: Object.keys(data).length };
}
module.exports = { requestExport, runExport, LINK_TTL_SEC };
