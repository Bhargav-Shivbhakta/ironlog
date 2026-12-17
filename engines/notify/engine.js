// The Notifications engine: the one place every app sends notifications through.
//   const n = createNotify({ now, tz, who, state, isDone, onDone, focusAt, sleepAt, delivery, onChange })
//   n.submit(notice)  n.tick()  n.plan()  n.act(id, 'done'|'snooze'|'later', arg)  n.observe(app, kind)  n.resolve(app, ref)  n.pauseToday(on)  n.settings.set(patch)
import { CFG, APPS, MIN, withDefaults, fromMin } from './config.js';
import * as core from './core.js';
import { dayKey } from './notice.js';
import { why, best } from './learn.js';
import { createDelivery } from './channels.js';

export function createNotify({ now = Date.now, tz = 'UTC', who = 'me', state, isDone, onDone, focusAt, sleepAt, delivery, onChange, horizonMs = 48 * 60 * MIN } = {}) {
  const st = state || core.newState(); st.settings = withDefaults(st.settings);
  const dv = delivery || createDelivery([]);
  let seq = 0;
  const env = { tz, who, settings: () => st.settings, isDone: (x) => (isDone ? !!isDone(x) : false), onDone, focusAt, sleepAt, ids: () => 'n' + (st.n = (st.n || 0) + 1) };
  const changed = () => { if (onChange) onChange(st); };

  async function fireScheduled(t) {   // messages the phone or server already rang: bring the state up to date without ringing again
    const due = Object.entries(st.scheduled).filter(([, s]) => s.fireAt <= t), times = [...new Set(due.map(([, s]) => s.fireAt))].sort((a, b) => a - b);
    const fired = [];
    for (const at of times) {            // the ids the phone already holds are handed back in plan order, so a button on that notification finds its message
      const queue = due.filter(([, s]) => s.fireAt === at).map(([id]) => id); queue.forEach((id) => delete st.scheduled[id]);
      fired.push(...core.step(st, at, { ...env, ids: () => queue.shift() || env.ids() }));
    }
    return fired;
  }
  async function replan() {                   // cancel what we planned and plan again from the current state (cheap: it is a dry run on a copy)
    await fireScheduled(now());
    if (!dv.pick() && !Object.keys(st.scheduled).length) return [];     // nobody to hand messages to: nothing to plan
    for (const id of Object.keys(st.scheduled)) { await dv.cancel(id, st.scheduled[id].via); delete st.scheduled[id]; }
    const sim = structuredClone(st), t0 = now(), end = t0 + horizonMs, penv = { ...env, ids: () => 'p' + t0 + '-' + ++seq }, out = [];
    for (let guard = 0; guard < 500; guard++) {
      const at = Object.values(sim.q).map((x) => x.at).filter((a) => a > t0 - 1).sort((a, b) => a - b)[0];
      if (at == null || at > end) break;
      out.push(...core.step(sim, Math.max(at, t0), penv));
    }
    for (const m of out) { if (m.fireAt <= t0) continue; const via = await dv.schedule(m); if (via) st.scheduled[m.id] = { fireAt: m.fireAt, items: m.items, via }; }
    return out;
  }
  const api = {
    state: st,
    settings: { get: () => st.settings, set: async (patch) => { st.settings = withDefaults({ ...st.settings, ...patch, quiet: { ...st.settings.quiet, ...(patch.quiet || {}) }, apps: { ...st.settings.apps, ...(patch.apps || {}) }, kinds: { ...st.settings.kinds, ...(patch.kinds || {}) } }); changed(); await replan(); return st.settings; } },
    async submit(raw) { const r = core.submit(st, raw, env, now()); changed(); if (r.status !== 'dupe') await replan(); return r; },
    // each minute, on open, and at midnight
    async tick() {
      const t = now(), rang = await fireScheduled(t), msgs = core.step(st, t, env);
      for (const m of msgs) await dv.send(m);
      core.prune(st, t, env); changed(); if (msgs.length) await replan();
      return [...rang, ...msgs];
    },
    plan: replan,
    async act(id, action, arg) { const r = core.act(st, id, action, arg, now(), env); if (r.ok) { changed(); await replan(); } return r; },
    observe(app, kind) { core.observe(st, app, kind, now(), env); changed(); },
    // a source app finished something elsewhere (ticked it in its own screen): drop it and take back anything planned
    async resolve(app, ref) {
      let any = false; for (const x of Object.values(st.q)) if (x.app === app && x.ref && ref && x.ref.id === ref.id) { delete st.q[x.id]; any = true; }
      if (any) { changed(); await replan(); } return any;
    },
    async pauseToday(on = true) { return api.settings.set({ pausedDay: on ? dayKey(now(), tz) : null }); },
    paused: () => st.settings.pausedDay === dayKey(now(), tz),
    inbox: () => st.inbox, counts: (day = dayKey(now(), tz)) => st.log[day] || null, days: () => st.log,
    pending: () => Object.values(st.q),
    // for the Settings sheet: every app with the kinds it has sent so far, the switches, and the time we learned for each kind
    catalog() {
      const s = st.settings, apps = {};
      for (const id of Object.keys(APPS)) apps[id] = { id, name: APPS[id].name, private: !!APPS[id].private, on: s.apps[id] !== false, kinds: [] };
      for (const [key, k] of Object.entries(st.kinds || {})) {
        const a = apps[k.app] || (apps[k.app] = { id: k.app, name: k.app, private: false, on: s.apps[k.app] !== false, kinds: [] }), b = best(st.learned, key, 0);
        a.kinds.push({ id: key, label: k.label, priority: k.priority, locked: k.priority === 'safety', on: s.kinds[key] !== false, usual: b.learned ? fromMin(b.min) : null });
      }
      return Object.values(apps).map((a) => ({ ...a, kinds: a.kinds.sort((x, y) => x.label.localeCompare(y.label)) }));
    }, why: (app, kind, priority = 'nudge') => why(st.learned, `${app}.${kind}`, priority === 'tip' ? CFG.defaults.tipAt : CFG.defaults.nudgeAt),
  };
  return api;
}
