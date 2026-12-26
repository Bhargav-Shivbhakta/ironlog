'use strict';
const { MemDb } = require('./memdb');
const { makeContext } = require('../../lib/context');
// Test context: fake db, a controllable clock, a recorded log, scripted http responses.
function testCtx(o = {}) {
  const db = o.db || new MemDb(); const clock = { t: o.t || Date.UTC(2026, 11, 17, 12, 0, 0) };
  const logs = []; const calls = [];
  const queue = [...(o.responses || [])];
  const http = o.http || (async (url, init) => {
    calls.push({ url: String(url), init });
    const r = typeof queue[0] === 'function' ? queue.shift()(url, init) : queue.shift();
    if (!r) throw new Error(`no scripted response for ${url}`);
    if (r.throw) { const e = new Error('net'); e.name = r.throw; throw e; }
    const headers = new Map(Object.entries(r.headers || {}).map(([k, v]) => [k.toLowerCase(), String(v)]));
    return { status: r.status ?? 200, headers: { get: (n) => headers.get(n.toLowerCase()) ?? null }, text: async () => (r.text !== undefined ? r.text : r.json === undefined ? '' : JSON.stringify(r.json)) };
  });
  const claims = {}; const sent = []; const enq = []; const mails = [];
  const ctx = makeContext({
    db, now: () => clock.t, http, sleep: async () => {}, log: { info: (m, f) => logs.push(['I', m, f]), warn: (m, f) => logs.push(['W', m, f]), error: (m, f) => logs.push(['E', m, f]) },
    secrets: o.secrets || {}, flags: async () => (o.closed ? (o.flags || {}) : { signupsOpen: true, ...(o.flags || {}) }),   // sign-up open unless a test asks for closed (account/gate.js; signup-gate.test.js) id: (() => { let n = 0; return () => `id${++n}`; })(),
    auth: { setClaims: async (uid, c) => { claims[uid] = c; }, revokedAfter: async (uid) => (o.revoked || {})[uid] || 0, deleteUser: async (uid) => { (o.deleted || []).push(uid); } },
    tasks: { enqueue: async (t) => { enq.push(t); } }, fcm: { send: async (m) => { sent.push(m); return (o.fcmResult || (() => ({ ok: true })))(m); } },
    mail: { send: async (m) => { mails.push(m); } }, storage: o.storage, oidc: o.oidc, googleToken: o.googleToken,
  });
  return Object.assign(ctx, { _: { db, clock, logs, calls, claims, sent, enq, mails, queue } });
}
const req = (uid, data = {}, o = {}) => ({ auth: { uid, token: { email_verified: o.verified !== false, iat: Math.floor((o.iat || Date.UTC(2026, 11, 17, 11, 0, 0)) / 1000) } }, app: o.noApp ? undefined : { appId: 'web' }, data });
const grant = (db, uid, ends) => db.seed(`entitlements/${uid}`, { effective: ends, subs: {}, grants: {}, v: 1 });
const YEAR = Math.floor(Date.UTC(2027, 11, 17) / 1000);
module.exports = { testCtx, req, grant, YEAR, MemDb };
