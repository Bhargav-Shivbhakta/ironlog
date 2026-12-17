// Client side of the outside services Pledge may use, complete: request, check of the answer, timeout, one retry, every error with a plain message and a fallback.
// `call(name, payload) -> Promise<response>` is the only thing that touches the network (a Firebase callable); it is injected. Each service has a switch that is off
// until the key exists. AI never decides whether a pledge was kept (pledge-next §5): it only suggests words and sources, and the person taps to accept.
// Server contract: features/pledge/README.md "Server contract" (the AI door gets the three tasks listed there; the photo store is the Firebase Storage rules there).
import { suggestSource, rewriteVague } from './templates.js';
import { TYPES } from './sources.js';

export const MESSAGES = {
  off: 'Turned off in Pledge settings.', 'no-key': 'Not switched on yet. It needs a key on the server.', offline: 'You are offline. Your pledge stays as it is.', timeout: 'It took too long. Try again later.',
  'rate-limit': 'Too many requests. Try again in a few minutes.', upstream: 'The service is not answering. Try again later.', 'bad-response': 'The answer did not make sense, so it was ignored.',
  unauthenticated: 'Sign in again to use this.', unavailable: 'Not available on this device.', 'too-big': 'That photo is too big. Add a link to it instead.', unknown: 'Something went wrong. Try again later.',
};
export const fail = (code) => ({ ok: false, code: MESSAGES[code] ? code : 'unknown', message: MESSAGES[MESSAGES[code] ? code : 'unknown'] });
export function codeOf(e) {
  const c = String((e && (e.code || (e.error && e.error.code))) || e || '').replace(/^functions\//, '').toLowerCase();
  if (/unauth/.test(c)) return 'unauthenticated'; if (/offline|network|failed-fetch/.test(c)) return 'offline'; if (/timeout|deadline/.test(c)) return 'timeout'; if (/rate|resource-exhausted|quota/.test(c)) return 'rate-limit';
  if (/no-key|failed-precondition|not-configured/.test(c)) return 'no-key'; if (/upstream|internal|unavailable|5\d\d/.test(c)) return 'upstream'; return 'unknown';
}
const withTimeout = (p, ms) => new Promise((res, rej) => { const t = setTimeout(() => rej({ code: 'timeout' }), ms); p.then((v) => { clearTimeout(t); res(v); }, (e) => { clearTimeout(t); rej(e); }); });
export async function ask(call, name, payload, { timeoutMs = 8000, retries = 1 } = {}) {
  if (typeof call !== 'function') return fail('unavailable');
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return fail('offline');
  let last = 'unknown';
  for (let i = 0; i <= retries; i++) {
    try { const r = await withTimeout(Promise.resolve(call(name, payload)), timeoutMs); if (r && r.ok === false) { last = codeOf(r); if (!['upstream', 'timeout'].includes(last)) return fail(last); continue; } return { ok: true, data: r }; }
    catch (e) { last = codeOf(e); if (!['upstream', 'timeout'].includes(last)) return fail(last); }
  }
  return fail(last);
}
const clean = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);

// AI help (the aiRun door; tasks pledge.suggestSource, pledge.rewrite, pledge.recap). Every call has a rules answer, so the app works the same without it.
export function createAiClient({ call, enabled = () => true, timeoutMs, retries } = {}) {
  const run = async (task, input) => { if (!enabled()) return fail('off'); const r = await ask(call, 'aiRun', { task, input }, { timeoutMs, retries }); if (!r.ok) return r; const d = r.data || {}; if (d.source === 'rules' || d.fallback === 'rules') return { ok: true, source: 'rules', result: null }; return { ok: true, source: 'ai', result: d.result || null }; };
  return {
    // a source for a title: the keyword table first; the AI only when the table finds nothing
    async suggestSource(title) {
      const t = clean(title, 80), local = suggestSource(t); if (local) return { ok: true, source: 'rules', src: local };
      const r = await run('pledge.suggestSource', { title: t }); if (!r.ok) return { ...r, src: null };
      const s = r.result && r.result.src; if (s && TYPES.includes(s.type)) return { ok: true, source: 'ai', src: s }; return { ok: true, source: r.source, src: null, ...(r.result ? { message: MESSAGES['bad-response'] } : {}) };
    },
    // a vague promise made measurable: the plain rules first; the AI for the rest. Always a proposal.
    async rewrite(text) {
      const t = clean(text, 120), local = rewriteVague(t); if (local) return { ok: true, source: 'rules', proposal: local };
      const r = await run('pledge.rewrite', { text: t }); if (!r.ok) return { ...r, proposal: null };
      const x = r.result && r.result.proposal; if (x && typeof x.title === 'string' && x.title.length <= 80 && /\d/.test(x.title)) return { ok: true, source: 'ai', proposal: { title: clean(x.title, 80), ...(x.src && TYPES.includes(x.src.type) ? { src: x.src } : {}), ...(x.mode === 'perweek' ? { mode: 'perweek', perWeek: Math.min(7, Math.max(1, +x.perWeek || 3)) } : {}) } };
      return { ok: true, source: r.source, proposal: null };
    },
    // the weekly line: facts in (counts only, no titles when hidden), one friendly sentence out; a bad answer is ignored
    async recap(facts) {
      const r = await run('pledge.recap', facts); if (!r.ok) return r; const t = r.result && r.result.text; if (typeof t === 'string' && t.length > 0 && t.length <= 160 && !/\d{2,}\s?%/.test(t)) return { ok: true, source: 'ai', text: t };
      return { ok: true, source: r.source, text: null };
    },
  };
}
// Prize photos: the person's picture goes to Storage, the pledge keeps only its address (pledge-ten M5). `storage` = {put(path, dataUrl) -> url, remove(path)} from the door.
// Without a storage port a small picture stays inside the record (up to 60 KB, already shrunk on the device); a bigger one is refused with a plain message.
export const INLINE_MAX = 60000;
export function createPhotoStore({ storage = null, enabled = () => true } = {}) {
  const path = (uid, id) => `users/${uid}/pledges/${id}.jpg`;
  return {
    async save({ uid, id, dataUrl }) {
      if (!/^data:image\/(jpeg|png|webp);base64,/i.test(dataUrl || '')) return fail('bad-response');
      if (storage && enabled()) { try { const url = await storage.put(path(uid, id), dataUrl); if (!/^https:\/\//.test(url || '')) return fail('bad-response'); return { ok: true, image: url, imageRef: path(uid, id) }; } catch (e) { const c = codeOf(e); if (dataUrl.length > INLINE_MAX) return fail(c); } }
      if (dataUrl.length > INLINE_MAX) return fail('too-big'); return { ok: true, image: dataUrl, imageRef: null };
    },
    async remove(ref) { if (!ref || !storage) return { ok: true }; try { await storage.remove(ref); return { ok: true }; } catch (e) { return fail(codeOf(e)); } },
  };
}
