// Gyms: several places you train, each with its own equipment, bar and plates (a home rack and a full gym). The gym in use is the one the rest of Training reads:
// its values sit in the same device keys as before (training.equipment, training.bar, training.plates), so swaps, the made session, the plate calculator, the warm-up
// and Training settings work unchanged, and a change made in Settings belongs to the gym in use. Switching keeps the current values in the gym you leave and puts the
// other gym's values in those keys. The list is kept on the device (kv training.gyms: {on, list: [{id, name, eq, bar, plates}]}). Every change returns its own undo.
import { PRESETS } from './library.js';

export const GYMS_KEY = 'training.gyms';
const K = { eq: 'training.equipment', bar: 'training.bar', plates: 'training.plates' };
const NAME_MAX = 40;
const clean = (v) => (v === undefined ? null : v);
const put = async (kv, k, v) => { if (v == null) await (kv.del ? kv.del(k) : kv.set(k, null)); else await kv.set(k, v); };

// the gyms; with none kept yet there is one, holding what is in use now
export async function readGyms(kv) {
  const g = await Promise.resolve(kv.get(GYMS_KEY)).catch(() => null);
  if (g && Array.isArray(g.list) && g.list.length) return { on: g.list.some((x) => x.id === g.on) ? g.on : g.list[0].id, list: g.list };
  return { on: 'g1', list: [{ id: 'g1', name: 'My gym' }] };
}
const current = async (kv) => ({ eq: clean(await kv.get(K.eq)), bar: clean(await kv.get(K.bar)), plates: clean(await kv.get(K.plates)) });
// everything a change touches, as it is now, and the undo that puts it back
async function keep(kv) {
  const was = { g: clean(await kv.get(GYMS_KEY)), ...(await current(kv)) };
  return async () => { await put(kv, GYMS_KEY, was.g); await put(kv, K.eq, was.eq); await put(kv, K.bar, was.bar); await put(kv, K.plates, was.plates); };
}
const load = async (kv, g) => { await put(kv, K.eq, g.eq == null ? null : g.eq); await put(kv, K.bar, g.bar == null ? null : g.bar); await put(kv, K.plates, g.plates == null ? null : g.plates); };
// the gym in use takes what is in use now (Settings may have changed it since)
const withNow = async (kv, G) => { const now = await current(kv); return G.list.map((g) => (g.id === G.on ? { ...g, ...now } : g)); };

export const nameOf = (G, id) => ((G.list.find((g) => g.id === id) || {}).name || 'Gym');
// op: 'on' (id), 'add' (preset: gym, home, none), 'name' (text), 'rm' (id). Returns {msg, undo} or null when nothing changes.
export async function gymOp(kv, op, arg) {
  const G = await readGyms(kv), undo = await keep(kv);
  if (op === 'on') {
    if (!G.list.some((g) => g.id === arg) || arg === G.on) return null;
    const list = await withNow(kv, G); await load(kv, list.find((g) => g.id === arg)); await kv.set(GYMS_KEY, { on: arg, list });
    return { msg: 'Using ' + nameOf(G, arg), undo };
  }
  if (op === 'add') {
    const ids = G.list.map((g) => +String(g.id).slice(1) || 0), id = 'g' + (Math.max(0, ...ids) + 1), n = G.list.length + 1;
    const fresh = { id, name: 'Gym ' + n, eq: (PRESETS[arg] || PRESETS.gym).slice(), bar: null, plates: null };
    const list = [...(await withNow(kv, G)), fresh]; await load(kv, fresh); await kv.set(GYMS_KEY, { on: id, list });
    return { msg: fresh.name + ' added', undo };
  }
  if (op === 'name') {
    const name = String(arg || '').trim().slice(0, NAME_MAX); if (!name || name === nameOf(G, G.on)) return null;
    await kv.set(GYMS_KEY, { on: G.on, list: (await withNow(kv, G)).map((g) => (g.id === G.on ? { ...g, name } : g)) });
    return { msg: 'Gym renamed', undo };
  }
  if (op === 'rm') {
    if (G.list.length < 2 || !G.list.some((g) => g.id === arg)) return null;
    let list = await withNow(kv, G), on = G.on; const gone = nameOf(G, arg); list = list.filter((g) => g.id !== arg);
    if (arg === G.on) { on = list[0].id; await load(kv, list[0]); }
    await kv.set(GYMS_KEY, { on, list });
    return { msg: gone + ' removed', undo };
  }
  return null;
}
