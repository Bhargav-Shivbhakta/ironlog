// Search finds what is inside the apps, through their ports, on the made-up household.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeHousehold } from './integration/harness.js';
import { findContent } from './search.js';

test('search finds content in the apps, not only names', async () => {
  const h = await makeHousehold();
  await (await h.adapter('todo')).add({ title: 'Call the dentist', notes: 'ask about Friday' });
  await (await h.adapter('grocery')).addLines([{ name: 'Lemons' }]);
  const find = async (q) => (await findContent(h, q)).map((r) => `${r.app}:${r.title}:${r.sub}`);
  assert.ok((await find('dentist')).some((x) => x.startsWith('todo:Call the dentist:Task')), 'task by title');
  assert.ok((await find('friday')).some((x) => x.startsWith('todo:Call the dentist')), 'task by its note');
  assert.ok((await find('lemon')).some((x) => x.startsWith('grocery:Lemons:On the shopping list')), 'shopping line');
  assert.ok((await find('milk')).some((x) => x.startsWith('grocery:Milk')), 'product');
  const sched = await (await h.engine('schedule')).week(), block = sched.Monday.blocks[0].activity;
  assert.ok((await find(block.toLowerCase())).some((x) => x.startsWith('schedule:')), 'routine block ' + block);
  assert.deepEqual(await find('zzzznothing'), []);
  assert.ok(!(await findContent(h, 'lemon', { owned: (a) => a !== 'grocery' })).some((r) => r.app === 'grocery'), 'an app not owned adds nothing');
  h.stop();
});

test('search finds Budget expenses, bills and accounts', async () => {
  const h = await makeHousehold(), e = await h.engine('budget');
  await e.addTxn({ scope: 'personal', type: 'expense', amount: '12.50', note: 'Zebra stationery', date: h.today() });
  await e.saveBill('shared', { name: 'Zebra broadband', amount: '40', dueDay: 5, categoryId: 'bills' });
  await e.put('accounts', 'personal', { name: 'Zebra savings', balance: 300 });
  const found = (await findContent(h, 'zebra')).map((r) => `${r.app}:${r.title}:${r.sub}`);
  assert.ok(found.some((x) => /^budget:Zebra stationery:Expense · .*12\.50/.test(x)), 'expense ' + found);
  assert.ok(found.some((x) => x.startsWith('budget:Zebra broadband:Bill')), 'bill ' + found);
  assert.ok(found.some((x) => /^budget:Zebra savings:Account · .*300/.test(x)), 'account ' + found);
  assert.ok(!(await findContent(h, 'zebra', { owned: (a) => a !== 'budget' })).length, 'not owned, nothing');
  h.stop();
});
