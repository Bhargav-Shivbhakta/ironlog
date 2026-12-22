'use strict';
// Our own error reports (LAUNCH-READINESS OP-3; docs/architecture/12-release.md 12.8). The app (doors/error-report.js) posts uncaught errors,
// unhandled promise rejections and the crash screen's "Send report" to /api/client-error (a Firebase Hosting rewrite to the function clientError,
// so it is same-origin and needs no CORS). No sign-in, no App Check: a crash can happen before either exists.
// Kept: app version, door, route name, error kind, the scrubbed message (200 characters), up to 10 stack frames as file:line:col, the browser
// family. Never kept: who sent it (no uid, no address, no IP: the rate limit uses a salted hash that changes every day), the page address's
// query or hash, any number of 4+ digits, quoted text, emails, links, tokens.
// Stored as one document per kind of error (its fingerprint) in opsErrors/{fp}: a count, first and last time, and one scrubbed sample;
// expireAt lets a Firestore TTL policy remove it after OPS.clientError.keepDays (docs/RELEASE.md I).
// Limits: 8 KB a report, 20 an hour per sender (Firestore opsRate/{hash}), 120 a minute per instance (memory; at most 3 instances).
const crypto = require('node:crypto');
const { dayKey } = require('../lib/limit');

const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const KINDS = new Set(['error', 'rejection', 'crash', 'report']);
const DOOR = /^[a-z]{2,12}$/; const VER = /^[A-Za-z0-9._-]{1,40}$/;

