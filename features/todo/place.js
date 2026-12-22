// Location reminders while Home Hub is open: watches this device's position only while some open task has a place and the page is in view.
// Permission is asked by the person's own tap ("Use where I am"), never by the watcher.
import { crossings, waiting, placeWords } from '../../engines/todo/places.js';

const KEY = 'todo.places.state';
export const here = (nav = navigator) => new Promise((ok, no) => {
  if (!nav.geolocation) return no(new Error('This device cannot tell where it is.'));
  nav.geolocation.getCurrentPosition((p) => ok({ lat: p.coords.latitude, lon: p.coords.longitude, accuracy: p.coords.accuracy }),
    (e) => no(new Error(e.code === 1 ? 'Location is not allowed. Allow it in your phone settings, then try again.' : 'Where you are could not be found. Try again.')), { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
});
export function createPlaceWatch({ engine, kv = null, onHit, nav = globalThis.navigator, doc = globalThis.document }) {
  let id = null, state = null;
  const stop = () => { if (id != null) nav.geolocation.clearWatch(id); id = null; };
  async function fix(p) {
    if (!state) { try { state = (kv && await kv.get(KEY)) || {}; } catch { state = {}; } }
    const r = crossings(engine.tasks(), { lat: p.coords.latitude, lon: p.coords.longitude, accuracy: p.coords.accuracy }, state); state = r.state;
    if (kv) Promise.resolve(kv.set(KEY, state)).catch(() => {});
    for (const t of r.hits) onHit(t, placeWords(t.place));
  }
  async function sync() {
    if (!nav || !nav.geolocation) return;
    const wanted = !doc.hidden && waiting(engine.tasks()).length > 0;
    if (!wanted) return stop();
    if (id != null) return;
    let ok = true; try { ok = !nav.permissions || (await nav.permissions.query({ name: 'geolocation' })).state === 'granted'; } catch { /* older browser: watch */ }
    if (ok && id == null) id = nav.geolocation.watchPosition((p) => fix(p).catch(() => {}), () => {}, { enableHighAccuracy: false, maximumAge: 30000 });
  }
  doc.addEventListener('visibilitychange', () => sync());
  return { sync, stop, watching: () => id != null };
}
