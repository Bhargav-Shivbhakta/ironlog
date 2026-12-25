// The one Notifications engine of the shell (engines/notify), made on first use. Every app sends its notices here and nowhere else:
//   const n = await h.notify();                         the engine (submit, tick, plan, act, resolve, settings, inbox)
//   const send = h.notifier('water');                   a small sender for an app that only has a title and a body: send(title, body, {kind, priority, at, ref, link});
//                                                       send.requestPermission() asks for permission (engines/notify/permission.js): 'granted' | 'denied' | 'none'
// State is kept on the device (kv key `notify.state`). Delivery: the phone's own plugin when there is one (local), else a `reminders` record the server sends (push).
// `channels` (optional) replaces both: tests and the dev page pass a memory channel.

const STATE_KEY = 'notify.state', PUSHED_KEY = 'notify.pushed';
// id -> the record last written for it (only the last 200 are kept)
const memo = new WeakMap();
function pushed(h) { if (!memo.has(h)) memo.set(h, Promise.resolve(h.kv && h.kv.get ? h.kv.get(PUSHED_KEY) : null).catch(() => null).then((o) => new Map(o && typeof o === 'object' ? Object.entries(o) : []))); return memo.get(h); }
let saveT = 0;
function savePushed(h, m) { clearTimeout(saveT); saveT = setTimeout(() => { const e = [...m].slice(-200); if (h.kv && h.kv.set) Promise.resolve(h.kv.set(PUSHED_KEY, Object.fromEntries(e))).catch(() => {}); }, 300); }
export function channelsFor(h, N, { plugin = null, channels = null } = {}) {
  if (channels) return channels;
  const out = [], plug = plugin || (typeof globalThis !== 'undefined' && globalThis.Capacitor && globalThis.Capacitor.Plugins && globalThis.Capacitor.Plugins.HHReminders) || null;
  if (plug) out.push(N.localChannel(plug));
  // the server's reminder record: `users/{uid}/reminders/{id}`; the person's own record, never shared
  // Only a record that changed is written: every sync (Schedule, Chores, Calendar plan again after each change) asks for the whole day again, and an unchanged
  // reminder written again is 24 writes for one tap (LAUNCH A8, 2026-12-25). What was last written is kept on this device (kv `notify.pushed`), so a reload does not write again either.
  const write = async (path, rec) => { const id = path.slice(path.lastIndexOf('/') + 1), sig = JSON.stringify(rec), last = await pushed(h);
    if (last.get(id) === sig) return null;
    const r = rec.state === 'cancelled' ? await h.store.update({ kind: 'reminders', id }, { state: 'cancelled' }).catch(() => {}) : await h.store.create('reminders', rec, { id });
    last.set(id, sig); savePushed(h, last); return r; };
  out.push(N.pushChannel(write, { uid: h.me(), tz: h.tz, online: () => (typeof navigator === 'undefined' ? true : navigator.onLine !== false) }));
  return out;
}
export function createNotifyHost(h, o = {}) {
  let made = null;
  const get = () => (made || (made = (async () => {
    const N = await import('../../engines/notify/index.js');               // the engine loads the first time something is sent
    let saved = null; try { saved = await h.kv.get(STATE_KEY); } catch { /* a new device */ }
    const state = saved && saved.settings ? saved : N.newState(); let timer = 0;
    return N.createNotify({ now: h.now, tz: h.tz, who: h.me(), state, delivery: N.createDelivery(channelsFor(h, N, o)), isDone: o.isDone, onDone: o.onDone, focusAt: o.focusAt, sleepAt: o.sleepAt,
      onChange: (s) => { clearTimeout(timer); timer = setTimeout(() => { Promise.resolve(h.kv.set(STATE_KEY, JSON.parse(JSON.stringify(s)))).catch(() => {}); }, 200); } });
  })()));
  // for an app that has only words: one nudge (or due notice) at `at` (ms) or now. Returns the engine's answer.
  const ask = (o.requestPermission) || (async () => (await import('../../engines/notify/permission.js')).requestPermission({ plugin: o.plugin || null }));
  const notifier = (app) => Object.assign(async (title, body = '', x = {}) => (await get()).submit({ app, kind: x.kind || 'reminder', priority: x.priority || 'nudge', title, body, ...(x.at != null ? { at: x.at } : {}), ...(x.key ? { key: x.key } : {}), ...(x.ref ? { ref: x.ref } : {}), ...(x.link ? { link: x.link } : {}), ...(x.sensitive ? { sensitive: true } : {}) }), { requestPermission: () => ask() });
  return { notify: get, notifier, requestPermission: () => ask() };
}
