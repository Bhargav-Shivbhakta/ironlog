import { test } from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import * as S from '../subscriptions.js';
import { cancelLetter, lowerBill, mailto } from '../subscriptions-text.js';

const file = JSON.parse(readFileSync(new URL('../../../reference/cancel-guides.json', import.meta.url), 'utf8'));
const guides = file.entries.map((e) => ({ id: e.id, ...e.value }));
const today = '2026-12-22';
let k = 0;
const tx = (note, date, amount, o = {}) => ({ id: 't' + (k++), type: 'expense', note, date, amount, _scope: 'personal', ...o });
const run = (txns, o = {}) => S.detect({ txns, guides, today, ...o });
const monthly = (note, amounts, o) => amounts.map((a, i) => tx(note, ['2026-07-05', '2026-08-05', '2026-09-05', '2026-10-05', '2026-11-05', '2026-12-05'][6 - amounts.length + i], a, o));

test('the guide list: 100 or more, unique, every one has steps and a secure link', () => {
  assert.ok(guides.length >= 100);
  assert.equal(new Set(guides.map((g) => g.id)).size, guides.length);
  for (const g of guides) { assert.ok(g.url.startsWith('https://') && g.steps.length >= 3 && g.aliases.length, g.id); }
  for (const r of ['US', 'UK', 'IN', 'EU']) assert.ok(guides.filter((g) => g.regions.includes(r)).length >= 25, r);
  assert.equal(S.matchGuide('APPLE MUSIC 0042', guides).id, 'apple-music');
  assert.equal(S.matchGuide('corner shop now', guides), null);
});
test('a monthly subscription from bank rows: merchant, amount, cadence, next date, sure', () => {
  const [f] = run(monthly('NETFLIX.COM 8842', [15.49, 15.49, 15.49, 15.49]));
  assert.deepEqual([f.name, f.amount, f.cadence, f.next, S.sureness(f.confidence)], ['Netflix', 15.49, 'monthly', '2027-01-05', 'Sure']);
  assert.equal(f.price, null);
});
test('a price rise is kept, and the series is not lost because of it', () => {
  const [f] = run(monthly('Spotify', [10.99, 10.99, 10.99, 10.99, 11.99]));
  assert.deepEqual([f.amount, f.price.from, f.price.to, f.price.date], [11.99, 10.99, 11.99, '2026-12-05']);
});
test('annual plans: two charges a year apart, with and without a higher price', () => {
  const [a] = run([tx('Photo Pro annual', '2025-03-14', 119.88), tx('Photo Pro annual', '2026-03-14', 119.88)]);
  assert.deepEqual([a.cadence, a.next], ['yearly', '2027-03-14']);
  const [b] = run([tx('Amazon Prime', '2025-02-01', 119), tx('Amazon Prime', '2026-02-01', 139)]);
  assert.deepEqual([b.cadence, b.amount, b.price.from], ['yearly', 139, 119]);
});
test('a free trial then full price is one series, not a price rise', () => {
  const list = [tx('Headspace', '2026-09-03', 0.99), tx('Headspace', '2026-10-03', 12.99), tx('Headspace', '2026-11-03', 12.99), tx('Headspace', '2026-12-03', 12.99)];
  const [f] = run(list); assert.deepEqual([f.cadence, f.amount, f.price], ['monthly', 12.99, null]);
});
test('ordinary shopping is not a subscription', () => {
  const weekly = [['2026-11-03', 62], ['2026-11-10', 81.4], ['2026-11-17', 55.2], ['2026-11-24', 90], ['2026-12-01', 47], ['2026-12-08', 72]].map(([d, a]) => tx('Corner Market', d, a));
  const power = [['2026-09-10', 60], ['2026-10-10', 92], ['2026-11-10', 130], ['2026-12-10', 171]].map(([d, a]) => tx('City Power', d, a));
  const odd = [tx('Bistro', '2026-10-01', 30), tx('Bistro', '2026-10-13', 30), tx('Bistro', '2026-12-02', 30)];
  assert.deepEqual(run([...weekly, ...power, ...odd]), []);
  assert.deepEqual(run([['2026-11-24', 50], ['2026-12-01', 52], ['2026-12-08', 49], ['2026-12-15', 53]].map(([d, a]) => tx('Fuel Stop', d, a))), []);          // same day each week, close but never the same
});
test('weekly, quarterly, a missed month, two plans at one shop, stopped series, one lone charge', () => {
  assert.equal(run(['2026-11-24', '2026-12-01', '2026-12-08', '2026-12-15'].map((d) => tx('Veg Box', d, 18)))[0].cadence, 'weekly');
  assert.equal(run(['2026-04-01', '2026-07-01', '2026-10-01'].map((d) => tx('Water filter club', d, 30)))[0].cadence, 'quarterly');
  assert.equal(run(['2026-07-05', '2026-08-05', '2026-10-05', '2026-11-05', '2026-12-05'].map((d) => tx('Dropbox', d, 11.99)))[0].cadence, 'monthly');
  const two = run([...['2026-09-02', '2026-10-02', '2026-11-02', '2026-12-02'].map((d) => tx('Game Hub', d, 4.99)), ...['2026-09-19', '2026-10-19', '2026-11-19', '2026-12-19'].map((d) => tx('Game Hub', d, 19.99))]);
  assert.deepEqual(two.map((x) => x.amount).sort((a, b) => a - b), [4.99, 19.99]);
  assert.deepEqual(run(['2026-05-05', '2026-06-05', '2026-07-05'].map((d) => tx('Old Club', d, 9))), []);
  const one = run([tx('Disney Plus', '2026-12-10', 13.99)])[0]; assert.deepEqual([one.confidence, S.sureness(one.confidence)], [0.4, 'Not sure']);
  assert.equal(run([tx('Disney Plus', '2026-12-10', 13.99)], { skip: ['personal:disney-plus'] }).length, 0);
});
test('repeats count when they are a known service or filed as a subscription; rent does not', () => {
  const r = (note, o = {}) => ({ id: note, type: 'expense', note, amount: 10, freq: 'monthly', startDate: '2026-01-15', categoryId: 'c', _scope: 'shared', ...o });
  const f = run([], { recurring: [r('Netflix'), r('Rent'), r('Cloud thing', { categoryId: 's' })], catName: (s, id) => (id === 's' ? 'Shared subscriptions' : 'Home') });
  assert.deepEqual(f.map((x) => x.name).sort(), ['Cloud thing', 'Netflix']);
  assert.equal(f[0].next, '2027-01-15');
});
test('a month step keeps the day: 31 Jan, 28 Feb, 31 Mar', () => { assert.equal(S.step('2027-01-31', 'monthly', 31), '2027-02-28'); assert.equal(S.step('2027-02-28', 'monthly', 31), '2027-03-31'); });

