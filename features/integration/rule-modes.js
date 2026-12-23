// One owner for every rule's mode (LAUNCH A16): the shared automations engine (features/integration/hub-rules.js). Budget and Diet used to keep their
// own copies (Budget: settings/budget modes; Diet: the device's diet.auto.<id>); they now read and write the shared engine through this, and their
// old values are copied into it once (A13: copy-only, the old values stay where they were).
import { getHub } from '../hub-ref.js';

const ready = async (wait = 3000) => {
  let h = null; try { h = await getHub(); } catch { return null; }
  for (let t = 0; !h.automations && t < wait; t += 100) await new Promise((r) => setTimeout(r, 100));
  return h.automations ? h : null;
};
// {has(id), mode(id), setMode(id, mode)} over the shared engine, or null where there is none (tests, a page without the shell)
export async function sharedModes() {
  const h = await ready(); if (!h) return null;
  const A = h.automations, has = (id) => A.rules().some((r) => r.id === id);
  return { has, mode: (id) => (has(id) ? A.mode(id) : null), setMode: (id, m) => (has(id) ? A.setMode(id, m) : null), runs: (id) => { const r = A.rules().find((x) => x.id === id); return !!r && !r.holdOnly; } };
}
// copy an app's old modes once: old = {id: mode}; done() marks the copy (so a later change in the shared engine is never overwritten)
export async function copyOnce(old, done, S0 = null) {
  const S = S0 || await sharedModes(); if (!S) return false;
  for (const [id, m] of Object.entries(old || {})) if (m && S.has(id)) { try { await S.setMode(id, m); } catch { /* the default stays */ } }
  await done(); return true;
}
