// Launch A7 (2026-12-26): Schedule's search results said "Routine · Monday 07:00" on a 12-hour screen. They follow the Hub's Time setting now.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeHousehold } from './integration/harness.js';
import { findContent } from './search.js';

const ls = new Map(); globalThis.localStorage = { getItem: (k) => (ls.has(k) ? ls.get(k) : null), setItem: (k, v) => ls.set(k, String(v)), removeItem: (k) => ls.delete(k) };
test('Schedule results: 12-hour when the setting is 12, 24-hour when it is 24', async () => {
  const h = await makeHousehold(), sched = await (await h.engine('schedule')).week(), b = sched.Monday.blocks[0], q = b.activity.toLowerCase();
  const sub = async () => (await findContent(h, q)).find((r) => r.app === 'schedule' && r.title === b.activity).sub;
  ls.set('hub.hours', '12'); const s12 = await sub(); assert.match(s12, /^Routine · Monday \d{1,2}:\d\d\s?(AM|PM)$/, s12);
  await new Promise((r) => setTimeout(r, 15100));          // the index is kept for 15 s
  ls.set('hub.hours', '24'); const s24 = await sub(); assert.match(s24, /^Routine · Monday \d\d:\d\d$/, s24); assert.equal(s24.endsWith(b.start), true);
  h.stop();
});
