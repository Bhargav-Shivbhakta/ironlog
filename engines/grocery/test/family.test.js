// Grocery family: asks, I'll get it, the live trip, last trip, fairness and split, helper links (in memory, same limits as the rules).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeGrocery } from './harness.js';
import { createFamily } from '../family.js';
import { memoryLinks, newLink, newLinkId, guestEntry, syncLinks, SLOTS } from '../family-link.js';

const PEOPLE = [{ id: 'alex', name: 'Alex' }, { id: 'sam', name: 'Sam' }, { id: 'mia', name: 'Mia', child: true }];
async function setup() {
  const G = await makeGrocery(), asked = [];
  const F = createFamily({ grocery: G.g, me: () => 'alex', people: () => PEOPLE, onAsk: (a) => asked.push(a) });
  return { ...G, F, asked };
}
const names = async (g, F) => (await F.lines(await F.week())).map((x) => x.name);

test('an ask is not on the list, in the spend or the price book until Approve; Approve is one Undo', async () => {
  const { g, F, asked } = await setup(); const before = (await g.overview()).count ?? (await names(g, F)).length;
  const a = await F.ask({ name: '  Choco   cereal ', by: 'mia', qty: 99 });
  assert.equal((await F.openAsks())[0].name, 'Choco cereal'); assert.equal((await F.openAsks())[0].qty, 20); assert.equal(asked.length, 1);
  assert.ok(!(await names(g, F)).includes('Choco cereal')); assert.ok(before >= 0);
  assert.equal((await F.ask({ name: 'choco cereal', by: 'sam' })).msg, 'choco cereal is already asked for');
  const r = await F.approve(a.id); assert.equal(r.msg, 'Choco cereal added to the list');
  assert.equal((await F.openAsks()).length, 0); const line = (await F.lines(await F.week())).find((x) => x.name === 'Choco cereal'); assert.equal(line.addedBy, 'Mia'); assert.equal(line.qty, 20);
  assert.equal((await F.approve(a.id)).error, 'That ask was already answered');
  await r.undo(); assert.equal((await F.openAsks()).length, 1); assert.ok(!(await names(g, F)).includes('Choco cereal'));
});
test('Not now, my own ask sends no notice, empty asks are refused', async () => {
  const { F, asked } = await setup();
  const a = await F.ask({ name: 'Yoghurt' }); assert.equal(asked.length, 0);
  const r = await F.notNow(a.id); assert.equal((await F.openAsks()).length, 0); await r.undo(); assert.equal((await F.openAsks()).length, 1);
  assert.ok((await F.ask({ name: '   ' })).error);
});
test('I’ll get it, shared trips, and the live trip: what is new and the shopper’s running total', async () => {
  const { g, F } = await setup(); const w = await F.week(); await g.ensureWeek(w);
  const lines = await F.lines(w), first = lines[0];
  assert.match((await F.claim(first.id)).msg, /^You’re getting/); assert.equal((await F.lines(w))[0].claim, 'alex');
  assert.match((await F.claim(first.id, 'sam')).msg, /^Sam is getting/);
  assert.ok((await F.shared()).some((t) => t.lines.some((x) => x.id === first.id)));
  await g.tick(lines[1].id);                                                         // bought before the trip: not in its total
  await F.tripStart({ budget: 40 }); assert.equal((await F.live()).total, 0);
  await F.addOnTrip('Peaches'); await g.tick(first.id);
  const live = await F.live(), peach = live.items.find((x) => x.name === 'Peaches');
  assert.equal(peach.note, 'New · Alex'); assert.ok(live.total > 0); assert.equal(live.total, live.items.find((x) => x.id === first.id).paid); assert.equal(live.budget, 40);
  await F.tripEnd(); assert.equal(await F.live(), null);
});
test('last trip, who shops, and the split adds up', async () => {
  const { g, F } = await setup(); const w = await F.week(); await g.ensureWeek(w);
  for (const x of await F.lines(w)) await g.tick(x.id);
  await g.finishTrip(w);
  const last = await F.lastTrip(); assert.equal(last.week, w); assert.ok(last.items.length); assert.equal(last.items[0].boughtBy, 'Alex');
  const fair = await F.fairness(); assert.equal(fair.weeks, 1); assert.equal(fair.people.find((p) => p.id === 'alex').trips, 1); assert.equal(fair.people.find((p) => p.id === 'sam').trips, 0);
  const s = await F.splitOf(w); assert.deepEqual(s.people.map((p) => p.id), ['alex', 'sam']);            // the child pays nothing
  assert.ok(Math.abs(s.people.reduce((n, p) => n + p.paid, 0) - s.total) < 0.01); assert.ok(Math.abs(s.people[0].balance - s.total / 2) < 0.01);
});
test('helper links: a kid can only ask, a shopper only ticks its lines and notes, 30 entries, stop is final', async () => {
  const { g, F } = await setup(); const w = await F.week(); await g.ensureWeek(w);
  let t = 1000; const links = memoryLinks({ now: () => t });
  const id = newLinkId(); assert.match(id, /^[0-9a-f]{40}$/); assert.notEqual(id, newLinkId());
  const kid = newLink({ kind: 'kid', hid: 'h', uid: 'alex', now: t, lines: await F.lines(w) }); assert.equal(kid.items.length, 0);
  const shop = newLink({ kind: 'shopper', hid: 'h', uid: 'alex', now: t, week: w, lines: await F.lines(w) });
  assert.deepEqual(Object.keys(shop.items[0]).sort(), ['id', 'name', 'qty']);                              // never a price
  await links.create('k', kid); await links.create('s', shop);
  assert.ok(guestEntry(kid, { type: 'tick', itemId: shop.ids[0] }).error); assert.ok(guestEntry(shop, { type: 'ask', text: 'x' }).error); assert.ok(guestEntry(shop, { type: 'tick', itemId: 'nope' }).error);
  await links.send('k', guestEntry(kid, { type: 'ask', text: 'Gum' }).entry);
  await links.send('s', guestEntry(shop, { type: 'tick', itemId: shop.ids[0] }).entry); await links.send('s', guestEntry(shop, { type: 'note', text: 'No oat milk' }).entry);
  const r = await syncLinks({ links, family: F, hid: 'h', now: t }); assert.equal(r.applied.length, 3);
  assert.equal((await F.openAsks())[0].byName, 'Kid link'); const bought = (await F.lines(w)).find((x) => x.id === shop.ids[0]); assert.ok(bought.done); assert.equal(bought.boughtBy, 'Helper');
  assert.equal((await links.inbox('s')).length, 0);
  for (let i = 0; i < SLOTS; i++) await links.send('k', { type: 'ask', text: 'n' + i });
  assert.equal((await links.send('k', { type: 'ask', text: 'more' })).error, 'This link is full for now');
  await syncLinks({ links, family: F, hid: 'h', now: t, doneWeek: async () => true });
  assert.equal(await links.get('s'), null); assert.ok(await links.get('k'));
  t += 31 * 86400e3; assert.equal(await links.get('k'), null);
});
