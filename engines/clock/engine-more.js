// The Clock engine, part 2: focus sessions, stopwatch, world clock, sleep and bedtime, settings (reminders on/off, native path), together, insights.
import * as FC from './focus.js';
import * as FL from './focuslog.js';
import * as SW from './stopwatch.js';
import * as CT from './cities.js';
import * as SL from './sleep.js';
import * as TG from './together.js';
import { CFG } from './config.js';
import { addDays, toZone } from '../time/civil.js';
import { DEFAULT_MODES } from './rules.js';
import { BRAND } from '../../core/brand.js';

export function addMore(E, C) {
  const { s, now, zone, ext } = C, today = C.today;
  // ---- focus: one running session at a time; it keeps END times, so a reload or a second device agrees
  const saveLive = () => C.saveFocusLive();
  E.focus = () => s.focus;
  E.focusMinutesToday = () => FL.minutesOn(s.sessions, today(), zone()) + (FC.running(s.focus) ? 0 : 0);
  E.focusMeter = () => FL.meter(E.focusMinutesToday(), FL.goalOf(s.doc.focusGoal));
  E.startFocus = async (o = {}) => {
    if (FC.running(s.focus)) return null;
    const p = C.prefs().focus, link = o.blockId || o.taskId ? { source: o.blockId ? 'block' : 'task' } : { source: o.source || 'manual' };
    const prefs = { ...p, ...(o.work ? { work: o.work } : {}), ...(o.brk != null ? { brk: o.brk } : {}), ...(o.rounds ? { rounds: o.rounds } : {}) };
    const label = o.label != null ? o.label : p.label, tag = FL.tagOf(o.tag != null ? o.tag : p.tag); s.focus = FC.start(prefs, now(), { ...link, ...o, label, ...(tag ? { tag } : {}) });
    await saveLive(); await C.setPrefs({ focus: { ...p, work: s.focus.work, brk: s.focus.brk, rounds: s.focus.rounds } }); C.emit('focus.started', { source: s.focus.source }); await E.arm();
    return C.res('Focus started', async () => { s.focus = FC.idle(C.prefs().focus); await saveLive(); await E.arm(); });
  };
  const edit = (fn, msg) => async (...a) => { if (!FC.running(s.focus)) return null; const was = s.focus; s.focus = fn(s.focus, now(), ...a); await saveLive(); await E.arm(); return C.res(msg, async () => { s.focus = was; await saveLive(); await E.arm(); }); };
  E.pauseFocus = edit(FC.pause, 'Paused'); E.resumeFocus = edit(FC.resume, 'Running'); E.addFocus = edit((f, t) => FC.add(f, CFG.focus.addSec, t), '+1 min');
  E.skipFocus = async () => { if (!FC.running(s.focus)) return null; const was = s.focus, r = FC.skip(was, now()); s.focus = r; if (!FC.running(r)) return E.finishFocus(was); await saveLive(); await E.arm(); return C.res(was.phase === 'work' ? 'Break time' : 'Next round', async () => { s.focus = was; await saveLive(); await E.arm(); }); };
  // the session is over (ended by the person, or all rounds done): write the minutes, tick the block or task, tell Schedule and Pledge
  E.finishFocus = async (f) => {
    const fin = FC.end(f, now(), zone()), rec = fin.record; s.focus = fin.f; await saveLive(); await E.arm(); if (!rec) return C.res('Nothing to save yet', null);
    const row = await C.store.create('focusSessions', rec); if (row && row.id) s.sessions.push({ ...rec, id: row.id }); else s.sessions.push(rec);
    await C.log('focus', rec.task || 'Focus', rec.minutes + ' min'); C.emit('focus.ended', { minutes: rec.minutes, source: rec.source || 'clock' });
    const done = {}, via = async (id, input, direct) => { if (E.auto) { const r = await E.auto.run(id, input, rec.date); return !!(r && r.run); } if (E.autoMode(id) === 'off') return false; await direct(); return true; };
    try { if (rec.blockId) done.block = await via('CLK-focusTick', { blockId: rec.blockId, date: rec.date }, async () => ext.schedule && ext.schedule.tick && ext.schedule.tick({ blockId: rec.blockId, date: rec.date, status: 'done' })); } catch { /* Schedule is not there */ }
    try { if (rec.taskId && ext.todo && ext.todo.focusMinutes) { await ext.todo.focusMinutes(rec.taskId, rec.minutes); done.task = true; } } catch { /* To-Do is not there */ }
    try { if (ext.pledge && ext.pledge.focus) done.pledge = await via('CLK-pledge', { minutes: rec.minutes, date: rec.date }, async () => ext.pledge.focus(rec.minutes, rec.date)); } catch { /* no pledge */ }
    return C.res(rec.minutes + ' min of focus saved' + (done.block ? ', block ticked' : ''), async () => { const x = s.sessions.pop(); if (x && x.id) await C.store.softDelete({ kind: 'focusSessions', id: x.id }); }, { record: rec, done });
  };
  E.endFocus = async () => (FC.running(s.focus) ? E.finishFocus(s.focus) : null);
  E.tickFocus = async () => {                                         // a phase ended (also after a hidden tab or a reload): walk the phases, ring once
    if (!FC.running(s.focus)) return false; const r = FC.advance(s.focus, now()); if (!r.events.length) return false; const last = r.events[r.events.length - 1];
    if (r.events.some((e) => e.type === 'session.done')) await E.finishFocus(r.f); else { s.focus = r.f; await saveLive(); await E.arm(); }
    const ring = { kind: 'focus', id: 'focus', title: last.type === 'work.done' ? (r.f.brk ? 'Break time' : 'Focus done') : last.type === 'break.done' ? 'Next round' : 'Session done', at: last.at, sound: 'bells' };
    if (s.ring) s.queue.push(ring); else s.ring = ring; return true;
  };
  E.focusLinks = async (date = today()) => {                         // what a session can be tied to: tomorrow's blocks of the plan, open tasks
    const blocks = ext.schedule && ext.schedule.blocks ? await ext.schedule.blocks(date) : [], tasks = ext.todo && ext.todo.openTasks ? await ext.todo.openTasks() : [];
    return { blocks: blocks.filter((b) => !b.done), tasks: tasks.slice(0, 20) };
  };
  E.briefing = async (o = {}) => {                                    // after a wake reminder: today's first blocks, from Schedule (nothing if it is not there), Calendar's events and Today's weather
    const B = await import('./brief.js'), date = today(), blocks = ext.schedule && ext.schedule.blocks ? await ext.schedule.blocks(date).catch(() => []) : [], events = ext.calendar && ext.calendar.events ? await ext.calendar.events(date).catch(() => []) : [], weather = ext.weather && ext.weather.today ? await ext.weather.today().catch(() => null) : null;
    const z = toZone(now(), zone()); return B.morning({ blocks, events, weather, nowMin: z.hour * 60 + z.minute, dayLong: o.dayLong || '', next: o.next || null, use24: o.use24 !== false });
  };
  E.sessions = () => s.sessions.slice().sort((a, b) => (b.at || 0) - (a.at || 0));
  E.setGoal = async (g) => { const was = s.doc.focusGoal; await C.saveDoc({ focusGoal: FL.goalOf(g) }); return C.res('Goal saved', async () => C.saveDoc({ focusGoal: was })); };
  // ---- stopwatch
  E.stopwatch = () => s.doc.stopwatch || SW.idle();
  E.sw = async (op) => { const was = E.stopwatch(), t = now(), next = { start: SW.start, stop: SW.stop, lap: SW.lap }[op] ? { start: SW.start, stop: SW.stop, lap: SW.lap }[op](was, t) : op === 'reset' ? SW.reset() : was; await C.saveDoc({ stopwatch: next }); return C.res(op === 'reset' ? 'Stopwatch reset' : op === 'lap' ? 'Lap saved' : op === 'stop' ? 'Stopped' : 'Started', async () => C.saveDoc({ stopwatch: was })); };
  // ---- world clock
  E.cities = () => s.doc.worldCities || [];
  E.worldRows = async () => CT.rows(E.cities(), now(), zone(), { use24: C.use24 ? C.use24() : C.prefs().hour24 });
  E.addCity = async (tz, label, place) => {
    if (!CT.validZone(tz)) return { error: 'zone', message: 'That place is not in the list. Try the nearest big city.' };
    if (E.cities().some((c) => c.tz === tz && (c.label || '') === (label || c.label))) return { error: 'dup', message: 'Already on your list.' };
    const was = E.cities(); await C.saveDoc({ worldCities: [...was, CT.make(tz, label, C.id('c'), place)] }); return C.res('Added ' + (label || tz), async () => C.saveDoc({ worldCities: was }));
  };
  E.removeCity = async (id) => { const was = E.cities(); await C.saveDoc({ worldCities: was.filter((c) => c.id !== id) }); return C.res('City removed', async () => C.saveDoc({ worldCities: was })); };
  // ---- sleep: wake from the first block of tomorrow, a bedtime nudge, a night log
  E.prefsSleep = () => SL.clampSleep(C.prefs().sleep);
  E.sleepPlan = async (date = addDays(today(), 1)) => {
    const blocks = ext.schedule && ext.schedule.blocks ? await ext.schedule.blocks(date) : [], workout = ext.training && ext.training.warmup ? await ext.training.warmup(date) : null;
    return SL.plan({ date, first: SL.firstBlock(blocks), workout, sleep: C.prefs().sleep });
  };
  E.bedReminder = () => { const b = C.prefs().sleep || {}; if (!b.bedOn || !b.wake) return null; const t = SL.bedtimeFor(b.wake, b); return { on: true, nudge: t.nudge, bed: t.bed }; };
  E.setSleep = async (patch) => { const was = C.prefs().sleep || {}; await C.setPrefs({ sleep: { ...was, ...patch } }); await E.arm(); return C.res('Sleep saved', async () => { await C.setPrefs({ sleep: was }); await E.arm(); }); };
  E.wakeAlarm = async (date = addDays(today(), 1)) => {               // one alarm for the day after, from its first block (the "Ask me" proposal's Yes)
    const p = await E.sleepPlan(date); if (!p || !p.wake) return { error: 'none', message: 'Tomorrow has no first block yet. Add one in Schedule or pick a time.' };
    const old = s.alarms.find((a) => a.link === 'wake:' + date); if (old) return C.res('Wake reminder is already set for ' + old.time, null);
    return E.saveAlarm({ time: p.wake, label: 'Wake up', days: [], sound: 'dawn', link: 'wake:' + date, ramp: true, brief: true });
  };
  E.logNight = async (date, o) => { const n = SL.night(date, o); if (!n) return { error: 'hours', message: 'Sleep of 1 to 16 hours, please.' }; const was = s.doc.sleepLog; await C.saveDoc({ sleepLog: SL.mergeNight(was, n) }); await C.log('sleep', date, n.hours + ' h'); return C.res(n.hours + ' h saved', async () => C.saveDoc({ sleepLog: was })); };
  // ---- settings
  E.setPrefs = async (patch) => { const was = C.prefs(); await C.setPrefs(patch); await E.arm(); return C.res('Saved', async () => { await C.setPrefs(was); await E.arm(); }); };
  E.autoMode = (id) => (C.prefs().autoModes || {})[id] || (DEFAULT_MODES[id] || 'do');
  E.clearHistory = async () => { const was = s.doc.history; await C.saveDoc({ history: [] }); return C.res('History cleared', async () => C.saveDoc({ history: was })); };
  E.history = () => s.doc.history || [];
  // reminders on: ask the browser, hand the subscription to the server. Every failure has a plain message and the app keeps working while open.
  E.enablePush = async () => {
    const P = ext.push, fail = (code, message) => { C.emit('push.statusChanged', { ok: false, why: code }); return { error: code, message }; };
    if (!P || !P.supported) return fail('unsupported', `This browser cannot get notifications when the app is closed. Reminders still ring while ${BRAND.name} is open. On iPhone, add ${BRAND.name} to your Home Screen first.`);
    if (!P.key) return fail('nokey', `Notifications are not switched on for this app yet. Reminders ring while ${BRAND.name} is open.`);
    let perm; try { perm = await P.permission(); } catch { return fail('failed', 'Could not ask for permission. Try again in a moment.'); }
    if (perm === 'denied') return fail('denied', `Notifications are blocked. Allow them for ${BRAND.name} in your browser or phone settings, then try again.`);
    if (perm !== 'granted') return fail('dismissed', 'No problem. Reminders keep ringing while the app is open.');
    let sub; try { sub = await P.subscribe(); } catch { return fail('failed', 'Could not set up notifications on this device. Try again later.'); }
    try { if (ext.call) await ext.call('registerPush', { subscription: sub, door: CFG.reminders.door }); } catch (e) { return fail(e && e.code === 'unavailable' ? 'offline' : 'server', e && e.code === 'unavailable' ? 'You are offline. We will try again when you are back online.' : 'The server could not save this device. Reminders ring while the app is open.'); }
    await C.setPrefs({ push: { on: true } }); C.emit('push.statusChanged', { ok: true }); await E.arm(); return C.res('Notifications are on', async () => { await C.setPrefs({ push: { on: false } }); await E.arm(); });
  };
  E.disablePush = async () => { await C.setPrefs({ push: { on: false } }); await E.arm(); return C.res('Notifications off', null); };
  E.native = () => ({ available: !!(ext.native && ext.native.available), on: !!C.prefs().native.on, mode: C.prefs().native.mode });
  E.useNative = async (on, mode) => {
    if (on && !(ext.native && ext.native.available)) return { error: 'nonative', message: `The ${BRAND.name} app for iPhone is not installed on this device. Reminders keep working through notifications.` };
    if (on) { const ok = await ext.native.requestPermission(); if (!ok) return { error: 'denied', message: `Reminders are not allowed. Turn them on for ${BRAND.name} in iPhone Settings.` }; }
    await C.setPrefs({ native: { on: !!on, mode: mode || C.prefs().native.mode } }); await E.arm(); return C.res(on ? 'Reminders use your phone' : 'Back to reminders', null);
  };
  E.honest = () => (E.native().on ? { noun: 'Alarm', plural: 'Alarms', note: 'Rings through silent mode and Focus.' } : { noun: 'Reminder', plural: 'Reminders', note: `Rings while ${BRAND.name} is open or as a notification.` });
  // ---- together (the room itself lives in Home Hub rooms; Clock only sends its own state)
  E.together = async (action, arg) => {
    const R = ext.rooms; if (!R) return { error: 'none', message: 'Focus together needs a household. Join or create one first.' };
    try {
      if (action === 'host') return C.res('Room ready', null, { room: await R.create({ max: TG.MAX }) });
      if (action === 'join') return C.res('Joined', null, { room: await R.join(arg) });
      if (action === 'leave') return C.res('Left the room', null, { room: await R.leave(arg) });
      return { error: 'bad', message: 'Unknown action' };
    } catch (e) { return { error: 'rooms', message: e && e.message ? e.message : 'Could not reach the room. Try again.' }; }
  };
  E.presence = (name) => TG.presence(s.focus, now(), name);
  // ---- insight cards for Clock (K2, X9, X1) from engines/insights
  E.insightCards = async (viewer = 'me') => {
    const I = await import('../insights/index.js'), A = await import('../insights/adapters/index.js'), t = today();
    const rec = await A.loadRecords(C.store, t, { kinds: ['focusSessions', 'checkins', 'workouts', 'tasks'] }); const data = A.buildData(rec, { today: t, me: viewer, dateOf: (x) => x });
    return I.createStandard().cards(data, { today: t, viewer, owner: viewer }).filter((c) => c.app === 'clock' || ['K2', 'X9', 'X1'].includes(c.id));
  };
}
