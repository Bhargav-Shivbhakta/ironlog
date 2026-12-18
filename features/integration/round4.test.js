import test from 'node:test';
import assert from 'node:assert/strict';
import { makeHousehold } from './harness.js';
import { PEEKS, APP_OF } from './lazy.js';
import fs from 'node:fs';

const T = '2026-12-17';
test('peeks: one entry for every features/*/peek.js, each a function; the apps are real lazy apps', () => {
  const files = fs.readdirSync(new URL('../', import.meta.url), { withFileTypes: true }).filter((d) => d.isDirectory() && fs.existsSync(new URL('../' + d.name + '/peek.js', import.meta.url))).map((d) => d.name).sort();
  assert.deepEqual(Object.keys(PEEKS).sort(), files, 'a new peek.js needs its line in lazy.js PEEKS');
  for (const a of files) { assert.equal(typeof PEEKS[a], 'function'); assert.ok(Object.values(APP_OF).includes(a), a); }
});
test('Pledge ports: schedule, forfeit, goals and send are wired; Budget is honestly not available', async () => {
  const h = await makeHousehold({ seed: false }), p = h.ports.pledge;
  assert.equal(typeof p.schedule.findGap, 'function'); assert.equal(typeof p.forfeit.create, 'function'); assert.equal(p.budget, undefined, 'Budget has no reserve yet');
  p.goals(); await new Promise((ok) => setTimeout(ok, 30)); assert.equal(typeof p.goals(), 'object');
  const e = await h.engine('pledge'); await e.load(); const made = await e.add({ title: 'Read', src: { type: 'manual' }, prize: { amount: 20, name: 'Book' } });
  const id = made && (made.id || (made.pledge && made.pledge.id)); assert.ok(id, 'a pledge was made'); { const r = await e.reserve(id); assert.equal(r.error, 'unavailable'); assert.match(r.message, /vailable/); }
  await p.send(h.me(), { type: 'pledge.nudge', pledgeId: 'x' }); const n = await h.notify(); assert.ok(n.pending().some((x) => x.app === 'pledge'), 'a message to me goes through the Notifications engine');
  await p.send('someone-else', { type: 'pledge.nudge', pledgeId: 'x' });
  h.stop();
});
test('Training ports: ai, connect and (with a file store) the Skin vault photos reach createModel', async () => {
  const h = await makeHousehold({ seed: false }), t = h.ports.training;
  assert.equal(t.photos, null, 'no file store, no photos: Training says the vault is not available'); assert.equal(await t.connect.status('strava'), null);
  assert.equal(t.ai.enabled(), false); await h.kv.set('ai.on', true); t.ai.enabled(); await new Promise((ok) => setTimeout(ok, 10)); assert.equal(t.ai.enabled(), !!h.call);
  const g = await makeHousehold({ seed: false, hub: { storage: { put: async () => true, get: async () => new Uint8Array(), remove: async () => true, list: async () => [] } } });
  assert.deepEqual(Object.keys(g.ports.training.photos).sort(), ['add', 'image', 'list', 'remove', 'thumbnail']);
  h.stop(); g.stop();
});
test('the Water widget never touches the browser Notification: it rings through the notifier it is given', async () => {
  const src = fs.readFileSync(new URL('../water/widget.js', import.meta.url), 'utf8'); assert.ok(!/Notification\b/.test(src.replace(/\/\/.*$/gm, '').replace(/h\.notifier|Notifications engine/g, '')));
  const h = await makeHousehold({ seed: false }), send = h.notifier('water'); assert.notEqual((await send('Time to drink water', '250 ml', { kind: 'drink', key: 'water:' + T + ':a' })).status, 'dupe');
  h.stop();
});
test('To-Do reads the first of the server\'s repeat rules', async () => {
  const { ruleFromAnswer } = await import('../../engines/todo/adapters.js');
  const r = ruleFromAnswer({ rules: [{ freq: 'weekly', interval: 2, byDay: ['mo'] }] }); assert.equal(r.freq, 'weekly'); assert.equal(r.every, 2);
});
