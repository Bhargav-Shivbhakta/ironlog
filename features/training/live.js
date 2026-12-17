// Live Activity hooks for the gym (training-ten #27): the rest timer with the next set on the lock screen and Dynamic Island, and a live workout.
// The web side only describes WHAT to show; the iPhone app (native/ios, ActivityKit) draws it and keeps the timer running when the app is swiped away,
// because the payload carries an end time, not a counter. Contract (to be built in native/ios as plugin `HHLiveActivity`; no-op in a browser):
//   start({kind: 'training', payload}) -> {id}      update({id, payload})      end({id})
//   payload = {phase: 'rest'|'workout', restEndsAt?: ms epoch, restTotalSec?, setsDone, setsTotal, nextSet?: 'Set 3 of 4', startedAt: ms epoch}
// Privacy: no weights, no body data; exercise names only if the person turned names on (SECURITY: lock-screen text stays generic).
export function payloadFor(S, { names = false, now = Date.now() } = {}) {
  if (!S || S.restDay || S.saved) return null;
  const done = S.ex.filter((e) => !e.removed && !e.skip).reduce((n, e) => n + e.sets.filter((s) => s.d).length, 0), total = S.ex.filter((e) => !e.removed && !e.skip).reduce((n, e) => n + e.sets.length, 0);
  if (!S.startedAt || done === 0 && !S.rest.on) return null;
  const cur = S.ex[S.cur], nxt = cur && cur.sets.findIndex((s) => !s.d);
  const nextSet = cur && nxt >= 0 ? (names ? cur.name + ' · ' : '') + 'Set ' + (nxt + 1) + ' of ' + cur.sets.length : null;
  if (S.rest.on && S.rest.endAt > now) return { phase: 'rest', restEndsAt: S.rest.endAt, restTotalSec: S.rest.total, setsDone: done, setsTotal: total, nextSet, startedAt: S.startedAt };
  return { phase: 'workout', setsDone: done, setsTotal: total, nextSet, startedAt: S.startedAt };
}
// native: {start, update, end} or null. sync(S) is cheap: it only calls native when the payload changed.
export function createLive({ native, names = () => false, now = Date.now }) {
  let id = null, last = '', busy = Promise.resolve();
  const run = (fn) => { busy = busy.then(fn).catch(() => {}); return busy; };
  return {
    available: () => !!native,
    sync(S) {
      if (!native) return busy;
      const p = payloadFor(S, { names: names(), now: now() }), key = JSON.stringify(p);
      if (key === last) return busy; last = key;
      return run(async () => { if (!p) { if (id) { const i = id; id = null; await native.end({ id: i }); } return; } if (!id) { const r = await native.start({ kind: 'training', payload: p }); id = r && r.id; } else await native.update({ id, payload: p }); });
    },
    end() { last = ''; return run(async () => { if (id) { const i = id; id = null; await native.end({ id: i }); } }); },
  };
}
// the bridge the iPhone app injects: Capacitor plugin HHLiveActivity (not present in a browser)
export const nativeLive = () => (typeof window !== 'undefined' && window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.HHLiveActivity) || null;
