// Routine buddy (skin-ten row 19): mutual, one person, "streak" and "done today" and nothing else. Both switch it on. Today the buddy is the household partner:
// each keeps one small record of their own (skinPlan/buddy) and reads the other's through the store (its permit decides). A friend outside the household needs a
// skin circle, which sharing-model.md leaves out at launch (a CEO decision); this file is the only place that would change.
export const NUDGES_A_DAY = 1;
// deps: {store, today, me: () => uid, other: () => {uid, name} | null}
export function createBuddy({ store, today, me = () => 'me', other = () => null }) {
  const ref = { kind: 'skinPlan', id: 'buddy' };
  const read = async (owner) => { const r = await store.get(owner ? { ...ref, owner } : ref, owner ? { owner, source: 'server' } : {}); return r && r.json ? JSON.parse(r.json) : null; };
  const write = async (v) => { const json = JSON.stringify(v); if (await store.get(ref)) await store.update(ref, { json }); else await store.create('skinPlan', { json }, { id: 'buddy' }); };
  return {
    async set(on) { const cur = (await read()) || {}; await write({ ...cur, on: !!on }); },
    // my two numbers, after a change to the routine
    async publish(streak, done) { const cur = await read(); if (!cur || !cur.on) return; const next = { ...cur, date: today(), streak: Number(streak) || 0, done: !!done }; if (JSON.stringify(next) !== JSON.stringify(cur)) await write(next); },
    async state() {
      const mine = await read(), who = other(); if (!who) return { on: false, who: null };
      if (!mine || !mine.on) return { on: false, who: who.name };
      const theirs = await read(who.uid).catch(() => null);
      if (!theirs || !theirs.on) return { on: true, who: who.name, mutual: false };
      return { on: true, who: who.name, mutual: true, streak: theirs.streak || 0, done: theirs.date === today() && !!theirs.done, nudged: theirs.nudge === today(), sent: mine.nudge === today() };
    },
    async nudge() { const cur = await read(); if (!cur || !cur.on) return { ok: false, say: 'Turn on your buddy first.' }; if (cur.nudge === today()) return { ok: false, say: 'One nudge a day.' }; await write({ ...cur, nudge: today() }); return { ok: true }; },
  };
}
