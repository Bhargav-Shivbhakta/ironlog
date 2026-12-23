'use strict';
// Structured logs, the ONE helper every function uses (ctx.log; runtime/ctx.js binds it): one JSON line per event, read by Cloud Logging.
//   levels    debug < info < warn < error; LOG_LEVEL (env, default info) sets the lowest one written. Cloud Logging reads `severity`.
//   request   every line written while a call runs carries its request id `rid` (lib/callable.js opens the scope with withRequest), and,
//             when Cloud Run sends a trace header and the project is known, `logging.googleapis.com/trace`, so one request's lines group.
//   no personal data (docs/architecture/08-server.md F6; SECURITY-PLAN 4.9): ids, counts, timings, outcomes, reason codes only. Never tokens,
//             keys, prompts, answers, names, emails, push addresses, health or money values. Only allow-listed field names are written;
//             a string value must look like a code (letters, digits, . _ : - /, 80 at most), so free text, emails, links and tokens are dropped.
//   uid       NEVER written as such (launch ops 2026-12-23). `uid` becomes `user`: a keyed hash (HMAC-SHA256 with the secret LOG_SALT, 12 hex),
//             the same for one person across lines and days so support can follow a problem, useless without the salt. No LOG_SALT: no `user`.
//             A value shaped like a Firebase uid (28 letters and digits) is dropped from every other field too.
//   message   a fixed text from the code; anything in it that looks like an email, a link or a long number is replaced.
// Tests: test/log.test.js (no email or uid reaches a line, through the real handlers), test/core.test.js.
const crypto = require('node:crypto');
const { AsyncLocalStorage } = require('node:async_hooks');

const ALLOW = new Set(['fn', 'uid', 'task', 'model', 'tokensIn', 'tokensCached', 'tokensCacheWrite', 'tokensEst', 'trimmed', 'tokensOut', 'costMicro', 'latencyMs', 'outcome', 'cacheHit',
  'code', 'status', 'provider', 'eventType', 'eventId', 'count', 'bundle', 'adapter', 'attempt', 'reason', 'door', 'shard', 'step', 'kind', 'source',
  'size', 'retry', 'flag', 'ok', 'repaired', 'ms', 'n']);
const SAFE = /^[A-Za-z0-9_.:\-/]{0,80}$/;
const UID_SHAPE = /^[A-Za-z0-9]{28}$/;                     // Firebase Auth uids
const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 };
const SEVERITY = { debug: 'DEBUG', info: 'INFO', warn: 'WARNING', error: 'ERROR' };
const scope = new AsyncLocalStorage();

const salt = () => (process.env.LOG_SALT && process.env.LOG_SALT !== 'off' ? process.env.LOG_SALT : '');      // a runtime env value (functions/.env.<project>), 32+ random characters
const userOf = (uid) => (salt() && typeof uid === 'string' && uid ? crypto.createHmac('sha256', salt()).update('log:' + uid).digest('hex').slice(0, 12) : null);
function scrub(fields) {
  const out = {};
  for (const [k, v] of Object.entries(fields || {})) {
    if (!ALLOW.has(k)) continue;
    if (k === 'uid') { const u = userOf(v); if (u) out.user = u; continue; }       // never the uid itself
    if (typeof v === 'number' || typeof v === 'boolean') out[k] = v;
    else if (typeof v === 'string' && SAFE.test(v) && !UID_SHAPE.test(v)) out[k] = v;   // free text, emails, urls, tokens and uids do not pass
    else out[k] = '[dropped]';
  }
  return out;
}
const cleanMessage = (m) => String(m).slice(0, 80).replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[x]').replace(/\bhttps?:\/\/\S+/gi, '[x]').replace(/\d{4,}/g, '[x]').replace(/\b[A-Za-z0-9]{28}\b/g, '[x]');

// run fn with a request id in scope; every log line inside (awaits included) carries it
function withRequest(rid, fn, trace = null) { return scope.run({ rid: SAFE.test(String(rid || '')) ? String(rid).slice(0, 64) : 'bad-id', trace }, fn); }
const current = () => scope.getStore() || null;
// the request id of an incoming call: Cloud Run's trace id when there is one, else a fresh random id
function ridOf(rawRequest, make = () => crypto.randomUUID()) {
  const h = rawRequest && rawRequest.headers ? rawRequest.headers['x-cloud-trace-context'] : null;
  const t = typeof h === 'string' ? /^([0-9a-f]{32})\b/.exec(h) : null;
  return t ? { rid: t[1].slice(0, 16), trace: t[1] } : { rid: make().replace(/-/g, '').slice(0, 16), trace: null };
}

function makeLogger(sink = (line) => process.stdout.write(`${line}\n`), { level = process.env.LOG_LEVEL || 'info', project = process.env.GCLOUD_PROJECT || '' } = {}) {
  const min = LEVELS[level] || LEVELS.info;
  const w = (lvl) => (msg, fields) => {
    if (LEVELS[lvl] < min) return;
    const s = current(), extra = {};
    if (s) { extra.rid = s.rid; if (s.trace && project) extra['logging.googleapis.com/trace'] = `projects/${project}/traces/${s.trace}`; }
    sink(JSON.stringify({ severity: SEVERITY[lvl], message: cleanMessage(msg), ...scrub(fields), ...extra }));
  };
  return { debug: w('debug'), info: w('info'), warn: w('warn'), error: w('error') };
}
module.exports = { makeLogger, scrub, withRequest, ridOf, current, LEVELS };
