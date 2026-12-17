// The Schedule automations (docs/architecture/17-automations-2.md): AUT-001..007 blocks follow what you did, AUT-041 wake and sleep, AUT-050 / AUT-051 missed blocks,
// and the Show rules AUT-018..023 (other apps' items drawn in your day, switched on or off). Each has a mode and ONE Undo. A rule that moves time or adds many items
// starts on "Ask me" (Q-2). A tick the person made themselves is never undone by a rule, and a rule never ticks a block the person unticked today (AUT-001).
import { createAutomations } from './automations.js';
import { hm } from './clock.js';
import { addDays } from '../time/civil.js';

const DAY3 = ['su', 'mo', 'tu', 'we', 'th', 'fr', 'sa'];                 // the AI task's day names (functions/ai/tasks.js)
export const SHOWS = [
  { id: 'AUT-018', source: 'tasks', title: 'Timed tasks in your day', about: 'To-Do tasks that have a time appear in the day.' },
  { id: 'AUT-019', source: 'training', title: 'Workout from your Training plan', about: 'A workout day shows its session.' },
  { id: 'AUT-020', source: 'grocery', title: 'Grocery trip', about: 'A planned shopping trip appears on its day.' },
  { id: 'AUT-021', source: 'bills', title: 'Bills due', about: 'Bills that are due appear in the day.' },
  { id: 'AUT-022', source: 'chores', title: 'Chores due', about: 'Chores with a planned time appear in the day.' },
  { id: 'AUT-023', source: 'external', title: 'Calendars you connected', about: 'Events from other calendars appear in the day, read only.' },
];
export function createRules(S) {
  const apps = (S.deps && S.deps.apps) || {};
  const tickTok = async (date, id, source) => { const r = await S.tick(date, id, true, { source, quiet: true }); return { date, id, was: !!(r && r.was) }; };
  const untickTok = async (t) => { if (t && t.id) await S.tick(t.date, t.id, t.was, { source: 'manual', force: true }); };
  const undoAll = async (toks) => { for (const t of toks || []) await untickTok(t); };
  const unticked = async (date, id) => !!(await S.kv.get(`sch.unticked.${date}.${id}`));
  // blocks of the day with this link, not done, not skipped, not unticked by the person today
  async function open(date, linkApp) {
    const day = await S.day(date), out = [];
    for (const b of day.blocks) if (!b.done && b.link && b.link.app === linkApp && !(await unticked(date, b.id)) && !((await S.store.get({ kind: 'blockDone', id: `${date}_${b.id}` })) || {}).skipped) out.push(b);
    return out;
  }
  // AUT-001: one workout ticks the training block nearest to now
  const gym = { id: 'AUT-001', title: 'A workout ticks its Training block', about: 'When you log a workout, the Training block of the day is ticked.', mode: 'do',
    async plan({ date }) { const c = await open(date, 'training'); if (!c.length) return null; const n = S.rnow().minutes, b = c.sort((x, y) => Math.abs(x.start - n) - Math.abs(y.start - n))[0]; return { ref: b.id, text: b.title + ' ticked from Training', data: { date, ids: [b.id] } }; },
    apply: async ({ date, ids }) => { const t = []; for (const id of ids) t.push(await tickTok(date, id, 'auto:gym')); return t; }, undo: undoAll };
  // AUT-002..005: a block is ticked when EVERY item linked to it is done (the app says which are linked, by block id)
  const linked = (id, title, about, linkApp, appKey, label, src) => ({ id, title, about, mode: 'do',
    async plan({ date }) { const a = apps[appKey]; if (!a || !a.forBlock) return null; const ids = [], names = []; for (const b of await open(date, linkApp)) { const it = (await a.forBlock(date, b.id)) || []; if (it.length && it.every((x) => x.done)) { ids.push(b.id); names.push(b.title); } } return ids.length ? { ref: ids.join(','), text: names.join(', ') + ' ticked from ' + label, data: { date, ids } } : null; },
    apply: async ({ date, ids }) => { const t = []; for (const id of ids) t.push(await tickTok(date, id, src)); return t; }, undo: undoAll });
  const meals = linked('AUT-002', 'Meals eaten tick their meal block', 'When every meal linked to a block is eaten or skipped, the block is ticked.', 'diet', 'diet', 'Diet', 'auto:meals');
  const skin = linked('AUT-003', 'Skin steps tick their skin block', 'When every step linked to a block is done, the block is ticked.', 'skin', 'skin', 'Skin', 'auto:skin');
  const chores = linked('AUT-004', 'Chores tick their chore block', 'When every chore linked to a block is done, the block is ticked. Undoing a chore removes only a tick this rule made.', 'chores', 'chores', 'Chores', 'auto:chores');
  const tasks = linked('AUT-005', 'Tasks tick their task block', 'When every task linked to a block is done, the block is ticked.', 'todo', 'tasks', 'To-Do', 'auto:tasks');
  // AUT-006: enough focus today ticks the focus block that is on now (or the last one that ended)
  const focus = { id: 'AUT-006', title: 'Focus time ticks a focus block', about: 'When your focus time today reaches the minutes you set, the focus block you are in is ticked.', mode: 'do',
    async plan({ date }) { const st = await S.settings(), need = st.focusMin || 25; if ((await S.focusToday()) < need) return null; const day = await S.day(date), b = day.blocks.filter((x) => !x.done && /focus|deep work|study/i.test(x.title) && x.state !== 'up').sort((x, y) => y.start - x.start)[0]; return b && !(await unticked(date, b.id)) ? { ref: b.id, text: b.title + ' ticked: ' + need + ' min of focus', data: { date, ids: [b.id] } } : null; },
    apply: async ({ date, ids }) => { const t = []; for (const id of ids) t.push(await tickTok(date, id, 'auto:focus')); return t; }, undo: undoAll };
  // AUT-007: ticking a block yourself ticks the items linked to it, with ONE Undo for all
  const down = { id: 'AUT-007', title: 'Ticking a block ticks what is linked to it', about: 'Meals, skin steps, chores and tasks linked to a block are ticked with it.', mode: 'do',
    async plan({ date, blockId }) {
      const L = await S.linkedOf(date, blockId), parts = []; let n = 0;
      for (const [k, items] of Object.entries(L)) { const todo = items.filter((x) => !x.done); if (todo.length && apps[k] && apps[k].tick) { n += todo.length; parts.push(todo.length + ' ' + (todo.length === 1 ? ({ tasks: 'task', chores: 'chore', skin: 'step', diet: 'meal' }[k] || 'item') : ({ tasks: 'tasks', chores: 'chores', skin: 'steps', diet: 'meals' }[k] || 'items'))); } }
      if (!n) return null; const day = await S.day(date), b = day.items.find((x) => x.id === blockId); return { ref: blockId, text: (b ? b.title : 'Block') + ': ' + parts.join(', ') + ' done', data: { date, blockId } };
    },
    async apply({ date, blockId }) { const L = await S.linkedOf(date, blockId), toks = []; for (const [k, items] of Object.entries(L)) for (const it of items.filter((x) => !x.done)) { if (apps[k] && apps[k].tick) { await apps[k].tick(it.id, true); toks.push({ app: k, id: it.id }); } } return toks; },
    async undo(toks) { for (const t of toks) if (apps[t.app] && apps[t.app].tick) await apps[t.app].tick(t.id, false); } };
  // AUT-041: skin and water follow wake and sleep. Asks once, then does it (the person can switch it off).
  const shape = { id: 'AUT-041', title: 'Skin and water follow your day', about: 'Your first and last block set when skin reminders and water slots run.', mode: 'ask',
    async plan({ date }) { const sh = await S.dayShapeOf(date); if (!sh) return null; const st = await S.settings(), cur = st.followDay; if (cur && cur.wake === sh.wake && cur.sleep === sh.sleep) return null; return { ref: 'shape', text: 'Skin and water follow your day: up ' + hm(sh.wake) + ', bed ' + hm(sh.sleep % 1440) + '.', data: { date, wake: sh.wake, sleep: sh.sleep } }; },
    async apply({ date, wake, sleep }) { const st = await S.settings(), prev = st.followDay || null; await S.saveSettings({ followDay: { wake, sleep } }); S.emit('day.shapeChanged', { date, wake: hm(wake), sleep: hm(sleep % 1440) }); return { prev }; },
    async undo({ prev }) { await S.saveSettings({ followDay: prev }); } };
  // AUT-050: a missed block gets a proposal for its next free time. Always Ask by default; Undo puts it back.
  const missed = { id: 'AUT-050', title: 'A missed block gets a new time', about: 'When a block passes untouched, the next free time is offered. Nothing moves without your tap unless you choose Do it.', mode: 'ask',
    async plan({ date }) { const r = await S.replan(date); if (!r.moves.length) return null; const c = r.card; return { ref: r.moves.filter((m) => m.kind !== 'push').map((m) => m.id).join(','), text: c ? c.title + '. ' + c.ask : 'Blocks missed', data: { moves: r.moves } }; },
    async apply({ moves }) { const r = await S.applyMoves(moves); return r.tokens; }, async undo(tokens) { for (const t of tokens.slice().reverse()) await S.restore(t); } };
  // AUT-051: AI places the missed blocks (paid, off until you turn it on). Its answer is checked against the free times; anything else falls back to AUT-050.
  const ai = { id: 'AUT-051', title: 'AI suggests new times for missed blocks', about: 'Uses your AI allowance. The suggestion is checked against your free times before you see it.', mode: 'off',
    async plan({ date }) {
      const call = S.deps.call; if (!call) return null; const base = await S.replan(date); if (!base.moves.length) return null;
      const free = []; for (let i = 0; i < 3; i++) { const d = addDays(date, i); for (const w of await S.freeSlots(d, { minutes: 15 })) free.push({ day: DAY3[new Date(d + 'T12:00:00Z').getUTCDay()], date: d, start: hm(w.start), end: hm(w.end), s: w.start, e: w.end }); }
      try {
        const r = await call('aiRun', { task: 'schedule.reschedule', input: { missed: base.moves.filter((m) => m.kind !== 'push').map((m) => ({ id: m.id, title: base.titleOf(m.id).slice(0, 60), minutes: m.from.end - m.from.start })), freeSlots: free.slice(0, 40).map(({ day, start, end }) => ({ day, start, end })) } });
        const moves = r && r.source === 'ai' && r.result && Array.isArray(r.result.moves) ? r.result.moves : null; if (!moves) return null;
        const ok = []; for (const m of moves) { const b = base.moves.find((x) => x.id === m.id && x.kind !== 'push'), slot = free.find((f) => f.day === m.day && f.start <= m.start && f.end >= m.end); if (b && slot && m.end > m.start && (m.end.length === 5)) { const [sh, sm] = m.start.split(':').map(Number), [eh, em] = m.end.split(':').map(Number); if (eh * 60 + em - sh * 60 - sm === b.from.end - b.from.start) ok.push({ ...b, kind: slot.date === date ? 'move' : 'tomorrow', to: { date: slot.date, start: sh * 60 + sm, end: eh * 60 + em }, why: 'Suggested by AI, checked against your free times.' }); } }
        return ok.length ? { ref: 'ai:' + ok.map((m) => m.id).join(','), text: 'AI suggests new times for ' + ok.length + (ok.length === 1 ? ' block.' : ' blocks.'), data: { moves: ok } } : null;
      } catch { return null; }                                       // any trouble: nothing is proposed (AUT-050 still works)
    }, apply: missed.apply, undo: missed.undo };
  const review = (id, key, title, about) => ({ id, title, about, mode: 'do', modes: ['do', 'off'], plan: async () => null, apply: async () => null, undo: async () => null, key });
  return [gym, meals, skin, chores, tasks, focus, down, shape, missed, ai, review('REV-morning', 'morning', 'Morning plan card', 'A short card with your day, once, in the morning.'), review('REV-evening', 'evening', 'Evening shutdown card', 'A short card in the evening: what is done, move the rest or let it go.'), review('REV-weekly', 'weekly', 'Weekly review (Sunday)', 'One short review of the week with one suggestion.')];
}

