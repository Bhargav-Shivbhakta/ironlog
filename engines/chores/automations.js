// The automation frame for Chores: every rule has a mode (Do it / Ask me / Off) and one Undo (docs/architecture/17-automations*.md).
// Do: the rule applies at once and leaves a run with its undo. Ask: it leaves a proposal (7 days) that the person accepts or dismisses; accepting makes the same run.
// Proposals and runs live on the device (kv) until Data has the `proposals` and `automationRuns` kinds (request R-19). Modes live in the personal `automations/rules` record.
import { CFG } from './config.js';

export const MODES = ['do', 'ask', 'off'];
export const MODE_LABEL = { do: 'Do it', ask: 'Ask me', off: 'Off' };
const DAY = 86400000;

// rules: [{id, title, mode (default), plan(input) -> {ref, text, data} | null, apply(data) -> undo token, undo(token)}]
export function createAutomations({ rules, kv, now = Date.now, loadModes, saveMode, emit = () => {}, idOf = (n) => 'run' + n }) {
  const byId = Object.fromEntries(rules.map((r) => [r.id, r]));
  let runN = 0;
  const get = async (k) => (await kv.get(k)) || [];
  const live = (ps) => ps.filter((p) => p.state === 'open' && p.expiresAt > now());

  async function modes() {
    const saved = (await loadModes()) || {}, out = {};
    for (const r of rules) out[r.id] = r.derive ? await r.derive() : (r.modes || MODES).includes(saved[r.id]) ? saved[r.id] : r.mode;
    return out;
  }
  async function setMode(id, mode) {
    if (!byId[id]) return { error: 'unknown-rule' }; if (!(byId[id].modes || MODES).includes(mode)) return { error: 'unknown-mode' };
    if (byId[id].derive) return { error: 'agreement' };      // set by something else (fair rotation: both people must agree)
    if (byId[id].lockedOff && mode !== 'off' && !(await byId[id].lockedOff())) return { error: byId[id].lockText || 'locked' };
    await saveMode(id, mode); return { ok: true, mode };
  }
  async function record(rule, p, token) {
    const run = { id: idOf(++runN) + '-' + now().toString(36), ruleId: rule.id, ref: p.ref, text: p.text, at: now(), token, undone: false };
    await kv.set('chores.runs', [run, ...(await get('chores.runs'))].slice(0, 50)); emit('automation.ran', { ruleId: rule.id, ref: p.ref }); return run;
  }
  // input -> {skipped} | {proposal} | {run}. The proposal id is fixed per rule, ref and day, so two devices (or two runs) make one.
  async function run(ruleId, input, today) {
    const rule = byId[ruleId]; if (!rule) return { error: 'unknown-rule' };
    const mode = (await modes())[ruleId]; if (mode === 'off') return { skipped: 'off' };
    const p = await rule.plan(input); if (!p) return { skipped: 'nothing' };
    const id = `${ruleId}_${p.ref}_${today}`, all = await get('chores.proposals');
    if (all.some((x) => x.id === id)) return { skipped: 'already', proposal: all.find((x) => x.id === id) };
    if (mode === 'do') return { run: await record(rule, p, await rule.apply(p.data)) };
    const prop = { id, ruleId, ref: p.ref, text: p.text, data: p.data, state: 'open', expiresAt: now() + CFG.proposalDays * DAY, at: now() };
    await kv.set('chores.proposals', [prop, ...all].slice(0, 100)); return { proposal: prop };
  }
  async function accept(id, extra = {}) {
    const all = await get('chores.proposals'), p = all.find((x) => x.id === id);
    if (!p || p.state !== 'open' || p.expiresAt <= now()) return { error: 'gone' };
    const rule = byId[p.ruleId], r = await record(rule, p, await rule.apply({ ...p.data, ...extra }));
    await kv.set('chores.proposals', all.map((x) => (x.id === id ? { ...x, state: 'accepted' } : x))); return { run: r };
  }
  async function dismiss(id) { const all = await get('chores.proposals'); await kv.set('chores.proposals', all.map((x) => (x.id === id && x.state === 'open' ? { ...x, state: 'dismissed' } : x))); return { ok: true }; }
  async function undo(runId) {
    const runs = await get('chores.runs'), r = runs.find((x) => x.id === runId);
    if (!r || r.undone) return { error: 'nothing-to-undo' };
    await byId[r.ruleId].undo(r.token); await kv.set('chores.runs', runs.map((x) => (x.id === runId ? { ...x, undone: true } : x))); return { ok: true };
  }
  return { rules, modes, setMode, run, accept, dismiss, undo, proposals: async () => live(await get('chores.proposals')), runs: async () => get('chores.runs') };
}
