// Hash router (architecture 6.5): plain `#name` routes, optional `?key=value` params. An unknown `#app-page` goes to that app's home; any other
// unknown name to the `notfound` screen when the table has one (features/not-found.js), else to the door's landing. An empty hash: the landing.
// `back()` closes the top sheet first, then goes back in history, then to the app's home (`#chores-history` -> `#chores`), then to the landing.
// Everything outside is injected so node can test it:
//   loc {get(), set(hash), replace(hash), mark?(), canBack?(), back?()}   win {on(fn) -> off}   closeSheet() -> true when it closed one   can(needs) -> boolean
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
    if (!def) {
      if (!p.name) return { name: landing, params: {}, redirected: false };
      // an app's page this build does not know (an old link, #budget-x): that app's home; a name nobody knows: the "doesn't exist" screen,
      // when the table has one (routes.js notfound; the address is kept, so Back leaves it), else the landing as before
      const home = p.name.split('-')[0];
      if (home !== p.name && table[home] && can(table[home].needs || [])) return { name: home, params: {}, redirected: true };
      if (table.notfound) return { name: 'notfound', params: { path: p.name.slice(0, 80) }, redirected: false };
      return { name: landing, params: {}, redirected: true };
    }
    if (!can(def.needs || [])) return { name: landing, params: {}, redirected: true };      // guard: flag off or feature missing
    return { name: p.name, params: p.params, redirected: false };
  }
  function apply(hash, push) {
    const r = resolve(hash);
    if (r.redirected) loc.replace(buildHash(r.name));
    const same = cur && cur.name === r.name && JSON.stringify(cur.params) === JSON.stringify(r.params);
    loc.mark?.();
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
      if (loc.back) {
        if (loc.canBack()) { loc.back(); return 'screen'; }        // the hashchange that follows draws the screen
        const home = cur ? cur.name.split('-')[0] : landing;
        if (cur && home !== cur.name && table[home]) { this.replace(home); return 'home'; }
      } else if (stack.length > 1) { stack.pop(); const prev = stack[stack.length - 1]; const i = prev.indexOf('{'); const h = buildHash(prev.slice(0, i), JSON.parse(prev.slice(i))); loc.set(h); apply(h, false); return 'screen'; }
      if (cur && cur.name !== landing) { this.go(landing); return 'landing'; }
      return 'none';
    },
    depth: () => stack.length,
  };
}

// The browser's location and hashchange as the router wants them.
// Each history entry of this app carries its place (`hubN`), so back() knows whether history.back() would stay inside the app.
export function browserHash(w = window) {
  let last = -1;
  const at = () => w.history.state?.hubN;
  return {
    loc: {
      get: () => w.location.hash, set: (h) => { w.location.hash = h; }, replace: (h) => w.history.replaceState(w.history.state, '', h),
      mark: () => { if (typeof at() !== 'number') w.history.replaceState({ ...(w.history.state || {}), hubN: last + 1 }, ''); last = at(); },
      canBack: () => at() > 0, back: () => w.history.back(),
    },
    win: { on: (fn) => { w.addEventListener('hashchange', fn); return () => w.removeEventListener('hashchange', fn); } },
  };
}
