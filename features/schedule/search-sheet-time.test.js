// Verifier 2026-12-26: Schedule's own Search sheet said "Routine · Monday 07:00" on a 12-hour screen; it follows the Hub's Time setting, as the Hub search does.
import test from 'node:test';
import assert from 'node:assert/strict';

const ls = new Map(); globalThis.localStorage = { getItem: (k) => (ls.has(k) ? ls.get(k) : null), setItem: (k, v) => ls.set(k, String(v)), removeItem: (k) => ls.delete(k) };
const { searchRes } = await import('./sheets.js');
const D = { q: 'gym', res: [{ kind: 'block', id: 'b1', title: 'Gym', sub: 'Routine · Monday 07:00', lead: 'Routine · Monday', time: '07:00' }, { kind: 'event', id: 'e1', date: '2026-12-28', title: 'Gym class', sub: 'Event · 2026-12-28 18:30', lead: 'Event · 2026-12-28', time: '18:30' }] };
test('12-hour setting: the sheet writes 7:00 AM and 6:30 PM', () => {
  ls.set('hub.hours', '12'); const h = searchRes(D);
  assert.match(h, /Routine · Monday 7:00\s?AM/); assert.match(h, /6:30\s?PM/); assert.doesNotMatch(h, /07:00|18:30/);
});
test('24-hour setting: 07:00 and 18:30', () => { ls.set('hub.hours', '24'); const h = searchRes(D); assert.match(h, /Routine · Monday 07:00/); assert.match(h, /18:30/); });
test('a result from another app with only a sub line keeps it', () => { ls.set('hub.hours', '12'); assert.match(searchRes({ q: 'x', res: [{ kind: 'chore', title: 'Laundry', sub: 'Chore · today' }] }), /Chore · today/); });
