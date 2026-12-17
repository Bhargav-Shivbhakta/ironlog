'use strict';
// Shared adapter plumbing. Every outside service is behind a toggle that is OFF until a key exists:
//   flags doc  config/flags  ->  { adapters: { plaid: { enabled: true, env: 'sandbox' }, ... } }   (read by ctx.flags())
//   secrets    Secret Manager, read with ctx.secret(NAME); a missing required secret means the adapter is off whatever the flag says.
// Errors: each adapter maps provider responses to <prefix>.<badKey|outOfCredit|rateLimited|down|malformed|reauth|notFound|badRequest|notReady|off>,
// the client shows its own text for the code and uses the fallback listed in README. Faults on OUR side (bad key, out of credit) also log one ERROR line for ops.
const { fail } = require('../lib/errors');
const http = require('../lib/http');

async function requireOn(ctx, name, prefix, secrets) {
  const f = (((await ctx.flags()) || {}).adapters || {})[name];
  if (!f || f.enabled !== true) fail(`${prefix}.off`);
  for (const s of secrets) if (!ctx.secret(s)) fail(`${prefix}.off`);
  return f;
}
// Turn a finished http result into either null (fine) or throws the mapped code. `special(r)` may return a code first.
function check(ctx, prefix, name, r, special) {
  const code = (special && special(r)) || http.genericCode(prefix, r); if (!code) return;
  const ours = /\.(badKey|outOfCredit)$/.test(code) && !/\.reauth$/.test(code);
  if (ours) ctx.log.error('adapter fault', { fn: name, adapter: name, code, status: r.status || 0 }); else ctx.log.info('adapter refused', { fn: name, adapter: name, code, status: r.status || 0 });
  const ra = Number(r.headers && r.headers.get && r.headers.get('retry-after')); const pc = r.json && (r.json.error_code || (r.json.error && (r.json.error.type || r.json.error.code)) || (typeof r.json.error === 'string' ? r.json.error : null));
  fail(code, { retryAfterSec: Number.isFinite(ra) && ra > 0 ? ra : undefined, providerCode: typeof pc === 'string' || typeof pc === 'number' ? String(pc) : undefined });
}
const minor = (amount, decimals = 2) => Math.round(Number(amount) * 10 ** decimals); // never keep floats for money
module.exports = { requireOn, check, minor };
