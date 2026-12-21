const test = require('node:test'), assert = require('node:assert');
const T = require('./taps');
const c = (n, extra = {}) => ({ steps: Array.from({ length: n }, () => ({ click: 'x' })), ...extra });
test('countSteps counts clicks only, not typing/expect/wait/toast', () => {
  assert.equal(T.countSteps([{ click: 'a' }, { type: ['i', 'v'] }, { fill: ['i', 'v'] }, { expect: 'x' }, { wait: 5 }, { toast: true }, { click: 'b' }]), 2);
});
test('setup clicks are not taps', () => {
  assert.equal(T.countSteps([{ click: 'a', setup: true }, { click: 'b' }]), 1);
  assert.equal(T.isTap({ click: 'a', setup: true }), false);
  assert.equal(T.isTap({ click: '' }), true);
  assert.equal(T.isTap({ expect: 'a' }), false);
  assert.equal(T.isTap(undefined), false);
});
test('frequency: daily flag, frequency field, default weekly', () => {
  assert.equal(T.freq({ daily: true }), 'daily');
  assert.equal(T.freq({ frequency: 'Daily' }), 'daily');
  assert.equal(T.freq({ frequency: 'weekly', daily: true }), 'weekly');
  assert.equal(T.freq({}), 'weekly');
});
test('daily: 2 passes, 3 fails even when declared 3', () => {
  assert.equal(T.verdict({ daily: true, taps: 2 }, 2), null);
  assert.match(T.verdict({ daily: true, taps: 3 }, 3), /daily job needs 3 taps \(max 2\)/);
});
test('weekly: 3 passes, 4 fails even when declared 4; once is exempt', () => {
  assert.equal(T.verdict({ taps: 3 }, 3), null);
  assert.match(T.verdict({ taps: 4 }, 4), /weekly job needs 4 taps \(max 3\)/);
  assert.equal(T.verdict({ taps: 5, once: true }, 5), null);
  assert.match(T.verdict({ daily: true, taps: 5, once: true }, 5), /max 2/);
});
test('real count above declared fails and prints both', () => {
  assert.match(T.verdict({ daily: true, taps: 1 }, 2), /real taps 2 exceed declared 1/);
  assert.match(T.verdict({ taps: 0 }, 1), /real taps 1 exceed declared 0/);
});
test('real count below declared passes; undeclared only checks the rule', () => {
  assert.equal(T.verdict({ daily: true, taps: 2 }, 1), null);
  assert.equal(T.verdict({ daily: true }, 2), null);
  assert.match(T.verdict({ daily: true }, 3), /max 2/);
});
test('undo clicks are not taps', () => {
  assert.equal(T.countSteps([{ click: 'a' }, { click: 'Undo', undo: true }]), 1);
  assert.equal(T.isTap({ click: 'Undo', undo: true }), false);
});
test('chained only when declared', () => {
  assert.equal(T.chained({ chain: true }), true);
  assert.equal(T.chained({}), false);
  assert.equal(T.chained({ chain: 'yes' }), false);
});
