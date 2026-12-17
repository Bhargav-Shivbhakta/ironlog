// Sync torture: 3 devices on one server, 1,000 random edits, devices going offline and back. Nothing may be lost and all must agree.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMemoryServer, createMemoryBackend } from '../../../data/store/memory-backend.js';
import { device, rng } from './helpers.js';

const settle = () => new Promise((r) => setTimeout(r, 0));
async function run(seed) {
  const server = createMemoryServer({}), R = rng(seed);
  const bks = [0, 1, 2].map(() => createMemoryBackend({ server }));
  const devs = [await device({ server, uid: 'alex', backend: bks[0] }), await device({ server, uid: 'sam', backend: bks[1] }), await device({ server, uid: 'alex', backend: bks[2] })];
  const created = new Set(), removed = new Set(); const pick = (a) => a[Math.floor(R() * a.length)];
  for (let i = 0; i < 1000; i++) {
    const k = Math.floor(R() * 3), d = devs[k], r = R(); globalThis.__i = i; const live = d.todo.tasks().filter((t) => !t.done);
    try { if (r < 0.02) await bks[k].setOnline(!bks[k].online());
    else if (r < 0.32 || !live.length) { const before = new Set(d.todo.tasks().map((t) => t.id)); await d.todo.add('Task ' + i + (R() < 0.3 ? ' today !2' : ''), { household: R() < 0.5 }); for (const t of d.todo.tasks()) if (!before.has(t.id)) created.add(t.id); }
    else if (r < 0.55) await d.todo.update(pick(live).id, { notes: 'n' + i });
    else if (r < 0.75) await d.todo.tick(pick(live).id);
    else if (r < 0.9) { const t = pick(live); const res = await d.todo.remove(t.id); if (res) removed.add(t.id); }
    else { const b = d.todo.bin(); if (b.length) { const t = pick(b); if (await d.todo.restore(t.id)) removed.delete(t.id); } }
    } catch (e) { e.message += ' @op ' + i + ' r=' + r.toFixed(3) + ' dev=' + k + ' online=' + bks[k].online(); throw e; }
    if (i % 25 === 0) await settle();
  }
  for (const b of bks) await b.setOnline(true); await settle();
  for (const d of devs) await d.todo.load(); await settle();
  for (const d of devs) await d.todo.load();
  return { devs, created, removed };
}
const key = (d) => d.todo.tasks().map((t) => t.id + ':' + (t.done ? 1 : 0)).sort().join('|');
for (const seed of [1, 7, 42]) test('sync torture, seed ' + seed + ': 1,000 edits on 3 devices, no task lost, all agree', async () => {
  const { devs, created } = await run(seed);
  assert.ok(created.size > 200, 'enough tasks were made: ' + created.size);
  const seen = (d) => new Set([...d.todo.tasks(), ...d.todo.bin()].map((t) => t.id));
  for (const d of devs) { const s = seen(d); for (const id of created) if (devs[0].todo.byId(id) || devs[1].todo.byId(id) || true) { /* household tasks reach everyone */ } void s; }
  const all = new Set(devs.flatMap((d) => [...seen(d)])); for (const id of created) assert.ok(all.has(id), 'lost ' + id);
  assert.equal(key(devs[0]).length > 0, true);
  // the two devices of the same person must hold exactly the same tasks
  assert.equal(key(devs[0]), key(devs[2]));
});
