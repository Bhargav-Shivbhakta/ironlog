// Kroger cart (US, Kroger-family stores) through our own Cloud Functions (functions/grocery-kroger.js). The browser never sees a key or a token: it sends item
// names to the functions and gets product matches back; the person picks what goes in the cart. Off until switched on; checkout stays in Kroger's app.
import { ic, esc, btn, note, list, blockBtn, money2, info } from './html.js';

let port = null;                                   // the host's callable door: (name, data) => Promise (setKrogerCall, or model.kroger)
export const setKrogerCall = (fn) => { port = fn; };
const caller = (m) => m.kroger || port;
const SAY = { 'kroger.off': 'The Kroger cart is not available yet.', 'kroger.reauth': 'Kroger signed you out. Connect again.', 'kroger.down': 'Kroger did not answer. Try again in a moment.', 'kroger.rateLimited': 'Too many tries. Wait a little and try again.',
  'rate.limited': 'Too many tries. Wait a little and try again.', 'input.invalid': 'Check what you typed and try again.', 'auth.required': 'Sign in again to use this.', 'auth.emailUnverified': 'Confirm your email first, then try again.' };
export const sayError = (e) => SAY[(e && e.details && e.details.code) || (e && e.message)] || (typeof navigator !== 'undefined' && navigator.onLine === false ? 'You are offline.' : 'That did not work. Share the list as text instead.');

export const prefs = (m) => ({ on: false, locationId: '', storeName: '', ...(m.D.s.kroger || {}) });
const save = async (m, patch) => { await m.g.saveSettings({ kroger: { ...prefs(m), ...patch } }); await m.load(); };

export function krogerSheet(m, X) {
  const K = X.kr || {}, p = prefs(m), err = K.error ? `<p class="note warn" role="alert">${esc(K.error)}</p>` : '';
  const off = `<div class="inline-actions">${btn('g.kroff', 'Switch off', 'btn--plain')}${K.connected ? btn('g.krgone', 'Disconnect Kroger', 'btn--dangerplain', 'x') : ''}</div>`;
  if (!p.on) return { t: 'Kroger cart', sub: 'US Kroger-family stores', b: info('Privacy', 'You sign in on Kroger’s page. This app never sees your password.') + err, f: blockBtn('g.kron', 'Switch on', 'btn--primary', 'check') };
  if (K.busy) return { t: 'Kroger cart', b: `<div class="busy" role="status">${ic('refresh-cw')}<p>Asking Kroger…</p></div>` };
  if (K.ask === 'gone') return { t: 'Kroger cart', sub: 'Disconnect?', b: note('You will need to sign in to Kroger again to use the cart.'), f: blockBtn('g.krgoneyes', 'Disconnect', 'btn--dangerplain', 'x') + blockBtn('g.krkeep', 'Keep connected', 'btn--neutral') };
  if (K.ask === 'add') return { t: 'Kroger cart', sub: p.storeName, b: note('Add ' + K.matches.filter((x) => x.on).length + ' to your Kroger cart? This cannot be undone here. Remove items in Kroger’s app.'), f: blockBtn('g.kraddyes', 'Add to Kroger cart', 'btn--primary', 'shopping-basket') + blockBtn('g.krkeep', 'Go back', 'btn--neutral') };
  if (!K.available) return { t: 'Kroger cart', b: err + (K.error ? '' : note('Not available yet.')) + off };
  if (!K.connected) return { t: 'Kroger cart', sub: 'Not connected', b: err + off, f: blockBtn('g.krconnect', 'Connect Kroger', 'btn--primary', 'link') };
  if (K.added != null) return { t: 'Kroger cart', sub: p.storeName, b: `<div class="donebox">${ic('circle-check')}<div><b class="t-headline">${K.added} ${K.added === 1 ? 'item' : 'items'} added</b><p class="wsub">Check out in Kroger’s app or website. Kroger does not let this app read your cart.</p></div></div>` + off, f: blockBtn('g.sheet|send', 'Back', 'btn--neutral') };
  if (K.matches) {
    const picked = K.matches.filter((x) => x.on).length;
    return { t: 'Check what Kroger found', sub: p.storeName + ' · nothing is added until you say so',
      b: err + list(K.matches.map((x, i) => `<div class="row cap-row"><button type="button" class="tick" data-act="g.krt|${i}" aria-pressed="${x.on}" aria-label="Add ${esc(x.product)}"><span>${ic('check')}</span></button><span class="row-text"><span class="row-title">${esc(x.product)}</span><span class="row-sub">For ${esc(x.name)} · ${x.qty}${x.size ? ' × ' + esc(x.size) : ''}${x.price ? ' · ' + money2(x.price) + ' each' : ''}</span></span></div>`)) +
        (K.missed.length ? note('Not found: ' + esc(K.missed.join(', ')) + '. Add these by hand.') : '') + note('Check labels for allergens.'),
      f: picked ? blockBtn('g.kradd', 'Add ' + picked + ' to Kroger cart', 'btn--primary', 'shopping-basket') : '' };
  }
  const stores = K.stores ? (K.stores.length ? list(K.stores.map((s) => `<button type="button" class="row" data-act="g.krstore|${esc(s.id)}"><span class="row-text"><span class="row-title">${esc(s.name)}</span><span class="row-sub">${esc(s.address)}</span></span>${s.id === p.locationId ? ic('check', 'icon--s') : ''}</button>`)) : note('No Kroger-family store near that ZIP code.')) : '';
  return { t: 'Kroger cart', sub: p.storeName || 'Pick your store', b: err + `<label class="field"><span class="field-label">ZIP code to find stores</span><input class="input" id="kr-zip" inputmode="numeric" maxlength="5" autocomplete="postal-code" aria-label="ZIP code"></label><div class="inline-actions">${btn('g.krfind', 'Find stores', 'btn--neutral', 'search')}</div>` + stores + off,
    f: p.locationId ? blockBtn('g.krmatch', 'Find my list at Kroger', 'btn--primary', 'search') : '' };
}

