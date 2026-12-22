// The community engine on the in-memory port: what a template holds, the screening words, the daily limit, one review a product, copy and delete.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createCommunity, templateOf, withTemplate, screen, keyOf, PER_DAY } from '../community.js';
import { createDevCommunity } from '../../../features/skin/community-dev.js';

const PLAN = { routines: [{ id: 'am', slot: 'am', steps: [{ id: 'a', name: 'Cleanser', amount: '1 pump', note: 'private', product: 'p1' }, { id: 'b', name: 'Retinol', freq: { t: 'alt' } }] }] };
const make = () => { const port = createDevCommunity({ empty: true }); return { port, c: createCommunity({ port, online: () => true }) }; };

test('a template holds step names only, and unticked steps stay out', () => {
  assert.deepEqual(templateOf(PLAN), { am: ['Cleanser', 'Retinol (every other day)'], pm: [], other: [] });
  assert.deepEqual(templateOf(PLAN, new Set(['b'])).am, ['Cleanser']);
  assert.equal(JSON.stringify(templateOf(PLAN)).includes('private'), false);
});
test('copying adds routines of their own and changes nothing of mine', () => {
  const next = withTemplate(PLAN, { title: 'Calm', am: ['Gel', 'Serum (every other day)'], pm: [], other: [] });
  assert.equal(next.routines.length, 2); assert.deepEqual(next.routines[0], PLAN.routines[0]);
  assert.deepEqual(next.routines[1].steps.map((s) => [s.name, s.freq && s.freq.t]), [['Gel', undefined], ['Serum', 'alt']]);
});
test('screening: links, addresses, numbers and claims are refused; step names like "treatment" are not', () => {
  for (const bad of ['a@example.co.test', 'see www.x.com', 'call 555-123-4567', 'this cures acne', 'it healed me']) assert.notEqual(screen(bad), '', bad);
  for (const ok of ['Salicylic acid treatment', 'SPF 50', 'Stung for 2 days']) assert.equal(screen(ok), '', ok);
  assert.equal(keyOf('  Night Gel, 50ml! '), 'night gel 50ml');
});
test('everything new waits for review; five a day; one review a product; delete takes it all', async () => {
  const { port, c } = make();
  const tpl = templateOf(PLAN);
  assert.equal((await c.shareRoutine({ title: 'Calm', template: tpl })).ok, true);
  assert.equal((await c.routines()).items.length, 0, 'not readable before a moderator');
  const first = await c.review({ product: 'Night gel', stars: 4, text: 'Light' });
  assert.equal((await c.review({ product: 'night gel', stars: 2 })).changed, true);
  assert.equal(port.docs.get('community/reviews/items/' + first.id).stars, 2);
  for (let i = 2; i < PER_DAY; i++) assert.equal((await c.shareRoutine({ title: 'n' + i, template: tpl })).ok, true);
  assert.match((await c.shareRoutine({ title: 'one more', template: tpl })).say, /a day/);
  const anon = port.docs.get('community/reviews/items/' + first.id);
  assert.equal(anon.by, ''); assert.equal(JSON.stringify(anon).includes('alex'), false, 'no user id in a public item');
  assert.equal((await c.removeAll()).ok, true);
  assert.equal([...port.docs.keys()].filter((k) => /\/(routines|reviews|owners)\//.test(k)).length, 0);
});
test('offline says so and writes nothing', async () => {
  const port = createDevCommunity({ empty: true }), c = createCommunity({ port, online: () => false });
  assert.match((await c.shareRoutine({ title: 'x', template: templateOf(PLAN) })).say, /offline/); assert.equal(port.docs.size, 0);
});
