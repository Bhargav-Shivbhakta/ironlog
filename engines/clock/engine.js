// The Clock engine, part 1: alarms, timers, snooze, the ring queue, the watcher tick, and the reminders the server rings.
import { createCore, DEFAULT_PREFS } from './core.js';
import * as AL from './alarms.js';
import * as TM from './timers.js';
import * as RG from './ring.js';
import * as PU from './push.js';
import { CFG } from './config.js';
import { snoozeLen, label as timeLabel } from './time.js';
import { addMore } from './engine-more.js';

export function createClock(d) {
  const C = createCore(d), { s, now, zone, store } = C;
  const E = { C, s };
  // the time format of the words the engine writes (toasts, world clock): the Hub's one Time setting when the door passes it (d.use24, core/ui/time-text.js
  // hour24: Auto follows the locale), so a toast never says 07:00 while the screen says 7:00 AM (launch A7); the Clock pref only without it (tests, tools)
  C.use24 = () => (typeof d.use24 === 'function' ? !!d.use24() : C.prefs().hour24 !== false);
  const prefs = () => C.prefs(), noun = () => (prefs().native.on ? 'Alarm' : 'Reminder');   // honest name until the phone alarm is on
  // ---- loading: a copy of the stored data in memory; the store tells us when it changes
  E.load = async () => {
    const doc = await store.get({ kind: 'settings', id: 'clock' }).catch(() => null);
    if (doc) Object.assign(s.doc, doc);
    s.alarms = (await store.query('alarms', [])).filter((a) => !a.deleted);
    s.sessions = (await store.query('focusSessions', [])).filter((x) => !x.deleted);
    s.fired = (await C.kv.get('clock.fired')) || {}; s.lastCheck = (await C.kv.get('clock.lastCheck')) || now();
    s.focus = s.doc.focusLive && s.doc.focusLive.phase ? s.doc.focusLive : (await C.kv.get('clock.focus')) || s.focus;
    s.loaded = true; return E;
  };
  // ---- alarms
  E.alarms = () => AL.byNext(s.alarms, now(), zone());
  E.next = () => AL.nextAlarm(s.alarms, now(), zone());
  E.saveAlarm = async (form, id) => {
    const old = id ? C.alarmById(id) : null;
    if (!old && s.alarms.length >= CFG.alarm.maxAlarms) return { error: 'limit', message: 'That is the most reminders Clock keeps (' + CFG.alarm.maxAlarms + '). Delete one first.' };
    const r = AL.normalise({ ...form, id: old ? old.id : C.id('a') }, old || {}); if (r.error) return r;
    const was = old ? { ...old } : null; await C.putAlarm(r.alarm); await E.arm();
    return C.res(old ? noun() + ' saved' : noun() + ' set ' + timeLabel(r.alarm.time, C.use24()), async () => { if (was) await C.putAlarm(was); else await C.dropAlarm(r.alarm.id); await E.arm(); }, { alarm: r.alarm });
  };
  E.toggleAlarm = async (id) => {
    const a = C.alarmById(id); if (!a) return null; const was = { ...a };
    await C.putAlarm({ ...a, on: !a.on, snoozedUntil: undefined }); await E.arm();
    return C.res(a.on ? noun() + ' off' : noun() + ' on', async () => { await C.putAlarm(was); await E.arm(); });
  };
  E.removeAlarm = async (id) => {
    const a = C.alarmById(id); if (!a) return null; const was = { ...a }; await C.dropAlarm(id); await E.arm();
    return C.res(noun() + ' deleted', async () => { await C.putAlarm(was); await E.arm(); });
  };
  E.skipDate = async (id, date) => {                                    // "skip this one": the alarm stays, that day does not ring
    const a = C.alarmById(id); if (!a) return null; const was = { ...a }; await C.putAlarm({ ...a, skip: [...new Set([...(a.skip || []), date])].sort() }); await E.arm();
    return C.res('Skipping ' + date, async () => { await C.putAlarm(was); await E.arm(); });
  };
  // ---- ringing: what is showing now and what waits behind it
  E.ringing = () => s.ring;
  E.preNudge = () => s.pre || null; E.clearPre = () => { s.pre = null; };
  const show = (r) => { if (s.ring) { if (!s.queue.some((q) => q.kind === r.kind && q.id === r.id)) s.queue.push(r); } else s.ring = r; C.emit(r.kind === 'alarm' ? 'alarm.fired' : 'timer.done', r.id); };
  E.tick = async () => {
    const t = now(), prevCheck = s.lastCheck; let did = false;
    const due = RG.checkDue(s.alarms, { now: t, lastCheck: s.lastCheck, fired: s.fired, zone: zone(), busy: !!s.ring });
    s.lastCheck = due.lastCheck; if (due.fire) {
      s.fired[due.key] = t; did = true; const a = due.fire, base = due.snooze ? a : AL.clearNags(a), w = AL.afterRing(base), again = AL.nagNext(due.snooze ? a : AL.clearSnoozes(base), due.at);
      if (again) await C.putAlarm(again); else if (a.snoozedUntil) await C.putAlarm(w); else if (AL.isOnce(a) || a.snoozes || a.nags) await C.putAlarm(AL.clearNags(AL.clearSnoozes(w)));
      show({ kind: 'alarm', id: a.id, title: a.label || (prefs().native.on ? 'Alarm' : 'Reminder'), time: a.time, sound: a.sound, at: due.at, key: due.key });
      await C.log('alarm', a.label || a.time, a.time);
    }
    const pre = RG.preDue(s.alarms, { now: t, lastCheck: prevCheck, fired: s.fired, zone: zone() });
    if (pre) { s.fired[pre.key] = t; did = true; s.pre = { id: pre.alarm.id, title: pre.alarm.label || noun(), time: pre.alarm.time, minutes: pre.minutes, at: t }; C.emit('alarm.pre', s.pre); }
    for (const x of RG.dueTimers(s.doc.timers, t)) { did = true; await E.saveTimers(s.doc.timers.map((y) => (y.id === x.id ? TM.finish(y) : y))); show({ kind: 'timer', id: x.id, title: x.name, at: x.endAt, sound: 'beep' }); await C.log('timer', x.name, ''); }
    if (did) { s.fired = RG.trimFired(s.fired, t); await C.kv.set('clock.fired', s.fired); }
    await C.kv.set('clock.lastCheck', s.lastCheck);
    await E.tickFocus(); return did;
  };
  const next = () => { s.ring = s.queue.shift() || null; return s.ring; };
  E.stopRing = async () => {
    const r = s.ring; if (!r) return null; next();
    if (r.kind === 'alarm') { const a = C.alarmById(r.id); if (a && (a.snoozedUntil || a.snoozes || a.nags)) await C.putAlarm(AL.clearNags(AL.clearSnoozes(AL.afterRing(a)))); await E.arm(); }
    return C.res(r.kind === 'alarm' ? noun() + ' stopped' : 'Timer stopped', null);
  };
  E.snooze = async (minutes) => {                                      // one tap; the length is remembered
    const r = s.ring; if (!r || r.kind !== 'alarm') return null; const a = C.alarmById(r.id), m = snoozeLen({ snooze: minutes != null ? minutes : (a && a.snooze) || prefs().snooze });
    if (a && !AL.canSnooze(a)) return { error: 'limit', message: 'No snoozes left. Stop it to turn it off.' };
    const was = a ? { ...a } : null; next(); if (!a) return null;
    await C.putAlarm({ ...a, snoozedUntil: now() + m * 60000, on: true, ...(a.snoozeMax ? { snoozes: (a.snoozes || 0) + 1 } : {}) }); await C.setPrefs({ snooze: m }); await C.log('snooze', a.label || a.time, m + ' min'); C.emit('alarm.snoozed', { id: a.id, minutes: m }); await E.arm();
    return C.res('Snoozed ' + m + ' min', async () => { await C.putAlarm(was); await E.arm(); }, { minutes: m });
  };
  E.timerMore = async (sec = 60) => {                                  // "1 min more" on a ringing timer
    const r = s.ring; if (!r || r.kind !== 'timer') return null; next();
    await E.saveTimers(s.doc.timers.map((t) => (t.id === r.id ? TM.addTime({ ...t, run: true, endAt: now(), rang: false }, sec, now()) : t))); await E.arm(); return C.res('+' + sec / 60 + ' min', null);
  };
  // ---- timers (labelled, several at once)
  E.timers = () => s.doc.timers || [];
  E.saveTimers = async (list) => { await C.saveDoc({ timers: list }); };
  E.addTimer = async ({ name, total, from, run = true }) => {
    const r = TM.make({ name, total, from, run }, now(), C.id('t')); if (r.error) return r;
    const before = E.timers(); await E.saveTimers([...before, r.timer]); await C.saveDoc({ recents: TM.remember(s.doc.recents, r.timer.name, r.timer.total) }); await E.arm();
    return C.res(r.timer.name + ' started', async () => { await E.saveTimers(before); await E.arm(); }, { timer: r.timer });
  };
  E.timerOp = async (id, op, arg) => {
    const before = E.timers(), t = before.find((x) => x.id === id); if (!t) return null;
    const f = { pause: () => TM.pause(t, now()), resume: () => TM.start(t, now()), restart: () => TM.restart(t, now()), add: () => TM.addTime(t, arg || 60, now()) }[op]; if (!f) return null;
    if (op === 'delete') return null; await E.saveTimers(before.map((x) => (x.id === id ? f() : x))); await E.arm();
    return C.res(op === 'pause' ? 'Paused' : op === 'resume' ? 'Running' : op === 'add' ? '+' + Math.round((arg || 60) / 60) + ' min' : 'Restarted', async () => { await E.saveTimers(before); await E.arm(); });
  };
  E.removeTimer = async (id) => { const before = E.timers(); if (!before.some((x) => x.id === id)) return null; await E.saveTimers(before.filter((x) => x.id !== id)); await E.arm(); return C.res('Timer removed', async () => { await E.saveTimers(before); await E.arm(); }); };
  // ---- the reminders the server rings (push) and the native alarms
  E.plan = () => PU.planReminders({ alarms: s.alarms, timers: E.timers(), focus: s.focus, bed: E.bedReminder ? E.bedReminder() : null, now: now(), zone: zone(), snoozeMin: prefs().snooze, actions: prefs().actions !== false });
  E.arm = async () => {
    const p = prefs(), plan = E.plan(); let existing = [];
    try { existing = await store.query('reminders', []); } catch { /* not signed in: nothing to arm */ }
    const dif = p.push.on ? PU.diff(existing, plan) : PU.diff(existing, []);
    for (const r of dif.put) await store.create('reminders', C.clean(r), { id: r.id });
    for (const id of dif.cancel) await store.update({ kind: 'reminders', id }, { state: 'cancelled' }).catch(() => {});
    if (p.native.on && C.ext.native) { try { await C.ext.native.sync(plan, p.native.mode); } catch (e) { C.emit('push.statusChanged', { ok: false, why: 'native' }); } }
    return { put: dif.put.length, cancel: dif.cancel.length };
  };
  addMore(E, C);
  return E;
}
export { DEFAULT_PREFS };
