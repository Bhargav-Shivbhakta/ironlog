// The Automations engine (architecture 17): ONE place, at the shell, that listens on the bus and runs every app's automation rules, whether or not that app
// is open. Apps hand in rules (see `rule` below); the engine owns the mode (Do it / Ask me / Off), the master switch, the chain limit (3 rules), one Undo for a
// whole chain, the ledger (what you undid is not redone today), sharing levels, apps not owned, and the 50-runs-a-day cap.
//
// rule = { id, app, kind: 'do'|'ask'|'show'|'remind', title, when: [eventType...] | {time: true}, needs: [app...], needsShare: [{kind, level}],
//          default: 'do'|'ask'|'off', modes?: [...], input?(env) -> object|null, plan(input, ctx) -> {ref, text, data}|null, apply(data, ctx) -> token, undo(token, ctx),
//          legacyMode?() -> mode|null, legacySet?(mode) }       a `show` rule has no plan: it only lists (mode On / Off)
// ctx = { today, date, a: (app) => Promise<adapter>, can(kind, level) }  (the hub's adapters; the engine never imports an app)
import { createState } from './state.js';

export const MODES = ['do', 'ask', 'off'];
export const MODE_LABEL = { do: 'Do it', ask: 'Ask me', off: 'Off', on: 'On' };
export const LIMITS = { chain: 3, perDay: 50, proposalDays: 7 };
const LEVELS = { none: 0, view: 1, edit: 2 };