// Text -> text with nothing personal left in it (as far as a pattern can tell). Applied to the message and to each frame's function name.
function scrubText(s, max = 200) {
  let t = String(s == null ? '' : s).slice(0, 2000);
  t = t.replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[email]')
    .replace(/\b[a-z][a-z0-9+.-]*:\/\/[^\s'"<>)]+/gi, (u) => { const m = /\/([\w.-]+\.(?:m?js|css|html))(?::\d+(?::\d+)?)?$/.exec(u.split(/[?#]/)[0]); return m ? m[1] : '[link]'; })
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, '[id]')
    .replace(/\b[A-Za-z0-9_-]{20,}\b/g, '[id]')
    .replace(/\b\d{1,3}(\.\d{1,3}){3}\b/g, '[ip]')
    .replace(/\+?\d[\d ()-]{6,}\d/g, '#')
    .replace(/\d{4,}/g, '#')
    .replace(/(["'`\u201c\u2018])((?:(?!\1).){0,400})\1/g, (all, q, inner) => (/^[A-Za-z_$][\w$]{0,30}$/.test(inner) ? all : `${q}…${q}`))   // a quoted code name stays; quoted text goes
    .replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();
  return t.slice(0, max);
}
// "at fn (https://site/assets/chunk-AB12CD34.js:1:2345)" or "fn@https://…/boot-X.js:1:99" -> { fn, file, line, col }; only our own script files
function frames(stack) {
  const out = [];
  for (const line of String(stack || '').slice(0, 6000).split('\n')) {
    const m = /(?:at\s+([\w$.<> [\]]{1,80}?)\s+\()?(?:([\w$.<>]{1,80})@)?(?:[a-z-]+:\/\/[^\s)]*?\/)?([\w.-]{1,80}\.m?js)(?:\?[^:\s)]*)?:(\d{1,7}):(\d{1,7})\)?\s*$/i.exec(line.trim());
    if (!m) continue;
    const fn = scrubText(m[1] || m[2] || '', 60).replace(/[^\w$.<>]/g, '') || '?';
    out.push({ fn, file: m[3], line: Number(m[4]), col: Number(m[5]) }); if (out.length >= 10) break;
  }
  return out;
}
function browserOf(ua) {
  const u = String(ua || ''); const mobile = /Mobile|iPhone|Android/.test(u);
  const fam = /Edg\//.test(u) ? 'edge' : /Firefox\//.test(u) ? 'firefox' : /Chrome\//.test(u) ? 'chrome' : /Safari\//.test(u) ? 'safari' : 'other';
  return `${fam}${mobile ? '-mobile' : ''}`;
}
const routeOf = (r) => { const parts = String(r || '').replace(/^#?\/?/, '').split(/[/?&#]/).slice(0, 2); const out = []; for (const p of parts) { if (!/^[a-z][a-z-]{0,20}$/.test(p)) break; out.push(p); } return out.join('/'); };

function clean(raw, ua) {
  const b = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : null; if (!b) return null;
  const kind = KINDS.has(b.kind) ? b.kind : 'error';
  const message = scrubText(b.message || b.name || 'Unknown error');
  const fr = frames(b.stack);
  return { kind, message, frames: fr, door: DOOR.test(b.door) ? b.door : 'unknown', v: VER.test(b.v) ? b.v : 'unknown', route: routeOf(b.route), browser: browserOf(ua) };
}
const fingerprint = (r) => sha(`${r.kind}|${r.message.replace(/\d+/g, '#')}|${r.frames[0] ? `${r.frames[0].file}:${r.frames[0].fn}` : ''}`).slice(0, 20);

const burst = { minute: 0, n: 0 };
function instanceOk(ctx, perMinute) { const m = Math.floor(ctx.now() / 60000); if (burst.minute !== m) { burst.minute = m; burst.n = 0; } burst.n++; return burst.n <= perMinute; }
async function senderOk(ctx, key, perHour) {
  const ref = ctx.db.doc(`opsRate/${key}`); const now = ctx.now();
  return ctx.db.runTransaction(async (tx) => {
    const s = await tx.get(ref); const d = s.exists ? s.data() : {}; const fresh = !d.start || now - d.start >= 3600000;
    const next = fresh ? { start: now, n: 1 } : { start: d.start, n: (d.n || 0) + 1 };
    if (next.n > perHour) return false;
    tx.set(ref, { ...next, expireAt: ctx.ts(now + 2 * 86400000) }); return true;
  });
}

// handle({method, rawBody, headers, ip}) -> {status, body}
async function handle(ctx, { method, rawBody, headers = {}, ip = '' }) {
  const cfg = ctx.plans.OPS.clientError;
  if (method !== 'POST') return { status: 405, body: { code: 'input.invalid' } };
  const text = String(rawBody || ''); if (Buffer.byteLength(text) > cfg.maxBytes) return { status: 413, body: { code: 'input.tooLarge' } };
  let raw; try { raw = JSON.parse(text); } catch (_) { return { status: 400, body: { code: 'input.invalid' } }; }
  const r = clean(raw, headers['user-agent']); if (!r) return { status: 400, body: { code: 'input.invalid' } };
  if (!instanceOk(ctx, cfg.perInstanceMinute)) return { status: 429, body: { code: 'rate.limited' } };
  const salt = ctx.secret('ERROR_SALT') || 'no-salt-set';
  const key = sha(`${dayKey(ctx.now())}|${salt}|${String(ip).split(',')[0].trim()}`).slice(0, 32);
  if (!(await senderOk(ctx, key, cfg.perClientHour))) return { status: 429, body: { code: 'rate.limited' } };
  const fp = fingerprint(r); const ref = ctx.db.doc(`opsErrors/${fp}`); const now = ctx.now();
  await ctx.db.runTransaction(async (tx) => {
    const s = await tx.get(ref); const d = s.exists ? s.data() : null;
    tx.set(ref, { fp, count: (d ? d.count || 0 : 0) + 1, first: d ? d.first : now, last: now, kind: r.kind, door: r.door, v: r.v, sample: d ? d.sample : r, lastSample: r, expireAt: ctx.ts(now + cfg.keepDays * 86400000) });
  });
  ctx.log.info('client error', { fn: 'clientError', kind: r.kind, door: r.door, code: fp, outcome: 'stored' });
  return { status: 204, body: null };
}
module.exports = { handle, clean, scrubText, frames, fingerprint, browserOf, routeOf, _burst: burst };
