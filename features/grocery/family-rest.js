// The helper links over the Firestore REST API (no SDK, so the guest page stays a few KB). A member passes `token` (the Firebase ID token); a guest passes none.
// `appCheck` (a function giving the App Check token) is sent with every call when the project has App Check.
// The rules are the guard (firestore.rules `groceryLinks`); this only shapes requests. Times are Firestore timestamps.
import { SLOT, SLOTS } from '../../engines/grocery/family-link.js';

const TIMES = ['createdAt', 'expiresAt', 'at'];
export const enc = (v, k) => (v === null ? { nullValue: null } : TIMES.includes(k) ? { timestampValue: new Date(v).toJSON() } : typeof v === 'boolean' ? { booleanValue: v } : Number.isInteger(v) ? { integerValue: String(v) } : typeof v === 'number' ? { doubleValue: v }
  : typeof v === 'string' ? { stringValue: v } : Array.isArray(v) ? { arrayValue: { values: v.map((x) => enc(x)) } } : { mapValue: { fields: fields(v) } });
export const fields = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined).map(([k, v]) => [k, enc(v, k)]));
export const dec = (f) => ('stringValue' in f ? f.stringValue : 'integerValue' in f ? +f.integerValue : 'doubleValue' in f ? f.doubleValue : 'booleanValue' in f ? f.booleanValue : 'timestampValue' in f ? Date.parse(f.timestampValue) : 'arrayValue' in f ? (f.arrayValue.values || []).map(dec) : 'mapValue' in f ? obj(f.mapValue.fields) : null);
export const obj = (f = {}) => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, dec(v)]));

export function createRestLinks({ projectId, token = null, appCheck = null, fetch: f = globalThis.fetch.bind(globalThis), base = 'https://firestore.googleapis.com/v1' }) {
  const root = `projects/${projectId}/databases/(default)/documents`;
  async function call(url, init = {}) {
    const t = token ? await token() : null, c = appCheck ? await appCheck() : null, r = await f(url, { ...init, headers: { 'Content-Type': 'application/json', ...(t ? { Authorization: 'Bearer ' + t } : {}), ...(c ? { 'X-Firebase-AppCheck': c } : {}) } });
    if (!r.ok) throw Object.assign(new Error('links ' + r.status), { status: r.status });
    return r.json();
  }
  // a create that fails when the doc is already there; serverTime sets that field to the server's own time (the rules ask for it)
  const create = (path, data, serverTime) => call(`${base}/${root}:commit`, { method: 'POST', body: JSON.stringify({ writes: [{ update: { name: `${root}/${path}`, fields: fields(data) }, currentDocument: { exists: false }, updateTransforms: [{ fieldPath: serverTime, setToServerValue: 'REQUEST_TIME' }] }] }) });
  const L = {
    async create(id, { createdAt, ...doc }) { await create('groceryLinks/' + id, doc, 'createdAt'); return { id }; },
    async get(id) { try { return obj((await call(`${base}/${root}/groceryLinks/${encodeURIComponent(id)}`)).fields); } catch (e) { if (e.status === 403 || e.status === 404) return null; throw e; } },
    async list(hid) { const r = await call(`${base}/${root}:runQuery`, { method: 'POST', body: JSON.stringify({ structuredQuery: { from: [{ collectionId: 'groceryLinks' }], where: { fieldFilter: { field: { fieldPath: 'hid' }, op: 'EQUAL', value: { stringValue: hid } } } } }) });
      return r.filter((x) => x.document).map((x) => ({ id: x.document.name.split('/').pop(), ...obj(x.document.fields) })); },
    async revoke(id) { await call(`${base}/${root}/groceryLinks/${encodeURIComponent(id)}?updateMask.fieldPaths=revoked&currentDocument.exists=true`, { method: 'PATCH', body: JSON.stringify({ fields: { revoked: { booleanValue: true } } }) }); },
    // try the free slots in order: a taken one is refused (create only)
    async send(id, entry, from = Math.floor(Math.random() * SLOTS)) {
      for (let i = 0; i < SLOTS; i++) { try { await create(`groceryLinks/${id}/inbox/${SLOT((from + i) % SLOTS)}`, entry, 'at'); return { ok: true }; } catch (e) { if (e.status !== 403 && e.status !== 409) return { error: 'Could not send. Try again.' }; if (i === 0 && !(await L.get(id))) return { error: 'This link has ended' }; } }
      return { error: 'This link is full for now' };
    },
    async inbox(id) { const r = await call(`${base}/${root}/groceryLinks/${encodeURIComponent(id)}/inbox?pageSize=40`); return (r.documents || []).map((d) => ({ slot: d.name.split('/').pop(), ...obj(d.fields) })).sort((a, b) => a.at - b.at); },
    async take(id, slot) { await call(`${base}/${root}/groceryLinks/${encodeURIComponent(id)}/inbox/${slot}`, { method: 'DELETE' }); },
  };
  return L;
}
