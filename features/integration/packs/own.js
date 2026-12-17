// The rules an app ships with its own engine (Training, Skin, Pledge), registered at the shell without making the engine: each rule is a shell that has the rule's id, modes and
// triggers, and builds the real rule from the real engine the first time it has to plan, apply or undo. So an app that is closed costs nothing until a rule of it fires.
import { registerTrainingRules } from '../../training/automations.js';
import { createSkinAutomations } from '../../../engines/skin/automations.js';
import { rules as pledgeRules } from '../../../engines/pledge/automations.js';

const unmade = () => new Proxy({}, { get: (_, k) => (k === 'then' ? undefined : () => { throw new Error('This rule runs only once its app is ready'); }) });
// build(engine) -> [rule]. The stub engine is never called: the shell rules only copy the fields that need no engine.
// `rename` gives a rule another id where two apps number a rule the same (Skin's own AUT-003 and AUT-041 are not Schedule's: see skinRules).
function lazyRules(h, app, build, rename = {}) {
  let real = null; const made = () => (real || (real = (async () => { const e = await h.engine(app); return Object.fromEntries(build(e).map((r) => [r.id, r])); })()));
  return build(unmade()).map((r) => {
    const out = { ...r, id: rename[r.id] || r.id }, via = (name) => async (...a) => (await made())[r.id][name](...a);
    for (const f of ['plan', 'apply', 'undo', 'loadMode', 'legacySet']) if (typeof r[f] === 'function') out[f] = via(f);
    return out;
  });
}
export const trainingRules = (h) => { return lazyRules(h, 'training', (engine) => { let rs = []; registerTrainingRules({ register: (x) => { rs = x; } }, { engine, store: h.store, kv: h.kv, today: h.today }); return rs; }); };
// Schedule's pack owns AUT-003 (a skin step ticks its block) and AUT-041 (the day's wake and sleep change): Skin's rules of the same numbers are its side of them, under their own ids
export const skinRules = (h) => lazyRules(h, 'skin', (skin) => createSkinAutomations(skin), { 'AUT-003': 'SKN-AUT-003', 'AUT-041': 'SKN-AUT-041' });
export const pledgeRulesFor = (h) => lazyRules(h, 'pledge', (e) => pledgeRules(e, { notify: { submit: async (n) => (await h.notify()).submit(n), resolve: async (a, r) => (await h.notify()).resolve(a, r) } }));
export const ownRules = (h) => [...trainingRules(h), ...skinRules(h), ...pledgeRulesFor(h)];
