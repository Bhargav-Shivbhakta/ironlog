// "Switch person" (CEO 2026-12-21): an option the household turns on in Settings, off by default. When it is on, choosing the other
// person really shows their Today: every app reads (and, where they allow it, changes) their records, through the same store and
// the same sharing rules. Household records stay as they are; what is never shared stays closed.
import { KINDS } from '../../data/kinds.js';
import * as P from './prefs-store.js';
import { escapeHTML as esc } from '../../core/widgets/frame.js';

const REF = { kind: 'settings', id: 'switchPerson', owner: null };      // households/{hid}/settings/switchPerson

export async function readSwitch(store) {
  try { const r = await store.get(REF); if (r && !r.deleted) P.set('switchPerson', r.on ? '1' : '0'); } catch { /* no household: the device's own choice stands */ }
  return P.get('switchPerson') === '1';
}
export async function writeSwitch(store, on) {
  P.set('switchPerson', on ? '1' : '0'); if (!on) P.set('viewAs', null);
  try { await store.create('settings', { on: !!on }, { id: REF.id, owner: null }); } catch { /* no household yet: kept on this device */ }
}

const shut = () => Object.assign(new Error('That is private to them.'), { code: 'permission-denied' });
// the data store as seen while looking at `uid`: "my own" records become theirs
export function viewStore(store, uid) {
  // -> the owner to ask for, or false when the kind is never shared
  const owner = (kind, o) => {
    const k = KINDS[kind];
    if (o !== undefined || !k || k.scope === 'H') return o;
    return k.share === 'never' ? false : uid;
  };
  // the weather choice and place belong to whoever holds the screen, not to the person being looked at
  const mine = (r) => r.kind === 'settings' && /^(weather|place|look(-icons|-photo|-apps)?)$/.test(r.id || '');
  const at = (r) => { if (mine(r)) return r; const o = owner(r.kind, r.owner); if (o === false) throw shut(); return { ...r, owner: o }; };
  const opts = (kind, o) => { const w = owner(kind, o.owner); return w === false ? false : { ...o, owner: w }; };
  return {
    ...store, _backend: undefined, me: () => uid,
    get: async (r, o = {}) => (!mine(r) && owner(r.kind, r.owner) === false ? null : store.get(at(r), o)),
    query: async (kind, where = [], o = {}) => { const x = opts(kind, o); return x === false ? [] : store.query(kind, where, x); },
    watch: (kind, where, cb, o = {}) => { const x = opts(kind, o); return x === false ? () => {} : store.watch(kind, where, cb, x); },
    create: async (kind, data, o = {}) => { const x = mine({ kind, id: o.id }) ? o : opts(kind, o); if (x === false) throw shut(); return store.create(kind, data, x); },
    update: async (r, f) => store.update(at(r), f), softDelete: async (r) => store.softDelete(at(r)), restore: async (r) => store.restore(at(r)),
    hardDelete: async (r) => store.hardDelete(at(r)), increment: async (r, f, n) => store.increment(at(r), f, n),
    batch: async (ops) => store.batch(ops.map((o) => { if (o.op === 'create') { const w = owner(o.kind, o.owner); if (w === false) throw shut(); return { ...o, owner: w }; } return { ...o, ref: at(o.ref) }; })),
  };
}
// the identity the screen shows while looking at them: their name up front, me as the other one
export function viewIdentity(identity) {
  return { ...identity, me: () => identity.partner() || identity.me(), partner: () => identity.me() };
}
// the bar over the screen while their day is showing
export function viewBar(root, name, more = '') {
  root.insertAdjacentHTML('afterbegin', `<div class="view-bar" role="status"><span>Showing ${esc(name)}’s day${more ? `.${more}` : ''}</span><button type="button" class="btn btn--primary btn--s" data-act="view.back">Back to me</button></div>`);
}
// the household's record, read after the first screen: if it differs from this device's copy, follow it
export async function followSwitch({ store, was, viewing, people, clearScreen, win, app }) {
  const on = await readSwitch(store); if (on === was) return;
  people.on = on;
  if (!on && viewing) { await clearScreen(); win.location.reload(); } else app.render();
}
