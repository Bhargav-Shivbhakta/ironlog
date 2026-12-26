'use strict';
// K-10 H6: an ipLimits/{sha256(ip|day)} counter's expireAt is fixed by the key's own UTC day (end of day + 1 hour) and never moves with
// later writes, so with Firestore's TTL delay (about a day) it is gone within 3 days of its first write: what the privacy policy now says.
const test = require('node:test'); const assert = require('node:assert/strict');
const fs = require('fs'); const path = require('path');
const { testCtx } = require('./support/ctx');
const limit = require('../lib/limit');

test('the expiry is the key\'s day end + 1 h, the same for every write that day, and a new day is a new key', async () => {
  const c = testCtx({ t: Date.UTC(2026, 11, 17, 0, 5) });
  await limit.ipHit(c, '203.0.113.9', 'calendarPublicIp');
  const keys = () => c._.db.paths('ipLimits/'); const [k] = keys(); const first = c._.db.read(k).expireAt;
  assert.equal(first, Date.UTC(2026, 11, 18, 1, 0));
  c._.clock.t = Date.UTC(2026, 11, 17, 23, 50); await limit.ipHit(c, '203.0.113.9', 'calendarPublicIp');
  assert.equal(keys().length, 1); assert.equal(c._.db.read(k).expireAt, first, 'a later write the same day does not move it');
  c._.clock.t = Date.UTC(2026, 11, 18, 0, 10); await limit.ipHit(c, '203.0.113.9', 'calendarPublicIp');
  assert.equal(keys().length, 2, 'the next day is another counter');
  const worst = first + 24 * 3600e3 - Date.UTC(2026, 11, 17, 0, 0);   // first write at the very start of the day, TTL a full day late
  assert.ok(worst <= 3 * 86400e3, 'within three days');
  assert.ok(!keys().some((p) => p.includes('203.0.113.9')), 'the IP itself is never stored');
});
test('the privacy policy says what is true', () => {
  const html = fs.readFileSync(path.join(__dirname, '../../app/legal/privacy.html'), 'utf8');
  assert.match(html, /a scrambled form of it is deleted within three days/); assert.doesNotMatch(html, /two days at most/);
});