// the engine's automations: modes in settings, proposals and runs on the device
export function createSchedAutomations(S) {
  const rules = createRules(S), auto = createAutomations({ rules, kv: S.kv, now: S.now, emit: S.emit,
    loadModes: async () => (await S.settings()).autoModes || {}, saveMode: async (id, mode) => { const st = await S.settings(); await S.saveSettings({ autoModes: { ...(st.autoModes || {}), [id]: mode } }); } });
  auto.shows = async () => { const st = await S.settings(); return SHOWS.map((s) => ({ ...s, on: (st.sources || {})[s.source] !== false })); };
  auto.setShow = async (source, on) => { const st = await S.settings(); await S.saveSettings({ sources: { ...(st.sources || {}), [source]: !!on } }); return { msg: on ? 'Shown in your day' : 'Hidden from your day', undo: async () => auto.setShow(source, !on) }; };
  // listeners: the bus events that start rules. Returns a function that removes them.
  auto.wire = (bus) => {
    const t = () => S.today(), off = [], on = (type, fn) => off.push(bus.on(type, async (e) => { try { await fn(e.data || {}); } catch { /* a rule never breaks the app */ } }));
    const dateOf = (d) => d.date || t();
    on('workout.saved', (d) => auto.run('AUT-001', { date: dateOf(d) }, t())); on('workout.finished', (d) => auto.run('AUT-001', { date: dateOf(d) }, t())); on('cardio.saved', (d) => auto.run('AUT-001', { date: dateOf(d) }, t()));
    on('meal.logged', (d) => auto.run('AUT-002', { date: dateOf(d) }, t())); on('meal.skipped', (d) => auto.run('AUT-002', { date: dateOf(d) }, t()));
    on('skin.stepTicked', (d) => auto.run('AUT-003', { date: dateOf(d) }, t()));
    on('chore.done', (d) => auto.run('AUT-004', { date: dateOf(d) }, t()));
    on('chore.undone', (d) => untickAuto(dateOf(d), 'chores', 'auto:chores'));
    on('task.done', () => auto.run('AUT-005', { date: t() }, t())); on('task.reopened', () => untickAuto(t(), 'todo', 'auto:tasks'));
    on('focus.ended', () => auto.run('AUT-006', { date: t() }, t()));
    on('block.ticked', (d) => (d.source === 'manual' && d.done ? auto.run('AUT-007', { date: d.date, blockId: d.blockId }, t() + ':' + d.blockId) : null));
    on('routine.changed', () => auto.run('AUT-041', { date: t() }, t())); on('time.dayChanged', () => { auto.run('AUT-041', { date: t() }, t()); auto.run('AUT-050', { date: t() }, t()); }); on('app.visible', () => auto.run('AUT-050', { date: t() }, t()));
    return () => off.forEach((tok) => bus.off(tok));
  };
  // undoing a chore or reopening a task removes only a tick that the rule made (source auto:...), after its items are no longer all done
  async function untickAuto(date, linkApp, source) {
    const day = await S.day(date), a = (S.deps.apps || {})[linkApp === 'chores' ? 'chores' : 'tasks'];
    for (const b of day.blocks) if (b.done && b.source === source && b.link && b.link.app === linkApp) { const it = a && a.forBlock ? ((await a.forBlock(date, b.id)) || []) : []; if (!it.length || !it.every((x) => x.done)) await S.tick(date, b.id, false, { source: 'manual', force: true, quiet: true }); }
  }
  // the minute check (the screen calls it each minute and on open): proposals for missed blocks
  auto.minute = () => auto.run('AUT-050', { date: S.today() }, S.today());
  return auto;
}
