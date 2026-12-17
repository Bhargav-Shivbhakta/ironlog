// The engine's pure core. State is plain JSON; every function takes the state, the moment and the environment.
// env = { tz, settings (read at call time), isDone(notice) (asks the source app), focusAt(ms), sleepAt(ms), onDone(notice), ids() }
import { CFG, MIN, rank, fromMin, withDefaults } from './config.js';
import { normalize, dayKey, kindKey, fullText } from './notice.js';
import { check } from './gate.js';
import { group, compose, windowFor, classOf } from './bundle.js';
import { best, record, keyOf } from './learn.js';
import { minuteOf } from './windows.js';
import { assertLockSafe } from './privacy.js';
import { addDays, zonedToEpoch } from '../time/civil.js';

export const newState = () => ({ q: {}, live: {}, seen: {}, log: {}, inbox: [], learned: {}, scheduled: {}, settings: withDefaults(), n: 0, kinds: {} });
export function dayLog(st, day) {
  return st.log[day] || (st.log[day] = { submitted: 0, messages: 0, bundled: 0, sent: { safety: 0, due: 0, nudge: 0, tip: 0 }, dropped: {}, held: 0 });
}
const settingsOf = (env) => withDefaults(env.settings());
const ctx = (st, env, t) => ({ now: t, tz: env.tz, settings: settingsOf(env), isDone: env.isDone, focus: env.focusAt ? env.focusAt(t) : null, sleep: env.sleepAt ? env.sleepAt(t) : null, day: dayLog(st, dayKey(t, env.tz)) });

// the time a flexible notice rings: the person's learned time on its day, kept inside [earliest, deadline]
export function place(n, st, env, t) {
  if (!n.flex) return n.at;
  const dflt = n.priority === 'tip' ? CFG.defaults.tipAt : CFG.defaults.nudgeAt, b = best(st.learned, kindKey(n), dflt);
  const day = dayKey(Math.max(n.earliest, t), env.tz), want = zonedToEpoch(day, fromMin(b.min), env.tz);
  return Math.max(n.earliest, Math.min(want, n.deadline - 15 * MIN));
}
export function submit(st, raw, env, t) {
  const n = normalize(raw, { now: t, tz: env.tz, who: env.who, ids: env.ids });
  if (st.seen[n.key]) return { status: 'dupe', id: n.id };
  const kk = kindKey(n), human = n.kind.replace(/[-_.]+/g, ' ').replace(/^./, (x) => x.toUpperCase());
  st.kinds = st.kinds || {}; st.kinds[kk] = { app: n.app, kind: n.kind, label: n.kindLabel || (st.kinds[kk] && st.kinds[kk].label) || human, priority: n.priority };   // what the Settings sheet can list
  const old = Object.values(st.q).find((x) => x.key === n.key);
  if (old) { Object.assign(old, { ...n, id: old.id, snoozes: old.snoozes }); old.at = place(old, st, env, t); return { status: 'updated', id: old.id, at: old.at }; }
  n.at = place(n, st, env, t); st.q[n.id] = n; dayLog(st, dayKey(t, env.tz)).submitted++;
  return { status: 'queued', id: n.id, at: n.at };
}
const drop = (st, n, why, t, env) => { delete st.q[n.id]; const d = dayLog(st, dayKey(t, env.tz)); d.dropped[why] = (d.dropped[why] || 0) + 1; };

