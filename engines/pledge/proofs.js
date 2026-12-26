// Proof photos (rating gap 6), out of the pledge record (security review M3, M4):
//   pledgeProofs/{pledgeId}_{date} {pledge, date, img, kept?}: the owner's photos, one small record per pledge and day, owner only. A photo added
//     from now on is kept 7 days (all `proofFor` ever uses; Pledge help says so): older ones are deleted on load and after every new photo.
//     Photos moved from the old map carry `kept: true` and are never trimmed: dropping them needs the owner's OK (D-5).
//   pledgeProofShares/{pledgeId} {referee, pledge, date, img}: the newest of those 7 days, only while the pledge has an agreed referee and the
//     owner switched "Show my photos" on; firestore.rules lets only the referee it names read it. Deleted when any of that stops.
// The old place, `proofs.{date}` inside the pledge, is moved here on load (migrate): every photo, whatever its age, each day removed from the
// pledge only once its record is written (a value the rules would refuse stays where it is). The rules refuse a pledge that gains or changes a
// `proofs` map, so no app version can push a pledge past Firestore's 1 MiB again.
// On the device the pledge still carries `proofs` ({date: img}) in memory, so the screens read it as before; it is never written back.
import { addDays } from '../time/civil.js';
import { proofFor } from './share.js';

export const KEEP_DAYS = 7, MAX_LEN = 60000;
const KIND = 'pledgeProofs', SHARE = 'pledgeProofShares', DAY = /^\d{4}-\d\d-\d\d$/;
export const proofId = (pledgeId, date) => pledgeId + '_' + date;
export const isProofImg = (img) => typeof img === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(img) && img.length <= MAX_LEN;

// store: data/store; T(): today
export function createProofs({ store, T }) {
  const by = new Map();          // pledgeId -> {date: img}, the last 7 days
  const shared = new Map();      // pledgeId -> the key of the referee copy last written ('' = none); a pledge missing from it has none (after load)
  let loaded = false;
  const from = () => addDays(T(), -(KEEP_DAYS - 1));
  const keep = (d) => DAY.test(d) && d >= from() && d <= T();
  const keptDays = new Set();    // `${pledgeId}_${date}` of photos moved from the old map: never trimmed
  const put = (id, date, img, kept = false) => { const m = { ...(by.get(id) || {}) }; if (img) m[date] = img; else delete m[date]; if (Object.keys(m).length) by.set(id, m); else by.delete(id); if (kept && img) keptDays.add(proofId(id, date)); else keptDays.delete(proofId(id, date)); };
  const drop = (rid) => store.hardDelete({ kind: KIND, id: rid }).catch(() => {});

  // read every record once; anything older than 7 days (or not a photo) is deleted
  async function load() {
    const rs = await store.query(KIND, [], { source: 'server' }).catch(() => store.query(KIND, []).catch(() => []));
    by.clear(); const old = [];
    for (const r of rs) { if (r.deleted) continue; if (r.kept === true || (keep(r.date) && r.pledge && isProofImg(r.img))) { if (r.pledge && isProofImg(r.img)) put(r.pledge, r.date, r.img, r.kept === true); } else old.push(r.id); }
    for (const rid of old) await drop(rid);
    // which referee copies exist: a pledge without one is never asked to delete it again
    const sh = await store.query(SHARE, []).catch(() => null); if (sh) { shared.clear(); for (const r of sh) shared.set(r.pledge || r.id, 'stale'); loaded = true; }
    return by;
  }
  // the old `proofs` map inside a pledge: EVERY photo becomes a record (`kept: true`, never trimmed), then that day leaves the map; the map goes
  // when it is empty. A value that is not a photo the rules accept, or a day whose record already holds another photo, stays in the pledge as it
  // was. Returns {moved, left}.
  async function migrate(p, update) {
    if (!p || !p.proofs || typeof p.proofs !== 'object') return { moved: 0, left: 0 };
    const moved = [], left = [];
    for (const [date, img] of Object.entries(p.proofs)) {
      if (!DAY.test(date) || !isProofImg(img)) { left.push(date); continue; }
      // a record for that day may already hold a newer photo (taken on another device after its load): asked of the server just before the
      // write, and never overwritten. The old photo then stays in the pledge, as it was (no data is dropped, D-5).
      const now = await store.get({ kind: KIND, id: proofId(p.id, date) }, { source: 'server' }).catch(() => undefined);
      if (now === undefined) { left.push(date); continue; }                                    // could not ask: try again at the next load
      if (now && !now.deleted && now.img !== img) { left.push(date); if (isProofImg(now.img)) put(p.id, date, now.img, now.kept === true); continue; }
      if (!now || now.deleted) await store.create(KIND, { pledge: p.id, date, img, kept: true }, { id: proofId(p.id, date) });
      else if (now.kept !== true) await store.create(KIND, { pledge: p.id, date, img, kept: true }, { id: proofId(p.id, date) });   // the same photo: mark it kept
      put(p.id, date, img, true); moved.push(date);
    }
    if (moved.length) await update(left.length ? Object.fromEntries(moved.map((d) => ['proofs.' + d, store.fv.del()])) : { proofs: store.fv.del() });
    return { moved: moved.length, left: left.length };
  }
  // one day's photo: img sets it, null removes it
  // the record is written whole each time (kept says false for a new photo: the merge would otherwise keep an old `kept: true`); Undo passes kept back
  async function set(id, date, img, { kept = false } = {}) {
    if (img) await store.create(KIND, { pledge: id, date, img, kept: !!kept }, { id: proofId(id, date) }); else await store.hardDelete({ kind: KIND, id: proofId(id, date) });
    put(id, date, img, kept); await prune(id);
  }
  const isKept = (id, date) => keptDays.has(proofId(id, date));
  async function prune(id) {
    const m = by.get(id) || {};
    for (const d of Object.keys(m)) if (!keep(d) && !keptDays.has(proofId(id, d))) { put(id, d, null); await drop(proofId(id, d)); }
  }
  // the referee's copy, from the pledge as it is now (pledge `p` carries `proofs` in memory). Missing or no longer allowed: deleted.
  async function publish(id, p) {
    const pr = p && !p.deleted ? proofFor({ ...p, proofs: daysOf(id) }, T()) : null, key = pr ? [p.supporter.uid, pr.date, pr.img.length, pr.img.slice(-24)].join('|') : '';
    if (shared.get(id) === key || (!key && !shared.has(id) && loaded)) return;
    try {
      if (pr) await store.create(SHARE, { referee: p.supporter.uid, pledge: id, date: pr.date, img: pr.img }, { id });
      else await store.hardDelete({ kind: SHARE, id });
      shared.set(id, key);
    } catch { /* offline or refused: tried again at the next change or load */ }
  }
  // the photo a referee may see of someone else's pledge (null when there is none or it is not for me)
  async function theirs(owner, id) {
    const r = await store.get({ kind: SHARE, id, owner }).catch(() => null);
    return r && isProofImg(r.img) && DAY.test(r.date || '') ? { date: r.date, img: r.img } : null;
  }
  const daysOf = (id) => ({ ...(by.get(id) || {}) });
  return { load, migrate, set, prune, publish, theirs, of: daysOf, isKept };
}
