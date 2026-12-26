'use strict';
// Ops alerts: one ERROR log line (Cloud Logging can page on it even while mail is off) and one short email to OPS_ALERT_EMAIL through the
// mail adapter (adapters/resend.js sendOps), at most once per kind every OPS.alertEveryMin minutes; a "recovered" email when it clears.
// State: ops/alerts/items/{kind} {open, since, lastMail, count}. Facts are plain lines the caller writes (counts, names of functions, money
// totals); never a person's data. Mail being off (no key yet) never breaks the caller: the log line is still written.
const KINDS = new Set(['ai.spend', 'firestore.reads', 'firestore.writes', 'backup', 'uptime', 'errors', 'waitlist.cap', 'deletion']);
const ref = (ctx, kind) => ctx.db.doc(`ops/alerts/items/${kind.replace(/[^a-z.]/g, '')}`);

async function mail(ctx, kind, facts, recovered) {
  try { await require('../adapters/resend').sendOps(ctx, { kind, facts, recovered }); return true; }
  catch (e) { ctx.log.warn('ops mail not sent', { fn: 'alert', kind, code: (e && e.code) || 'unknown' }); return false; }
}

async function raise(ctx, kind, facts = [], { everyMin = ctx.plans.OPS.alertEveryMin } = {}) {
  if (!KINDS.has(kind)) throw new Error('unknown alert kind');
  ctx.log.error('ops alert', { fn: 'alert', kind, outcome: 'open', n: facts.length });
  const now = ctx.now(); const s = await ref(ctx, kind).get(); const d = s.exists ? s.data() : {};
  const due = !d.open || !d.lastMail || now - d.lastMail >= everyMin * 60000;
  const sent = due ? await mail(ctx, kind, facts, false) : false;
  await ref(ctx, kind).set({ kind, open: true, since: d.open ? d.since || now : now, at: now, count: (d.open ? d.count || 0 : 0) + 1, lastMail: sent ? now : d.lastMail || 0 }, { merge: true });
  return { mailed: sent };
}

async function clear(ctx, kind, facts = []) {
  const s = await ref(ctx, kind).get(); if (!s.exists || !s.data().open) return { mailed: false };
  ctx.log.info('ops alert cleared', { fn: 'alert', kind, outcome: 'closed' });
  const sent = await mail(ctx, kind, facts, true);
  await ref(ctx, kind).set({ open: false, at: ctx.now(), count: 0 }, { merge: true });
  return { mailed: sent };
}
module.exports = { raise, clear, KINDS };
