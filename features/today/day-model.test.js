import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as M from './day-model.js';
import { cardsHTML, model } from './day-cards.js';

const today = '2026-03-11';      // a Wednesday
const T = (id, due, o = {}) => ({ id, title: 'Task ' + id, due, done: false, ...o });

test('morning pick: overdue bill first, then late and due tasks; a removed one stays out; never the partner\'s', () => {
  const list = M.candidates({ today, me: 'alex', tasks: [T('a', today), T('b', '2026-03-09'), T('c', '2026-03-20'), T('d', today, { assignees: ['sam'] })], bills: [{ id: 'r', name: 'Rent', due: '2026-03-10' }] });
  assert.deepEqual(list.map((c) => c.key), ['bill:r', 'task:b', 'task:a']);
  assert.deepEqual(M.morningPick(list, ['bill:r'], 1).map((c) => c.key), ['task:b']);
  assert.deepEqual(M.pickState(list, list.slice(1)).map((p) => p.done), [true, false, false]);
});
test('needs you: unfinished tasks roll over and stay, partner hand-overs show, today\'s own do not', () => {
  const out = M.needsYou({ today, me: 'alex', partner: 'sam', partnerName: 'Sam', tasks: [T('a', today), T('b', '2026-03-10'), T('g', today, { givenBy: 'sam', assignees: ['alex'] }), T('x', '2026-03-01', { done: true })] });
  assert.deepEqual(out.map((n) => [n.id, n.why]), [['b', 'From yesterday'], ['g', 'From Sam']]);
});
test('capacity: warns only when planned time is more than open time, and names the least important first', () => {
  const tasks = [T('keep', today, { est: 60, priority: 2 }), T('low', today, { est: 60 }), T('low2', today, { est: 45 })];
  assert.equal(M.capacity({ today, me: 'alex', tasks, free: [{ start: 600, end: 800 }], now: 600 }), null);
  const c = M.capacity({ today, me: 'alex', tasks, free: [{ start: 600, end: 700 }], now: 630 });
  assert.deepEqual([c.planned, c.open, c.move.map((m) => m.id)], [165, 70, ['low', 'low2']]);
});
test('review, health and recap count what happened', () => {
  const r = M.review({ today, me: 'alex', tasks: [T('a', today, { done: true, completedOn: today }), T('b', today)] });
  assert.deepEqual([r.done, r.total, r.left.map((t) => t.id)], [1, 2, ['b']]);
  const at = Date.parse('2026-03-11T07:00:00Z');
  assert.deepEqual(M.health([{ type: 'steps', value: 100, start: at, receivedAt: at }, { type: 'steps', value: 50, start: at + 1, receivedAt: at + 5 }, { type: 'weightKg', value: 70, start: at - 9e7 }]), { steps: 150, sleep: null, weight: 70, at: at + 5 });
  assert.equal(M.health([]), null);
  const w = M.recap({ today, tasks: [T('a', today, { done: true, completedOn: '2026-03-09' }), T('o', today, { done: true, completedOn: '2026-03-01' })], choreDays: ['2026-03-09'], workoutDays: ['2026-03-10'] });
  assert.equal(w.text, 'You finished 1 task, 1 workout and 1 chore. Best day: Monday.');
});
test('hide private details blanks money and weight, nothing else', () => {
  assert.equal(M.scrub('Rent $1,200.50 due · 72.4 kg · 3 sets · 2 L'), 'Rent ••• due · ••• · 3 sets · 2 L');
});
test('cards: names are escaped, the morning asks to confirm, nothing is shown that has no data', () => {
  const d = { today, me: 'alex', partner: null, partnerName: '', hour: 8, nowMin: 480, state: { onboarded: true }, tasks: [T('<img>', today)], chores: [], bills: [], blocks: [], free: [{ start: 0, end: 1440 }], workouts: [], history: [], samples: [] };
  const html = cardsHTML(model(d)).join('');
  assert.match(html, /1 thing matters today/); assert.match(html, /day\.confirm/); assert.ok(!html.includes('<img>'));
  assert.ok(!/Needs you|Health|Evening review|You and/.test(html));
});
