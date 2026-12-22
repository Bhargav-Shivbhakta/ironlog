// The ports every hub needs at once: the person's place, the "AI is on" setting and the file store. The ports of single apps are in app-ports.js,
// loaded with the first of those apps (the shell budget).

// ---- the person's place (weather for Water, Chores, Skin): one `settings` record `place` {lat, lon, tz}; never required, never asked for by the client ----
export function createPlacePort(store) {
  let p = null, loaded = null;
  const ok = (r) => r && Number.isFinite(+r.lat) && Number.isFinite(+r.lon) && Math.abs(r.lat) <= 90 && Math.abs(r.lon) <= 180;
  return {
    load: () => (loaded || (loaded = store.get({ kind: 'settings', id: 'place' }).catch(() => null).then((r) => { p = ok(r) ? { lat: +r.lat, lon: +r.lon, tz: r.tz || null } : null; return p; }))),
    get: () => p,
    async set(x) { if (!ok(x)) return { ok: false, message: 'Latitude is -90 to 90, longitude -180 to 180' }; const q = { lat: Math.round(x.lat * 100) / 100, lon: Math.round(x.lon * 100) / 100, tz: x.tz || null }; await store.create('settings', q, { id: 'place' }); p = q; loaded = Promise.resolve(p); return { ok: true, place: p }; },
  };
}

// ---- the one "AI is on" setting: `settings/ai {on}` (the person's own record). Every app reads it here (h.ai.on() at once with the last answer, h.ai.load() for a fresh one);
// it only says the person wants AI. The server still checks the entitlement, the consent and the caps on every call, so on = true never gives access by itself. ----
export function createAiPort(store, bus = null) {
  let on = false, loaded = null;
  const read = () => store.get({ kind: 'settings', id: 'ai' }).catch(() => null).then((r) => { on = !!(r && r.on === true); return on; });
  return {
    on: () => on,
    load: (fresh = false) => (fresh || !loaded ? (loaded = read()) : loaded),
    async set(v) { on = v === true; await store.create('settings', { on }, { id: 'ai' }); loaded = Promise.resolve(on); if (bus) bus.emit('ai.changed', { on }); return { ok: true, on }; },
  };
}

// ---- the file store for sealed photos (Skin vault, Training progress photos): {put, get, remove, list} over the server's storagePut/storageGet/storageDrop (contract: functions/README.md round 5) ----
const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
const sniffType = (u) => ({ 137: 'image/png', 255: 'image/jpeg', 37: 'application/pdf', 82: 'image/webp' })[u[0]] || 'application/octet-stream';
export function createStoragePort(call, { fetchBytes = async (url) => new Uint8Array(await (await fetch(url)).arrayBuffer()) } = {}) {
  if (!call) return null;
  return {
    // sealed photos (`skinPhotos/<uid>/<file>`) go as opaque bytes; a Budget receipt (`budget/receipts/<file>`) is a real image or PDF whose type is read from its first bytes
    put: async (path, bytes) => { const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes), p = String(path); await call('storagePut', p.startsWith('budget/receipts/') ? { receiptPath: p, type: sniffType(u8), file: b64(u8) } : { skinPath: p, type: 'application/octet-stream', file: b64(u8) }); return true; },
    get: async (path) => { const r = await call('storageGet', { path: String(path) }); if (!r || !r.url) throw Object.assign(new Error('not found'), { code: 'not_found' }); return fetchBytes(r.url); },
    remove: async (path) => { await call('storageDrop', { path: String(path) }); return true; },
    list: async () => [],                                   // no callable for it: Skin only uses the count to say how much room is left
  };
}
