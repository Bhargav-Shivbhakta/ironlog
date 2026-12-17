import { test } from 'node:test';
import assert from 'node:assert/strict';
import { make, notice, at } from './helpers.js';
import { lockText, sensitiveText, isPrivate } from '../index.js';
import { assertLockSafe } from '../privacy.js';

const BAD = ['Weighed 82 kg this morning', 'Bill of £120 is due', 'You owe $40', 'Peanut found in the recipe', 'Gluten warning', 'New rash photo to review', 'Skin check: eczema', 'Insulin at 8', 'Your balance is low', '1850 kcal logged', 'Allergy alert', 'Pay rent', 'Take your tablets', 'Doctor at 10', 'Mortgage payment', 'Resting 62 bpm'];
const OK = ['Call the plumber', 'Take the bins out', 'Drink some water', 'Team meeting at 10', 'Buy oat flakes', 'Walk the dog'];
test('privacy: the scanner flags weight, money, health, allergen and skin words, and passes everyday ones', () => {
  for (const t of BAD) assert.ok(sensitiveText(t), t); for (const t of OK) assert.ok(!sensitiveText(t), t);
});
test('privacy: a private app (Training, Diet, Budget, Skin) never shows its words, even if the source supplies a lock text', () => {
  for (const app of ['training', 'diet', 'budget', 'skin']) {
    const l = lockText({ app, priority: 'nudge', title: 'Walk the dog', body: 'ok', lock: { title: 'Walk the dog', body: 'ok' } }, { showTitles: true });
    assert.equal(l.private, true); assert.equal(l.body, 'A small reminder'); assert.equal(l.title, 'Home Hub');
  }
  assert.equal(isPrivate({ app: 'todo', sensitive: true }), true); assert.equal(isPrivate({ app: 'todo' }), false);
});
test('privacy: other apps show generic words by default; titles only when the person allows it and the text is clean', () => {
  const n = { app: 'todo', priority: 'due', title: 'Call the plumber', body: '' };
  assert.deepEqual(lockText(n, {}), { title: 'To-do', body: 'Something is due soon', private: false });
  assert.equal(lockText(n, { showTitles: true }).title, 'Call the plumber');
  assert.equal(lockText({ ...n, title: 'Pay £80 rent' }, { showTitles: true }).title, 'To-do');                  // clean setting, dirty text: falls back
  assert.equal(lockText({ ...n, lock: { title: 'Plumber', body: 'Today' } }, {}).title, 'Plumber');            // a source may supply safe words
  assert.equal(lockText({ ...n, lock: { title: 'Plumber', body: '£80' } }, {}).title, 'To-do');
});
test('privacy: end to end, nothing sensitive reaches a message title or body, whatever the notice says', async () => {
  const { n, go } = make({ t: '07:00', settings: { showTitles: true } });
  const words = [...BAD, ...OK];
  for (const [i, w] of words.entries()) await n.submit(notice({ at: at('08:00'), title: w, body: w, app: ['todo', 'diet', 'budget', 'skin', 'training', 'chores'][i % 6], kind: 'k' + i, ref: { id: 'r' + i }, lock: { title: w, body: w } }));
  const msgs = await go('08:00');
  assert.ok(msgs.length >= 1);
  for (const m of msgs) { assert.ok(!sensitiveText(m.title) && !sensitiveText(m.body), m.title + ' / ' + m.body); }
  const full = n.inbox().flatMap((x) => x.items).map((i) => i.title);
  for (const w of BAD) assert.ok(full.includes(w), 'the full text is kept inside the app: ' + w);
});
test('privacy: a bundle mixes apps, so its words are always generic', async () => {
  const { n, go } = make({ t: '07:00', settings: { showTitles: true } });
  await n.submit(notice({ at: at('08:00'), title: 'Call the plumber' })); await n.submit(notice({ at: at('08:02'), title: 'Take the bins out', app: 'chores' }));
  const [m] = await go('08:02'); assert.equal(m.title, 'Home Hub'); assert.equal(m.body, '2 things this morning');
});
test('privacy: the last-line check throws if sensitive text ever reaches a message', () => {
  assert.throws(() => assertLockSafe({ title: 'Diet', body: 'Weighed 82 kg' }, [{ app: 'todo' }]), /notify\.privacy/);
  assert.equal(assertLockSafe({ title: 'To-do', body: 'Something is due soon' }, []), true);
});
test('wording: gentle and direct, plain words, no numbers or percentages in a headline (U-10)', () => {
  const g = lockText({ app: 'water', priority: 'nudge' }, { tone: 'gentle' }), d = lockText({ app: 'water', priority: 'nudge' }, { tone: 'direct' });
  assert.equal(g.body, 'A small reminder'); assert.equal(d.body, 'Reminder');
  for (const p of ['safety', 'due', 'nudge', 'tip']) for (const t of ['gentle', 'direct']) { const b = lockText({ app: 'water', priority: p }, { tone: t }).body; assert.ok(!/\d|%/.test(b) && b.split(' ').length <= 6, b); }
});
