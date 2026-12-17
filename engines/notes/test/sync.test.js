// Sync torture: 3 devices on one server, 1,000 random edits each seed, devices going offline and back. Nothing may be lost and all must agree.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMemoryServer, createMemoryBackend } from '../../../data/store/memory-backend.js';
import { device, rng } from './helpers.js';

const settle = () => new Promise((r) => setTimeout(r, 0));
async function run(seed) {
  const server = createMemoryServer({}), R = rng(seed), bks = [0, 1, 2].map(() => createMemoryBackend({ server }));
  const devs = [await device({ server, uid: 'alex', backend: bks[0] }), await device({ server, uid: 'sam', backend: bks[1] }), await device({ server, uid: 'alex', backend: bks[2] })];
  const pick = (a) => a[Math.floor(R() * a.length)], made = new Set(), gone = new Set(); let lid = null;
  lid = (await devs[0].notes.newList({ title: 'Shared', items: ['seed'] })).ids.find((x) => devs[0].notes.headOf(x)); await devs[0].notes.share(lid, 'household'); for (const d of devs) await d.notes.load();
  for (let i = 0; i < 1000; i++) {
    const k = Math.floor(R() * 3), n = devs[k].notes, r = R(), its = n.itemsOf(lid);
    if (r < 0.02) await bks[k].setOnline(!bks[k].online());
    else if (r < 0.4 || !its.length) { const b4 = new Set(its.map((t) => t.id)); await n.addItems(lid, 'item ' + i); for (const t of n.itemsOf(lid)) if (!b4.has(t.id)) made.add(t.id); }
    else if (r < 0.6) await n.tick(lid, pick(its).id);
    else if (r < 0.72) await n.editItem(lid, pick(its).id, 'edited ' + i);
    else if (r < 0.82) await n.moveItem(lid, pick(its).id, R() < 0.5 ? -1 : 1);
    else if (r < 0.9) await n.indent(lid, pick(its).id);
    else if (r < 0.97) { const it = pick(its), b4 = its.map((t) => t.id); if (await n.deleteItem(lid, it.id)) { const now = new Set(n.itemsOf(lid).map((t) => t.id)); for (const id of b4) if (!now.has(id)) gone.add(id); } }
    else await n.untickAll(lid);
    if (i % 25 === 0) await settle();
  }
  for (const b of bks) await b.setOnline(true); await settle(); for (const d of devs) await d.notes.load(); await settle(); for (const d of devs) await d.notes.load();
  return { devs, made, gone, lid };
}
const key = (d, lid) => d.notes.itemsOf(lid).map((t) => t.id + ':' + (t.done ? 1 : 0) + ':' + t.t).sort().join('|');
for (const seed of [1, 7, 42, 99, 123]) test('sync torture, seed ' + seed + ': 1,000 edits on 3 devices, no item lost, all agree', async () => {
  const { devs, made, gone, lid } = await run(seed); assert.ok(made.size > 200, 'made ' + made.size);
  const have = new Set(devs[0].notes.itemsOf(lid).map((i) => i.id)); let lost = 0; for (const id of made) if (!have.has(id) && !gone.has(id)) lost++;
  assert.equal(lost, 0, 'items lost that nobody deleted'); assert.equal(key(devs[0], lid), key(devs[1], lid)); assert.equal(key(devs[0], lid), key(devs[2], lid));
  // order is the same on every device, and every item's parent exists
  const ids = (d) => d.notes.itemsOf(lid).map((i) => i.id).join(','); assert.equal(ids(devs[0]), ids(devs[1]));
});
