// The last first screen, kept on the device so the next visit paints it before any module has loaded (S rule: warm ready <= 0.5 s).
// doors/snap.js (a classic script in the page head) reads it and puts it in #app-root; the shell replaces it with the live screen once it has booted
// (features/app.js keeps a filled widget on screen until its fresh body arrives, so nothing flashes back to a skeleton).
// What is stored is what the screen showed: it is as private as the device store, so it is deleted when the person signs out (clearSnapshots).
export const SNAP_PREFIX = 'snap.';
const classOf = (w) => (w >= 1440 ? 'large' : w >= 1024 ? 'expanded' : w >= 600 ? 'medium' : 'compact');
export const snapshotKey = ({ door, width, look = 'precision' }) => `${SNAP_PREFIX}${door}.${classOf(width)}.${look}`;     // doors/snap.js builds the same key

// What may not be kept: every widget marked data-private (frame.js) loses its body (it is drawn as a loading widget again), and nothing inside [data-private] survives.
export const SKELETON = '<div class="wstate wsk" aria-hidden="true"><i></i><i></i><i></i></div>';
export function scrub(node) {
  for (const el of node.querySelectorAll('[data-private]')) {
    const body = el.querySelector('.widget-body'); if (body) body.innerHTML = SKELETON; else el.innerHTML = '';
    el.setAttribute('data-state', 'loading'); el.setAttribute('aria-busy', 'true');
  }
  return node;
}
export async function saveSnapshot({ kv, root, door, width, look, version, owner = null, now = Date.now }) {
  if (!root || !root.querySelector('.shell')) return false;
  const html = scrub(root.cloneNode(true)).innerHTML; if (html.length > 400000) return false;               // an unusually large screen is not worth keeping
  await kv.set(snapshotKey({ door, width, look }), { v: version, u: owner, html, t: now() }); return true;
}
export async function clearSnapshots(kv) { for (const k of await kv.keys(SNAP_PREFIX)) await kv.del(k); }

// First-paint peeks (docs/briefs/peek-brief.txt) keep the last drawing of a widget on the device under a key with `.peek.` in it (kv: `sch.peek.v1`, `notes.peek.v1` ...; localStorage: `budget.peek.<uid>.<size>.<look>`).
// They are one account's: signing out, or another account signing in on this device, deletes every one of them (the same moments as clearSnapshots). Private widgets (Notes while a locked note is open, Skin) never store body text.
export const PEEK_MARK = '.peek.';
// Every kv peek is one account's (review M4): a fixed peek key (`cal.peek.v1`, `plg.peek.v1`, `sch.peek.v1`, `notes.peek.v1`) is stored as `<app>.peek.<uid>.v1`,
// so a peek written by one person is never read for another, even before the clear runs. The hub wraps its device store with this once (hub-core.js); keys that
// already carry a uid (Budget, Grocery: `<type>.peek.<uid>.<size>.<look>`) do not match and pass through.
const FIXED_PEEK = /^([a-z][\w-]*)\.peek\.(v\d+)$/;
export const accountPeekKey = (key, uid) => { const m = FIXED_PEEK.exec(String(key)); return m ? `${m[1]}.peek.${uid || '-'}.${m[2]}` : key; };
export function accountKv(kv, uid) {
  if (!kv) return kv; const k = (x) => accountPeekKey(x, typeof uid === 'function' ? uid() : uid);
  return { ...kv, get: (x, ...r) => kv.get(k(x), ...r), set: (x, ...r) => kv.set(k(x), ...r), del: (x, ...r) => (kv.del ? kv.del(k(x), ...r) : undefined), keys: (...r) => kv.keys(...r) };
}
export async function clearPeeks(kv, ls = null) {
  if (kv) for (const k of await kv.keys()) if (k.includes(PEEK_MARK)) await kv.del(k);
  if (ls) { const gone = []; try { for (let i = 0; i < ls.length; i++) { const k = ls.key(i); if (k && k.includes(PEEK_MARK)) gone.push(k); } gone.forEach((k) => ls.removeItem(k)); } catch { /* no storage */ } }
}

// debounced writer: call `touch()` whenever the screen changed; it saves once the page has been quiet for `wait` ms, and when the page is hidden
// `maxWait`: a screen that never goes quiet (a widget that keeps updating) is still saved this long after the first change
export function snapshotWriter({ save, wait = 1500, maxWait = 6000, win = globalThis, setT = setTimeout, clearT = clearTimeout }) {
  let t = 0, cap = 0, dirty = false;
  const flush = () => { clearT(t); clearT(cap); t = cap = 0; if (!dirty) return; dirty = false; Promise.resolve(save()).catch(() => {}); };
  const touch = () => { dirty = true; clearT(t); t = setT(flush, wait); if (!cap) cap = setT(flush, maxWait); };
  const hide = () => { if (win.document && win.document.hidden) flush(); };
  if (win.document && win.document.addEventListener) win.document.addEventListener('visibilitychange', hide);
  return { touch, flush, stop() { clearT(t); clearT(cap); if (win.document && win.document.removeEventListener) win.document.removeEventListener('visibilitychange', hide); } };
}
