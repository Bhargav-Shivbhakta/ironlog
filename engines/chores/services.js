// The outside services Chores uses, on the client side of the server contract (functions/README.md "Server contract"). Each has a switch that is OFF until the server has its key,
// real request and response handling, a plain message for every error, and a fallback. `call(name, data)` is the door's callable (rejects with {message: code, details}).
//   weather: weatherForecast {lat, lng} -> {current, days[{date, code, maxC, minC, rainPct}]}           (exists: functions/adapters/openmeteo.js)
//   proof:   choreProofPut {choreId, entryId, image (base64), mime} -> {path}; choreProofDrop {path}    (NOT on the server yet: see features/chores/README "Questions")
//   helper:  choreHelperCreate {label, choreIds, days} -> {id, url, expiresAt}; choreHelperRevoke {id}; choreHelperList -> {links[]}   (NOT on the server yet)
export const WORDS = {
  'weather.off': 'Weather is not switched on yet.', 'weather.badKey': 'The weather service key is not accepted.', 'weather.outOfCredit': 'The weather service is out of credit.', 'weather.rateLimited': 'Weather is busy. Try again in a minute.',
  'weather.down': 'The weather service is not answering.', 'weather.malformed': 'The weather answer could not be read.', 'weather.badRequest': 'That place could not be used.', 'input.invalid': 'That place could not be used.',
  'feature.off': 'Not switched on yet.', 'entitlement.required': 'This needs the paid plan.', 'rate.limited': 'Too many tries. Wait a moment.', 'auth.required': 'Sign in again to use this.', 'appcheck.required': 'This device could not be checked. Reload the app.',
  'server.error': 'The server had a problem. Try again.', 'not.found': 'Not switched on yet.', 'unavailable': 'No connection right now.', 'tooLarge': 'That photo is too big.',
};
const DOWN = ['weather.down', 'weather.rateLimited', 'weather.malformed', 'server.error', 'unavailable'];
export const codeOf = (e) => { const d = e && e.details && e.details.code; return d || (e && e.code && String(e.code).replace(/^functions\//, '')) || (e && e.message) || 'server.error'; };
export const plain = (e) => WORDS[codeOf(e)] || 'That did not work. Try again.';
export const SERVICES = ['weather', 'proof', 'helper'];
export const SERVICE_NAMES = { weather: 'Weather', proof: 'Photo proof', helper: 'Helper link' };
export const NEEDS_KEY = { weather: 'The server needs its weather key.', proof: 'The server needs its photo storage.', helper: 'The server needs its link signing key.' };

// flags: which services the server has keys for ({weather: bool, proof: bool, helper: bool}); all false until it does. on: what the household switched on (a getter, from settings).
export function createServices({ call, kv, flags = {}, on = () => ({}), now = Date.now, online = () => true } = {}) {
  const have = (k) => !!flags[k], enabled = (k) => have(k) && !!on()[k];
  const status = (k) => (!have(k) ? { state: 'nokey', text: NEEDS_KEY[k] } : !on()[k] ? { state: 'off', text: 'Switched off' } : { state: 'on', text: 'On' });
  const guard = (k) => (!have(k) ? { error: 'nokey', message: NEEDS_KEY[k] } : !on()[k] ? { error: 'off', message: SERVICE_NAMES[k] + ' is switched off' } : null);
  const fail = (e) => ({ error: codeOf(e), message: plain(e), retry: DOWN.includes(codeOf(e)) });

  const weather = {
    // the forecast for a place; a copy from the last good answer (up to 6 h old) when the server or the connection is down, marked stale
    async forecast({ lat, lng }) {
      const g = guard('weather'); if (g) return g;
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return { error: 'place', message: 'Set your place first (latitude and longitude).' };
      const key = 'chores.wx', cached = (await kv.get(key)) || null, fresh = cached && now() - cached.at < 30 * 60000 && cached.lat === lat && cached.lng === lng;
      if (fresh) return { ...cached.data, cached: true };
      if (!online()) return cached && now() - cached.at < 6 * 3600e3 ? { ...cached.data, cached: true, stale: true } : { error: 'unavailable', message: WORDS.unavailable, retry: true };
      try { const data = await call('weatherForecast', { lat, lng }); if (!data || !Array.isArray(data.days)) return { error: 'weather.malformed', message: WORDS['weather.malformed'], retry: true }; await kv.set(key, { at: now(), lat, lng, data }); return data; }
      catch (e) { const f = fail(e); return cached && f.retry && now() - cached.at < 6 * 3600e3 ? { ...cached.data, cached: true, stale: true } : f; }
    },
  };
  const proof = {
    // image: base64 without the data: prefix. Under 1.5 MB (the screen shrinks the photo first). Fallback: the chore is still done; the photo can be added again.
    async put({ choreId, entryId, image, mime = 'image/jpeg' }) {
      const g = guard('proof'); if (g) return g;
      if (!/^image\/(jpeg|png|webp)$/.test(mime)) return { error: 'type', message: 'Use a JPEG, PNG or WebP photo.' };
      if (!image || image.length * 0.75 > 1.5 * 1024 * 1024) return { error: 'tooLarge', message: WORDS.tooLarge };
      if (!online()) return { error: 'unavailable', message: 'No connection. The chore is done; add the photo when you are back online.', retry: true };
      try { const r = await call('choreProofPut', { choreId, entryId, image, mime }); return r && r.path ? { ok: true, path: r.path } : { error: 'server.error', message: WORDS['server.error'], retry: true }; } catch (e) { return fail(e); }
    },
    async drop(path) { const g = guard('proof'); if (g) return g; try { await call('choreProofDrop', { path }); return { ok: true }; } catch (e) { return fail(e); } },
  };
  const helper = {
    async create({ label, choreIds, days }) {
      const g = guard('helper'); if (g) return g;
      if (!String(label || '').trim()) return { error: 'label', message: 'Give the link a name, like “Cleaner”.' }; if (!choreIds || !choreIds.length) return { error: 'chores', message: 'Pick at least one chore.' };
      if (!(days >= 1 && days <= 90)) return { error: 'days', message: 'Choose 1 to 90 days.' };
      if (!online()) return { error: 'unavailable', message: WORDS.unavailable, retry: true };
      try { const r = await call('choreHelperCreate', { label: String(label).trim().slice(0, 40), choreIds, days }); return r && r.id && r.url ? { ok: true, link: { id: r.id, url: r.url, expiresAt: r.expiresAt } } : { error: 'server.error', message: WORDS['server.error'], retry: true }; } catch (e) { return fail(e); }
    },
    async revoke(id) { const g = guard('helper'); if (g) return g; try { await call('choreHelperRevoke', { id }); return { ok: true }; } catch (e) { return fail(e); } },
  };
  return { have, enabled, status, weather, proof, helper, flags: { ...flags } };
}