export async function krogerStatus(m, X) {
  X.kr = {}; if (!prefs(m).on) return;
  const call = caller(m); if (!call) return;
  try { const r = await call('krogerStatus', {}); X.kr = { available: !!r.available, connected: !!r.connected }; } catch (e) { X.kr = { error: sayError(e) }; }
}
// items: the open lines of the store being sent [{name, qty}]
export function krogerActions(api, items) {
  const { m } = api, X = () => api.X;
  const run = async (fn) => { const K = X().kr; K.busy = true; K.error = null; api.redraw(); try { await fn(K, caller(m)); } catch (e) { K.error = sayError(e); if (e && e.details && e.details.code === 'kroger.reauth') K.connected = false; } K.busy = false; api.redraw(); };
  return {
    'g.kron': async () => { await save(m, { on: true }); await krogerStatus(m, X()); api.redraw(); },
    'g.kroff': async () => { await save(m, { on: false }); X().kr = {}; api.redraw(); },
    'g.krconnect': () => run(async (K, call) => { const r = await call('krogerConnect', {}); if (!/^https:\/\/api(-ce)?\.kroger\.com\//.test(r.url || '') ) throw new Error('bad url'); (m.go || ((u) => window.location.assign(u)))(r.url); }),
    'g.krgone': () => { X().kr.ask = 'gone'; api.redraw(); },
    'g.krkeep': () => { X().kr.ask = null; api.redraw(); },
    'g.krgoneyes': () => run(async (K, call) => { K.ask = null; await call('krogerDisconnect', {}); K.connected = false; K.matches = null; K.stores = null; K.added = null; }),
    'g.krfind': () => { const zip = String((document.getElementById('kr-zip') || {}).value || '').trim(); if (!/^\d{5}$/.test(zip)) { X().kr.error = 'A ZIP code has five digits.'; return api.redraw(); } return run(async (K, call) => { K.stores = (await call('krogerStores', { zip })).stores; }); },
    'g.krstore': async (id) => { const s = (X().kr.stores || []).find((x) => x.id === id); if (!s) return; await save(m, { locationId: s.id, storeName: s.name }); api.redraw(); },
    'g.krmatch': () => run(async (K, call) => { const r = await call('krogerMatch', { locationId: prefs(m).locationId, items: items().slice(0, 40) }); K.matches = r.matches.map((x) => ({ ...x, on: true })); K.missed = r.missed || []; }),
    'g.krt': (i) => { const x = X().kr.matches[+i]; x.on = !x.on; api.redraw(); },
    'g.kradd': () => { X().kr.ask = 'add'; api.redraw(); },
    'g.kraddyes': () => run(async (K, call) => { K.ask = null; const r = await call('krogerAdd', { items: K.matches.filter((x) => x.on).map((x) => ({ upc: x.upc, quantity: x.qty })) }); K.added = r.added; K.matches = null; }),
  };
}
