// The Hub widget (assets/app.js) has its own copy of the due-date maths. It must agree with the Chores page and the engine, except in one place (P-1 list in the README).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { extract, fakeDate, localKey } from './live.js';
import { nextDueFor } from '../rules.js';
import { rng, randomChores } from './fixtures.js';

const HUB = new URL('../../../assets/app.js', import.meta.url), have = fs.existsSync(HUB);
test('Hub widget nextChoreDue equals the engine for every chore, except a never-done "every N days" chore with a start date', { skip: !have }, () => {
  const src = fs.readFileSync(HUB, 'utf8'); let checks = 0, differs = 0;
  for (const tz of ['UTC', 'Pacific/Auckland', 'America/New_York']) {
    process.env.TZ = tz; const r = rng(31);
    for (let day = 0; day < 30; day++) {
      const ms = new Date(2026, 1, 1 + day * 11, 12, 0).getTime(), today = localKey(ms), ctx = vm.createContext({ Date: fakeDate(ms), Math, String, Number });
      const line = (n) => src.split('\n').find((l) => l.startsWith('const ' + n + '='));      // one-line arrow functions
      vm.runInContext(line('today') + '\n' + line('addDays') + '\n' + extract(src, 'nextChoreDue') + '\nglobalThis.nextChoreDue=nextChoreDue;', ctx);
      for (const c of randomChores(r, today, 40)) {
        const live = ctx.nextChoreDue(JSON.parse(JSON.stringify(c))), mine = nextDueFor(c, today); checks++;
        if (c.freqType === 'everyNDays' && !c.lastCompleted && !c.dueOverride && c.startDate) { if (live !== mine) differs++; continue; }   // the Hub has no start-date anchor
        assert.equal(mine, live, JSON.stringify(c) + ' on ' + today);
      }
    }
  }
  console.log('hub golden checks', checks, 'start-date differences (Hub widget is wrong there)', differs);
  assert.ok(differs > 0, 'the one known difference is real');
});
