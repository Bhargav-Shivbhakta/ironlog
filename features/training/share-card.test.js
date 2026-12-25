// Share cards (share-card.js): what a finished workout's and a year's picture say, that every line is drawn inside the picture, and that it goes to the share
// sheet when files can be shared, is saved otherwise, and a cancelled share is not saved behind the person's back. Made-up numbers only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBus } from '../../core/bus/bus.js';
import { memoryKv } from '../../data/sync/kv.js';
import { createDevTraining } from './dev.js';
import { workoutCard, yearCard, drawCard, shareCard } from './share-card.js';
import { yearReview } from '../../engines/training/year.js';
import { finished } from './sheets-b.js';
import { year } from './sheets-y.js';

const T = { bg: '#fff', ink: '#111', ink2: '#555', line: '#ddd', accent: '#2a2', onAccent: '#fff', fill: '#eee', sans: 'sans-serif', display: 'sans-serif' };
const fakeCtx = () => { const texts = []; return { texts, font: '', fillStyle: '', textBaseline: '', measureText: (s) => ({ width: String(s).length * 20 }), fillText: (s, x, y) => texts.push([s, x, y]), fillRect() {}, beginPath() {}, moveTo() {}, arcTo() {}, closePath() {}, fill() {} }; };

test('a finished workout: the card says the plan, the day, time, sets, volume, bests and each exercise done; the sheet offers it', async () => {
  const t = Date.parse('2026-12-17T18:00:00Z'), d = await createDevTraining({ bus: createBus({ strict: false }), kv: memoryKv(), today: () => '2026-12-17', now: () => t }); await d.model.load();
  await d.model.act.tick('0|0'); await d.model.act.tick('0|1');
  const C = workoutCard(d.model); assert.equal(C.title, 'Push day'); assert.equal(C.stats[1][0], '2'); assert.equal(C.rows.length, 1); assert.match(C.rows[0][1], /^2 × .* kg × \d+$/); assert.equal(C.file, 'workout-2026-12-17.png');
  const ctx = fakeCtx(); drawCard(ctx, C, T); for (const [s, x, y] of ctx.texts) { assert.ok(x >= 0 && x + String(s).length * 20 <= 1080 && y > 0 && y < 1350, 'inside: ' + s); }
  assert.ok(ctx.texts.some(([s]) => s === 'Push day')); assert.match(finished(d.model).f, /data-act="t\.share\|day"/);
});
test('a year: the card and the sheet say the same numbers; nothing saved shows plainly', () => {
  const R = yearReview([{ date: '2026-01-05', exercises: [{ id: 'b', name: 'Bench press', sets: [{ weight: 60, reps: 8 }] }] }, { date: '2026-01-12', exercises: [{ id: 'b', name: 'Bench press', sets: [{ weight: 65, reps: 8 }] }] }], { year: 2026 });
  const C = yearCard(R); assert.equal(C.title, '2026 in training'); assert.deepEqual(C.stats.map((x) => x[1]), ['Workouts', 'Sets', 'Tonnes lifted', 'Weeks in a row']); assert.ok(C.rows.some((r) => /Biggest gain: Bench press/.test(r[0])));
  const s = year({}, { yr: R, yrs: [2026, 2025] }); assert.match(s.b, /aria-label="Year"/); assert.match(s.b, /aria-checked="true" data-act="t\.yr\|2026"/); assert.match(s.f, /t\.share\|year/); assert.match(s.b, /Bench press/);
  const none = year({}, { yr: yearReview([], { year: 2025 }), yrs: [2026, 2025] }); assert.match(none.b, /No workouts saved in 2025 yet/); assert.match(none.f, /t\.share\|year" disabled/); assert.doesNotMatch(s.f, /disabled/); assert.match(year({}, { yrs: [2026] }).b, /role="status"/);
});
test('share sheet when files can be shared; saved otherwise; a cancel saves nothing', async () => {
  const made = [], doc = { body: { append: (a) => made.push(a) }, createElement: (k) => (k === 'canvas' ? { getContext: () => fakeCtx(), toBlob: (f) => f(new Blob(['x'], { type: 'image/png' })) } : { click() { made.push('click'); }, remove() {} }) };
  globalThis.getComputedStyle = () => ({ getPropertyValue: () => '' }); const C = { title: 'X', sub: 'Y', stats: [], rows: [], file: 'x.png' };
  let shared = null; assert.equal(await shareCard(C, { doc, nav: { canShare: () => true, share: async (o) => { shared = o; } } }), 'shared'); assert.equal(shared.files[0].name, 'x.png');
  assert.equal(await shareCard(C, { doc, nav: { canShare: () => true, share: async () => { const e = new Error('no'); e.name = 'AbortError'; throw e; } } }), 'cancelled'); assert.ok(!made.includes('click'));
  assert.equal(await shareCard(C, { doc, nav: {} }), 'saved'); assert.ok(made.includes('click'));
});
