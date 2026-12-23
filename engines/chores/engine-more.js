// The rest of the Chores engine on the store: room setup, merging the old list, fair rotation and the fair-share view, vacation hold, reminders,
// the automations (each with Do it / Ask me / Off and one Undo), the completion log, the backup, the insight cards.
import { addDays, daysBetween, weekday } from '../time/civil.js';
import { CFG } from './config.js';
import * as lib from './library.js';
import { planMerge, undoToken, findDuplicates } from './merge.js';
import { share, shareLine, fairViewFor, newRotation, proposeFair, acceptFair, declineFair, backToTurns, isFair, swapTurn } from './fair.js';
import { planDay, dueNowReminders, withDefaults, toMin } from './remind.js';
import { fitIntoFreeTime, applyPlanned, clearPlanned, cantDoChoices, morningList } from './fit.js';
import { validHold, holdFromTrips, roomMeter, learnedMinutes, heavyDayShift, groceryLines } from './extras.js';
import { createAutomations } from './automations.js';
import { filterLog, heatmap, weeklyCounts, editEntry, afterEdit, reassignFrom, buildExport, exportName } from './history.js';
import { validateBackup, confirmIssue } from './actions.js';
import { statusFor, nextDueFor, isCompletion } from './rules.js';
import { createInsights } from '../insights/engine.js';
import { CHORES_DEFS, insightData } from './insights.js';

