'use strict';
// Anthropic Messages API client. Docs (read 2026-12-17):
//   request/response  https://platform.claude.com/docs/en/api/messages     (POST /v1/messages; x-api-key; anthropic-version; tools; tool_choice; cache_control)
//   errors            https://platform.claude.com/docs/en/api/errors       (400 invalid_request, 401 authentication, 402 billing, 403 permission, 404 not_found,
//                                                                             413 request_too_large, 429 rate_limit, 500 api_error, 504 timeout, 529 overloaded; body {type:'error', error:{type,message}})
//   models + prices   https://platform.claude.com/docs/en/models/overview  (ids and prices are in config/plans.js)
// Status: built, not tested live. Switch on: secret ANTHROPIC_API_KEY (own workspace with a spend limit), flag adapters.anthropic.enabled (default on once the key exists).
const http = require('../lib/http');
const spend = require('../ops/spend');

// Returns {ok:true, toolUse, text, usage, stopReason, requestId} or {ok:false, code, retryAfterSec, ours, status}.
//   code is one of the plain `ai.*` codes; `ours:true` means the fault is on our side (our key/credit/request): the person only sees
//   'ai.unavailable' and ops gets an ERROR log line to act on. For a person's own key the code names the problem they can fix.
// Global spend cap (ops/spend.js): a call on OUR key is refused while the AI kill switch is on, and its real cost is added to the global counter.
async function messages(ctx, { apiKey, own = false, model, system, messages: msgs, tool, maxTokens, toolChoice, extra = {} }) {
  if (!apiKey) return { ok: false, code: own ? 'ai.noOwnKey' : 'ai.unavailable', ours: !own };
  if (!own && spend.blocked(await ctx.flags().catch(() => ({})))) return { ok: false, code: 'ai.unavailable', ours: false, off: true };
  const body = { model, max_tokens: maxTokens, system, messages: msgs, ...extra };
  if (tool) { body.tools = [tool]; if (toolChoice) body.tool_choice = toolChoice; }
  const cfg = ctx.plans.ANTHROPIC;
  const r = await http.call(ctx, { url: cfg.url, method: 'POST', headers: { 'x-api-key': apiKey, 'anthropic-version': cfg.version }, json: body, timeoutMs: cfg.timeoutMs, retries: 1, retryOn: [500, 502, 503, 504, 529] });
  const out = interpret(r, own);
  if (!own && out.ok) {
    const price = Object.values(ctx.plans.MODELS).find((m) => m.id === model) || ctx.plans.MODELS.sonnet;   // an unknown id is priced as the dearer model
    await spend.record(ctx, costMicro(price, out.usage)).catch(() => ctx.log.error('spend not recorded', { fn: 'spend', outcome: 'error' }));
  }
  return out;
}
function interpret(r, own) {
  const requestId = r.headers && r.headers.get ? r.headers.get('request-id') : null;
  if (r.error) return { ok: false, code: 'ai.unavailable', ours: false, requestId, network: r.error };
  if (r.ok) {
    const j = r.json; if (!j || !Array.isArray(j.content) || !j.usage) return { ok: false, code: 'ai.badOutput', ours: false, requestId, malformed: true };
    const tu = j.content.find((b) => b && b.type === 'tool_use');
    const text = j.content.filter((b) => b && b.type === 'text').map((b) => b.text).join('');
    return { ok: true, toolUse: tu ? { id: tu.id, name: tu.name, input: tu.input } : null, text, content: j.content, usage: j.usage, stopReason: j.stop_reason, requestId };
  }
  const e = (r.json && r.json.error) || {}; const msg = String(e.message || ''); const type = e.type || '';
  const creditWords = /credit balance|billing|spend limit|usage limit|exceeded your/i.test(msg);
  const ra = Number(r.headers.get('retry-after')); const retryAfterSec = Number.isFinite(ra) && ra > 0 ? ra : null;
  const base = { ok: false, requestId, status: r.status, retryAfterSec };
  switch (r.status) {
    case 401: return { ...base, code: own ? 'ai.keyInvalid' : 'ai.unavailable', ours: !own };
    case 402: return { ...base, code: own ? 'ai.outOfCredit' : 'ai.unavailable', ours: !own, credit: true };
    case 403: return { ...base, code: own ? 'ai.keyNoAccess' : 'ai.unavailable', ours: !own };
    case 404: return { ...base, code: 'ai.modelUnavailable', ours: true };
    case 413: return { ...base, code: 'ai.tooLarge', ours: false };
    case 429: return retryAfterSec ? { ...base, code: own ? 'ai.rateLimited' : 'ai.busy', ours: false } : { ...base, code: own ? 'ai.outOfCredit' : 'ai.unavailable', ours: !own, credit: true }; // no retry-after = spend cap, keeps failing
    case 400: return creditWords ? { ...base, code: own ? 'ai.outOfCredit' : 'ai.unavailable', ours: !own, credit: true } : { ...base, code: 'ai.unavailable', ours: true, badRequest: true };
    case 529: return { ...base, code: 'ai.busy', ours: false };
    default: return r.status >= 500 ? { ...base, code: type === 'overloaded_error' ? 'ai.busy' : 'ai.unavailable', ours: false } : { ...base, code: 'ai.unavailable', ours: true };
  }
}
// Cost in micro-dollars: ($ per million tokens) x tokens = micro-dollars. Cache reads/writes use their own price.
function costMicro(model, usage) {
  const u = usage || {}; const inTok = u.input_tokens || 0; const cr = u.cache_read_input_tokens || 0; const cw = u.cache_creation_input_tokens || 0; const out = u.output_tokens || 0;
  return Math.round(inTok * model.in + cr * model.cacheRead + cw * model.cacheWrite + out * model.out);
}
// One-click live test: a tiny Haiku call (about 20 tokens, a fraction of a cent) with the server key.
async function selfTest(ctx) {
  const r = await messages(ctx, { apiKey: ctx.secret('ANTHROPIC_API_KEY'), model: ctx.plans.MODELS.haiku.id, system: 'Reply with the single word ok.', messages: [{ role: 'user', content: 'ping' }], maxTokens: 8 });
  return r.ok ? { ok: true } : { ok: false, code: r.code };
}
module.exports = { messages, interpret, costMicro, selfTest };
