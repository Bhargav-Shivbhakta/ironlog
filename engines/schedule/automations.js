// The automation frame for Schedule: every rule has a mode (Do it / Ask me / Off) and one Undo (docs/architecture/17-automations*.md).
// Do: the rule applies at once and leaves a run with its undo token. Ask: it leaves a proposal (7 days) the person accepts or dismisses; accepting makes the same run.
// A token is plain data, so Undo still works after a reload. Proposals and runs live on the device (kv) until Data has the `proposals` and `automationRuns` kinds (R-19).
export const MODES = ['do', 'ask', 'off'];
export const MODE_LABEL = { do: 'Do it', ask: 'Ask me', off: 'Off' };
const DAY = 86400000, PROPOSAL_DAYS = 7;

// rules: [{id, title, about, mode (default), modes?, plan(input) -> {ref, text, data}|null, apply(data) -> token, undo(token)}]
export function createAutomations({ rules, kv, now = Date.now, loadModes, saveMode, emit = () => {}, ns = 'schedule' }) {
  const byId = Object.fromEntries(rules.map((r) => [r.id, r])), K = { p: ns + '.proposals', r: ns + '.runs' };
  let runN = 0;
  const get = async (k) => (await kv.get(k)) || [];
  const live = (ps) => ps.filter((p) => p.state === 'open' && p.expiresAt > now());
  async function modes() { const saved = (await loadModes()) || {}, out = {}; for (const r of rules) out[r.id] = (r.modes || MODES).includes(saved[r.id]) ? saved[r.id] : r.mode; return out; }
  async function setMode(id, mode) { if (!byId[id]) return { error: 'unknown-rule' }; if (!(byId[id].modes || MODES).includes(mode)) return { error: 'unknown-mode' }; await saveMode(id, mode); return { ok: true, mode }; }
  async function record(rule, p, token) {
    const run = { id: 'run' + ++runN + '-' + now().toString(36), ruleId: rule.id, ref: p.ref, text: p.text, at: now(), token, undone: false };
    await kv.set(K.r, [run, ...(await get(K.r))].slice(0, 50)); emit('automation.ran', { ruleId: rule.id, ref: String(p.ref).slice(0, 80) }); return run;
  }
  // input -> {skipped} | {proposal} | {run}. A proposal's id is fixed per rule, ref and day, so two devices (or two runs) make one.
  async function run(ruleId, input, today) {
    const rule = byId[ruleId]; if (!rule) return { error: 'unknown-rule' };
    const mode = (await modes())[ruleId]; if (mode === 'off') return { skipped: 'off' };
    const p = await rule.plan(input); if (!p) return { skipped: 'nothing' };
    const id = `${ruleId}_${p.ref}_${today}`, all = await get(K.p), old = all.find((x) => x.id === id);
    if (old && old.state !== 'open') return { skipped: 'already', proposal: old };
    if (mode === 'do') return { run: await record(rule, p, await rule.apply(p.data)) };
    if (old) { const fresh = { ...old, text: p.text, data: p.data }; await kv.set(K.p, all.map((x) => (x.id === id ? fresh : x))); return { skipped: 'already', proposal: fresh }; }
    const prop = { id, ruleId, ref: p.ref, text: p.text, data: p.data, state: 'open', expiresAt: now() + PROPOSAL_DAYS * DAY, at: now() };
    await kv.set(K.p, [prop, ...all].slice(0, 100)); emit('automation.ran', { ruleId, ref: 'proposed:' + String(p.ref).slice(0, 60) }); return { proposal: prop };
  }
  async function accept(id, extra = {}) {
    const all = await get(K.p), p = all.find((x) => x.id === id);
    if (!p || p.state !== 'open' || p.expiresAt <= now()) return { error: 'gone' };
    const rule = byId[p.ruleId], r = await record(rule, p, await rule.apply({ ...p.data, ...extra }));
    await kv.set(K.p, all.map((x) => (x.id === id ? { ...x, state: 'accepted' } : x))); return { run: r };
  }
  async function dismiss(id) { const all = await get(K.p); await kv.set(K.p, all.map((x) => (x.id === id && x.state === 'open' ? { ...x, state: 'dismissed' } : x))); return { ok: true }; }
  async function undo(runId) {
    const runs = await get(K.r), r = runs.find((x) => x.id === runId);
    if (!r || r.undone) return { error: 'nothing-to-undo' };
    await byId[r.ruleId].undo(r.token); await kv.set(K.r, runs.map((x) => (x.id === runId ? { ...x, undone: true } : x))); return { ok: true };
  }
  return { rules, modes, setMode, run, accept, dismiss, undo, proposals: async () => live(await get(K.p)), runs: async () => get(K.r) };
}
