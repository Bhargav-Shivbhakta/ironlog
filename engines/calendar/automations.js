// The Calendar automations (docs/architecture/17-automations-2.md). Each has a mode (Do it, Ask me, Off) and ONE Undo. The frame is Schedule's (proposals last 7 days, runs are kept 50).
//   AUT-013 birthdays: the day before, the day and a week ahead (close circle) are announced as `occasion.upcoming`; To-Do makes the gift and wish tasks   AUT-018/022 Show: tasks and chores on their day
//   CAL-01 default alert by kind    CAL-02 travel block from the place    CAL-03 trip makes a packing list    CAL-04 trip clears chores (proposal)    CAL-05 dinner out tells Diet
//   CAL-06 merge duplicates from sync    CAL-07 suggest holidays for the country    CAL-08 routines pause on holidays    CAL-09 suggested times before deadlines    CAL-10 ask once for a birthday when a name appears
import { createAutomations, MODES, MODE_LABEL } from '../schedule/automations.js';
import { t as tr } from './strings.js';
import { niceDate } from './fmt.js';
import { addDays, daysBetween } from '../time/civil.js';
import * as O from './occasions.js';
import * as T from './trips.js';
import { leaveBy } from './trips.js';

export { MODES, MODE_LABEL };
export const SHOW = [{ id: 'AUT-018', source: 'task', title: 'Tasks with a day', about: 'To-Do tasks show on their day.' }, { id: 'AUT-022', source: 'chore', title: 'Chores due', about: 'Chores show on the day they are due.' }];
export function createCalAutomations(c, E, L) {
  const { S, ports, today, emit } = c, kv = c.kv, apps = ports;
  const marker = async (k) => !!(await c.kvGet('cal.auto.' + k, 0)), mark = (k, v = 1) => c.kvSet('cal.auto.' + k, v);
  const rules = [
    { id: 'AUT-013', title: 'Birthdays and yearly days', about: 'A gift task a week ahead for close people, a note the night before and a wish on the day. To-Do makes the tasks.', mode: 'do',
      async plan() { const out = []; for (const o of S.occasions) { const date = O.next(o, today()), left = daysBetween(today(), date), stage = o.circle === 'close' && left <= 7 && left > 1 ? 'gift' : left === 1 ? 'eve' : left === 0 ? 'day' : null; if (!stage) continue; const key = o.id + ':' + date + ':' + stage; if (await marker('occ.' + key)) continue; out.push({ id: o.id, key, stage }); } return out.length ? { ref: out.map((x) => x.key).join(','), text: out.length === 1 ? tr('1 birthday or yearly day coming up') : tr('{n} birthdays and yearly days coming up', { n: out.length }), data: { list: out } } : null; },
      async apply({ list }) { for (const x of list) { await mark('occ.' + x.key); emit('occasion.upcoming', { id: x.id, date: O.next(S.occasions.find((o) => o.id === x.id), today()) }); } return { keys: list.map((x) => x.key) }; }, async undo(t) { for (const k of t.keys) await mark('occ.' + k, 0); } },
    { id: 'CAL-01', title: 'A default alert by kind', about: 'A meeting gets 15 minutes, a flight 3 hours, a dentist visit 1 hour. Change any event\u2019s alert and it is left alone.', mode: 'do', modes: ['do', 'off'], plan: async () => null, apply: async () => ({}), undo: async () => {} },
    { id: 'CAL-02', title: 'Travel time from the place', about: 'An event with a place gets a travel block in Schedule: "Leave by 14:35".', mode: 'ask',
      async plan({ id }) { const e = c.byId(id); if (!e || !e.place || !e.start.time || e.travel || !L.available('maps')) return null; return { ref: id, text: tr('Add travel time to {title}?', { title: e.title }), data: { id } }; },
      async apply({ id, minutes = 20, from, to }) { const e = c.byId(id), r = await L.travelFor(id, { from, to, minutes: from ? null : minutes }); if (!r || !r.ok) throw new Error((r && r.message) || 'No route'); return { id, old: e.travel || null }; }, async undo({ id, old }) { const e = c.byId(id); if (e) await c.put(e, { travel: old }); } },
    { id: 'CAL-03', title: 'A trip makes a packing list', about: 'A trip or flight gets a list in Notes, made from its length. You can edit it.', mode: 'ask',
      async plan({ id }) { const e = c.byId(id); if (!e || !T.isTrip(e) || !apps.notes || !apps.notes.createList || await marker('trip.' + id)) return null; return { ref: id, text: tr('Make a packing list for {title}?', { title: e.title }), data: { id } }; },
      async apply({ id }) { const e = c.byId(id), kit = T.packingList(e), made = await apps.notes.createList(kit); await mark('trip.' + id); return { id, noteId: made && made.id }; }, async undo(t) { if (apps.notes && apps.notes.removeList && t.noteId) await apps.notes.removeList(t.noteId); await mark('trip.' + t.id, 0); } },
    { id: 'CAL-04', title: 'A trip clears the chores', about: 'Chores that fall while you are away are skipped, after you say yes.', mode: 'ask',
      async plan({ id }) { const e = c.byId(id); if (!e || !T.isTrip(e) || !apps.chores || !apps.chores.skip) return null; const list = T.choresToClear(e, (await apps.chores.list()).map((x) => ({ id: x.id, name: x.name, due: require0(x, today()) }))); return list.length ? { ref: id + ':chores', text: list.length === 1 ? tr('1 chore falls while you are away. Skip it?') : tr('{n} chores fall while you are away. Skip them?', { n: list.length }), data: { id, ids: list.map((x) => x.id), from: e.start.date, to: e.end.date } } : null; },
      async apply({ ids, from, to }) { await apps.chores.skip(ids, from, to); return { ids, from, to }; }, async undo(t) { if (apps.chores.unskip) await apps.chores.unskip(t.ids, t.from, t.to); } },
    { id: 'CAL-05', title: 'Dinner out tells Diet', about: 'A lunch or dinner with a place is marked as eaten out, after you say yes.', mode: 'ask',
      async plan({ id }) { const e = c.byId(id), m = e && T.mealOut(e); if (!m || !apps.diet || !apps.diet.markOutside) return null; return { ref: id, text: tr('Mark {meal} on {date} as eaten out?', { meal: tr(m.meal), date: niceDate(m.date, today()) }), data: { id, ...m } }; },
      async apply({ date, meal, place }) { await apps.diet.markOutside(date, meal, place); return { date, meal }; }, async undo(t) { if (apps.diet.unmarkOutside) await apps.diet.unmarkOutside(t.date, t.meal); } },
    { id: 'CAL-06', title: 'Merge duplicates from sync', about: 'The same event arriving from two calendars is kept once.', mode: 'do',
      async plan() { const g = L.duplicates(); return g.length ? { ref: 'dupes', text: g.length === 1 ? tr('1 duplicate found') : tr('{n} duplicates found', { n: g.length }), data: {} } : null; }, async apply() { return L.mergeDuplicates(); }, async undo(t) { await t.undo(); } },
    { id: 'CAL-07', title: 'Suggest public holidays', about: 'Adds the holiday calendar for your country, once, after you say yes.', mode: 'ask',
      async plan() { const s = L.suggestHolidays(); return s && !S.settings.calendars.some((x) => x.id === s.id) && !(await marker('holidaysAsked')) ? { ref: s.id, text: tr('Add {name}?', { name: s.name }), data: { country: s.country } } : null; },
      async apply({ country }) { await mark('holidaysAsked'); return L.addHolidays(country); }, async undo(t) { await t.undo(); } },
    { id: 'CAL-08', title: 'Routines pause on holidays', about: 'Routine blocks are dimmed and marked paused on public holidays.', mode: 'off',
      async plan() { return S.settings.pauseOnHolidays ? null : { ref: 'pause', text: tr('Pause routine blocks on public holidays?'), data: {} }; },
      async apply() { const old = S.settings.pauseOnHolidays; await E.saveSettings({ pauseOnHolidays: true }); return { old }; }, async undo(t) { await E.saveSettings({ pauseOnHolidays: t.old }); } },
    { id: 'CAL-09', title: 'Suggested times before deadlines', about: 'A free gap before each deadline is offered as a block. Accept, move or remove each.', mode: 'ask',
      async plan() { const s = await E.suggestions(); return s.length ? { ref: 'sug', text: s.length === 1 ? tr('1 time suggested before deadlines') : tr('{n} times suggested before deadlines', { n: s.length }), data: { list: s.slice(0, 5) } } : null; },
      async apply({ list }) { const made = []; for (const s of list) { const r = await E.acceptSuggestion(s); if (r.ok) made.push(r); } return { undos: made.map((m) => m.id) }; }, async undo(t) { for (const id of t.undos) await E.remove(id); } },
    { id: 'CAL-10', title: 'Ask once for a birthday', about: 'When a name shows up in a gift task, you are asked once if it should be a yearly day.', mode: 'ask',
      async plan() { if (!apps.names || !apps.names.unseen) return null; const n = (await apps.names.unseen(S.occasions.map((o) => o.name))).find(Boolean); return n ? { ref: n, text: tr('Add a birthday for {name}?', { name: n }), data: { name: n } } : null; },
      async apply({ name, month, day }) { const r = await E.addOccasion({ name, month, day, circle: 'other' }); if (!r.ok) throw new Error(r.message); return { id: r.id }; }, async undo(t) { await E.removeOccasion(t.id); } },
  ];
  const a = createAutomations({ rules, kv: kv || memory(), now: c.nowMs, ns: 'calendar', emit: (t, x) => emit(t, x), loadModes: async () => (S.settings.auto || {}), saveMode: async (id, mode) => { await E.saveSettings({ auto: { ...(S.settings.auto || {}), [id]: mode } }); } });
  a.show = () => SHOW.map((s) => ({ ...s, on: S.settings.filters.show[s.source] !== false }));
  a.today = () => today();
  void addDays; void leaveBy;
  return a;
}
const memory = () => { const m = new Map(); return { get: async (k) => m.get(k), set: async (k, v) => { m.set(k, v); } }; };
// a chore's next due day from its record (the live rule)
import { choreDue } from './sources.js';
function require0(x, today) { return choreDue(x, today); }
