// The device's saved choices (localStorage `hub.*`). Kept apart from settings-prefs.js so the start-up code can read them
// without loading the theme builder and the rest of Settings.
const mem = new Map();
const store = () => { try { return globalThis.localStorage || null; } catch { return null; } };
export function get(name, def = null) {
  let v = mem.has(name) ? mem.get(name) : null;
  try { const s = store(); if (s) v = s.getItem('hub.' + name); } catch { /* memory */ }
  return v == null ? def : v;
}
export function set(name, v) {
  const s = store();
  if (v == null) mem.delete(name); else mem.set(name, String(v));
  try { if (s) { if (v == null) s.removeItem('hub.' + name); else s.setItem('hub.' + name, String(v)); } } catch { return false; }
  return true;
}
export const getJSON = (name, def) => { try { const v = get(name); return v ? JSON.parse(v) : def; } catch { return def; } };
export const setJSON = (name, v) => set(name, JSON.stringify(v));
