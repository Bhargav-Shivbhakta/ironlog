'use strict';
// One callable, `calendarSync {op, ...}`: status | accounts | connect | pull | busy | push | disconnect | holidays | feed. Client: engines/calendar/external.js and adapters.js
// (features/integration/server.js turns the client's `calendar.sync.pull` into {op:'pull'}). Secrets and tokens never leave the server: they are AES-GCM sealed in
// userSecrets/{uid}.calendar (erased with the account). OAuth uses a one-use, 10-minute state and PKCE; the provider sends the browser to `calendarOauthCallback`.
// Switch on: firebase functions:secrets:set GOOGLE_CAL_CLIENT_ID GOOGLE_CAL_CLIENT_SECRET MS_CAL_CLIENT_ID MS_CAL_CLIENT_SECRET CALENDAR_REDIRECT_URI (the callback's address) ENC_KEY_1
// (value "off" for a provider you have not set up); flags config/flags.adapters.calendarGoogle / calendarMicrosoft / calendarICloud .enabled; flags.publicBaseUrl.
const dns = require('node:dns').promises;
const net = require('node:net');
const { fail, isApp } = require('../lib/errors');
const gate = require('../account/gate');
const { requireSignedIn } = require('../lib/entitled');
const limit = require('../lib/limit');
const http = require('../lib/http');
const base = require('../adapters/base');
const crypto = require('../lib/crypto');
const { get } = require('../lib/store');
const P = require('./providers');

const PROVIDERS = { google: P.google, microsoft: P.microsoft, icloud: P.icloud };
const STATE_MS = 10 * 60 * 1000, RATE = { limit: 60, windowSec: 60 }, MAX_ACCOUNTS = 8;
const set = async (ctx, name, secrets) => { try { await base.requireOn(ctx, name, 'calendar', secrets); return true; } catch { return false; } };
const onFor = (ctx, p) => set(ctx, PROVIDERS[p].flag, [...PROVIDERS[p].secrets, 'ENC_KEY_1']);
const seal = (ctx, uid, v) => crypto.encrypt(ctx.secret, ctx.secret('ENC_CURRENT_KID') || '1', JSON.stringify(v), `calendar:${uid}`);
const { userSecretsDoc: userDoc } = require('../lib/store');
async function accountsOf(ctx, uid) { const rec = await get(ctx.db, `userSecrets/${uid}`); return rec && rec.calendar ? JSON.parse(crypto.decrypt(ctx.secret, rec.calendar, `calendar:${uid}`)) : {}; }
const saveAccounts = (ctx, uid, a) => userDoc(ctx, uid).set({ calendar: Object.keys(a).length ? seal(ctx, uid, a) : ctx.fieldDelete }, { merge: true });

async function token(ctx, p, form) {
  const prov = PROVIDERS[p];
  const r = await http.call(ctx, { url: prov.tokenUrl, method: 'POST', headers: { accept: 'application/json' }, form: { ...form, client_id: ctx.secret(prov.id[0]), client_secret: ctx.secret(prov.id[1]) }, timeoutMs: 10000 });
  base.check(ctx, 'calendar', 'calendarSync', r, (x) => (x.json && x.json.error === 'invalid_grant' ? 'calendar.reauth' : null));
  if (!r.json || !r.json.access_token) fail('calendar.malformed');
  return r.json;
}
// the Authorization header for one account, refreshing the token when it is about to run out
async function authFor(ctx, uid, accounts, id) {
  const a = accounts[id]; if (!a) fail('calendar.notFound');
  if (!(await onFor(ctx, a.provider))) fail('calendar.off');
  if (a.provider === 'icloud') return 'Basic ' + Buffer.from(`${a.username}:${a.password}`).toString('base64');
  if (a.until - 60000 <= ctx.now()) {
    if (!a.refresh) fail('calendar.reauth');
    const t = await token(ctx, a.provider, { grant_type: 'refresh_token', refresh_token: a.refresh });
    Object.assign(a, { access: t.access_token, refresh: t.refresh_token || a.refresh, until: ctx.now() + (Number(t.expires_in) || 3600) * 1000 }); await saveAccounts(ctx, uid, accounts);
  }
  return `Bearer ${a.access}`;
}
async function addAccount(ctx, uid, rec) {
  const all = await accountsOf(ctx, uid);
  const same = Object.keys(all).find((k) => all[k].provider === rec.provider && all[k].label === rec.label);   // signing in again (for changes) keeps the same account
  const id = same || 'c' + crypto.randomToken(9).replace(/[^\w]/g, '');
  if (!same && Object.keys(all).length >= MAX_ACCOUNTS) fail('calendar.badRequest');
  all[id] = { ...rec, refresh: rec.refresh || (same && all[same].refresh) || null }; await saveAccounts(ctx, uid, all); return id;
}
const day = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const range = (d) => { if (!day(d.from) || !day(d.to) || d.from > d.to || Date.parse(d.to) - Date.parse(d.from) > 800 * 864e5) fail('input.invalid'); return d; };
const tokenOf = (s) => { try { return s ? JSON.parse(Buffer.from(String(s), 'base64url').toString()) : null; } catch { return null; } };
const chosen = (a, ids) => { const all = a.calendars || []; const want = Array.isArray(ids) && ids.length ? all.filter((c) => ids.includes(c.id)) : all.filter((c) => c.primary); return (want.length ? want : all.slice(0, 1)).slice(0, 30); };

