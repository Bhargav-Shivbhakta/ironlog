// The string finder: words people read are found (labels, toasts, HTML text, aria labels, plurals), code words are not (ids, classes, events, imports).
import test from 'node:test';
import assert from 'node:assert/strict';
import { scanJs, slugOf } from './extract.js';
import { isText } from './classify.js';

const msgs = (src) => scanJs(src).map((f) => f.msg);

test('finds the words people read', () => {
  assert.deepEqual(msgs(`const r = { id: 'tz', label: 'Time zone', said: 'Quiet hours from' };`), ['Time zone', 'Quiet hours from']);
  assert.deepEqual(msgs("toast('Saved'); throw new Error('Quiet hours need to start and end at different times.');"), ['Saved', 'Quiet hours need to start and end at different times.']);
  assert.deepEqual(msgs('const h = `<button aria-label="Close sheet" class="icon-btn">${ic(\'x\')}</button><p>Nothing on <b>${day}</b> yet</p>`;'), ['Close sheet', 'Nothing on <b>{day}</b> yet']);
  assert.deepEqual(msgs('const s = `${n} item${n === 1 ? \'\' : \'s\'} left`;'), ['{n, plural, one {{n} item left} other {{n} items left}}']);
  assert.deepEqual(msgs("t('settings.language', 'Language')"), ['Language']);
});

test('leaves code words alone', () => {
  assert.deepEqual(msgs(`import x from './a.js'; el.querySelector('.row-title'); bus.emit('locale.changed', {}); el.classList.add('Open'); if (k === 'Enter') go(); const c = 'btn btn--s'; console.log('Hello there');`), []);
  assert.deepEqual(msgs(`const o = { 'Content-Type': 'application/json' }; const w = 'mon tue wed'.split(' '); const p = 'M12 4v16m8-8H4';`), []);
  assert.equal(isText('Save'), true); assert.equal(isText('save'), false); assert.equal(isText('fooBar baz'), false); assert.equal(isText('To-Do'), true); assert.equal(isText('https://x.y/a b'), false);
});

test('keys are readable and short', () => {
  assert.equal(slugOf('Time zone'), 'time_zone');
  assert.equal(slugOf('Nothing on {day} yet'), 'nothing_on_day_yet');
  assert.ok(slugOf('A very long sentence that goes on and on well past the forty character cap').length <= 40);
});
