// The private photo vault. Every file is encrypted on the device (vault.js) before it goes anywhere; each photo is its own file; the record that describes it
// (date, angle, note) is encrypted too, so even a database reader learns only that a photo exists. Photos are NEVER part of any sharing level, partner, buddy or
// circle: no function here shares, and `SHARING` says so for the sharing engine and its tests. Only one picked photo can leave, re-encrypted for a clinician link (share.js).
import { addDays, daysBetween } from './civil.js';
import { sealBytes, openBytes, sealJson, openJson, b64, unb64 } from './vault.js';

export const SHARING = Object.freeze({ photos: 'never', partner: 'never', buddy: 'never', circle: 'never', clinicianOnlyPicked: true });
export const ANGLES = ['Front', 'Left side', 'Right side'];
export const TRASH_DAYS = 30, KIND = 'skinPhotos', FALLBACK_KIND = 'skinPlan';
const THUMB_MAX = 320;

// deps: {store, vault: {key(): CryptoKey|null}, storage, kv, today, now, uid: () => uid, kind?: the record kind (skinPhotos once the registry has it)}
export function createPhotos({ store, vault, storage, kv, today, now = Date.now, uid, kind = KIND, idFor = null }) {
  const Q = 'skin.photoQueue', path = (id) => `skinPhotos/${uid()}/${id}.bin`, thumbPath = (id) => `skinPhotos/${uid()}/${id}.thumb`;
  const fixed = kind === KIND ? (id) => id : (id) => 'photo-' + id;           // in the fallback kind the id is prefixed so it cannot collide with plan documents
  const newId = idFor || (() => now().toString(36) + Math.random().toString(36).slice(2, 8));
  const need = () => { const k = vault.key(); if (!k) throw Object.assign(new Error('The photo vault is locked.'), { code: 'locked' }); return k; };
  const readQ = async () => (kv && (await kv.get(Q))) || [], writeQ = (q) => (kv ? kv.set(Q, q) : null);
  const P = {};

  // sealed record -> {id, date, angle, note, size, where: 'cloud'|'device', deleted?}
  async function record(id, meta) { const s = await sealJson(need(), meta, id); return { photoId: id, iv: s.iv, blob: s.blob, fmt: 1 }; }
  P.add = async function add({ bytes, thumb, mime = 'image/jpeg', angle = null, date = today(), note = '', deviceOnly = false }) {
    const key = need(), id = newId(), taken = await P.list(), sameDay = taken.filter((p) => p.date === date).length;
    const ang = angle || ANGLES[sameDay % ANGLES.length];                    // date and angle are automatic: the next angle of the face guide
    const main = await sealBytes(key, bytes, id), th = thumb ? await sealBytes(key, thumb, id + ':t') : null;
    const blob = b64(packFile(main)), tb = th ? b64(packFile(th)) : null, meta = { id, date, angle: ang, note, mime, size: bytes.length, where: deviceOnly ? 'device' : 'cloud', backedUp: false, addedAt: now() };
    await kv.set('skin.photo.' + id, { blob: blob, thumb: tb });             // the device copy first: a kill after this line loses nothing
    await store.create(kind, await record(id, meta), { id: fixed(id) });
    if (!deviceOnly) { const q = await readQ(); q.push({ id, op: 'put' }); await writeQ(q); await P.flush(); }
    return { ...meta };
  };
  // upload what is waiting (after offline, or after the app was killed); returns {sent, left}
  P.flush = async function flush() {
    let q = await readQ(), sent = 0; const left = [];
    for (const job of q) {
      try {
        if (job.op === 'put') {
          const dev = await kv.get('skin.photo.' + job.id); if (!dev) continue;
          await storage.put(path(job.id), unb64(dev.blob)); if (dev.thumb) await storage.put(thumbPath(job.id), unb64(dev.thumb));
          const rec = await store.get({ kind, id: fixed(job.id) }); if (rec) { const meta = await openJson(need(), rec, job.id); if (meta) { meta.backedUp = true; const r2 = await record(job.id, meta); await store.update({ kind, id: fixed(job.id) }, { iv: r2.iv, blob: r2.blob }); } }
          sent++;
        } else if (job.op === 'remove') { await storage.remove(path(job.id)); await storage.remove(thumbPath(job.id)); sent++; }
      } catch (e) { left.push(job); }
    }
    await writeQ(left); return { sent, left: left.length };
  };
  P.pending = async () => (await readQ()).length;
  async function all(includeDeleted) {
    const recs = await store.query(kind, [], { includeDeleted: true }), out = [];
    for (const r of recs.filter((x) => x.photoId)) {
      if (r.deleted && !includeDeleted) continue;
      const m = await openJson(need(), r, r.photoId); if (m) out.push({ ...m, deleted: !!r.deleted });
    }
    return out.sort((a, b) => (a.date === b.date ? b.addedAt - a.addedAt : a.date < b.date ? 1 : -1));
  }
  P.list = () => all(false);
  P.trash = async () => (await all(true)).filter((p) => p.deleted && daysBetween(p.deletedOn || p.date, today()) <= TRASH_DAYS);
  async function fileOf(id, part) {
    const dev = await kv.get('skin.photo.' + id); const local = dev && (part === 'thumb' ? dev.thumb : dev.blob);
    if (local) return unpackFile(unb64(local));
    return unpackFile(await storage.get(part === 'thumb' ? thumbPath(id) : path(id)));
  }
  P.image = async (id) => openBytes(need(), await fileOf(id, 'main'), id);
  P.thumbnail = async (id) => { try { return openBytes(need(), await fileOf(id, 'thumb'), id + ':t'); } catch { return null; } };
  // delete one: it goes to "recently deleted" for 30 days (the file stays; Undo brings it back), then purge() removes the file for good
  async function mark(id, patch) {
    const r = await store.get({ kind, id: fixed(id) }); if (!r) return null; const m = await openJson(need(), r, id); if (!m) return null;
    const r2 = await record(id, { ...m, ...patch }); await store.update({ kind, id: fixed(id) }, { iv: r2.iv, blob: r2.blob }); return m;
  }
  P.remove = async (id) => { await mark(id, { deletedOn: today() }); await store.softDelete({ kind, id: fixed(id) }); return { undo: () => P.restore(id) }; };
  P.restore = async (id) => { await store.restore({ kind, id: fixed(id) }); await mark(id, { deletedOn: null }); };
  P.purge = async () => { let n = 0; for (const p of await all(true)) if (p.deleted && p.deletedOn && daysBetween(p.deletedOn, today()) > TRASH_DAYS) { await hard(p.id); n++; } return n; };
  async function hard(id) { await store.hardDelete({ kind, id: fixed(id) }); await kv.set('skin.photo.' + id, null); try { await storage.remove(path(id)); await storage.remove(thumbPath(id)); } catch { const q = await readQ(); q.push({ id, op: 'remove' }); await writeQ(q); } }
  // delete ALL photos: every record, device copy and file; verifies and says what is left (the delete-my-data test: 0 files)
  P.deleteAll = async () => {
    const ps = await all(true); let removed = 0;
    for (const p of ps) { await hard(p.id); removed++; }
    const left = (await storage.list(`skinPhotos/${uid()}/`).catch(() => [])).length, q = (await readQ()).length;
    return { removed, filesLeft: left, queued: q };
  };
  // the warning: photos kept "on this phone only" have no backup copy
  P.backupWarning = async () => { const d = (await P.list()).filter((p) => p.where === 'device'); return d.length ? { count: d.length, say: d.length + ' photo' + (d.length === 1 ? ' is' : 's are') + ' only on this phone. Losing the phone loses them.' } : null; };
  // the monthly nudge: the chosen day of the month, if no set was taken this month
  P.nudgeDue = async (day = 1) => { const t = today(), ps = await P.list(); const [y, m, d] = t.split('-').map(Number); return d >= day && !ps.some((p) => p.date.slice(0, 7) === t.slice(0, 7)); };
  // before and after: the oldest photo of the last 90 days against the newest, same angle when possible
  P.defaultPair = async () => {
    const ps = await P.list(); if (ps.length < 2) return null; const after = ps[0], pool = ps.filter((p) => p.id !== after.id && daysBetween(p.date, after.date) >= 7);
    const before = pool.filter((p) => p.angle === after.angle).pop() || pool.pop() || null; return before ? { before, after } : null;
  };
  P.thumbMax = THUMB_MAX;
  return P;
}
// a sealed file in one piece for storage: 12 bytes of IV then the ciphertext
function packFile(s) { const iv = unb64(s.iv), out = new Uint8Array(iv.length + s.data.length); out.set(iv, 0); out.set(s.data, iv.length); return out; }
function unpackFile(bytes) { const u = new Uint8Array(bytes); return { iv: b64(u.slice(0, 12)), data: u.slice(12) }; }