const OPS = {
  async status(ctx, uid) {
    const [google, microsoft, icloud] = await Promise.all(['google', 'microsoft', 'icloud'].map((p) => onFor(ctx, p)));
    const [ai, maps, weather, push, email] = await Promise.all([Promise.resolve(!!ctx.secret('ANTHROPIC_API_KEY')), set(ctx, 'mapbox', ['MAPBOX_TOKEN']), set(ctx, 'openmeteo', []), set(ctx, 'webpush', ['VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY']), set(ctx, 'resend', ['RESEND_API_KEY', 'MAIL_FROM'])]);
    const share = await set(ctx, 'calendarShare', []);
    return { google, microsoft, icloud, ai, maps, weather, push, email: false, holidays: true, feeds: true, booking: share, feedlink: share, poll: share, vapidPublicKey: push ? ctx.secret('VAPID_PUBLIC_KEY') : null };
  },
  async accounts(ctx, uid) { const all = await accountsOf(ctx, uid); return { accounts: Object.entries(all).map(([id, a]) => ({ id, provider: a.provider, label: a.label, status: a.status || 'ok', calendars: (a.calendars || []).map((c) => ({ id: c.id, name: c.name, color: c.color || null })) })) }; },
  async connect(ctx, uid, d) {
    const p = String(d.provider || ''); if (!PROVIDERS[p]) fail('input.invalid'); if (!(await onFor(ctx, p))) fail('calendar.off');
    if (p === 'icloud') {
      const username = String(d.username || '').trim(), password = String(d.appPassword || '').replace(/\s/g, '');
      if (!/^[^\s:@]+@[^\s:@]+\.[^\s:@]+$/.test(username) || password.length < 8 || password.length > 64) fail('input.invalid');
      await limit.hit(ctx, uid, 'calendarSignIn', { limit: 5, windowSec: 600 });
      const l = await P.icloud.list(ctx, 'Basic ' + Buffer.from(`${username}:${password}`).toString('base64'));
      const accountId = await addAccount(ctx, uid, { provider: p, username, password, label: username, calendars: l.calendars });
      return { accountId, label: username };
    }
    const prov = PROVIDERS[p], state = crypto.randomToken(24), verifier = crypto.randomToken(48), write = d.write === true;
    let back = ''; try { const u = new URL(String(d.redirect || '')); const home = new URL((((await ctx.flags()) || {}).publicBaseUrl) || ''); if (u.origin === home.origin) back = u.href.slice(0, 300); } catch { back = ''; }   // only ever back to our own site
    await ctx.db.doc(`calendarStates/${crypto.sha256(state)}`).set({ uid, verifier, provider: p, write, back, expires: ctx.now() + STATE_MS, expireAt: new Date(ctx.now() + STATE_MS) });
    const q = new URLSearchParams({ response_type: 'code', client_id: ctx.secret(prov.id[0]), redirect_uri: ctx.secret('CALENDAR_REDIRECT_URI'), scope: prov.scope(write), state, code_challenge: require('node:crypto').createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256', ...prov.extra });
    return { authUrl: `${prov.authUrl}?${q}` };
  },
  async pull(ctx, uid, d) {
    range(d); const all = await accountsOf(ctx, uid), auth = await authFor(ctx, uid, all, d.accountId), a = all[d.accountId];
    const r = await PROVIDERS[a.provider].pull(ctx, auth, { calendars: chosen(a, d.calendarIds), from: d.from, to: d.to, token: tokenOf(d.syncToken) });
    return { events: r.events || [], ics: r.ics || [], deleted: r.deleted, full: r.full, nextSyncToken: r.token ? Buffer.from(JSON.stringify(r.token)).toString('base64url') : null };
  },
  async busy(ctx, uid, d) {
    range(d); const all = await accountsOf(ctx, uid), auth = await authFor(ctx, uid, all, d.accountId), a = all[d.accountId];
    const r = await PROVIDERS[a.provider].pull(ctx, auth, { calendars: chosen(a, d.calendarIds), from: d.from, to: d.to, token: null });
    if (r.ics) return { busy: [], ics: r.ics };
    return { busy: (r.events || []).filter((e) => e.busy && !e.cancelled && !e.allDay).map((e) => ({ start: { date: e.start.date, time: e.start.time, tz: e.start.tz }, end: { date: e.end.date, time: e.end.time } })) };
  },
  async push(ctx, uid, d) {
    const changes = Array.isArray(d.changes) ? d.changes : []; if (!changes.length || changes.length > 100) fail('input.invalid');
    const all = await accountsOf(ctx, uid), auth = await authFor(ctx, uid, all, d.accountId), a = all[d.accountId];
    const calendarId = d.calendarId && (a.calendars || []).some((c) => c.id === d.calendarId) ? d.calendarId : chosen(a)[0] && chosen(a)[0].id; if (!calendarId) fail('calendar.notFound');
    const results = [];
    for (const c of changes) {
      if (!c || !['create', 'update', 'delete'].includes(c.op) || (c.op !== 'delete' && !c.event && !c.ics) || (c.op !== 'create' && !c.externalId)) { results.push({ id: c && c.id, ok: false, error: 'invalid' }); continue; }
      try { results.push({ id: c.id, ok: true, ...(await PROVIDERS[a.provider].push(ctx, auth, calendarId, c)) }); } catch (e) { if (!isApp(e)) throw e; if (e.code === 'calendar.reauth') throw e; results.push({ id: c.id, ok: false, error: e.code }); }
    }
    return { results };
  },
  async disconnect(ctx, uid, d) {
    const all = await accountsOf(ctx, uid), a = all[d.accountId];
    if (a) { if (a.provider !== 'icloud') await PROVIDERS[a.provider].revoke(ctx, a.refresh || a.access).catch(() => {}); delete all[d.accountId]; await saveAccounts(ctx, uid, all); }
    return { ok: true };
  },
  // public holidays (Nager.Date, open data) and subscribed calendar links (the browser cannot fetch another site)
  async holidays(ctx, uid, d) {
    const cc = String(d.country || '').toUpperCase(), y = Number(d.year); if (!/^[A-Z]{2}$/.test(cc) || !(y >= 1970 && y <= 2100)) fail('input.invalid');
    const r = await http.call(ctx, { url: `https://date.nager.at/api/v3/PublicHolidays/${y}/${cc}`, headers: { accept: 'application/json' }, retries: 1, timeoutMs: 8000 });
    base.check(ctx, 'calendar', 'holidays', r); if (!Array.isArray(r.json)) fail('calendar.malformed');
    return { source: 'Nager.Date', holidays: r.json.slice(0, 80).map((h) => ({ date: h.date, name: h.name, local: h.localName, types: h.types })) };
  },
  async feed(ctx, uid, d) {
    let url = String(d.url || '').replace(/^webcal:/i, 'https:');
    for (let hop = 0; hop < 4; hop++) {
      await publicHttps(ctx, url);
      const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 10000);
      try {
        const res = await ctx.http(url, { redirect: 'manual', signal: ctl.signal, headers: { accept: 'text/calendar', ...(d.etag && hop === 0 ? { 'if-none-match': String(d.etag).slice(0, 200) } : {}) } });
        if (res.status === 304) return { notModified: true, etag: d.etag };
        if (res.status >= 300 && res.status < 400) { const to = res.headers.get('location'); if (!to) fail('calendar.down'); url = new URL(to, url).href; continue; }
        if (res.status !== 200) fail(res.status === 404 ? 'calendar.notFound' : 'calendar.down');
        if (Number(res.headers.get('content-length')) > 5 * 1024 * 1024) fail('input.tooLarge');
        const text = await res.text(); if (text.length > 5 * 1024 * 1024) fail('input.tooLarge'); if (!/BEGIN:VCALENDAR/i.test(text.slice(0, 2000))) fail('calendar.malformed');
        return { text, etag: res.headers.get('etag') };
      } catch (e) { if (isApp(e)) throw e; fail('calendar.down'); } finally { clearTimeout(timer); }
    }
    fail('calendar.down');
  },
};
// a link a person typed must point at the public internet, never at our own network or the cloud's metadata address
const privateIp = (ip) => (net.isIPv4(ip) ? /^(0|10|127)\.|^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|^169\.254\.|^172\.(1[6-9]|2\d|3[01])\.|^192\.168\.|^(22[4-9]|2[3-5]\d)\./.test(ip) : /^(::1?|f[cd]|fe[89ab]|ff|::ffff:)/i.test(ip));
async function publicHttps(ctx, url) {
  let u; try { u = new URL(url); } catch { fail('input.invalid'); }
  if (u.protocol !== 'https:' || u.port || u.username || u.password || url.length > 600 || net.isIP(u.hostname.replace(/^\[|\]$/g, '')) || !u.hostname.includes('.') || /\.(internal|local|localhost)$/i.test(u.hostname)) fail('input.invalid');
  let ips; try { ips = await (ctx.lookup || ((h) => dns.lookup(h, { all: true })))(u.hostname); } catch { fail('calendar.notFound'); }
  if (!ips.length || ips.some((x) => privateIp(x.address))) fail('input.invalid');
}
async function run(ctx, req) {
  const uid = await requireSignedIn(ctx, req, { verified: true });
  const d = req.data || {}, fn = Object.prototype.hasOwnProperty.call(OPS, d.op) ? OPS[d.op] : null; if (!fn) fail('input.invalid');
  await limit.hit(ctx, uid, 'calendar', RATE);
  if (d.op === 'connect') await gate.requireMemberOrOpen(ctx, uid);                   // sign-up gate (account/gate.js): no new calendar link while closed
  return fn(ctx, uid, d);
}
// the browser comes back here from Google or Microsoft. Answers {status, redirect?, text}
async function callback(ctx, query) {
  const state = typeof query.state === 'string' ? query.state.slice(0, 200) : '', code = typeof query.code === 'string' ? query.code.slice(0, 4000) : '';
  const ref = state ? ctx.db.doc(`calendarStates/${crypto.sha256(state)}`) : null;
  const rec = ref && (await ctx.db.runTransaction(async (tx) => { const s = await tx.get(ref); if (!s.exists) return null; const x = s.data(); tx.delete(ref); return x; }));
  const end = (ok, status = ok ? 200 : 400) => ({ status, redirect: rec && rec.back ? rec.back : null, text: ok ? 'Your calendar is connected. Go back to the app.' : 'Not connected. Go back to the app and try again.' });
  if (!rec || rec.expires < ctx.now() || !code) return end(false);
  try {
    const t = await token(ctx, rec.provider, { grant_type: 'authorization_code', code, redirect_uri: ctx.secret('CALENDAR_REDIRECT_URI'), code_verifier: rec.verifier });
    const l = await PROVIDERS[rec.provider].list(ctx, `Bearer ${t.access_token}`);
    await addAccount(ctx, rec.uid, { provider: rec.provider, label: l.label, calendars: l.calendars, access: t.access_token, refresh: t.refresh_token || null, until: ctx.now() + (Number(t.expires_in) || 3600) * 1000, write: rec.write });
    return end(true);
  } catch (e) { ctx.log.info('refused', { fn: 'calendarOauthCallback', uid: rec.uid, code: (e && e.code) || 'unknown', outcome: 'refused' }); return end(false, 502); }
}
module.exports = { run, callback, privateIp, OPS };
