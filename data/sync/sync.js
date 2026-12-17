// data/sync: pending actions, retry, "resend or refusal?", online state, delta listeners, coverage.
// Architecture 07 §7.2, §7.6; DATA-MODEL §3.5–3.6. Uses the store; the store reaches it only through the onDenied plug.
const TEMPORARY = new Set(['unavailable', 'deadline-exceeded', 'aborted', 'resource-exhausted-temporary']);
const HIDDEN_MS = 60000;

export function createSync({ store, bus, kv, scheduler = { set: (f, ms) => setTimeout(f, ms), clear: (h) => clearTimeout(h) }, retryDelays = [500, 2000, 8000], inbox = null }) {
  const actions = new Map();          // id -> {id, steps, done[], state:'running'|'failed', ops?, kind?}
  const deltas = new Set();
  let last = '', hiddenTimer = null, closed = false, seq = 0;
  const sleep = (ms) => new Promise((r) => scheduler.set(r, ms));
  const save = (a) => kv.set(`action:${a.id}`, a);

  // ---- status -------------------------------------------------------------------------------------------------
  const status = () => ({ online: store.online(), pendingCount: store.stats().pending + [...actions.values()].filter((a) => a.state !== 'done').length });
  function publish() {
    const s = status(); const j = JSON.stringify(s);
    if (j !== last) { last = j; bus.emit('sync.status', s); }
  }
  store.onPending(publish); store.onOnline(publish); publish();
  const fail = (a, step, reason) => { a.state = 'failed'; save(a); bus.emit('sync.failed', { actionId: a.id, step, reason }); publish(); };

  // ---- multi-batch actions ---------------------------------------------------------------------------------------
  async function exec(a) {
    a.state = 'running'; await save(a); publish();
    for (const step of a.steps) {
      if (a.done.includes(step.id)) continue;
      let attempt = 0;
      for (;;) {
        try { await store.batch(step.ops); break; }
        catch (e) {
          if (TEMPORARY.has(e.code) && attempt < retryDelays.length) { await sleep(retryDelays[attempt++]); continue; }
          fail(a, step.id, e.code || 'error'); return { ok: false, state: 'failed' };
        }
      }
      a.done.push(step.id); await save(a);
    }
    actions.delete(a.id); await kv.del(`action:${a.id}`); publish();
    return { ok: true, state: 'done' };
  }
  function runAction({ id, steps }) {
    if (actions.has(id)) throw new Error(`action ${id} is already pending`);
    const a = { id, steps, done: [], state: 'running' }; actions.set(id, a);
    return exec(a);
  }
  async function resume() {
    for (const k of await kv.keys('action:')) { const a = await kv.get(k); if (a && !actions.has(a.id)) actions.set(a.id, a); }
    for (const a of [...actions.values()]) if (a.steps && a.state === 'running') await exec(a);
    publish();
  }
  async function retry(id) {
    const a = actions.get(id); if (!a) return { ok: false };
    if (a.ops) {                                       // a refused write: send the same writes again
      await store.resend(a.ops, { kind: a.kind }); actions.delete(id); await kv.del(`action:${id}`); publish(); return { ok: true };
    }
    return exec(a);
  }
  async function drop(id) { actions.delete(id); await kv.del(`action:${id}`); publish(); }
  const pending = () => [...actions.values()].map((a) => ({ id: a.id, state: a.state, kind: a.kind || 'action' }));

  // ---- the resend-or-refusal decision (DATA-MODEL §3.5) ------------------------------------------------------------
  async function onDenied(w) {
    const me = store.me();
    try {   // 1. read back: if every record is there and was written by me, the write already arrived
      const rows = await Promise.all(w.refs.map((r) => store.get(r, { source: 'server' }).catch(() => null)));
      if (rows.length && rows.every((r) => r && r.updatedBy === me)) return 'already-written';
    } catch { /* fall through to refusal */ }
    // 2. a real refusal
    const partnerRef = w.refs.find((r) => r.owner && r.owner !== me);
    if (partnerRef && inbox) {
      await inbox.send(partnerRef.owner, 'edit-request', { kind: w.kind, refs: w.refs.map(({ kind, id }) => ({ kind, id })) });
      bus.emit('sync.failed', { actionId: `write-${w.kind}`, step: 'write', reason: 'refused' });
      return 'sent-to-inbox';
    }
    const a = { id: `w${Date.now().toString(36)}-${++seq}`, kind: w.kind, ops: w.ops, state: 'failed', steps: [], done: [] };
    actions.set(a.id, a); await save(a); bus.emit('sync.failed', { actionId: a.id, step: 'write', reason: 'refused' }); publish();
    return 'kept-for-retry';
  }

  // ---- delta listeners and coverage ----------------------------------------------------------------------------------
  const label = (o) => (o === undefined ? store.me() : o === null ? 'household' : o);
  const markKey = (s) => `mark:${s.kind}:${label(s.owner)}`;
  async function open(s) {
    const mark = (await kv.get(markKey(s))) ?? 0;
    if (!deltas.has(s) || s.off) return;
    s.off = store.watch(s.kind, [['updatedAt', '>', mark]], async (snap) => {
      if (snap.ended) { s.off = null; return; }
      try { s.onChange?.(snap); } catch { /* the screen's problem */ }
      if (snap.fromCache) return;
      const top = Math.max(0, ...snap.records.map((r) => (typeof r.updatedAt === 'number' ? r.updatedAt : 0)));
      if (top > ((await kv.get(markKey(s))) ?? 0)) await kv.set(markKey(s), top);
      if (!s.caught) { s.caught = true; bus.emit('sync.caughtUp', { kind: s.kind }); }
    }, { owner: s.owner, includeDeleted: true });
  }
  function watchDelta(kind, { owner, onChange } = {}) {
    const s = { kind, owner, onChange, off: null, caught: false }; deltas.add(s); if (!closed) open(s);
    return () => { deltas.delete(s); s.off?.(); s.off = null; };
  }
  const closeDeltas = () => { closed = true; for (const s of deltas) { s.off?.(); s.off = null; } };
  bus.on('app.hidden', () => { if (hiddenTimer == null) hiddenTimer = scheduler.set(() => { hiddenTimer = null; closeDeltas(); }, HIDDEN_MS); });
  bus.on('app.visible', () => {
    if (hiddenTimer != null) { scheduler.clear(hiddenTimer); hiddenTimer = null; }
    if (closed) { closed = false; for (const s of deltas) open(s); }   // reopen with a fresh mark
  });

  const covKey = (kind, owner) => `coverage:${kind}:${label(owner)}`;
  const coverage = async (kind, owner) => (await kv.get(covKey(kind, owner))) ?? null;
  async function setCoverage(kind, from, { owner, evicted = false } = {}) {
    const cur = await coverage(kind, owner);
    if (cur == null || evicted || from < cur) await kv.set(covKey(kind, owner), from);
  }

  return { status, pending, runAction, resume, retry, drop, onDenied, watchDelta, coverage, setCoverage };
}
