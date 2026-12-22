'use strict';
// Real-money stakes on a pledge (stickK / Beeminder). Stripe holds the card; the server charges only when a pledge ends with more misses than allowed.
// NO MONEY MOVES until the CEO approves. Three locks, all needed: flags.adapters.stripe.enabled, the secret STRIPE_SECRET_KEY, and, for a live key,
// flags.adapters.stripe.liveApproved === true. Legal and compliance review notes: docs/legal/pledge-stakes.md (not reviewed by a lawyer yet).
// Stripe API (form-encoded, https://docs.stripe.com/api): POST /v1/customers; POST /v1/checkout/sessions mode=setup; GET /v1/checkout/sessions/{id}?expand[]=setup_intent;
// POST /v1/payment_intents off_session=true confirm=true with transfer_data[destination] (the charity's connected account) and an Idempotency-Key. Not tested against Stripe.
// Records (server only, the rules give clients nothing): stakes/{uid}_{pledgeId}, stakeCustomers/{uid}.
const { fail } = require('../lib/errors');
const http = require('../lib/http'); const store = require('../lib/store'); const base = require('../adapters/base');

const AMOUNTS = [500, 1000, 2500], API = 'https://api.stripe.com/v1', DAY = 86400000, GRACE_DAYS = 3;
const SYMBOL = { gbp: '£', usd: '$', eur: '€' };
const key = (day) => new Date(day * DAY).toISOString().slice(0, 10); // utc-ok: server days are UTC, with grace
const dayNo = (k) => Math.round(Date.parse(`${k}T00:00:00Z`) / DAY);

// Only plain day-by-day pledges can carry a stake. Counts only days that are clearly over; rest days and pauses are never a miss. A doubt goes to the person.
function verdict(p, today) {
  if (!p || p.deleted || (p.mode && p.mode !== 'days') || !p.start || !p.length) return { state: 'release', missed: 0 };
  const paused = (d) => (p.pauses || []).some((x) => x && d >= x.from && d <= (x.to || x.from));
  const days = p.days || [0, 1, 2, 3, 4, 5, 6], log = p.log || {}, start = dayNo(p.start); let end = start + p.length - 1, missed = 0;
  for (let n = start; n <= end && n - start < 800; n++) {
    const d = key(n); if (paused(d)) { end++; continue; }
    if (!days.includes((n + 4) % 7) || (p.rest && p.rest[d]) || n >= dayNo(today)) continue;
    if (p.quit ? p.slips && p.slips[d] : !log[d]) missed++;
  }
  const over = dayNo(today) > end + GRACE_DAYS;
  return { state: missed > (p.misses || 0) ? (over ? 'failed' : 'failing') : over ? 'release' : 'open', missed, end: key(end) };
}

async function gate(ctx) {
  const f = await base.requireOn(ctx, 'stripe', 'stake', ['STRIPE_SECRET_KEY']); const k = ctx.secret('STRIPE_SECRET_KEY'); const live = !/^(sk|rk)_test_/.test(k);
  const charities = (f.charities || []).filter((c) => c && c.id && c.name && /^acct_/.test(c.account || ''));
  if ((live && f.liveApproved !== true) || !charities.length || !/^https:\/\//.test(f.returnUrl || '')) fail('stake.off');
  return { key: k, test: !live, currency: SYMBOL[f.currency] ? f.currency : 'gbp', charity: charities[0], returnUrl: f.returnUrl };
}
async function stripe(ctx, g, method, path, form, idem) {
  const headers = { authorization: `Bearer ${g.key}` }; if (idem) headers['idempotency-key'] = idem;
  const r = await http.call(ctx, { url: `${API}${path}`, method, headers, form, retries: idem || method === 'GET' ? 1 : 0 });
  base.check(ctx, 'stake', 'stripe', r, (x) => (x.status === 402 ? 'stake.badRequest' : null)); if (!r.json) fail('stake.malformed'); return r.json;
}
const pledgeOf = (ctx, uid, id) => store.get(ctx.db, `users/${uid}/pledges/${id}`);
const idOk = (id) => { if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{1,80}$/.test(id)) fail('input.invalid'); return id; };
const path = (uid, id) => `stakes/${uid}_${id}`;
const today = (ctx) => new Date(ctx.now()).toISOString().slice(0, 10); // utc-ok
const view = (g, s) => (s && s.status === 'armed' ? { amountText: `${SYMBOL[g.currency]}${(s.amount / 100).toFixed(2)}`, charityName: s.charityName, end: s.end } : null);

