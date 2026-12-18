// Load a heavy module only when it is first needed (the word table, encryption, the AI door, import/export), so opening Notes stays small.
// `get()` loads it (once); `sync()` is the module if it is already there, else null.
export const lazy = (imp) => { let m = null, p = null; return { get: () => (m ? Promise.resolve(m) : p || (p = imp().then((x) => (m = x)))), sync: () => m }; };
// a module whose functions are all used with `await` (crypto): K.fn(...) loads on first call
export const lazyFns = (imp) => { const L = lazy(imp); return new Proxy({}, { get: (_, k) => (...a) => L.get().then((x) => x[k](...a)) }); };
