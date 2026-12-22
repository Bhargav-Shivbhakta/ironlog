// Keeps the last drawing of each widget size on this device (kv) so the next first paint can show it before any Notes code loads (peek.js).
// Never kept while an unlocked locked note is on screen.
import { PEEK_KEY } from './peek.js';
export async function remember(kv, today, V, size, out, snap, set) {
  if (!kv || !kv.set) return; const open = !!V.who || V.lists.some((x) => x.locked && !x.sealed);
  snap = snap && snap.date === today() ? snap : { date: today(), sizes: {} }; set(snap); if (open) delete snap.sizes[size]; else snap.sizes[size] = out; await kv.set(PEEK_KEY, snap);
}