async function status(ctx, uid, { pledgeId } = {}) {
  let g; try { g = await gate(ctx); } catch { return { ready: false }; }
  const ref = path(uid, idOk(pledgeId)); let s = await store.get(ctx.db, ref);
  if (s && s.status === 'card') {   // back from Stripe's card page: armed only if the card was really saved
    const c = await stripe(ctx, g, 'GET', `/checkout/sessions/${encodeURIComponent(s.session)}?expand[]=setup_intent`);
    if (c.status === 'complete' && c.setup_intent && c.setup_intent.payment_method) { await ctx.db.doc(`stakeCustomers/${uid}`).set({ uid, customer: s.customer, method: c.setup_intent.payment_method }); s = { ...s, status: 'armed', armedAt: ctx.now() }; await ctx.db.doc(ref).set(s); }
  }
  return { ready: true, test: g.test, symbol: SYMBOL[g.currency], stake: view(g, s) };
}
async function arm(ctx, uid, { pledgeId, amount } = {}) {
  const g = await gate(ctx); idOk(pledgeId); if (!AMOUNTS.includes(amount)) fail('input.invalid');
  const p = await pledgeOf(ctx, uid, pledgeId), v = verdict(p, today(ctx)); if (!p || p.deleted || (p.mode && p.mode !== 'days') || v.state !== 'open') fail('stake.badRequest');
  const old = await store.get(ctx.db, path(uid, pledgeId)); if (old && (old.status === 'armed' || old.status === 'charged')) fail('stake.badRequest');
  const rec = { uid, pledgeId, amount, currency: g.currency, charity: g.charity.id, charityName: g.charity.name, account: g.charity.account, end: v.end, createdAt: ctx.now() };
  const card = await store.get(ctx.db, `stakeCustomers/${uid}`);
  if (card && card.method) { await ctx.db.doc(path(uid, pledgeId)).set({ ...rec, customer: card.customer, status: 'armed', armedAt: ctx.now() }); return { armed: true }; }
  const customer = card ? card.customer : (await stripe(ctx, g, 'POST', '/customers', { 'metadata[uid]': uid }, `cus_${uid}`)).id;
  const c = await stripe(ctx, g, 'POST', '/checkout/sessions', { mode: 'setup', customer, currency: g.currency, success_url: g.returnUrl, cancel_url: g.returnUrl });
  await ctx.db.doc(path(uid, pledgeId)).set({ ...rec, customer, session: c.id, status: 'card' }); return { url: c.url };
}
// A stake can be taken off in its first day, or while not a single day has been missed. After that it stands: that is the point of a stake.
async function cancel(ctx, uid, { pledgeId } = {}) {
  const ref = path(uid, idOk(pledgeId)), s = await store.get(ctx.db, ref); if (!s || (s.status !== 'armed' && s.status !== 'card')) fail('stake.notFound');
  const v = verdict(await pledgeOf(ctx, uid, pledgeId), today(ctx)); if (s.status === 'armed' && ctx.now() - s.armedAt > DAY && v.missed > 0) fail('stake.badRequest');
  await ctx.db.doc(ref).set({ ...s, status: 'cancelled' }); return { ok: true };
}
// Once a day: settle stakes whose pledge has ended. With any lock shut it does nothing at all.
async function sweep(ctx, stakes) {
  let g; try { g = await gate(ctx); } catch { return { charged: 0, released: 0, off: true }; }
  let charged = 0, released = 0;
  for (const s of stakes) {
    if (s.status !== 'armed') continue; const ref = path(s.uid, s.pledgeId), v = verdict(await pledgeOf(ctx, s.uid, s.pledgeId), today(ctx));
    if (v.state === 'release') { await ctx.db.doc(ref).set({ ...s, status: 'released' }); released++; continue; }
    if (v.state !== 'failed') continue;
    const card = await store.get(ctx.db, `stakeCustomers/${s.uid}`); if (!card) continue;
    try {
      const pi = await stripe(ctx, g, 'POST', '/payment_intents', { amount: String(s.amount), currency: s.currency, customer: card.customer, payment_method: card.method, off_session: 'true', confirm: 'true', 'transfer_data[destination]': s.account, description: 'Pledge stake', 'metadata[pledge]': s.pledgeId }, `stake_${s.uid}_${s.pledgeId}`);
      await ctx.db.doc(ref).set({ ...s, status: pi.status === 'succeeded' ? 'charged' : 'chargeFailed', intent: pi.id, settledAt: ctx.now() }); if (pi.status === 'succeeded') charged++;
    } catch (e) { ctx.log.error('stake charge failed', { code: e.code }); await ctx.db.doc(ref).set({ ...s, status: 'chargeFailed', settledAt: ctx.now() }); }   // never retried by itself
  }
  return { charged, released };
}
module.exports = { status, arm, cancel, sweep, verdict, gate, AMOUNTS };
