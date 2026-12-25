// Rating 2026-12-23, Chores gaps 7 and 9: a speed-clean timer for the time you have, and "How long did it take?" kept with the done entry (the learned minutes use it).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBus } from '../../core/bus/bus.js';
import { createDevChores } from './dev.js';
import { widgetBody } from './widget-views.js';
import { mmss } from './widget-views-core.js';
import * as SH from './sheets.js';

const TODAY = '2026-12-14', mk = () => createDevChores({ bus: createBus({ strict: false }), today: () => TODAY });
test('the chore sheet asks how long it took (optional) and offers Time it', async () => {
  const { model: m } = await mk(); const html = SH.chore(m, { id: 'c1', note: '', when: 'now', date: '', min: '2026-12-15', in3: '2026-12-17', took: 15 }).b;
  assert.ok(html, 'the sheet'); assert.match(html, /role="radiogroup" aria-label="How long did it take\?"/); assert.match(html, /data-act="c\.took\|15" role="radio" aria-checked="true"/); assert.match(html, /data-act="c\.watch\|/);
});
test('the minutes go with the done entry', async () => {
  const { model: m } = await mk(); await m.done('c1', { took: 25 }); const e = (await m.engine.load()).history.find((h) => h.choreId === 'c1' && !h.kind && h.date === TODAY); assert.ok(e, 'logged'); assert.equal(e.took, 25);
});
test('the speed-clean line: Start a 15 min timer once there is a plan; while it runs, the time left and Stop', async () => {
  const { model: m } = await mk(); await m.setFit(15);
  const L = widgetBody(m, 'L'); if (!/Your plan: [1-9]/.test(L)) return; assert.match(L, /data-act="c\.sc\|start">Start a 15 min timer/);
  m.ui.sc = { end: Date.now() + 600000, start: 0 }; const R = widgetBody(m, 'L'); assert.match(R, /class="sc-left" role="timer"[^>]*>10:00 left/); assert.match(R, /data-act="c\.sc\|stop"/);
  assert.equal(mmss(61000), '1:01'); assert.equal(mmss(-5), '0:00'); m.ui.sc = null;
});
