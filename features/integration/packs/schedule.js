// Schedule's rules (AUT-001..007, 041, 050) as rules of the Automations engine. The rule bodies are Schedule's own (engines/schedule/rules.js: plan, apply, undo);
// what changes is who listens (the shell, not the Schedule screen) and who keeps the chain and the one Undo. The modes stay in Schedule's settings (`autoModes`).
import { createRules } from '../../../engines/schedule/rules.js';

export function scheduleRules(h) {
  let nat = null;
  const native = async (id) => { if (!nat) { const S = await h.engine('schedule'); nat = Object.fromEntries(createRules(S).map((r) => [r.id, r])); } return nat[id]; };
  const modesOf = async () => ((await (await h.engine('schedule')).settings()).autoModes) || {};
  const date = (env) => (env.data && env.data.date) || h.today();
  const mk = (id, when, input, extra = {}) => ({ id, app: 'schedule', kind: 'do', title: '', when, needs: ['schedule'], default: 'do', input,
    plan: async (i) => (await native(id)).plan(i), apply: async (d) => (await native(id)).apply(d), undo: async (t) => (await native(id)).undo(t),
    loadMode: async () => (await modesOf())[id] || null,
    legacySet: async (m) => { const S = await h.engine('schedule'), st = await S.settings(); await S.saveSettings({ autoModes: { ...(st.autoModes || {}), [id]: m } }); }, ...extra });
  const t = (id, title, when, input, extra) => ({ ...mk(id, when, input, extra), title });
  const rules = [
    t('AUT-001', 'A workout ticks its Training block', ['workout.finished', 'cardio.saved'], (e) => ({ date: date(e) }), { needs: ['schedule', 'training'] }),
    t('AUT-002', 'Meals eaten tick their meal block', ['meal.logged', 'meal.skipped'], (e) => ({ date: date(e) }), { needs: ['schedule', 'diet'] }),
    t('AUT-003', 'Skin steps tick their skin block', ['skin.stepTicked'], (e) => ({ date: date(e) }), { needs: ['schedule', 'skin'] }),
    t('AUT-004', 'Chores tick their chore block', ['chore.done'], (e) => ({ date: date(e) }), { needs: ['schedule', 'chores'] }),
    t('AUT-005', 'Tasks tick their task block', ['task.done'], () => ({ date: h.today() }), { needs: ['schedule', 'todo'] }),
    t('AUT-006', 'Focus time ticks a focus block', ['focus.ended'], () => ({ date: h.today() }), { needs: ['schedule'] }),
    // AUT-007 only for a tick the person made (a rule's own tick never ticks things again: G-3)
    t('AUT-007', 'Ticking a block ticks what is linked to it', ['block.ticked'], (e) => (e.data.source === 'manual' && e.data.done ? { date: e.data.date, blockId: e.data.blockId } : null), { needs: ['schedule'] }),
    t('AUT-041', 'Skin and water follow your day', ['routine.changed', 'time.dayChanged'], () => ({ date: h.today() }), { default: 'ask', needs: ['schedule'] }),
    t('AUT-050', 'A missed block gets a new time', ['time.dayChanged', 'app.visible'], () => ({ date: h.today() }), { default: 'ask', needs: ['schedule'] }),
  ];
  // taking a done item back removes only the tick a rule made (Schedule's `untickAuto`): a chore undone, a task reopened
  const untick = (id, title, when, linkApp, source, adapterApp) => ({ id, app: 'schedule', kind: 'do', title, when, needs: ['schedule', adapterApp], default: 'do', input: () => ({ date: h.today() }),
    async plan({ date }) {
      const s = await h.adapter('schedule'), a = await h.adapter(adapterApp), S = await h.engine('schedule'), day = await S.day(date), ids = [];
      for (const b of day.blocks) if (b.done && b.source === source && b.link && b.link.app === linkApp) { const items = (await a.forBlock(date, b.id)) || []; if (!items.length || !items.every((x) => x.done)) ids.push(b.id); }
      void s; return ids.length ? { ref: ids.join(','), text: 'Block unticked: its ' + (linkApp === 'chores' ? 'chore' : 'task') + ' is not done', data: { date, ids } } : null;
    },
    apply: async ({ date, ids }, ctx) => { const s = await ctx.a('schedule'), toks = []; for (const id of ids) toks.push(await s.tick({ blockId: id, date, status: 'undone' })); return toks.map((x) => ({ ...x, was: true })); },
    undo: async (toks, ctx) => { const s = await ctx.a('schedule'); for (const x of toks) await s.setBlock(x.date, x.blockId, true, 'auto:undo'); } });
  rules.push(untick('AUT-004u', 'A chore taken back unticks its block', ['chore.undone'], 'chores', 'auto:chores', 'chores'), untick('AUT-005u', 'A task reopened unticks its block', ['task.reopened'], 'todo', 'auto:tasks', 'todo'));
  return rules;
}