export function createAutomations({ bus, store = null, kv = null, today, now = Date.now, owns = () => true, levelOf = () => 'edit', adapter = async () => null, newId = null }) {
  const st = createState({ store, kv, now }), rules = new Map(), chains = new Map(), watchers = [], legacy = new Map();
  let seq = 0, active = null, queue = Promise.resolve(), started = false, restoreEmit = null;
  const id = newId || ((p) => p + (++seq).toString(36) + now().toString(36).slice(-4));
  const A = { rules: () => [...rules.values()].map(describe) };
  const okModes = (r) => (r.kind === 'show' ? ['on', 'off'] : r.modes || MODES);

  function describe(r) {
    const locked = (r.needs || []).filter((a) => !owns(a)), m = modeSync(r);
    return { id: r.id, app: r.app, kind: r.kind, title: r.title, modes: okModes(r), needs: r.needs || [], locked: locked.length ? 'Needs ' + locked.join(', ') : null, mode: m, label: MODE_LABEL[m], def: r.default || okModes(r)[0], holdOnly: !!r.holdOnly };
  }
  // the app's own setting wins (its screen writes there), then the person's choice here, then the default. setMode writes both (legacySet), so they never differ.
  // `copyMode`: the app's old value is only copied here once (refreshOne); from then on this engine is the one owner and the app's copy a mirror (LAUNCH A16).
  function modeSync(r) {
    const lg = r.legacyMode ? r.legacyMode() : legacy.get(r.id) || null, own = st.modeOf(r.id);
    return [...(r.copyMode ? [own, lg] : [lg, own]), r.default || (r.kind === 'show' ? 'on' : 'do')].find((m) => m && okModes(r).includes(m));
  }
  A.register = (list) => {
    for (const r of [].concat(list)) {
      if (!r.id || !r.app) throw new Error('A rule needs an id and an app');
      if (r.holdOnly) { rules.set(r.id, { when: [], ...r, plan: () => null, apply: async () => null, undo: async () => null }); continue; }      // its app runs it; its mode lives here
      if (r.kind !== 'show' && (typeof r.plan !== 'function' || typeof r.apply !== 'function' || typeof r.undo !== 'function')) throw new Error(r.id + ': plan, apply and undo are required');
      rules.set(r.id, r);
    }
    return A;
  };
  // an app whose own screen keeps the mode (async: `loadMode`) is read before each run and by `refresh()` for the settings list
  const refreshOne = async (r) => {
    if (!r.loadMode) return;
    try { legacy.set(r.id, await r.loadMode()); } catch { /* keep the last */ }
    const v = legacy.get(r.id);
    if (r.copyMode && v && okModes(r).includes(v) && !st.modeOf(r.id)) { try { await st.setMode(r.id, v); } catch { /* copied next time */ } }
  };
  A.refresh = async () => { for (const r of rules.values()) await refreshOne(r); return A.rules(); };
  A.mode = (rid) => { const r = rules.get(rid); return r ? modeSync(r) : 'off'; };
  A.setMode = async (rid, mode) => {
    const r = rules.get(rid); if (!r) return { error: 'unknown-rule' }; if (!okModes(r).includes(mode)) return { error: 'unknown-mode' };
    await st.setMode(rid, mode); legacy.set(rid, mode); if (r.legacySet) await r.legacySet(mode); if (bus) bus.emit('automation.modeChanged', { ruleId: rid, mode }); return { ok: true, mode };
  };
  A.setMaster = (on) => st.setMaster(on); A.pauseToday = (on = true) => st.pause(on ? today() : null);
  A.master = () => st.get().master !== false; A.paused = () => st.get().pausedOn === today();

  // ---- the run of one rule on one event ----
  const keyOf = (r, ref) => `${r.id}|${ref}|${today()}`;
  const ctxFor = () => ({ today: today(), date: today(), a: (app) => adapter(app), can: (kind, level) => LEVELS[levelOf(kind)] >= LEVELS[level || 'view'] });
  async function note(chain, r, status, text, extra = {}) { const run = { runId: id('run'), chainId: chain.id, ruleId: r.id, app: r.app, status, text, at: now(), undone: false, ...extra }; await st.addRun(run); return run; }
  async function gate(r, env, chain) {
    if (!A.master()) return 'master-off'; if (A.paused()) return 'paused';
    if (modeSync(r) === 'off') return 'off';
    for (const a of r.needs || []) if (!owns(a)) return 'needs:' + a;
    for (const s of r.needsShare || []) if (LEVELS[levelOf(s.kind)] < LEVELS[s.level || 'view']) return 'needs-sharing:' + s.kind;
    if (env && env.source && env.source !== 'local') return 'not-local';                 // another device's change never makes a second run (5.4)
    if (chain.rules.includes(r.id)) return 'own-chain';                                   // G-3
    if (chain.rules.length >= LIMITS.chain) {                                              // G-4
      chain.stopped = true; if (bus) { try { bus.emit('bus.loop', { type: r.id, chain: chain.rules.slice() }); } catch { /* reported */ } }
      await note(chain, r, 'stopped', 'Stopped: too many steps in a row'); return 'chain-cap';
    }
    const counts = await st.counts(); if ((counts[today()] || 0) >= LIMITS.perDay) return 'rate-cap';   // G-5
    return null;
  }
  function chainFor(env) {
    const cid = env.actionId && chains.has(env.actionId) ? env.actionId : id('chain'), chain = chains.get(cid) || { id: cid, rules: [], runs: [], at: now() };
    chains.set(cid, chain); if (chains.size > 100) chains.delete(chains.keys().next().value); return chain;
  }
  async function runOne(r, env, results) {
    await refreshOne(r); const chain = chainFor(env), why = await gate(r, env, chain); if (why) { results.push({ ruleId: r.id, status: 'skipped', why }); return; }
    let input; try { input = r.input ? r.input(env) : env.data || {}; } catch { input = null; }
    if (input === null || input === undefined) { results.push({ ruleId: r.id, status: 'skipped', why: 'no-input' }); return; }
    if (r.kind === 'show') return;
    const ctx = ctxFor(); let p; try { p = await r.plan(input, ctx); } catch (e) { results.push({ ruleId: r.id, status: 'error', why: String(e && e.message) }); return; }
    if (!p) { results.push({ ruleId: r.id, status: 'skipped', why: 'nothing' }); return; }
    const key = keyOf(r, p.ref || ''); if (st.undone(key)) { results.push({ ruleId: r.id, status: 'skipped', why: 'undone-today' }); return; }   // AU-5
    return modeSync(r) === 'ask' ? propose(r, p, chain, key, results) : execute(r, p, chain, key, ctx, results);
  }
  async function propose(r, p, chain, key, results) {
    const list = await st.proposals(), old = list.find((x) => x.key === key);
    if (old) { results.push({ ruleId: r.id, status: 'skipped', why: 'already', proposal: old.id }); return; }
    const pr = { id: id('prop'), key, ruleId: r.id, app: r.app, text: p.text, data: p.data, ref: p.ref || '', state: 'open', at: now(), expiresAt: now() + LIMITS.proposalDays * 86400000, chainId: chain.id };
    await st.setProposals([pr, ...list.filter((x) => x.state !== 'open' || x.expiresAt > now())]); if (bus) bus.emit('automation.proposed', { ruleId: r.id, proposalId: pr.id });
    results.push({ ruleId: r.id, status: 'proposed', proposal: pr.id, text: p.text });
  }
  async function execute(r, p, chain, key, ctx, results) {
    const prev = active; active = chain; chain.rules.push(r.id); let token, err = null;
    try { token = await r.apply(p.data, ctx); } catch (e) { err = e; } finally { active = prev; }
    if (err) { chain.rules.pop(); results.push({ ruleId: r.id, status: 'error', why: String(err.message || err) }); return; }
    const counts = await st.counts(); counts[today()] = (counts[today()] || 0) + 1; for (const k of Object.keys(counts)) if (k < today()) delete counts[k]; await st.setCounts(counts);
    const run = await note(chain, r, 'done', p.text, { ref: p.ref || '', key }); chain.runs.push({ run, rule: r, token, key });
    if (bus) bus.emit('automation.ran', { ruleId: r.id, ref: String(p.ref || '').slice(0, 80) });
    results.push({ ruleId: r.id, status: 'done', text: p.text, runId: run.runId, chainId: chain.id });
  }

  // ---- delivery: one event at a time, in order; the whole run of one event finishes before the next starts ----
  const pending = new Set();
  function enqueue(job) { const p = queue.then(job).catch(() => {}); queue = p; pending.add(p); p.then(() => pending.delete(p)); return p; }
  const matching = (type) => [...rules.values()].filter((r) => Array.isArray(r.when) && r.when.includes(type));
  function handle(type, data = {}, meta = {}) {
    const out = [], env = { type, data, source: 'local', actionId: null, ...meta };
    return enqueue(async () => { await st.load(); for (const r of matching(type)) await runOne(r, env, out); }).then(() => out);
  }
  A.handle = handle;                                 // by hand (tests, the door's "Check now"): resolves with what every matching rule did
  A.checkNow = () => {                               // the time rules: on a new day, when the app is opened again, and every minute (the door calls `minute`)
    const out = [];
    return enqueue(async () => { await st.load(); for (const r of [...rules.values()].filter((x) => x.time || (x.when && x.when.time))) await runOne(r, { type: 'time.check', data: { date: today() }, source: 'local', actionId: null }, out); }).then(() => out);
  };
  A.idle = async () => { while (pending.size) { await Promise.all([...pending]); await new Promise((r) => setTimeout(r, 0)); } };

  // ---- proposals and undo ----
  A.proposals = async () => (await st.proposals()).filter((x) => x.state === 'open' && x.expiresAt > now()).map(({ id: i, ruleId, app, text, at }) => ({ id: i, ruleId, app, text, at }));
  A.accept = async (pid) => {
    await st.load(); const all = await st.proposals(), pr = all.find((x) => x.id === pid && x.state === 'open'); if (!pr) return { error: 'gone' };
    const r = rules.get(pr.ruleId); if (!r) return { error: 'unknown-rule' }; const out = [];
    await enqueue(async () => {
      const chain = { id: id('chain'), rules: [], runs: [], at: now() }; chains.set(chain.id, chain);
      await st.setProposals(all.map((x) => (x.id === pid ? { ...x, state: 'accepted' } : x)));
      await execute(r, { ref: pr.ref, text: pr.text, data: pr.data }, chain, pr.key, ctxFor(), out);
    });
    return out[0] || { error: 'not-run' };
  };
  A.dismiss = async (pid) => { const all = await st.proposals(); await st.setProposals(all.map((x) => (x.id === pid ? { ...x, state: 'dismissed' } : x))); return { ok: true }; };
  A.recent = () => st.runs();
  // One Undo for a whole chain: every write of every rule in it, newest first. A record changed since stops it (the rule's undo throws) and says so.
  A.undo = async (chainOrRunId) => {
    const runs = await st.runs(), hit = runs.find((x) => x.runId === chainOrRunId || x.chainId === chainOrRunId); if (!hit) return { error: 'gone' };
    const chain = chains.get(hit.chainId); if (!chain) return { error: 'expired' };
    const undone = [];
    for (const e of chain.runs.slice().reverse()) {
      if (e.run.undone) continue;
      try { await e.rule.undo(e.token, ctxFor()); } catch (x) { return { error: 'changed', text: String(x && x.message ? x.message : x), undone }; }
      e.run.undone = true; await st.markUndone(e.key); undone.push(e.run.runId);
    }
    await st.setRuns((await st.runs()).map((x) => (x.chainId === hit.chainId && undone.includes(x.runId) ? { ...x, undone: true } : x)));
    if (bus) for (const u of undone) bus.emit('automation.undone', { runId: u });
    return { ok: true, undone };
  };

  // ---- start: listen at the shell, for every rule's trigger, and stamp what a rule's writes emit with the chain they belong to ----
  A.start = () => {
    if (started) return A.stop; started = true;
    const types = new Set(); for (const r of rules.values()) if (Array.isArray(r.when)) r.when.forEach((t) => types.add(t));
    for (const t of types) watchers.push(bus.on(t, (env) => { enqueue(async () => { await st.load(); const out = []; for (const r of matching(t)) await runOne(r, env, out); }); }, { order: 50 }));
    for (const t of ['time.dayChanged', 'app.visible']) watchers.push(bus.on(t, () => { A.checkNow(); }, { order: 50 }));
    const orig = bus.emit.bind(bus), patched = (type, data, meta = {}) => orig(type, data, active && !meta.actionId ? { ...meta, actionId: active.id } : meta);
    bus.emit = patched; restoreEmit = () => { if (bus.emit === patched) bus.emit = orig; };
    return A.stop;
  };
  A.stop = () => { for (const t of watchers.splice(0)) bus.off(t); if (restoreEmit) restoreEmit(); restoreEmit = null; started = false; };
  A.state = st;
  return A;
}
