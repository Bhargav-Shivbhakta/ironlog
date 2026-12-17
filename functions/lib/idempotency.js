'use strict';
const { createOnce } = require('./store');
const { fail } = require('./errors');
// F5: every function is safe to run twice. Two flavours:
//  once(key)        : webhook events. First caller wins; a repeat is acknowledged. A crashed first attempt (state 'processing' for
//                     more than staleSec) may be taken over, so a failed write never blocks the provider's retry.
//  guardCall(key)   : callable de-duplication. A call in flight blocks an identical one for windowSec; a finished call with a
//                     client request id returns the stored result instead of running (and charging) again.
async function begin(ctx, path, { staleSec = 120, extra = {} } = {}) {
  const now = ctx.now();
  if (await createOnce(ctx.db, path, { state: 'processing', startedAt: now, ...extra })) return { first: true };
  const s = await ctx.db.doc(path).get(); const d = s.data() || {};
  if (d.state === 'done') return { first: false, done: true, result: d.result, finishedAt: d.finishedAt || 0 };
  if (now - (d.startedAt || 0) > staleSec * 1000) { await ctx.db.doc(path).set({ state: 'processing', startedAt: now, retaken: true, ...extra }); return { first: true, retaken: true }; }
  return { first: false, done: false };
}
const finish = (ctx, path, result, extra = {}) => ctx.db.doc(path).set({ state: 'done', finishedAt: ctx.now(), result: result === undefined ? null : result, ...extra }, { merge: true });
const abandon = (ctx, path) => ctx.db.doc(path).delete();

// replay:true (the client sent its own request id) = a finished call always returns its stored result. Without it a finished call only
// answers an identical call inside the window (double tap); after that the same input is a new call.
async function guardCall(ctx, key, windowSec, fn, { replay = false } = {}) {
  const path = `idem/${key}`; const b = await begin(ctx, path, { staleSec: windowSec, extra: { expireAt: (ctx.ts || ((x) => x))(ctx.now() + 3600e3) } });
  if (b.done && (replay || ctx.now() - b.finishedAt < windowSec * 1000)) return b.result;
  if (b.done) await ctx.db.doc(path).set({ state: 'processing', startedAt: ctx.now(), expireAt: (ctx.ts || ((x) => x))(ctx.now() + 3600e3) });
  else if (!b.first) fail('call.inFlight', { retryAfterSec: windowSec });
  try { const r = await fn(); await finish(ctx, path, r); return r; } catch (e) { await abandon(ctx, path); throw e; }
}
module.exports = { begin, finish, abandon, guardCall };
