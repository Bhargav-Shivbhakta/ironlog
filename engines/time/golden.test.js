// Golden test: the new Time engine must give the same answers as the live app's date helpers
// (assets/diet-core.js, assets/skin-core.js) on the same inputs, in several device time zones.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import * as C from './civil.js';

const root = new URL('../../assets/', import.meta.url);
function load(file, name) {
  const sandbox = { window: {}, console };
  sandbox.window.window = sandbox.window;
  vm.runInNewContext(fs.readFileSync(new URL(file, root), 'utf8'), { ...sandbox, document: undefined, localStorage: undefined }, { filename: file });
  return sandbox.window[name];
}
const have = fs.existsSync(new URL('diet-core.js', root)) && fs.existsSync(new URL('skin-core.js', root));
const keys = [];
for (let t = Date.UTC(2023, 11, 20); t < Date.UTC(2029, 0, 5); t += 86400000 * 3) keys.push(new Date(t).toJSON().slice(0, 10));
keys.push('2028-02-29', '2026-03-08', '2026-11-01', '2026-03-29', '2026-10-25');

for (const tzName of ['UTC', 'America/New_York', 'Asia/Kolkata', 'Australia/Sydney', 'Pacific/Auckland']) {
  test(`golden: addDays, monday, daysBetween match the live helpers (device zone ${tzName})`, { skip: !have }, () => {
    process.env.TZ = tzName;
    const diet = load('diet-core.js', 'DietCore');
    const skin = load('skin-core.js', 'SkinCore');
    for (const k of keys) {
      for (const n of [-400, -60, -14, -7, -1, 1, 2, 7, 30, 365]) {
        assert.equal(C.addDays(k, n), diet.addDays(k, n), `diet addDays ${k} ${n}`);
        assert.equal(C.addDays(k, n), skin.addDays(k, n), `skin addDays ${k} ${n}`);
      }
      assert.equal(C.weekStartOf(k, 'mon'), diet.monday(k), `monday ${k}`);
      assert.equal(C.daysBetween(k, C.addDays(k, 45)), skin.daysBetween(k, skin.addDays(k, 45)));
    }
  });
}
test('golden: today in the device zone equals the live localToday()', { skip: !have }, () => {
  for (const tzName of ['UTC', 'America/Los_Angeles', 'Pacific/Kiritimati', 'Asia/Kolkata']) {
    process.env.TZ = tzName;
    const diet = load('diet-core.js', 'DietCore');
    assert.equal(C.dateKey(Date.now(), tzName), diet.localToday());
  }
});