export function createMore(c, extraRules = []) {
  const { store, d, kv, ext } = c, today = () => d.today(), me = () => d.me(), people = () => d.people();
  const hhRef = { kind: 'settings', id: 'chores', owner: null }, myRef = { kind: 'settings', id: 'chores' };
  const ensure = async (r, data) => { if (!(await store.get(r))) await store.create('settings', data, { id: 'chores', owner: r.owner }); };
  const nowMin = () => toMin(c.hhmm());

  // ---- room setup: tick rooms, chores appear, confirm all ----
  const setup = {
    rooms: lib.ROOMS, flags: lib.FLAGS, levels: lib.LEVELS,
    async preview(sel) { const S = await c.load(); return lib.preview({ people: people(), today: today(), ...sel, existing: S.chores }); },
    async apply(sel) {                              // confirm all: one record per chore with a fixed id (running it twice makes no copies)
      const p = await setup.preview(sel);
      await store.batch(p.chores.map((x) => ({ op: 'create', kind: 'chores', id: 'lib-' + x.libraryId, data: c.clean(x) })));
      await ensure(hhRef, { setupDone: true }); await store.update(hhRef, { setupDone: true, setupRooms: sel.rooms || [], setupFlags: sel.flags || [] });
      return { ok: true, created: p.count, ids: p.chores.map((x) => 'lib-' + x.libraryId) };
    },
    async done() { return !!(await c.hh()).setupDone; },
    undo: async (ids) => { await store.batch(ids.map((id) => ({ op: 'softDelete', ref: c.ref(id) }))); return { ok: true }; },
  };
  // ---- merge the old Schedule list into the household chores (DUP-3); reversible ----
  const merge = {
    async preview(schedule) { const S = await c.load({ days: 400 }); return planMerge({ chores: S.chores, history: S.history, schedule, people: people(), today: today() }); },
    async apply(schedule) {
      const S = await c.load({ days: 400 }), plan = planMerge({ chores: S.chores, history: S.history, schedule, people: people(), today: today() }), token = undoToken(plan, S.chores);
      const ops = [];
      for (const x of plan.created) ops.push({ op: 'create', kind: 'chores', id: x.id, data: c.clean({ ...x, links: plan.linkAdds.filter((l) => l.choreId === x.id).map(({ profile, scheduleChoreId }) => ({ profile, scheduleChoreId })), ...(plan.lastCompleted[x.id] ? { lastCompleted: plan.lastCompleted[x.id] } : {}) }) });
      for (const x of S.chores) {
        const adds = plan.linkAdds.filter((l) => l.choreId === x.id), lc = plan.lastCompleted[x.id];
        if (adds.length || lc) ops.push({ op: 'update', ref: c.ref(x.id), fields: c.clean({ ...(adds.length ? { links: [...(x.links || []), ...adds.map(({ profile, scheduleChoreId }) => ({ profile, scheduleChoreId }))] } : {}), ...(lc ? { lastCompleted: lc } : {}) }) });
      }
      for (const h of plan.completions) { const { id, ...rest } = h; ops.push({ op: 'create', kind: 'choreLog', id, data: c.clean(rest) }); }
      if (ops.length) await store.batch(ops);
      await kv.set('chores.merge', token); return { ok: true, summary: plan.summary, token };
    },
    async undo(token) {
      token = token || (await kv.get('chores.merge')); if (!token) return { error: 'nothing-to-undo' };
      const S = await c.load({ days: 400 }), ops = [];
      for (const id of token.created) ops.push({ op: 'softDelete', ref: c.ref(id) });
      for (const x of S.chores) {
        const drop = token.linkAdds.filter((l) => l.choreId === x.id), fields = {};
        if (drop.length && !token.created.includes(x.id)) fields.links = (x.links || []).filter((l) => !drop.some((g) => g.profile === l.profile && g.scheduleChoreId === l.scheduleChoreId));
        if (token.lastBefore[x.id] !== undefined) fields.lastCompleted = token.lastBefore[x.id];
        if (Object.keys(fields).length) ops.push({ op: 'update', ref: c.ref(x.id), fields: c.clean(fields) });
      }
      for (const id of token.completions) ops.push({ op: 'softDelete', ref: { kind: 'choreLog', id, owner: null } });
      if (ops.length) await store.batch(ops); await kv.del('chores.merge'); return { ok: true };
    },
    async duplicates() { return findDuplicates((await c.load()).chores); },
  };
  // ---- fair rotation: any member proposes, EVERY member must agree; any member can go back at once ----
  const writeRotation = async (r) => { await ensure(hhRef, { rotation: r }); await store.update(hhRef, { rotation: r }); return r; };
  const rotation = {
    get: async () => (await c.hh()).rotation || newRotation(),
    async propose() { const r = proposeFair(await rotation.get(), me(), people(), c.now()); return r.error ? r : { ok: true, rotation: await writeRotation(r.rotation) }; },
    async accept() {
      const cur = await rotation.get(), r = acceptFair(cur, me(), people()); if (r.error) return r;
      await ensure(hhRef, { rotation: cur }); await store.update(hhRef, { ['rotation.accepted.' + me()]: true });
      const now2 = await rotation.get();                       // two phones may accept at once: whoever sees both finishes it
      if (people().every((p) => (now2.accepted || {})[p]) && !isFair(now2)) await store.update(hhRef, { 'rotation.mode': 'fair', 'rotation.proposedBy': null, 'rotation.proposedAt': null });
      return { ok: true, started: people().every((p) => (now2.accepted || {})[p]) };
    },
    async decline() { return { ok: true, rotation: await writeRotation(declineFair(await rotation.get())) }; },
    async backToTurns() { return { ok: true, rotation: await writeRotation(backToTurns(await rotation.get())) }; },
    async swapTurn(id) { return c.patchChore(id, (x) => swapTurn(x)); },
  };
  // ---- the fair-share view; either person can hide it for themselves ----
  const fairShare = {
    async hidden() { return !!(await c.mine()).hideFair; },
    async hide(on = true) { await ensure(myRef, { hideFair: on }); await store.update(myRef, { hideFair: on }); return { ok: true, hidden: on }; },
    async view(o = {}) {
      const S = await c.load(), hidden = await fairShare.hidden(), t = today(), s = share(S.history, S.chores, people(), t, o.weeks || CFG.fair.weeks);
      return fairViewFor(hidden, { ...s, line: shareLine(s, me(), d.nameOf), rotation: S.rotation, fair: isFair(S.rotation) });
    },
  };
  // ---- vacation hold ----
  const hold = {
    get: async () => (await c.hh()).hold || null,
    async set(from, to) { const v = validHold(from, to, today()); if (v.error) return { error: v.error }; await ensure(hhRef, { hold: v.hold }); await store.update(hhRef, { hold: v.hold }); return { ok: true, hold: v.hold }; },
    async clear() { await ensure(hhRef, { hold: null }); await store.update(hhRef, { hold: null }); return { ok: true }; },
  };
  // ---- reminders (before and after due; quiet if done) ----
  const reminders = {
    async prefs() { return withDefaults((await c.mine()).reminders); },
    async set(p) { await ensure(myRef, { reminders: p }); await store.update(myRef, { reminders: { ...((await c.mine()).reminders || {}), ...p } }); return { ok: true }; },
    async plan(date) {
      const S = await c.load(), modes = await auto.modes(), p = await reminders.prefs();
      // quiet hours have one home, Settings › Notifications (Settings v2): the shell hands them in (d.quietHours); Chores' own copy is used only without it
      if (d.quietHours) { try { const q = await d.quietHours(); if (q) p.quiet = q.on === false ? { from: '00:00', to: '00:00' } : { from: q.from, to: q.to }; } catch { /* its own copy */ } }
      const s = { ...p, before: { ...p.before, on: p.before.on && modes['CHR-A01'] !== 'off' }, after: { ...p.after, on: p.after.on && modes['CHR-A02'] !== 'off' } };
      const t = date || today(), tomorrow = S.active.filter((x) => statusFor(x, addDays(t, 1), S.sync) === 'today'); tomorrow.date = addDays(t, 1);
      return planDay(S.active, { who: me(), today: t, settings: s, sync: S.sync, tomorrow, nameOf: d.nameOf });
    },
    async fire() {   // the ones to send right now; each is marked sent (so a second device or a second check sends nothing)
      const S = await c.load(), plan = await reminders.plan(), key = 'chores.sent.' + today(), sent = (await kv.get(key)) || [];
      const go = dueNowReminders(plan, S.active, { who: me(), today: today(), nowMin: nowMin(), sync: S.sync, sent });
      if (go.length) await kv.set(key, sent.concat(go.map((r) => r.key)));
      return go;
    },
  };
  // ---- the day: morning list, fit, can't-do choices, agenda, room meter, insights ----
  async function slots() { return ext.freeSlots ? ext.freeSlots(today()) : null; }
  const day = {
    async morning(who) { const S = await c.load(); return morningList(S.active, { who: who || me(), people: people(), today: today(), sync: S.sync, fairOn: isFair(S.rotation), load: share(S.history, S.chores, people(), today()).rows.reduce((a, r) => ({ ...a, [r.id]: r }), {}), freeSlots: await slots(), nowMin: nowMin() }); },
    async fit(who) { const S = await c.load(); const s = await slots(); return s ? fitIntoFreeTime(S.active, { who: who || me(), today: today(), nowMin: nowMin(), freeSlots: s, sync: S.sync }) : { placed: [], left: [], minutes: 0, line: '' }; },
    async choices(id) { const S = await c.load(), ch = S.chores.find((x) => x.id === id), t = today(), b = await c.board(me()), wl = Object.fromEntries(b.workload.map((w) => [w.name, w.minutes])), p = people().filter((x) => x !== me()).sort((x, y) => (wl[d.nameOf(x)] || 0) - (wl[d.nameOf(y)] || 0))[0];   // the lightest other member (any household size)
     
      return ch ? cantDoChoices(ch, { who: me(), partner: p, partnerName: d.nameOf(p), today: t, nowMin: nowMin(), freeSlots: await slots(), minutesLeft: Object.fromEntries(b.workload.map((w) => [w.name, w.minutes])) }) : []; },
    async agenda(from, to) {      // what the Calendar and Schedule show (AUT-022): the chores that fall on each day, none during a hold
      const S = await c.load(), out = [], t0 = today(), on = (await auto.modes())['AUT-022'] !== 'off'; if (!on) return out;
      for (const t of dates(from, to)) for (const x of S.active) if (occursOn(x, t, t0, S.hold)) out.push({ kind: 'chore', id: x.id, date: t, title: x.name, time: (x.plannedAt && x.plannedAt.date === t ? x.plannedAt.start : x.dueTime) || null, minutes: x.estimatedMinutes, who: x.assignedTo });
      return out;
    },
    async rooms() { const S = await c.load(); return roomMeter(S.chores, today()); },
    async cards(who) { const S = await c.load(), eng = createInsights(CHORES_DEFS); return eng.cards(insightData({ chores: S.active, history: S.history, people: people(), me: who || me(), today: today(), sync: S.sync, nameOf: d.nameOf }), { today: today(), viewer: who || me(), owner: who || me() }); },
    async learn(id) { const S = await c.load(), ch = S.chores.find((x) => x.id === id); return ch ? learnedMinutes(ch, S.history) : null; },
  };
  // ---- the automations ----
  const planOps = async (placed) => store.batch(placed.map((p) => ({ op: 'update', ref: c.ref(p.choreId), fields: { plannedAt: p.plannedAt } })));
  const rules = [
    { id: 'AUT-004', title: 'Done chores tick their Schedule block', mode: 'do', async plan({ choreId }) { if (!ext.routines) return null; const ch = await c.chore(choreId); return ch && (ch.links || []).length ? { ref: choreId, text: 'Ticked the Schedule block for ' + ch.name, data: { choreId, links: ch.links, date: today() } } : null; },
      async apply(x) { return { tick: await ext.routines.tick(x.links, x.date, 'chores'), links: x.links, date: x.date }; }, async undo(t) { await ext.routines.untick(t.tick, t.links, t.date); } },
    { id: 'AUT-022', title: 'Chores show in Calendar and Schedule', mode: 'do', modes: ['do', 'off'], show: true, plan: async () => null, apply: async () => null, undo: async () => {} },
    { id: 'AUT-052', title: 'Fit chores into free time', mode: 'ask', async plan({ who }) { const f = await day.fit(who); return f.placed.length ? { ref: 'fit', text: f.line, data: { placed: f.placed.map((p) => ({ choreId: p.choreId, plannedAt: { date: today(), start: p.start, end: p.end } })) } } : null; },
      async apply(x) { await planOps(x.placed); return x.placed.map((p) => p.choreId); }, async undo(ids) { await store.batch(ids.map((id) => ({ op: 'update', ref: c.ref(id), fields: { plannedAt: null } }))); } },
    { id: 'AUT-053', title: 'Can\u2019t do it: three choices', mode: 'ask', async plan({ choreId }) { const ch = await c.chore(choreId); return ch ? { ref: choreId, text: 'Can\u2019t do ' + ch.name + '?', data: { choreId, choices: await day.choices(choreId) } } : null; },
      async apply(x) { const ch = await c.chore(x.choreId), pick = x.choice ? x.choices.find((o) => o.id === x.choice) : x.choices[0], before = { ...ch };
        if (pick.id === 'pass') await c.cantDo(x.choreId, { reason: 'Passing to someone else', assignee: pick.to });
        else if (pick.id === 'skip') await c.skip(x.choreId);
        else if (pick.id === 'slot') await c.patchChore(x.choreId, (y) => ({ ...y, plannedAt: pick.plannedAt }));
        else await c.later(x.choreId, { days: pick.days || 1 });
        return { choreId: x.choreId, before: { assignedTo: before.assignedTo, passedBy: before.passedBy || null, snoozedUntil: before.snoozedUntil || null, plannedAt: before.plannedAt || null } }; },
      async undo(t) { await store.update(c.ref(t.choreId), c.clean(t.before)); } },
    { id: 'AUT-054', title: 'Fair rotation for everyone in the home', mode: 'off', derive: async () => (isFair(await rotation.get()) ? 'do' : 'off'), plan: async () => null, apply: async () => null, undo: async () => {} },
    { id: 'CHR-A01', title: 'Remind me before a chore is due', mode: 'do', modes: ['do', 'off'], plan: async () => null, apply: async () => null, undo: async () => {} },
    { id: 'CHR-A02', title: 'Remind me when a chore is still open', mode: 'do', modes: ['do', 'off'], plan: async () => null, apply: async () => null, undo: async () => {} },
    { id: 'CHR-A03', title: 'Pause chores during a trip', mode: 'ask', async plan() { if (!ext.calendar) return null; const t = holdFromTrips(await ext.calendar.trips(), await hold.get(), today()); return t ? { ref: t.from, text: 'Pause chores ' + t.from + ' to ' + t.to + '?', data: { from: t.from, to: t.to } } : null; },
      async apply(x) { const before = await hold.get(); await hold.set(x.from, x.to); return { before }; }, async undo(t) { if (t.before) await hold.set(t.before.from, t.before.to); else await hold.clear(); } },
    { id: 'CHR-A04', title: 'Hard training day: offer the big jobs', mode: 'ask', async plan() { if (!ext.training || !(await ext.training.isHeavyDay(today()))) return null; const S = await c.load(), p = people().find((x) => x !== me()), moves = heavyDayShift(S.chores, { who: me(), partner: p, today: today(), sync: S.sync });
        return moves.length ? { ref: 'heavy', text: 'Hard day. Offer ' + moves.length + (moves.length === 1 ? ' job' : ' jobs') + ' to ' + d.nameOf(p) + '?', data: { moves } } : null; },
      async apply(x) { const prev = []; for (const m of x.moves) { const ch = await c.chore(m.choreId); prev.push({ choreId: m.choreId, assignedTo: ch.assignedTo, passedBy: ch.passedBy || null }); await c.cantDo(m.choreId, { reason: 'Passing to someone else', assignee: m.to }); } return prev; },
      async undo(prev) { for (const p of prev) await store.update(c.ref(p.choreId), c.clean({ assignedTo: p.assignedTo, passedBy: p.passedBy })); } },
    { id: 'CHR-A05', title: 'Low supplies go to Grocery', mode: 'ask', async plan({ choreIds }) { const S = await c.load(), on = ext.grocery && ext.grocery.onList ? await ext.grocery.onList() : [], lines = groceryLines(S.chores, choreIds || [], on); return lines.length ? { ref: 'sup-' + lines.join('-').slice(0, 40), text: 'Add ' + lines.join(', ') + ' to Grocery?', data: { lines } } : null; },
      // the Grocery port takes {name, qty} lines and hands back the token that removes them (plain names made nameless lines, A8 2026-12-23)
      async apply(x) { if (ext.grocery) return { lines: x.lines, token: await ext.grocery.add(x.lines.map((name) => ({ name, qty: 1 }))) }; await kv.set('chores.groceryOutbox', [...((await kv.get('chores.groceryOutbox')) || []), ...x.lines]); return x.lines; },
      async undo(r) { const lines = Array.isArray(r) ? r : (r && r.lines) || []; if (ext.grocery && ext.grocery.remove) await ext.grocery.remove(Array.isArray(r) ? r : r && r.token); else await kv.set('chores.groceryOutbox', ((await kv.get('chores.groceryOutbox')) || []).filter((l) => !lines.includes(l))); } },
    { id: 'CHR-A06', title: 'Cleaner visit cost goes to Budget', mode: 'off', stub: 'Needs Budget', lockedOff: async () => !!ext.budget, lockText: 'Needs Budget', plan: async () => null, apply: async () => null, undo: async () => {} },
  ];
  rules.push(...extraRules);
  const auto = createAutomations({ rules, kv, now: c.now, emit: (t, x) => c.emit(t, x),
    loadModes: async () => ((await c.mine()).automationModes || null),
    saveMode: async (id, mode) => { await ensure(myRef, { automationModes: {} }); await store.update(myRef, { ['automationModes.' + id]: mode }); } });
  // ticks on the bus: a done chore may tick its Schedule block (AUT-004)
  if (c.bus) c.bus.on('chore.done', (e) => { auto.run('AUT-004', { choreId: e.data.choreId }, today()).catch(() => {}); });

  // ---- the completion log (deep history) and the backup ----
  const log = {
    async list(f = {}) { const S = await c.load({ days: f.days || 400 }); return filterLog(S.history, f); },
    async weekly(weeks = 8) { return weeklyCounts((await c.load({ days: weeks * 7 + 7 })).history, people(), today(), weeks); },
    async heatmap() { return heatmap((await c.load({ days: 80 })).history, today()); },
    async edit(id, f) { const S = await c.load({ days: 400 }), r = editEntry(S.history, id, f); if (!r) return { error: 'missing' }; const ch = afterEdit(S.chores, r.history, r.entry);
      const { id: _x, ...data } = r.entry; await store.batch([{ op: 'update', ref: { kind: 'choreLog', id, owner: null }, fields: c.clean({ date: data.date, at: data.at === undefined ? null : data.at, notes: data.notes, rating: data.rating, by: data.by, doers: data.doers }) }, ...(ch ? [{ op: 'update', ref: c.ref(ch.id), fields: { lastCompleted: ch.lastCompleted } }] : [])]); return { ok: true }; },
    async remove(ids) { const S = await c.load({ days: 400 }); let rest = S.history.filter((h) => !ids.includes(h.id)); const ops = ids.map((id) => ({ op: 'softDelete', ref: { kind: 'choreLog', id, owner: null } })), seen = new Set();
      for (const id of ids) { const h = S.history.find((x) => x.id === id); const ch = h && !h.kind && S.chores.find((x) => (h.choreId ? x.id === h.choreId : x.name === h.task)); if (ch && !seen.has(ch.id)) { seen.add(ch.id); const dts = rest.filter((x) => !x.kind && x.choreId === ch.id).map((x) => x.date).sort(); ops.push({ op: 'update', ref: c.ref(ch.id), fields: { lastCompleted: dts.length ? dts[dts.length - 1] : null } }); } }
      await store.batch(ops); return { ok: true, removed: ids.length }; },
    async restore(id) { await store.restore({ kind: 'choreLog', id, owner: null }); const e = await store.get({ kind: 'choreLog', id, owner: null }); if (e && e.choreId && !e.kind) { const rest = await store.query('choreLog', [['choreId', '==', e.choreId]]), dts = rest.map((x) => x.date).sort(); await store.update(c.ref(e.choreId), { lastCompleted: dts[dts.length - 1] || null }); } return { ok: true }; },
    async recentlyDeleted() { return (await store.query('choreLog', [['date', '>=', addDays(today(), -30)]], { includeDeleted: true })).filter((h) => h.deleted); },
  };
  const backup = {
    async export() { const S = await c.load({ days: 4000 }); return { name: exportName(today()), data: buildExport(S.chores.map(({ id, ...r }) => ({ id, ...stripStamps(r) })), S.history.map(({ ...r }) => stripStamps(r)), people(), today()) }; },
    check: validateBackup,
    async restore(data) {   // replaces all; the safety copy is kept so "Undo last restore" works
      const bad = validateBackup(data); if (bad) return { error: bad };
      const S = await c.load({ days: 4000 }); await kv.set('chores.safety', { chores: S.chores, history: S.history, at: c.now() });
      await store.batch([...S.chores.map((x) => ({ op: 'softDelete', ref: c.ref(x.id) })), ...S.history.map((h) => ({ op: 'softDelete', ref: { kind: 'choreLog', id: h.id, owner: null } })),
        ...data.chores.map((x) => ({ op: 'create', kind: 'chores', id: x.id, data: c.clean(x) })), ...data.history.map((h, i) => ({ op: 'create', kind: 'choreLog', id: h.id || 'old-' + i, data: c.clean((({ id, ...r }) => r)(h)) }))]);
      return { ok: true, chores: data.chores.length, history: data.history.length };
    },
    async undoRestore() { const s = await kv.get('chores.safety'); if (!s) return { error: 'nothing-to-undo' }; const S = await c.load({ days: 4000 });
      await store.batch([...S.chores.map((x) => ({ op: 'softDelete', ref: c.ref(x.id) })), ...S.history.map((h) => ({ op: 'softDelete', ref: { kind: 'choreLog', id: h.id, owner: null } })),
        ...s.chores.map((x) => ({ op: 'create', kind: 'chores', id: x.id, data: c.clean(stripStamps((({ id, ...r }) => r)(x))) })), ...s.history.map((h) => ({ op: 'create', kind: 'choreLog', id: h.id, data: c.clean(stripStamps((({ id, ...r }) => r)(h))) }))]); await kv.del('chores.safety'); return { ok: true }; },
    async hasSafety() { return !!(await kv.get('chores.safety')); },
  };
  const memberLeft = async (name, fallback) => { const S = await c.load(), ch = reassignFrom(S.chores, name, fallback); if (ch.length) await store.batch(ch.map((x) => ({ op: 'update', ref: c.ref(x.id), fields: c.clean({ assignedTo: x.assignedTo, rotationMembers: x.rotationMembers, rotationEnabled: x.rotationEnabled }) }))); return { ok: true, moved: ch.length }; };
  void confirmIssue; void isCompletion; void applyPlanned; void clearPlanned;
  return { setup, merge, rotation, fair: fairShare, hold, reminders, day, automations: auto, log, backup, memberLeft };
}
function dates(from, to) { const o = []; for (let t = from; t <= to; t = addDays(t, 1)) o.push(t); return o; }
// does chore x fall on date t? (today: due or overdue now; later: its next turn and every turn after it)
export function occursOn(x, t, today, hold) {
  if (hold && t >= hold.from && t <= hold.to) return false;
  const nd = nextDueFor(x, today); if (nd === null || t < today) return false;
  const start = x.snoozedUntil && x.snoozedUntil > nd ? x.snoozedUntil : nd;
  if (t === today) return start <= today && x.lastCompleted !== today;
  if (t < start) return false;
  if (x.freqType === 'daily') return true;
  if (x.freqType === 'specificDays') return (x.days || []).indexOf(weekday(t)) !== -1;
  return x.freqType === 'everyNDays' ? daysBetween(start, t) % Math.max(1, x.freqDays) === 0 : t === start;
}
const STAMP = ['createdAt', 'createdBy', 'updatedAt', 'updatedBy', 'v', 'owner', 'deleted'];
function stripStamps(o) { const r = { ...o }; for (const k of STAMP) delete r[k]; return r; }
