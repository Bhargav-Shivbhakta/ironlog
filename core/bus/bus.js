// The event bus (docs/architecture/05-event-bus.md). One bus per page.
import { check, STICKY } from './catalogue.js';

const MAX_CAUSE = 8;
let counter = 0;
const newId = () => `${Date.now().toString(36)}-${(++counter).toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const refKey = (r) => (r && r.kind ? `${r.kind}/${r.id}/${r.owner ?? ''}` : null);

export function createBus({ now = Date.now, session = () => null, telemetry = () => {}, strict = true } = {}) {
  const handlers = new Map();   // type -> [{fn, order, seq, token, once}]
  const lazy = new Map();       // type -> loader (declared by the manifest, run on first event)
  const lazyDone = new Set();
  const sticky = new Map();     // type -> last delivered envelope
  const recent = new Map();     // id -> {type, key} for the cause-chain guard (ring of 512)
  const queue = [];
  let seq = 0, draining = null, current = null;

  const report = (r) => { try { telemetry(r); } catch { /* telemetry never breaks the bus */ } };

  function on(type, fn, { order = 0, once = false } = {}) {
    const h = { fn, order, seq: seq++, token: Symbol(type), once, type };
    (handlers.get(type) || handlers.set(type, []).get(type)).push(h);
    if (STICKY.has(type) && sticky.has(type)) {
      const env = { ...sticky.get(type), source: 'replay' };
      queue.push({ env, only: h }); schedule();
    }
    return h.token;
  }
  const once = (type, fn, o) => on(type, fn, { ...o, once: true });
  function off(token) {
    for (const list of handlers.values()) {
      const i = list.findIndex((h) => h.token === token);
      if (i >= 0) { list.splice(i, 1); return true; }
    }
    return false;
  }
  function declareLazy(type, loader) { lazy.set(type, loader); lazyDone.delete(type); }

  function refuse(type, chain, why) {
    report({ kind: 'bus.loop', type, why });
    if (type !== 'bus.loop') emit('bus.loop', { type, chain }, { cause: [] });
    return null;
  }

  function emit(type, data = {}, meta = {}) {
    if (strict) { const err = check(type, data); if (err) throw new Error(`bus: ${err}`); }
    const cause = meta.cause ?? (current ? [current.id, ...current.cause] : []);
    const key = refKey(meta.ref ?? null);
    if (type !== 'bus.loop') {
      if (current && current.type === type) return refuse(type, cause, 'handling the same type');
      if (cause.length > MAX_CAUSE) return refuse(type, cause, 'chain too long');
      for (const id of cause) {
        const c = recent.get(id);
        if (c && c.type === type && c.key === key) return refuse(type, cause, 'type and ref already in chain');
      }
    }
    const env = {
      type, id: newId(), at: now(), by: meta.by ?? session() ?? null, owner: meta.owner ?? null,
      ref: meta.ref ?? null, source: meta.source ?? 'local', actionId: meta.actionId ?? current?.actionId ?? null,
      cause, data, v: 1,
    };
    recent.set(env.id, { type, key });
    if (recent.size > 512) recent.delete(recent.keys().next().value);
    queue.push({ env }); schedule();
    return env;
  }

  function schedule() { if (!draining) draining = Promise.resolve().then(drain); }

  async function drain() {
    try {
      while (queue.length) {
        const { env, only } = queue.shift();
        const loader = lazy.get(env.type);
        if (loader && !lazyDone.has(env.type) && !(handlers.get(env.type) || []).length) {
          lazyDone.add(env.type);
          try { await loader(); } catch (error) { report({ kind: 'handlerError', type: env.type, error }); }
        }
        if (STICKY.has(env.type) && env.source !== 'replay') sticky.set(env.type, env);
        const list = only ? [only] : [...(handlers.get(env.type) || [])].sort((a, b) => a.order - b.order || a.seq - b.seq);
        for (const h of list) {
          if (h.once) off(h.token);
          current = env;
          try {
            const r = h.fn(env);
            if (r && typeof r.then === 'function') r.then(null, (error) => report({ kind: 'handlerError', type: env.type, error }));
          } catch (error) { report({ kind: 'handlerError', type: env.type, error }); }
          current = null;
        }
      }
    } finally { draining = null; if (queue.length) schedule(); }
  }

  const idle = async () => { while (draining || queue.length) await (draining || Promise.resolve().then(drain)); };

  return { on, once, off, emit, declareLazy, idle };
}
