// A poke waits a short grace before it is sent, so its toast can offer Undo (LAUNCH A8, like Notes' delete). Undo in the grace means nothing
// is sent at all. If the page is hidden or closed during the grace, every waiting poke is sent at once, so none is lost.
export const GRACE_MS = 5000;
export function createPokeQueue({ send, grace = GRACE_MS, win = typeof window !== 'undefined' ? window : null, doc = typeof document !== 'undefined' ? document : null } = {}) {
  const wait = new Map(); let n = 0;
  const fire = (k) => { const x = wait.get(k); if (!x) return null; wait.delete(k); clearTimeout(x.t); return Promise.resolve(send(x.uid, x.cid)).then((r) => { x.done(r); return r; }, (e) => { const r = { ok: false, say: 'Could not send the poke' }; x.done(r); return r; }); };
  const flush = () => { for (const k of [...wait.keys()]) fire(k); };
  if (win) win.addEventListener('pagehide', flush);
  if (doc) doc.addEventListener('visibilitychange', () => { if (doc.visibilityState === 'hidden') flush(); });
  // -> {undo(): true if it was still waiting, sent: Promise of the send's result (or {ok:false, undone:true})}
  function poke(uid, cid = null) {
    const k = ++n; let done; const sent = new Promise((r) => { done = r; });
    wait.set(k, { uid, cid, done, t: setTimeout(() => fire(k), grace) });
    return { undo: () => { const x = wait.get(k); if (!x) return false; clearTimeout(x.t); wait.delete(k); x.done({ ok: false, undone: true }); return true; }, sent };
  }
  return { poke, flush, waiting: () => wait.size };
}
