'use strict';
const { isApp } = require('./errors');
const { withRequest, ridOf } = require('./log');
// Wraps a handler for onCall: AppError -> HttpsError (message = the plain code; details = {code, retry, fallback, retryAfterSec}).
// Anything else is logged by name only and becomes 'server.error': no stack, no message text reaches the client or the log.
// Every line the call logs carries one request id (lib/log.js withRequest).
function callable(ctx, name, HttpsError, handler) {
  return (req) => { const r = ridOf(req && req.rawRequest, ctx.id); return withRequest(r.rid, () => run(req), r.trace); };
  async function run(req) {
    const t0 = ctx.now();
    try {
      const out = await handler(req);
      ctx.log.info('ok', { fn: name, uid: req.auth && req.auth.uid, outcome: 'ok', ms: ctx.now() - t0 });
      return out;
    } catch (e) {
      if (isApp(e)) {
        ctx.log.info('refused', { fn: name, uid: req.auth && req.auth.uid, code: e.code, outcome: 'refused', ms: ctx.now() - t0 });
        throw new HttpsError(e.grpc, e.code, e.toJSON());
      }
      ctx.log.error('failed', { fn: name, uid: req.auth && req.auth.uid, code: (e && e.code && String(e.code)) || 'unknown', outcome: 'error', ms: ctx.now() - t0 });
      throw new HttpsError('internal', 'server.error', { code: 'server.error', retry: true });
    }
  }
}
// HTTP endpoints (webhooks): same idea, returns {status, body}.
async function httpResult(ctx, name, fn, rawRequest = null) {
  const r = ridOf(rawRequest, ctx.id); return withRequest(r.rid, () => httpRun(ctx, name, fn), r.trace);
}
async function httpRun(ctx, name, fn) {
  try { const r = await fn(); return { status: (r && r.status) || 200, body: (r && r.body) || { ok: true } }; } catch (e) {
    if (isApp(e)) { ctx.log.info('refused', { fn: name, code: e.code, outcome: 'refused' }); return { status: e.http, body: { code: e.code } }; }
    ctx.log.error('failed', { fn: name, outcome: 'error' }); return { status: 500, body: { code: 'server.error' } };
  }
}
module.exports = { callable, httpResult };
