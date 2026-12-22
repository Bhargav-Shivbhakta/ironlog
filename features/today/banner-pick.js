// Which light of the sky to draw: needed while Today is drawn, so it stays apart from the options sheet (banner-art.js).
import * as P from './prefs-store.js';

export const LIGHTS = [['morning', 'Morning'], ['day', 'Day'], ['evening', 'Evening'], ['night', 'Night']];
export const MODES = [['time', 'With the time of day'], ['open', 'Every time I open'], ['day', 'Once a day'], ['minutes', 'Every few minutes']];
export const banner = () => ({ pool: LIGHTS.map((l) => l[0]), mode: 'time', minutes: 30, pick: null, at: 0, date: '', ...P.getJSON('banner', {}) });
export const save = (b) => P.setJSON('banner', b);
export function shuffle(b, rnd = Math.random) {
  const pool = b.pool.length ? b.pool : LIGHTS.map((l) => l[0]), others = pool.filter((k) => k !== b.pick), list = others.length ? others : pool;
  return list[Math.floor(rnd() * list.length)];
}
// the person's own banner pictures (kind `photos`, album `banner`) sit in the same pool as the skies, as `own:<id>`
export const isOwn = (k) => String(k || '').startsWith('own:');
export async function paintSky(root, light, getHub) {
  const skies = [...root.querySelectorAll('.shell > .sky')];
  if (!isOwn(light)) { for (const el of skies) el.querySelectorAll('canvas[data-sky]').forEach((c) => { if (light) c.dataset.sky = light; }); return; }
  const hub = await getHub(), r = await hub.store.get({ kind: 'photos', id: light.slice(4) }).catch(() => null);
  if (!r || r.deleted || !/^data:image\//.test(r.src || '')) return;
  for (const el of skies) { el.style.background = `url("${r.src}") center/cover`; el.querySelectorAll('canvas').forEach((c) => { c.hidden = true; }); }
}
let opened = false;
// which light to draw now, or null to follow the time of day
export function skyFor({ date, now = Date.now() }) {
  const b = banner();
  const due = (b.mode === 'open' && !opened) || (b.mode === 'day' && b.date !== date) || (b.mode === 'minutes' && now - b.at >= b.minutes * 60000);
  opened = true;
  if (due || (b.pick && !b.pool.includes(b.pick))) { b.pick = shuffle(b); b.at = now; b.date = date; save(b); }
  return b.mode === 'time' && !b.at ? null : b.pick;
}
