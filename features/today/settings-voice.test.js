import test from 'node:test';
import assert from 'node:assert/strict';
import { command, askAi, fromAi } from './settings-voice.js';

test('spoken commands: a task about water is a task, a glass of water is water', () => {
  assert.deepEqual(command('Hey Jarvis, add a task water the ferns'), { do: 'add', dest: 'To-Do', title: 'water the ferns' });
  assert.deepEqual(command('Log a glass of water'), { do: 'water', big: false });
  assert.deepEqual(command('I drank a bottle of water.'), { do: 'water', big: true });
  assert.deepEqual(command('add milk to my shopping list'), { do: 'add', dest: 'Grocery', title: 'milk' });
  assert.deepEqual(command('tick buy stamps'), { do: 'tick', title: 'buy stamps' });
  assert.deepEqual(command('open diet'), { do: 'open', app: 'diet' });
  assert.equal(command('sing me a song'), null);
});

test('free-form: the server picks a command; no key or a refusal says AI is off, and no key is ever sent', async () => {
  assert.match((await askAi({}, 'put eggs on the list')).why, /^AI is off: there is no AI key/);
  let sent; const hub = { call: async (n, p) => { sent = [n, p]; return { source: 'ai', result: { command: 'add_grocery', args: { title: 'eggs' } } }; } };
  assert.deepEqual((await askAi(hub, 'we ran out of eggs')).command, { do: 'add', dest: 'Grocery', title: 'eggs' });
  assert.equal(sent[0], 'aiRun'); assert.equal(sent[1].task, 'command.interpret'); assert.deepEqual(Object.keys(sent[1].input), ['text', 'commands']);
  assert.match((await askAi({ call: async () => ({ source: 'rules', reason: 'feature.off' }) }, 'x y')).why, /^AI is off: it is not switched on/);
  assert.match((await askAi({ call: async () => { throw Object.assign(new Error('ai.consentRequired'), { code: 'functions/failed-precondition' }); } }, 'x y')).why, /not agreed/);
  assert.equal(fromAi({ command: 'rm_rf' }), null);
});
