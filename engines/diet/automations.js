// Diet's automations (docs/architecture/17-automations*.md). Each has a mode, Do it / Ask me / Off, kept on the device, and exactly one Undo.
//   Do it: runs and returns {applied, undo}. Ask me: returns a proposal that waits for accept(). Off: does nothing.
// The other apps are reached through ports (stubs here): grocery {listed(), addLines(lines) -> token, removeLines(token)}, schedule {tick(block) -> token, untick(token)},
// ai {planWeek(o)} (paid; absent = the rules plan from meal-plan.js runs instead).
import { RULES } from './config.js';
import { planWeek } from './meal-plan.js';

export const MODES = Object.freeze(['do', 'ask', 'off']);
export const MODE_LABEL = Object.freeze({ do: 'Do it', ask: 'Ask me', off: 'Off' });
export const AUTOMATIONS = Object.freeze([
  { id: 'AUT-002', title: 'Meals you log tick their Schedule block', fallback: 'do', needs: 'schedule' },
  { id: 'AUT-034', title: 'A meal plan that uses your pantry and fits your budget', fallback: 'off', needs: null, paid: true },
  { id: 'AUT-040', title: 'Workout days raise your protein', fallback: 'ask', needs: null },
]);
const KEY = (id) => 'diet.auto.' + id;

// AUT-040: the training-day target. Protein goes up inside the protein rule's top; calories go up only for Keep and Gain (never for a person losing weight, C 2.6.5).
export function trainingDayTargets(t, { trainingDay, goal, proteinMax }) {
  if (!trainingDay || !t) return { ...t, raised: false };
  const T = RULES.trainingDay, protein = Math.min(t.protein + T.protein, proteinMax != null ? proteinMax : t.protein + T.protein), kcal = goal === 'lose' ? t.kcal : t.kcal + T.kcalGainKeep;
  const raised = protein !== t.protein || kcal !== t.kcal;
  return { ...t, protein, kcal, raised, note: raised ? `Training day: ${kcal !== t.kcal ? '+' + (kcal - t.kcal) + ' kcal, ' : ''}+${protein - t.protein} g protein` : '' };
}

// shared: async () => {has(id), mode(id), setMode(id, m)} or null: the shell's one automations engine (LAUNCH A16). Where it has the rule, the mode is
// read from and written there (it copies the old device value once and keeps the device key as a mirror); without it (tests, no shell) the device key.
export function createAutomations({ kv, ports = {}, today, shared = null }) {
  const mem = {}, pending = {}, last = {};
  const def = (id) => AUTOMATIONS.find((a) => a.id === id);
  let sp = null; const S = () => (sp = sp || Promise.resolve().then(() => (shared ? shared() : null)).catch(() => null));
  const modeOf = async (id) => { const h = await S(); if (h && h.has(id)) { const m = h.mode(id); if (MODES.includes(m)) return m; }
    if (mem[id]) return mem[id]; let v = null; if (kv) { try { v = await kv.get(KEY(id)); } catch { /* memory */ } } return (mem[id] = MODES.includes(v) ? v : def(id).fallback); };
  const setMode = async (id, mode) => { if (!MODES.includes(mode) || !def(id)) return false; const h = await S(); if (h && h.has(id)) { await h.setMode(id, mode); return true; } mem[id] = mode; if (kv) { try { await kv.set(KEY(id), mode); } catch { /* memory */ } } return true; };
  const list = async () => Promise.all(AUTOMATIONS.map(async (a) => ({ ...a, mode: await modeOf(a.id), available: !a.needs || !!ports[a.needs] || false, paidStub: !!a.paid && !ports.ai })));

  // what each one would do now: {lines, label, apply(), undo(token)}
  const makers = {
    'AUT-002': (c) => ports.schedule && c.blockId ? { label: `Tick the ${c.slot || 'meal'} block`, apply: () => ports.schedule.tick({ blockId: c.blockId, status: c.status, date: c.date }), undo: (t) => ports.schedule.untick(t) } : null,
    'AUT-034': (c) => { const plan = ports.ai && ports.ai.planWeek ? ports.ai.planWeek(c.options) : planWeek(c.S, c.options); return { label: ports.ai ? 'Review the AI plan' : 'Review the plan', plan, apply: async () => plan, undo: () => null }; },
    'AUT-040': (c) => { const r = trainingDayTargets(c.targets, c); return r.raised ? { label: r.note, targets: r, apply: async () => r, undo: () => null } : null; },
  };
  // run(id, context): Off -> null, Ask me -> {proposal} until accept(id), Do it -> {applied, undo}
  async function run(id, ctx = {}) {
    const mode = await modeOf(id); if (mode === 'off' || !def(id)) return null;
    const it = await makers[id]({ today: today && today(), ...ctx }); if (!it) return null;
    if (mode === 'ask') { pending[id] = it; return { id, mode, proposal: { label: it.label, lines: it.lines || null } }; }
    const token = await it.apply(); last[id] = { it, token }; return { id, mode, applied: true, label: it.label, result: token };
  }
  const accept = async (id) => { const it = pending[id]; if (!it) return null; delete pending[id]; const token = await it.apply(); last[id] = { it, token }; return { id, applied: true, label: it.label, result: token }; };
  const dismiss = (id) => { delete pending[id]; return true; };
  const undo = async (id) => { const l = last[id]; if (!l) return false; delete last[id]; await l.it.undo(l.token); return true; };
  return { modeOf, setMode, list, run, accept, dismiss, undo, pending: (id) => !!pending[id] };
}