const item = (o) => ({ id: o.key, key: o.key, match: o.key, scope: 'personal', name: o.key, group: '', amount: 10, cadence: 'monthly', next: '2027-01-05', status: 'active', confirmedOn: today, ...o });
test('totals, shares and sorting', () => {
  const l = S.current([item({ key: 'a', amount: 10 }), item({ key: 'b', amount: 120, cadence: 'yearly', next: '2026-12-30' }), item({ key: 'c', amount: 18, scope: 'shared' }), item({ key: 'd', status: 'cancelled', cancelledOn: '2026-05-01' })], { today, guides });
  assert.deepEqual(S.totals(l), { count: 3, yearly: 456, monthly: 38, mineYearly: 348, mineMonthly: 29 });
  assert.deepEqual(S.sortItems(l.slice(0, 3), 'cost').map((i) => i.key), ['c', 'a', 'b']);
  assert.equal(S.sortItems(l.slice(0, 3), 'next')[0].key, 'b');
  assert.deepEqual(S.savings(l, today), { count: 1, yearly: 120, mineYearly: 120 });
});
test('alerts: renewal in 3 days, trial ending, price up, two music services, charged after cancelling; unused after 60 days', () => {
  const txns = [...['2026-10-05', '2026-11-05', '2026-12-05'].map((d, i) => tx('Spotify', d, i < 2 ? 10.99 : 11.99)), tx('Spotify', '2026-09-05', 10.99), tx('Fit Club', '2026-12-12', 29)];
  const l = S.current([item({ key: 'spotify', group: 'music', amount: 10.99, asOf: '2026-09-05' }), item({ key: 'apple-music', group: 'music', next: '2026-12-25', confirmedOn: '2026-10-01' }),
    item({ key: 'trial', next: '2027-01-20', trialEnds: '2026-12-24' }), item({ key: 'fit club', status: 'cancelling', cancelledOn: '2026-11-20', checkOn: '2026-12-12', amount: 29 })], { txns, guides, today });
  assert.deepEqual(S.alerts(l, today).map((a) => a.type), ['after', 'trial', 'price', 'twice', 'renew']);
  assert.equal(S.cancelState(l[3], today), 'charged');
  assert.equal(S.unused(l[1], today), true); assert.equal(S.unused(l[0], today), false);
  const n = S.notices(l, today);
  assert.ok(n.some((x) => x.type === 'renew' && x.on === today && x.id === 'renew_apple-music_2026-12-25'));
  assert.ok(n.some((x) => x.type === 'trial' && x.on === today));
  assert.ok(n.filter((x) => x.type !== 'renew' && x.type !== 'trial').every((x) => x.on === '2026-12-23'));
});
test('did the cancellation work: wait, then ask; a charge before access ends is fine', () => {
  const c = (o) => S.current([item({ key: 'x', status: 'cancelling', cancelledOn: '2026-12-01', checkOn: '2026-12-28', ...o })], { today, guides })[0];
  assert.equal(S.cancelState(c(), today), 'wait'); assert.equal(S.cancelState(c(), '2026-12-30'), 'ask');
  const before = S.current([item({ key: 'club', status: 'cancelling', cancelledOn: '2026-12-01', checkOn: '2026-12-28' })], { today, guides, txns: [tx('club', '2026-11-28', 10), tx('club', '2026-12-05', 10, { recurId: 'r' })] })[0];
  assert.equal(before.after, null);          // an old charge, or one a repeat logged by itself, is no proof
});
test('old repeats are copied once and left as they were', () => {
  const recurring = [{ id: 'r1', type: 'expense', note: 'Netflix', amount: 15.49, freq: 'monthly', startDate: '2026-01-05', _scope: 'personal' }], before = JSON.stringify(recurring);
  const a = S.fromRepeats({ recurring, guides, today }); assert.equal(a.length, 1); assert.equal(a[0].status, 'active');
  assert.equal(S.fromRepeats({ recurring, guides, today, saved: a }).length, 0);
  assert.equal(JSON.stringify(recurring), before);
});
test('letters and scripts promise nothing', () => {
  const l = cancelLetter({ name: 'Fit Club', today }); assert.ok(l.body.includes('Fit Club') && mailto(l).startsWith('mailto:?subject='));
  for (const kind of ['internet', 'phone', 'insurance']) { const s = lowerBill(kind, { price: '$70' }); assert.ok(s.script.length >= 5 && s.email.body.includes('$70')); assert.ok(!/guarantee|we will|save you/i.test(JSON.stringify(s))); }
});
