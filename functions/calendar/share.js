'use strict';
// Sharing free times with people who do not have the app: a booking page, a poll ("which times work?") and a private .ics link.
// The server never reads anyone's calendar: the app sends only the times it offers (or the .ics text it wants published) and can take them back at any time.
//   callable `calendarShare {op}`: book.publish|unpublish|requests|decide, poll.create|results|close, feed.create|update|revoke|status
//   HTTPS `calendarPublic`: GET ?p=<token> the page, POST ?p=<token> an answer, GET ?f=<token> the .ics. Tokens are 192-bit random; only their hash names the record.
// Switch on: flag config/flags.adapters.calendarShare.enabled and flags.calendarPublicUrl (the calendarPublic address).
const { fail } = require('../lib/errors');
const { requireSignedIn } = require('../lib/entitled');
const limit = require('../lib/limit');
const base = require('../adapters/base');
const crypto = require('../lib/crypto');
const { get } = require('../lib/store');

const DAY = 864e5, MAX_ANSWERS = 50, MAX_ICS = 700000;
const text = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const slot = (x) => (x && /^\d{4}-\d{2}-\d{2}$/.test(x.date || '') && /^([01]\d|2[0-3]):[0-5]\d$/.test(x.time || '') ? { date: x.date, time: x.time } : null);
const slots = (l, n) => (Array.isArray(l) ? l : []).map(slot).filter(Boolean).slice(0, n);
const ref = (ctx, token) => ctx.db.doc(`calendarShares/${crypto.sha256(token)}`);
const mine = (ctx, uid) => ctx.db.doc(`userSecrets/${uid}`);
const links = async (ctx, uid) => ((await get(ctx.db, `userSecrets/${uid}`)) || {}).calendarLinks || {};
async function publicUrl(ctx) { const u = ((await ctx.flags()) || {}).calendarPublicUrl; if (!/^https:\/\/[^?#]+$/.test(u || '')) fail('calendar.off'); return u; }
async function open(ctx, uid, kind, data, days) {
  const token = crypto.randomToken(24), url = `${await publicUrl(ctx)}?${kind === 'feed' ? 'f' : 'p'}=${token}`;
  await ref(ctx, token).set({ uid, kind, ...data, answers: [], at: ctx.now(), expireAt: ctx.ts(ctx.now() + days * DAY) });
  return { token, url };
}
const remember = async (ctx, uid, key, val) => { const l = await links(ctx, uid); if (val) l[key] = val; else delete l[key]; await mine(ctx, uid).set({ calendarLinks: ctx.fieldDelete }, { merge: true }); await mine(ctx, uid).set({ calendarLinks: Object.keys(l).length ? l : ctx.fieldDelete }, { merge: true }); };
async function close(ctx, uid, key) { const l = await links(ctx, uid); if (l[key]) { await ref(ctx, l[key].token).delete(); await remember(ctx, uid, key, null); } }
async function record(ctx, uid, key) { const l = await links(ctx, uid); const x = l[key] && (await get(ctx.db, `calendarShares/${crypto.sha256(l[key].token)}`)); return x && x.uid === uid ? { ...x, token: l[key].token, url: l[key].url } : null; }

const OPS = {
  async 'book.publish'(ctx, uid, d) {
    const s = slots(d.slots, 200); if (!s.length) fail('input.invalid'); const old = await record(ctx, uid, 'book');
    const data = { title: text(d.title, 80) || 'Pick a time', minutes: Math.max(5, Math.min(480, Math.floor(+d.minutes) || 30)), zone: text(d.zone, 60), slots: s };
    if (old) { await ref(ctx, old.token).set(data, { merge: true }); return { url: old.url }; }
    const r = await open(ctx, uid, 'book', data, 90); await remember(ctx, uid, 'book', r); return { url: r.url };
  },
  async 'book.unpublish'(ctx, uid) { await close(ctx, uid, 'book'); return { ok: true }; },
  async 'book.requests'(ctx, uid) { const x = await record(ctx, uid, 'book'); return { requests: x ? x.answers.filter((a) => !a.done).map((a) => ({ id: a.id, name: a.name, email: a.email, date: a.picks[0].date, time: a.picks[0].time, minutes: x.minutes, note: a.note })) : [] }; },
  async 'book.decide'(ctx, uid, d) {
    const x = await record(ctx, uid, 'book'); if (!x) fail('calendar.notFound'); const a = x.answers.find((v) => v.id === d.id); if (!a) fail('calendar.notFound');
    const taken = d.accept === true ? a.picks[0] : null;
    await ref(ctx, x.token).set({ answers: x.answers.map((v) => (v.id === d.id ? { ...v, done: true, accepted: d.accept === true } : v)), slots: taken ? x.slots.filter((s) => !(s.date === taken.date && s.time === taken.time)) : x.slots }, { merge: true });
    return { ok: true };
  },
  async 'poll.create'(ctx, uid, d) {
    const s = slots(d.options, 12); if (s.length < 2) fail('input.invalid'); await close(ctx, uid, 'poll');
    const r = await open(ctx, uid, 'poll', { title: text(d.title, 80) || 'Which times work?', minutes: Math.max(5, Math.min(480, Math.floor(+d.minutes) || 60)), zone: text(d.zone, 60), slots: s }, 30);
    await remember(ctx, uid, 'poll', r); return { url: r.url };
  },
  async 'poll.results'(ctx, uid) { const x = await record(ctx, uid, 'poll'); if (!x) return { active: false }; return { active: true, url: x.url, title: x.title, minutes: x.minutes, options: x.slots.map((s) => ({ ...s, names: x.answers.filter((a) => a.picks.some((p) => p.date === s.date && p.time === s.time)).map((a) => a.name) })), people: x.answers.length }; },
  async 'poll.close'(ctx, uid) { await close(ctx, uid, 'poll'); return { ok: true }; },
  async 'feed.create'(ctx, uid, d) { const ics = String(d.ics || ''); if (!/^BEGIN:VCALENDAR/.test(ics) || ics.length > MAX_ICS) fail('input.invalid'); await close(ctx, uid, 'feed'); const r = await open(ctx, uid, 'feed', { ics }, 400); await remember(ctx, uid, 'feed', r); return { url: r.url, active: true }; },
  async 'feed.update'(ctx, uid, d) { const ics = String(d.ics || ''); if (!/^BEGIN:VCALENDAR/.test(ics) || ics.length > MAX_ICS) fail('input.invalid'); const x = await record(ctx, uid, 'feed'); if (!x) return { active: false }; await ref(ctx, x.token).set({ ics, expireAt: ctx.ts(ctx.now() + 400 * DAY) }, { merge: true }); return { active: true, url: x.url }; },
  async 'feed.revoke'(ctx, uid) { await close(ctx, uid, 'feed'); return { ok: true }; },
  async 'feed.status'(ctx, uid) { const x = await record(ctx, uid, 'feed'); return { active: !!x, url: x ? x.url : null }; },
};
async function run(ctx, req) {
  const uid = await requireSignedIn(ctx, req, { verified: true });
  const d = req.data || {}, fn = Object.prototype.hasOwnProperty.call(OPS, d.op) ? OPS[d.op] : null; if (!fn) fail('input.invalid');
  await limit.hit(ctx, uid, 'calendarShare', { limit: 60, windowSec: 60 });
  if (!/\.(unpublish|revoke|close)$/.test(d.op)) await base.requireOn(ctx, 'calendarShare', 'calendar', []);   // taking a link back works even with the switch off
  return fn(ctx, uid, d);
}

// ---- the public page ----
const { escHtml: esc } = require('../lib/html');
const nice = (s) => new Date(s.date + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }) + ', ' + s.time;
const HEADERS = { 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff', 'x-robots-tag': 'noindex', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'" };
const doc = (title, body) => `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>body{font:18px/1.5 system-ui,sans-serif;max-width:30rem;margin:0 auto;padding:1.5rem;color:#16161a;background:#fff}h1{font-size:1.5rem}label{display:flex;gap:.6rem;align-items:center;min-height:48px}input[type=text],input[type=email]{width:100%;font:inherit;padding:.6rem;border:1px solid #777;border-radius:8px;box-sizing:border-box}input[type=radio],input[type=checkbox]{width:22px;height:22px}button{font:inherit;font-weight:700;min-height:48px;width:100%;margin-top:1rem;border:0;border-radius:10px;background:#3f35c4;color:#fff}@media(prefers-color-scheme:dark){body{background:#121214;color:#f2f2f5}}</style><h1>${esc(title)}</h1>${body}</html>`;
function page(x) {
  const open = x.slots; if (!open.length) return doc(x.title, '<p>No times are left.</p>');
  const kind = x.kind === 'poll' ? 'checkbox' : 'radio';
  return doc(x.title, `<p>${x.minutes} minutes${x.zone ? ' · ' + esc(x.zone) + ' time' : ''}</p><form method="post"><fieldset><legend>${x.kind === 'poll' ? 'Tick every time that works' : 'Pick a time'}</legend>${open.map((s, i) => `<label><input type="${kind}" name="t" value="${i}">${esc(nice(s))}</label>`).join('')}</fieldset><label for="n">Your name</label><input id="n" type="text" name="name" required maxlength="60">${x.kind === 'book' ? '<label for="e">Your email</label><input id="e" type="email" name="email" required maxlength="160">' : ''}<button>Send</button></form>`);
}
// -> {status, type, body, headers}
// Rate limits (launch audit B8): per caller IP hash before the link is looked up (so guessing links costs the caller, not us), then per
// link across every caller (config/plans.js LIMITS.calendarPublicIp / calendarPublicLink). Over a limit: 429 with Retry-After.
async function serve(ctx, { method, query, body, ip }) {
  const out = (status, b, type = 'text/html; charset=utf-8', extra) => ({ status, type, body: b, headers: extra ? { ...HEADERS, ...extra } : HEADERS });
  const gone = () => out(404, doc('Link not found', '<p>It may have been switched off.</p>'));
  const overLimit = (r) => out(429, doc('Too many requests', '<p>Wait a minute, then open the link again.</p>'), undefined, { 'retry-after': String(Math.max(1, r.retryAfterSec || 60)) });
  if (!(((await ctx.flags()) || {}).adapters || {}).calendarShare?.enabled) return gone();
  const token = String(query.p || query.f || ''); if (!/^[\w-]{20,64}$/.test(token)) return gone();
  const byIp = await limit.ipHit(ctx, ip, 'calendarPublicIp'); if (!byIp.ok) return overLimit(byIp);
  const key = crypto.sha256(token);
  const x = await get(ctx.db, `calendarShares/${key}`); if (!x) return gone();
  const byLink = await limit.count(ctx, `limits/_cal_${key.slice(0, 32)}`, 'calendarPublicLink', ctx.plans.LIMITS.calendarPublicLink.limit, ctx.plans.LIMITS.calendarPublicLink.windowSec);
  if (!byLink.ok) return overLimit(byLink);
  const until = x.expireAt && x.expireAt.toMillis ? x.expireAt.toMillis() : +new Date(x.expireAt); if (until && until < ctx.now()) return gone();
  if (query.f) return x.kind === 'feed' && method === 'GET' ? out(200, x.ics, 'text/calendar; charset=utf-8') : gone();
  if (x.kind === 'feed') return gone();
  if (method === 'GET') return out(200, page(x));
  if (method !== 'POST') return out(405, doc('Not allowed', ''));
  const b = body || {}, picks = [].concat(b.t === undefined ? [] : b.t).map((i) => x.slots[Number(i)]).filter(Boolean).slice(0, x.kind === 'poll' ? 12 : 1);
  const name = text(b.name, 60), email = text(b.email, 160);
  if (!name || !picks.length || (x.kind === 'book' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) return out(400, doc(x.title, '<p>Pick a time and fill in every box.</p><p><a href="">Back</a></p>'));
  const ok = await ctx.db.runTransaction(async (tx) => { const s = await tx.get(ref(ctx, token)); if (!s.exists) return false; const cur = s.data(); if (cur.answers.length >= MAX_ANSWERS) return false; tx.set(ref(ctx, token), { answers: [...cur.answers, { id: crypto.randomToken(9), name, ...(x.kind === 'book' ? { email } : {}), note: '', picks, at: ctx.now() }] }, { merge: true }); return true; });
  return ok ? out(200, doc(x.title, x.kind === 'book' ? `<p>Request sent for ${esc(nice(picks[0]))}.</p>` : '<p>Thank you. Your answer is saved.</p>')) : out(429, doc(x.title, '<p>This page is full.</p>'));
}
module.exports = { run, serve, page, OPS };
