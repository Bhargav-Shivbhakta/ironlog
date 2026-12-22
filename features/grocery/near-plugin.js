// "Remind me at the store" while the app is open. The person saves a store's place by standing in it; the places stay on this phone (localStorage, never
// synced or sent). Within 200 m of one with something to buy, one reminder per store every 3 hours. With the app closed a web page gets no location: the
// native app's job (native/ios/grocery.md).
import { ic, esc, btn, list, note, info } from './html.js';
import { cfg } from './family-config.js';
import * as Ln from '../../engines/grocery/lines.js';
import { toast } from '../../core/ui/toast.js';
import { placeToast } from '../toast-place.js';

const KEY = 'grocery.near';
export const RADIUS = 200, QUIET = 3 * 3600e3;
export const metres = (a, b) => { const r = Math.PI / 180, x = (b.lng - a.lng) * r * Math.cos(((a.lat + b.lat) / 2) * r), y = (b.lat - a.lat) * r; return Math.hypot(x, y) * 6371000; };
// the store to remind about now, or null: the closest saved one in reach (a fix worse than 500 m proves nothing) that has not been said lately
export function dueStore(state, at, now, count) {
  if (!state.on || !(at.accuracy <= 500)) return null;
  const hit = Object.entries(state.spots || {}).map(([store, p]) => ({ store, m: metres(at, p) })).filter((x) => x.m <= RADIUS && !((state.said || {})[x.store] > now - QUIET)).sort((a, b) => a.m - b.m).find((x) => count(x.store) > 0);
  return hit ? { store: hit.store, n: count(hit.store) } : null;
}
const read = () => { try { return { on: false, spots: {}, said: {}, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return { on: false, spots: {}, said: {} }; } };
const write = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode: this visit only */ } };
const geo = () => (typeof navigator !== 'undefined' && navigator.geolocation) || null;

function nearSheet(m, X) {
  const s = read(), stores = (X.nearStores || []).filter((n) => n !== 'Other');
  if (!geo()) return { t: 'Store reminders', b: note('This device does not share its location.') };
  return { t: 'Store reminders', sub: 'While this app is open',
    b: `<label class="row"><span class="row-text"><span class="row-title">Remind me at a store</span></span><input type="checkbox" class="toggle" role="switch" data-chg="g.nearon"${s.on ? ' checked' : ''} aria-label="Remind me at a store"></label>` +
      info('Privacy', 'Your location and saved places stay on this phone.') + (X.nearErr ? `<p class="note warn" role="alert">${esc(X.nearErr)}</p>` : '') +
      (stores.length ? list(stores.map((n) => `<div class="row"><span class="row-lead" aria-hidden="true">${ic('map-pin')}</span><span class="row-text"><span class="row-title">${esc(n)}</span><span class="row-sub">${s.spots[n] ? 'Place saved' : 'No place yet'}</span></span>` +
        (s.spots[n] ? btn('g.nearforget|' + esc(n), 'Forget', 'btn--plain') : btn('g.nearhere|' + esc(n), 'I’m here now', 'btn--secondary')) + '</div>')) : note('Give your products a store first.')) };
}

let watching = null;
function actions(api) {
  const { m } = api;
  const stop = () => { if (watching != null && geo()) geo().clearWatch(watching); watching = null; };
  const onFix = async (pos) => {
    const s = read(), c = pos.coords; if (!s.on) return stop();
    const { lines, products } = await m.g.overview(), count = (store) => lines.filter((x) => !Ln.isBought(x) && Ln.itemStore(x, products) === store).length;
    const due = dueStore(s, { lat: c.latitude, lng: c.longitude, accuracy: c.accuracy }, Date.now(), count); if (!due) return;
    write({ ...s, said: { ...s.said, [due.store]: Date.now() } });
    const text = due.n + (due.n === 1 ? ' thing' : ' things') + ' to buy at ' + due.store;
    toast({ message: text, action: { label: 'Show list', run: () => api.show('list') } }); placeToast();
    if (document.hidden && cfg.notify) cfg.notify('Grocery', text, { kind: 'near', link: '#grocery-list' });   // the shell's notification service, when this person has it on
  };
  const start = () => { stop(); if (read().on && geo()) watching = geo().watchPosition((p) => onFix(p).catch((e) => console.error(e)), () => {}, { enableHighAccuracy: false, maximumAge: 60000, timeout: 30000 }); };
  const here = () => new Promise((ok, no) => geo().getCurrentPosition(ok, no, { enableHighAccuracy: true, timeout: 15000 }));
  if (typeof window !== 'undefined' && geo() && read().on) setTimeout(start, 3000);
  api.nearStart = start;
  return {
    'g.nearhere': async (store) => { const X = api.X; X.nearErr = null;
      try { const c = (await here()).coords; if (!(c.accuracy <= 500)) throw new Error('vague'); const s = read(); write({ ...s, on: true, spots: { ...s.spots, [store]: { lat: +c.latitude.toFixed(5), lng: +c.longitude.toFixed(5) } }, said: { ...s.said, [store]: Date.now() } }); start(); }
      catch (e) { X.nearErr = e && e.code === 1 ? 'Location is blocked for this app. Allow it in your browser’s settings.' : 'Could not find where you are. Try again near a window or door.'; }
      api.redraw(); },
    'g.nearforget': (store) => { const s = read(); delete s.spots[store]; write(s); api.redraw(); },
  };
}

export default {
  sheets: { near: nearSheet },
  prep: { near: async (m, X) => { X.nearErr = null; X.nearStores = [...new Set([...(m.D.stores || []), ...Object.keys(read().spots)])]; } },
  more: [['g.near', 'map-pin', 'Store reminders', 'A nudge when you are at a store']],
  actions: (api) => ({ 'g.near': () => api.show('near'), ...actions(api) }),
  changes: (api) => ({ 'g.nearon': (_, on) => { write({ ...read(), on: !!on }); api.nearStart(); api.redraw(); } }),
};
