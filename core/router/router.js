// Hash router (architecture 6.5): plain `#name` routes, optional `?key=value` params. Unknown names go to the door's landing (K-7).
// `back()` closes the top sheet first, then goes one screen back, then to the landing. Everything outside is injected so node can test it:
//   loc {get(), set(hash), replace(hash)}   win {on(fn) -> off}   closeSheet() -> true when it closed one   can(needs) -> boolean
export function parseHash(hash) {
  const raw = String(hash || '').replace(/^#\/?/, '');
  const [name, q = ''] = raw.split('?');
  const params = {};
  for (const [k, v] of new URLSearchParams(q)) params[k] = v;
  return { name: decodeURIComponent(name || ''), params };
}
export function buildHash(name, params = {}) {
  const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v != null)).toString();
  return '#' + encodeURIComponent(name) + (q ? '?' + q : '');
}

export function createRouter({ table, landing = 'today', loc, win, closeSheet = () => false, can = () => true, onRoute = () => {} }) {
  const listeners = new Set();
  const stack = [];                       // routes visited in this session, newest last
  let cur = null;

  function resolve(hash) {
    const p = parseHash(hash);
    const def = table[p.name];
    if (!def) return { name: landing, params: {}, redirected: !!p.name };                 // unknown -> landing
    if (!can(def.needs || [])) return { name: landing, params: {}, redirected: true };      // guard: flag off or feature missing
    return { name: p.name, params: p.params, redirected: false };
  }
  function apply(hash, push) {
    const r = resolve(hash);
    if (r.redirected) loc.replace(buildHash(r.name));
    const same = cur && cur.name === r.name && JSON.stringify(cur.params) === JSON.stringify(r.params);
    cur = { name: r.name, params: r.params, title: table[r.name].title, door: table[r.name].door };
    if (push && !same) stack.push(cur.name + JSON.stringify(cur.params));
    if (same && !r.redirected) return cur;
    onRoute(cur); for (const fn of [...listeners]) fn(cur);
    return cur;
  }
  let off = null;
  return {
    start() { off = win.on(() => apply(loc.get(), true)); return apply(loc.get(), true); },
    stop() { off && off(); off = null; },
    current: () => cur,
    on(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    go(name, params) { const h = buildHash(name, params); if (loc.get() === h) return apply(h, true); loc.set(h); return apply(h, true); },
    replace(name, params) { loc.replace(buildHash(name, params)); return apply(loc.get(), false); },
    back() {
      if (closeSheet()) return 'sheet';
      if (stack.length > 1) { stack.pop(); const prev = stack[stack.length - 1]; const i = prev.indexOf('{'); const h = buildHash(prev.slice(0, i), JSON.parse(prev.slice(i))); loc.set(h); apply(h, false); return 'screen'; }
      if (cur && cur.name !== landing) { this.go(landing); return 'landing'; }
      return 'none';
    },
    depth: () => stack.length,
  };
}

// The browser's location and hashchange as the router wants them.
export function browserHash(w = window) {
  return {
    loc: { get: () => w.location.hash, set: (h) => { w.location.hash = h; }, replace: (h) => w.history.replaceState(null, '', h) },
    win: { on: (fn) => { w.addEventListener('hashchange', fn); return () => w.removeEventListener('hashchange', fn); } },
  };
}