// Decide everything that is ready at `t`. Returns the messages to send now.
export function step(st, t, env) {
  const ready = Object.values(st.q).filter((n) => n.at <= t).sort((a, b) => rank(a.priority) - rank(b.priority) || a.at - b.at || a.id.localeCompare(b.id));
  if (!ready.length) return [];
  const pass = [], pulled = new Set();
  const tryNotice = (n) => {
    const c = ctx(st, env, t), r = check(n, c);
    if (r.drop) return drop(st, n, r.drop, t, env);
    if (r.hold) { n.at = r.hold; if (r.extend) n.deadline = Math.max(n.deadline, r.hold + 24 * 60 * MIN); n.held = (n.held || 0) + 1; dayLog(st, dayKey(t, env.tz)).held++; return; }
    if (n.priority === 'nudge' || n.priority === 'tip') { if (!n.again) c.day.sent[n.priority]++; }   // count as we go so the cap holds inside one step
    else c.day.sent[n.priority]++;
    pass.push(n); pulled.add(n.id);
  };
  for (const n of ready) tryNotice(n);
  // bundle lookahead: soft notices and due notices a little later than now join the ones going out
  const classes = new Set(pass.map(classOf).filter((k) => !k.startsWith('safety')));
  if (classes.size) {
    const early = Object.values(st.q).filter((n) => n.at > t && classes.has(classOf(n)) && n.at - t <= windowFor(n) * MIN).sort((a, b) => rank(a.priority) - rank(b.priority) || a.at - b.at);
    for (const n of early) tryNotice(n);
  }
  const s = settingsOf(env), out = [];
  for (const g of group(pass)) {
    const msg = compose(g, { id: env.ids(), t, tz: env.tz, tone: s.tone, showTitles: s.showTitles, snoozeMin: CFG.snooze.default });
    assertLockSafe(msg, g.items);
    const d = dayLog(st, dayKey(t, env.tz)); d.messages++; if (msg.bundle) d.bundled += g.items.length;
    for (const n of g.items) { delete st.q[n.id]; st.seen[n.key] = t; st.live[n.id] = n; }
    st.inbox.unshift({ id: msg.id, at: t, items: g.items.map((n) => ({ id: n.id, app: n.app, kind: n.kind, ref: n.ref, link: n.link, actions: n.actions, ...fullText(n, s.tone) })) });
    out.push(msg);
  }
  st.inbox.length = Math.min(st.inbox.length, CFG.keep.inbox);
  return out;
}
const itemsOf = (st, id) => { const m = st.inbox.find((x) => x.id === id); return m ? m.items.map((i) => st.live[i.id]).filter(Boolean) : st.live[id] ? [st.live[id]] : st.q[id] ? [st.q[id]] : []; };
const nextAt = (min, t, tz) => { const day = dayKey(t, tz); let ms = zonedToEpoch(day, fromMin(min), tz); if (ms <= t + MIN) ms = zonedToEpoch(addDays(day, 1), fromMin(min), tz); return ms; };

// A button on a notification or in the app. id = a message id or a notice id. -> {ok, ids, reason?, at?}
export function act(st, id, action, arg, t, env) {
  const list = itemsOf(st, id); if (!list.length) return { ok: false, reason: 'unknown' };
  if (action === 'done') {
    for (const n of list) { if (env.onDone) env.onDone(n); st.learned = record(st.learned, kindKey(n), minuteOf(t, env.tz)); n.done = t; delete st.q[n.id]; }
    return { ok: true, ids: list.map((n) => n.id) };
  }
  if (action !== 'snooze' && action !== 'later') return { ok: false, reason: 'action' };
  if (list.some((n) => !n.actions.includes(action))) return { ok: false, reason: 'not-offered' };
  const res = []; let at = 0;
  for (const n of list) {
    if (action === 'snooze') {
      const min = CFG.snooze.options.includes(+arg) ? +arg : CFG.snooze.default;
      if (n.snoozes >= CFG.snooze.max) return { ok: false, reason: 'max' };
      n.snoozes++; at = t + min * MIN; n.deadline = Math.max(n.deadline, at + 30 * MIN);
    } else {
      const learned = best(st.learned, kindKey(n), 0), want = learned.learned ? nextAt(learned.min, t, env.tz) : t + CFG.later.fallbackMin * MIN;
      at = Math.min(want, n.deadline - CFG.later.margin * MIN); if (at <= t + MIN) return { ok: false, reason: 'too-late' };
    }
    n.at = at; n.again = true; n.flex = false; delete st.seen[n.key]; st.q[n.id] = n; res.push(n.id);
  }
  return { ok: true, ids: res, at };
}
// The person did the thing without a notification (opened the app and logged it): that is a sample of their habit too.
export const observe = (st, app, kind, t, env) => { st.learned = record(st.learned, keyOf(app, kind), minuteOf(t, env.tz)); };
export function prune(st, t, env) {
  const old = t - CFG.keep.sentDays * 86400000;
  for (const k of Object.keys(st.seen)) if (st.seen[k] < old) delete st.seen[k];
  for (const k of Object.keys(st.live)) if ((st.live[k].born || 0) < old) delete st.live[k];
  const days = Object.keys(st.log).sort(); while (days.length > CFG.keep.logDays) delete st.log[days.shift()];
}
