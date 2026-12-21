// The outside services as the widget uses them: the server's key status (`adapters.status`) and the person's switches. A switch is off until the key exists;
// with no `call` (the dev page without a server) every key is missing and the plain message says so.
export function createServices({ engine, call = null }) {
  let keys = null, at = 0;
  async function refreshKeys(force) {
    if (!force && keys && Date.now() - at < 300000) return keys; at = Date.now();
    const r = await engine.status().catch(() => null), { MESSAGES } = await import('../../engines/calendar/call.js');
    keys = r && r.keys ? { ...r.keys, ok: r.ok !== false, ...(r.ok === false ? { message: r.message || MESSAGES.offline } : {}) } : { ok: false, message: call ? MESSAGES.offline : MESSAGES.unavailable };
    if (!call) keys.message = MESSAGES.unavailable; return keys;
  }
  const status = () => { const k = keys || {}, st = engine.settings().toggles || {}; return { keys: k, push: !!(st.push && k.push), ai: !!(st.ai && k.ai), sync: !!(st.sync && k.sync), maps: !!(st.maps && k.maps) }; };
  return { refreshKeys, status, keys: () => keys };
}
