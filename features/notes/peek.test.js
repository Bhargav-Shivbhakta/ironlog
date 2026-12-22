import { test } from 'node:test';
import assert from 'node:assert/strict';
import { peek, PEEK_KEY } from './peek.js';

test('peek: draws the last saved screen for today and size; otherwise a plain waiting line; imports nothing', async () => {
  const reg = new Map(), kv = new Map([[PEEK_KEY, { date: '2026-12-14', sizes: { L: { body: '<p>saved</p>', tools: 't', meta: '2 due' } } }]]);
  await peek({ today: () => '2026-12-14', kv: { get: async (k) => kv.get(k) } }, { register: (d) => reg.set(d.type, d) });
  const d = reg.get('notes'); assert.deepEqual(await d.load('L'), { body: '<p>saved</p>', tools: 't', meta: '2 due' });
  assert.match((await d.load('M')).body, /Opening your notes/);
  await peek({ today: () => '2026-12-15', kv: { get: async (k) => kv.get(k) } }, { register: (x) => reg.set(x.type, x) }); assert.match((await reg.get('notes').load('L')).body, /Opening/);
});

test('peek: only its own markup carries the mark that the first-paint listener catches', async () => {
  const reg = new Map(), saved = { date: 'd', sizes: { L: { body: '<button data-act="nt.open|a">x</button><form data-form="nt.jot|a"></form>', tools: '<button data-act="nt.search"></button>' } } };
  await peek({ today: () => 'd', kv: { get: async () => saved } }, { register: (x) => reg.set(x.type, x) });
  const out = await reg.get('notes').load('L'); assert.equal((out.body + out.tools).match(/data-pk data-(act|form)="nt\./g).length, 3);
});
