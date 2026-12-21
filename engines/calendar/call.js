import { t } from './strings.js';
// The one place a server call is made and judged: timeout, one retry on a server hiccup, every failure turned into a plain message and a fallback.
// `call(name, payload)` is injected (a Firebase callable). Contract: features/calendar/README.md "Server contract".
export const MESSAGES = {
  off: 'Turned off in Calendar settings.', 'no-key': 'Not switched on yet. It needs a key on the server.', offline: 'You are offline. This works again when you are back online.', timeout: 'It took too long. Try again later.',
  'rate-limit': 'Too many requests. Try again in a few minutes.', upstream: 'The service is not answering. Try again later.', 'bad-response': 'The answer did not make sense, so it was ignored.', unauthenticated: 'Sign in again to use this.',
  permission: 'This needs permission. Allow it, then try again.', unavailable: 'Not available on this device.', 'too-big': 'That file is too large. The limit is 5 MB.', 'not-paid': 'This is part of the paid plan.', 'ai-cap': 'The daily limit for suggestions is used up. It resets tomorrow.',
  invalid: 'That was not accepted. Check it and try again.', 'auth-expired': 'The connection to that calendar ran out. Connect it again.', 'not-found': 'That was not found. It may have been removed.', conflict: 'It changed somewhere else. Reload and try again.', unknown: 'Something went wrong. Try again later.',
};
export const RULES = { timeoutMs: 12000, retries: 1, maxImageBytes: 5 * 1024 * 1024, maxText: 4000, maxFeedBytes: 5 * 1024 * 1024 };
export const fail = (code, fallback) => { const c = MESSAGES[code] ? code : 'unknown'; return { ok: false, code: c, message: t(MESSAGES[c]), ...(fallback ? { fallback: t(fallback) } : {}) }; };
export function codeOf(e) {
  const c = String((e && (e.code || (e.error && e.error.code))) || e || '').replace(/^functions\//, '').toLowerCase();
  if (/auth-expired|invalid_grant|token-expired|reauth/.test(c)) return 'auth-expired'; if (/unauth/.test(c)) return 'unauthenticated'; if (/offline|network|failed-fetch/.test(c)) return 'offline'; if (/timeout|deadline/.test(c)) return 'timeout';
  if (/ai-cap|capped/.test(c)) return 'ai-cap'; if (/rate|resource-exhausted|quota/.test(c)) return 'rate-limit'; if (/no-key|not-configured|failed-precondition/.test(c)) return 'no-key'; if (/not-paid|entitle/.test(c)) return 'not-paid';
  if (/too-big|payload/.test(c)) return 'too-big'; if (/not-found/.test(c)) return 'not-found'; if (/conflict|aborted|etag/.test(c)) return 'conflict'; if (/invalid|bad-request/.test(c)) return 'invalid'; if (/permission|denied/.test(c)) return 'permission'; if (/upstream|internal|unavailable|5\d\d/.test(c)) return 'upstream'; return 'unknown';
}
const withTimeout = (p, ms) => new Promise((res, rej) => { const t = setTimeout(() => rej({ code: 'timeout' }), ms); p.then((v) => { clearTimeout(t); res(v); }, (e) => { clearTimeout(t); rej(e); }); });
// -> {ok: true, data} | {ok: false, code, message}
export async function ask(call, name, payload, { timeoutMs = RULES.timeoutMs, retries = RULES.retries, online } = {}) {
  if (typeof call !== 'function') return fail('unavailable');
  if (!(online ? online() : typeof navigator === 'undefined' || navigator.onLine !== false)) return fail('offline');
  let last = 'unknown';
  for (let i = 0; i <= retries; i++) {
    try { const r = await withTimeout(Promise.resolve(call(name, payload)), timeoutMs); if (r && r.ok === false) { last = codeOf(r); if (!['upstream', 'timeout'].includes(last)) return fail(last); continue; } return { ok: true, data: r }; }
    catch (e) { last = codeOf(e); if (!['upstream', 'timeout'].includes(last)) return fail(last); }
  }
  return fail(last);
}
export const strip = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
export const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
export const isTime = (s) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s || '');
export const gate = (enabled, fallback) => (enabled() ? null : fail('off', fallback));
