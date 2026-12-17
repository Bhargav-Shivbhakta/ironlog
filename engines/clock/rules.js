// Clock's automations. Each has a mode (Do it / Ask me / Off) and one Undo, through the same frame Schedule uses (engines/schedule/automations.js).
// Ids start with CLK- because the AUT- numbers in docs/architecture/17-automations*.md belong to other apps; the line after each id names the document row it serves.
import { createAutomations } from '../schedule/automations.js';
import { addDays } from '../time/civil.js';

export const DEFAULT_MODES = { 'CLK-focusTick': 'do', 'CLK-pledge': 'do', 'CLK-wake': 'ask', 'CLK-bed': 'do', 'CLK-lock': 'do', 'CLK-timerStep': 'ask', 'CLK-travel': 'ask', 'CLK-skip': 'ask', 'CLK-label': 'do' };
export const RULE_TEXT = {
  'CLK-focusTick': ['Focus ticks the block', 'When a focus session ends, the Schedule block it was started from is ticked (the row of AUT-006 that Clock owns).'],
  'CLK-pledge': ['Focus minutes count for Pledge', 'Minutes you focus count towards a Pledge that tracks focus.'],
  'CLK-wake': ['Wake alarm from tomorrow\u2019s first block', 'In the evening, suggests a wake time from your first block and sets the alarm when you say yes.'],
  'CLK-bed': ['Bedtime reminder', 'A nudge before the bedtime that fits your wake time and your sleep goal.'],
  'CLK-lock': ['Stop and Snooze on the lock screen', 'A notification for an alarm or timer shows Stop and Snooze buttons.'],
  'CLK-timerStep': ['Timer for a step that names a time', 'A recipe step or a block that says \u201csimmer 12 minutes\u201d offers a timer with that name.'],
  'CLK-travel': ['Alarms follow your trip', 'While a trip changes your time zone, offers to move alarms to the local time there.'],
  'CLK-skip': ['Skip alarms on days off', 'On a holiday or sick day marked in Schedule, offers to skip that day\u2019s alarms.'],
  'CLK-label': ['Focus label from your block', 'A new focus session gets the name of the block that is on now.'],
};
// E: the Clock engine. Returns the automations object (modes, run, accept, dismiss, undo, wire).
export function createClockAutomations(E, { kv, bus } = {}) {
  const C = E.C, ext = C.ext, once = (id) => ({ ok: true, id });
  const rules = [
    { id: 'CLK-wake', mode: DEFAULT_MODES['CLK-wake'],
      async plan({ date }) { const p = await E.sleepPlan(date); if (!p || !p.wake) return null; return { ref: date, text: 'Wake at ' + p.wake + ' for your first block tomorrow?', data: { date, wake: p.wake } }; },
      async apply({ date, wake }) { const r = await E.wakeAlarm(date); return { date, wake, id: r && r.alarm ? r.alarm.id : null }; },
      async undo(t) { if (t && t.id) await E.removeAlarm(t.id); } },
    { id: 'CLK-bed', mode: DEFAULT_MODES['CLK-bed'], modes: ['do', 'off'],
      async plan({ date }) { const p = await E.sleepPlan(date); if (!p || !p.wake) return null; const was = C.prefs().sleep || {}; if (was.bedOn && was.wake === p.wake) return null; return { ref: date, text: 'Bedtime reminder for ' + p.wake + ' wake', data: { wake: p.wake, was } }; },
      async apply({ wake, was }) { await E.setSleep({ bedOn: true, wake }); return { was }; },
      async undo(t) { await E.setSleep({ bedOn: !!(t.was && t.was.bedOn), wake: t.was && t.was.wake }); } },
    { id: 'CLK-pledge', mode: DEFAULT_MODES['CLK-pledge'], modes: ['do', 'off'], plan: ({ minutes, date }) => (minutes ? { ref: 'focus:' + date, text: minutes + ' min of focus for Pledge', data: { minutes, date } } : null),
      async apply(d) { return { ...d, res: ext.pledge && ext.pledge.focus ? await ext.pledge.focus(d.minutes, d.date) : null }; }, async undo(t) { if (ext.pledge && ext.pledge.unfocus) await ext.pledge.unfocus(t.minutes, t.date); } },
    { id: 'CLK-focusTick', mode: DEFAULT_MODES['CLK-focusTick'], modes: ['do', 'off'], plan: ({ blockId, date }) => (blockId ? { ref: blockId, text: 'Block ticked from focus', data: { blockId, date } } : null),
      async apply(d) { if (ext.schedule && ext.schedule.tick) await ext.schedule.tick({ blockId: d.blockId, date: d.date, status: 'done' }); return d; },
      async undo(t) { if (ext.schedule && ext.schedule.tick) await ext.schedule.tick({ blockId: t.blockId, date: t.date, status: 'open' }); } },
    { id: 'CLK-lock', mode: DEFAULT_MODES['CLK-lock'], modes: ['do', 'off'], plan: () => null, apply: once, undo: async () => {} },
    { id: 'CLK-label', mode: DEFAULT_MODES['CLK-label'], modes: ['do', 'off'], plan: () => null, apply: once, undo: async () => {} },
    { id: 'CLK-timerStep', mode: DEFAULT_MODES['CLK-timerStep'],
      async plan({ text, ref }) { const { parseDuration } = await import('./timers.js'), p = parseDuration(text); return p ? { ref: ref || text, text: 'Start a ' + p.name.toLowerCase() + ' timer for ' + Math.round(p.sec / 60) + ' min?', data: p } : null; },
      async apply(p) { const r = await E.addTimer({ name: p.name, total: p.sec, from: 'step' }); return { id: r && r.timer ? r.timer.id : null }; }, async undo(t) { if (t && t.id) await E.removeTimer(t.id); } },
    { id: 'CLK-travel', mode: DEFAULT_MODES['CLK-travel'],
      async plan({ date }) { const trips = ext.trips ? await ext.trips() : [], { tripZone } = await import('./cities.js'), t = tripZone(trips, date, C.zone()); const mine = E.C.s.alarms.filter((a) => a.on && !a.tz && a.link !== 'wake:' + date); return t && mine.length ? { ref: t.tz + date, text: 'Move ' + mine.length + ' alarm' + (mine.length > 1 ? 's' : '') + ' to ' + (t.label || t.tz) + ' time?', data: { tz: t.tz, ids: mine.map((a) => a.id) } } : null; },
      async apply({ tz, ids }) { for (const id of ids) await E.saveAlarm({ tz }, id); return { ids }; }, async undo(t) { for (const id of t.ids) await E.saveAlarm({ tz: null }, id); } },
    { id: 'CLK-skip', mode: DEFAULT_MODES['CLK-skip'],
      async plan({ date }) { const off = ext.schedule && ext.schedule.offDays ? await ext.schedule.offDays(date) : null; const hit = off && C.s.alarms.filter((a) => a.on && !(a.skip || []).includes(date) && (!a.days || !a.days.length ? false : a.days.includes(new Date(date + 'T12:00:00Z').getUTCDay()))); return hit && hit.length ? { ref: date, text: 'Skip ' + hit.length + ' alarm' + (hit.length > 1 ? 's' : '') + ' on ' + date + ' (' + (off.why || 'day off') + ')?', data: { date, ids: hit.map((a) => a.id) } } : null; },
      async apply({ date, ids }) { for (const id of ids) await E.skipDate(id, date); return { date, ids }; }, async undo(t) { for (const id of t.ids) { const a = C.alarmById(id); if (a) await C.putAlarm({ ...a, skip: (a.skip || []).filter((d) => d !== t.date) }); } await E.arm(); } },
  ].map((r) => ({ title: RULE_TEXT[r.id][0], about: RULE_TEXT[r.id][1], ...r }));
  const auto = createAutomations({ rules, kv: kv || C.kv, now: C.now, emit: C.emit, ns: 'clock', loadModes: async () => C.prefs().autoModes || {},
    saveMode: async (id, mode) => { await C.setPrefs({ autoModes: { ...(C.prefs().autoModes || {}), [id]: mode } }); } });
  auto.wire = (b = bus) => {                                            // the events that start rules; returns a function that removes them
    const off = [], on = (type, fn) => off.push(b.on(type, async (e) => { try { await fn(e.data || {}); } catch { /* a rule never breaks the app */ } })), t = () => C.today();
    on('time.dayChanged', () => auto.run('CLK-wake', { date: addDays(t(), 1) }, t())); on('app.visible', () => auto.run('CLK-wake', { date: addDays(t(), 1) }, t()));
    on('day.shapeChanged', (d) => auto.run('CLK-bed', { date: d.date || addDays(t(), 1) }, t())); on('trip.changed', () => auto.run('CLK-travel', { date: t() }, t()));
    on('day.offChanged', (d) => auto.run('CLK-skip', { date: d.date || t() }, t())); on('cook.step', (d) => auto.run('CLK-timerStep', { text: d.text, ref: d.recipeId }, t()));
    return () => off.forEach((x) => b.off(x));
  };
  E.auto = auto; return auto;
}
