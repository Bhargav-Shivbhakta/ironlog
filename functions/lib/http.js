'use strict';
// One outbound HTTP helper. Never throws: returns {status, json, text, headers, error}. error is 'timeout' | 'network' | null.
// Adapters turn the result into plain message codes with their own mapper. `ctx.http` is fetch-compatible (Node 22 global fetch).
async function call(ctx, { url, method = 'GET', headers = {}, json, form, body, timeoutMs = 15000, retries = 0, retryOn = [429, 500, 502, 503, 504, 529] }) {
  const h = { ...headers }; let payload = body;
  if (json !== undefined) { payload = JSON.stringify(json); h['content-type'] = h['content-type'] || 'application/json'; }
  if (form) { payload = new URLSearchParams(form).toString(); h['content-type'] = 'application/x-www-form-urlencoded'; }
  let last;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), timeoutMs);
    try {
      const res = await ctx.http(url, { method, headers: h, body: payload, signal: ctl.signal });
      const text = await res.text(); let parsed;
      try { parsed = text ? JSON.parse(text) : undefined; } catch { parsed = undefined; }
      const hdrs = { get: (n) => (res.headers && res.headers.get ? res.headers.get(n) : null) };
      last = { status: res.status, ok: res.status >= 200 && res.status < 300, json: parsed, text, headers: hdrs, error: null };
      if (!retryOn.includes(res.status) || attempt === retries) return last;
      const ra = Number(hdrs.get('retry-after')); await ctx.sleep(Number.isFinite(ra) && ra > 0 ? Math.min(ra, 5) * 1000 : 250 * 2 ** attempt);
    } catch (e) {
      last = { status: 0, ok: false, json: undefined, text: '', headers: { get: () => null }, error: e && e.name === 'AbortError' ? 'timeout' : 'network' };
      if (attempt === retries) return last; await ctx.sleep(250 * 2 ** attempt);
    } finally { clearTimeout(timer); }
  }
  return last;
}
// Shared status -> adapter code mapping used when a provider has nothing more specific.
function genericCode(prefix, r) {
  if (r.error) return `${prefix}.down`;
  if (r.status === 401) return `${prefix}.badKey`;
  if (r.status === 402) return `${prefix}.outOfCredit`;
  if (r.status === 403) return `${prefix}.badKey`;
  if (r.status === 404) return `${prefix}.notFound`;
  if (r.status === 429) return `${prefix}.rateLimited`;
  if (r.status >= 500) return `${prefix}.down`;
  if (r.status >= 400) return `${prefix}.badRequest`;
  if (r.ok && r.json === undefined) return `${prefix}.malformed`;
  return null;
}
module.exports = { call, genericCode };
