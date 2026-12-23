'use strict';
// Files the server stores for a person: Notes and To-Do attachments, and Chores photo proof. The app never gets bucket access to these: every upload, download link and removal is a signed-in,
// App-Check-checked, size-capped call, so a copy of the app cannot fill the bucket or read another person's files (SECURITY-PLAN 3, 4). Skin's sealed photos are different: end-to-end, written
// by the app straight to `skinPhotos/{uid}/` under storage.rules (the server never holds that key).
//   storagePut   {noteId | taskId, name, type, size?, file(base64), scope?:'me'|'household'} -> {path, name, type, size}        (client name adapters.storage.upload)
//   storageGet   {path} -> {url, expiresAt}   a signed link that lasts 10 minutes                                               (adapters.storage.get)
//   storageDrop  {path} -> {ok:true}   usage drops by the stored object's size; a path with nothing behind it changes nothing   (adapters.storage.remove)
//   storagePut   {receiptPath:'budget/receipts/{file}', type: image|pdf, file(base64)} -> {path}   Budget's receipt on a transaction: stored in the caller's own space, <= 4 MB, Home bundle; storageGet/storageDrop take the same path
//   storagePut   {skinPath:'skinPhotos/{uid}/{file}', type:'application/octet-stream', file(base64)} -> {path}   sealed Skin / Training photo: owner only, Body bundle, <= 3 MB, opaque bytes (never inspected)
//                get and drop accept that path for its owner too (same 10 minute link; drop needs no bundle)
//   choreProofPut {choreId, entryId, image(base64), mime} -> {path}    choreProofDrop {path} -> {ok:true}                       (Chores, flag adapters.storage)
// Paths:   users/{uid}/files/{area}/{ref}/{id}-{bytes}.{ext}        the person's own (deleted with the account: data-rights/deletion deletes the prefix)
//          households/{hid}/files/{uid}/{area}/{ref}/{id}-{bytes}.{ext}   shared with the household: any member may read or remove; the bytes count against the uploader
// Rules: the content is checked by its first bytes (not the claimed type); only jpeg, png, webp, pdf and plain text (no html, svg or script); 4 MB each (chore photos 1.5 MB); 250 MB per person;
//        the stored name is random, the person's file name is only returned to them; flag adapters.storage.enabled; needs the bundle of the app (Notes = Home, To-Do = Day, Chores = Home).
// Status: built, not tested live (ctx.storage in runtime/ctx.js is the firebase-admin binding and is not run by any test).
const { fail } = require('../lib/errors');
const { requireEntitled } = require('../lib/entitled'); const base = require('./base'); const bytes = require('../lib/bytes');
const store = require('../lib/store');
const { signedUrl } = require('../lib/signing');
const AREAS = { note: 'h', task: 'd', chore: 'h' };      // area -> the bundle that pays for it
const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf', 'text/plain']; const IMAGES = TYPES.slice(0, 3);
const ID = /^[A-Za-z0-9_-]{1,64}$/;
const SKIN_PATH = /^skinPhotos\/([A-Za-z0-9]{1,128})\/([A-Za-z0-9_-][A-Za-z0-9_.-]{0,79})$/;   // the same shape storage.rules matches: skinPhotos/{uid}/{file}
const RECEIPT_PATH = /^budget\/receipts\/([A-Za-z0-9_-]{1,100})$/;   // Budget's receipt on a transaction: the client's own path, kept in the caller's own space (users/{uid}/files/budget/receipts/..); nobody else can name it
const RECEIPT_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
const SEALED = 'application/octet-stream';
const SAFE_NAME = (n) => String(n || 'file').replace(/[\u0000-\u001f\u007f<>:"/\\|?*]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'file';

async function household(ctx, uid) { const u = await store.get(ctx.db, `users/${uid}`); const hid = u && u.householdId; if (!hid || !(await store.exists(ctx.db, `households/${hid}/members/${uid}`))) return null; return hid; }
// Who may touch a path: the owner of users/{uid}/..., a member of households/{hid}/... Returns {owner, size, hid?} or null (never says why).
async function authorise(ctx, uid, path, { area } = {}) {
  const p = String(path || ''); if (p.length > 300 || /\.\.|\/\/|[\u0000-\u001f]/.test(p)) return null;
  let m = RECEIPT_PATH.exec(p); if (m) return !area ? { owner: uid, size: 0, area: 'budget', real: `users/${uid}/files/${p}` } : null;   // a receipt: the caller's own
  m = SKIN_PATH.exec(p);   // a sealed photo: only its owner (the uid in the path is the caller)
  if (m) return m[1] === uid && !area ? { owner: uid, size: 0, area: 'skin' } : null;
  m = /^users\/([A-Za-z0-9]+)\/files\/(note|task|chore)\/([\w-]+)\/[\w-]+-(\d+)\.[a-z0-9]{3,4}$/.exec(p);
  if (m) return m[1] === uid && (!area || m[2] === area) ? { owner: uid, size: Number(m[4]), area: m[2] } : null;
  m = /^households\/([\w-]+)\/files\/([A-Za-z0-9]+)\/(note|task|chore)\/([\w-]+)\/[\w-]+-(\d+)\.[a-z0-9]{3,4}$/.exec(p);
  if (m && (!area || m[3] === area) && (await household(ctx, uid)) === m[1]) return { owner: m[2], size: Number(m[5]), hid: m[1], area: m[3] };
  return null;
}
async function addUsage(ctx, uid, dBytes, dFiles) {   // the person's running total in limits/{uid}.storage, changed in a transaction; refuses past the quota
  const ref = ctx.db.doc(`limits/${uid}`);
  return ctx.db.runTransaction(async (tx) => {
    const s = await tx.get(ref); const cur = (s.exists && s.data().storage) || { bytes: 0, files: 0 }; const next = { bytes: Math.max(0, (cur.bytes || 0) + dBytes), files: Math.max(0, (cur.files || 0) + dFiles) };
    if (dBytes > 0 && next.bytes > ctx.plans.FILES.quotaBytes) return false; tx.set(ref, { storage: next }, { merge: true }); return true;
  });
}
async function put(ctx, uid, { area, ref, scope, type, buf }) {
  const hid = scope === 'household' ? await household(ctx, uid) : null; if (scope === 'household' && !hid) fail('household.none');
  if (!(await addUsage(ctx, uid, buf.length, 1))) fail('quota.exceeded');
  const id = ctx.id().replace(/-/g, '').slice(0, 20); const file = `${id}-${buf.length}.${bytes.EXT[type]}`;
  const path = hid ? `households/${hid}/files/${uid}/${area}/${ref}/${file}` : `users/${uid}/files/${area}/${ref}/${file}`;
  try { await ctx.storage.put(path, buf, type); } catch (e) { await addUsage(ctx, uid, -buf.length, -1).catch(() => {}); throw e; }
  ctx.log.info('stored', { fn: 'storagePut', uid, kind: area, size: buf.length, outcome: 'ok' }); return path;
}
// Sealed photos (Skin vault and Training progress photos): the bytes are ciphertext made on the device, so nothing about them is checked or claimed beyond "at most 3 MB, not empty".
// Owner only (the uid in the path is the caller), Body bundle, type fixed to application/octet-stream, counted in limits/{uid}.storage with everything else. A second put of the same
// path with the same size answers the same {path} (a retry after a lost answer); a different size is refused: stored photos are never replaced (storage.rules: create once).
async function sealedPut(ctx, req) {
  const d = req.data || {}; const m = typeof d.skinPath === 'string' ? SKIN_PATH.exec(d.skinPath) : null; if (!m || /\.\./.test(d.skinPath) || d.noteId !== undefined || d.taskId !== undefined || d.scope !== undefined) fail('input.invalid');
  if (d.type !== SEALED) fail('input.invalid');
  const { uid } = await requireEntitled(ctx, req, { bundle: 'b', rate: 'files', maxBytes: Math.ceil(ctx.plans.FILES.sealedMaxBytes * 1.4) + 4096 }); await base.requireOn(ctx, 'storage', 'storage', []);
  if (m[1] !== uid) fail('not.found');
  const buf = bytes.decode(d.file, ctx.plans.FILES.sealedMaxBytes); if (d.size !== undefined && d.size !== buf.length) fail('input.invalid');
  const there = await ctx.storage.get(d.skinPath); if (there) { if (there.length === buf.length) return { path: d.skinPath }; fail('input.invalid'); }
  if (!(await addUsage(ctx, uid, buf.length, 1))) fail('quota.exceeded');
  try { await ctx.storage.put(d.skinPath, buf, SEALED); } catch (e) { await addUsage(ctx, uid, -buf.length, -1).catch(() => {}); throw e; }
  ctx.log.info('stored', { fn: 'storagePut', uid, kind: 'skin', size: buf.length, outcome: 'ok' }); return { path: d.skinPath };
}
// Budget receipts: `storagePut {receiptPath:'budget/receipts/<txn>-<rand>', type, file(base64)}`. A real image or PDF (checked by its first bytes), at most 4 MB, Home bundle (Budget's), counted in limits/{uid}.storage.
// Stored under the caller's own space, so the same client path means a different file for each person; a path that exists is never replaced (a retry with the same size answers the same {path}).
async function receiptPut(ctx, req) {
  const d = req.data || {}; const m = typeof d.receiptPath === 'string' ? RECEIPT_PATH.exec(d.receiptPath) : null; if (!m || d.noteId !== undefined || d.taskId !== undefined || d.scope !== undefined || d.skinPath !== undefined) fail('input.invalid');
  const { uid } = await requireEntitled(ctx, req, { bundle: 'h', rate: 'files', maxBytes: Math.ceil(ctx.plans.FILES.attachMaxBytes * 1.4) + 4096 }); await base.requireOn(ctx, 'storage', 'storage', []);
  const type = bytes.norm(d.type); if (!RECEIPT_TYPES.includes(type)) fail('input.invalid'); const buf = bytes.decode(d.file, ctx.plans.FILES.attachMaxBytes);
  if (!bytes.looksLike(type, buf)) fail('input.invalid'); if (d.size !== undefined && d.size !== buf.length) fail('input.invalid');
  const real = `users/${uid}/files/${d.receiptPath}`, there = await ctx.storage.get(real); if (there) { if (there.length === buf.length) return { path: d.receiptPath }; fail('input.invalid'); }
  if (!(await addUsage(ctx, uid, buf.length, 1))) fail('quota.exceeded');
  try { await ctx.storage.put(real, buf, type); } catch (e) { await addUsage(ctx, uid, -buf.length, -1).catch(() => {}); throw e; }
  ctx.log.info('stored', { fn: 'storagePut', uid, kind: 'receipt', size: buf.length, outcome: 'ok' }); return { path: d.receiptPath };
}
async function upload(ctx, req) {
  if (req.data && req.data.receiptPath !== undefined) return receiptPut(ctx, req);
  if (req.data && req.data.skinPath !== undefined) return sealedPut(ctx, req);
  const d = req.data || {}; const area = d.noteId ? 'note' : d.taskId ? 'task' : null; const ref = d.noteId || d.taskId;
  if (!area || typeof ref !== 'string' || !ID.test(ref) || (d.noteId && d.taskId)) fail('input.invalid'); if (d.scope !== undefined && !['me', 'household'].includes(d.scope)) fail('input.invalid');
  const { uid } = await requireEntitled(ctx, req, { bundle: AREAS[area], rate: 'files', maxBytes: Math.ceil(ctx.plans.FILES.attachMaxBytes * 1.4) + 4096 }); await base.requireOn(ctx, 'storage', 'storage', []);
  const type = bytes.norm(d.type); if (!TYPES.includes(type)) fail('input.invalid'); const buf = bytes.decode(d.file, ctx.plans.FILES.attachMaxBytes);
  if (!bytes.looksLike(type, buf)) fail('input.invalid'); if (d.size !== undefined && d.size !== buf.length) fail('input.invalid');
  const path = await put(ctx, uid, { area, ref, scope: d.scope || 'me', type, buf }); return { path, name: SAFE_NAME(d.name), type, size: buf.length };
}
async function url(ctx, req) {
  const { uid } = await requireEntitled(ctx, req, { allowFree: true, rate: 'files' }); const a = await authorise(ctx, uid, (req.data || {}).path); if (!a) fail('not.found'); await base.requireOn(ctx, 'storage', 'storage', []);
  const link = await signedUrl(ctx, a.real || req.data.path, ctx.plans.FILES.urlTtlSec); return { url: link, expiresAt: ctx.now() + ctx.plans.FILES.urlTtlSec * 1000 };
}
async function drop(ctx, req, { area } = {}) {   // removing never needs a bundle: a lapsed account can always delete its own files
  const { uid } = await requireEntitled(ctx, req, { allowFree: true, rate: 'files' }); const a = await authorise(ctx, uid, (req.data || {}).path, { area }); if (!a) fail('not.found');
  // The size subtracted is the stored object's own (its metadata), never the number in the path; a path with no object behind it changes nothing (review M3).
  const size = await ctx.storage.removeSized(a.real || req.data.path); if (size == null) return { ok: true };
  await addUsage(ctx, a.owner, -size, -1); ctx.log.info('removed', { fn: 'storageDrop', uid, kind: a.area, outcome: 'ok' }); return { ok: true };
}
async function proofPut(ctx, req) {
  const d = req.data || {}; if (typeof d.choreId !== 'string' || !ID.test(d.choreId) || typeof d.entryId !== 'string' || !ID.test(d.entryId)) fail('input.invalid');
  const { uid } = await requireEntitled(ctx, req, { bundle: 'h', rate: 'files', maxBytes: Math.ceil(ctx.plans.FILES.proofMaxBytes * 1.4) + 4096 }); await base.requireOn(ctx, 'storage', 'storage', []);
  const type = bytes.norm(d.mime); if (!IMAGES.includes(type)) fail('input.invalid'); const buf = bytes.decode(d.image, ctx.plans.FILES.proofMaxBytes); if (!bytes.looksLike(type, buf)) fail('input.invalid');
  const path = await put(ctx, uid, { area: 'chore', ref: d.choreId, scope: 'household', type, buf }); return { path };
}
module.exports = { receiptPut, sealedPut, upload, url, drop, proofPut, proofDrop: (ctx, req) => drop(ctx, req, { area: 'chore' }), authorise, SAFE_NAME, TYPES };
