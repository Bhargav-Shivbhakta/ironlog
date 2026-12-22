import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ringSegments } from '../ring.js';
import { cleanRing } from '../read.js';

// the original widget's own ring code, cut out of assets/app.js and run as it stands
const src = fs.readFileSync(new URL('../../../assets/app.js', import.meta.url), 'utf8');
const from = src.indexOf('const R=60,CI=2*Math.PI*R,planned=');
const to = src.indexOf('const centre=', from);
const original = new Function('rows', 'extras', 'g', 'nx', 'esc', src.slice(from, to) + 'return arcs;');
const arcsOf = (html) => [...html.matchAll(/class="dt-seg ([^"]*)" data-dt-arc="([^"]*)" cx="75" cy="75" r="60" stroke-dasharray="([\d.e+-]+) [\d.]+" stroke-dashoffset="([\d.e+-]+)"/g)].map((m) => ({ cls: m[1].trim(), key: m[2], len: +m[3], offset: +m[4] }));

let seed = 7; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const day = (i) => {
  const rows = Array.from({ length: Math.floor(rand() * 7) }, (_, k) => ({ id: 'r' + k, key: 'r' + k, t: rand() < 0.2 ? null : Math.floor(rand() * 1440), status: ['eaten', 'planned', 'skipped'][Math.floor(rand() * 3)], n: { calories: rand() < 0.1 ? 0 : rand() * 900 } }));
  const extras = Array.from({ length: Math.floor(rand() * 3) }, (_, k) => ({ id: 'x' + k, key: 'x' + k, status: 'eaten', n: { calories: rand() * 500 } }));
  const planned = rows.filter((r) => r.status === 'planned');
  return { rows, extras, goal: i % 5 === 0 ? 0 : 1200 + rand() * 2000, next: planned.length ? planned[Math.floor(rand() * planned.length)] : null };
};

test('the divided ring draws exactly what the original widget drew, on 500 made-up days (and days over the goal)', () => {
  assert.ok(from > 0 && to > from, 'the original ring code is where it was');
  let segments = 0, over = 0;
  for (let i = 0; i < 500; i++) {
    const d = day(i), sorted = d.rows.map((r, idx) => ({ ...r, idx })).sort((a, b) => (a.t == null ? 9999 + a.idx : a.t) - (b.t == null ? 9999 + b.idx : b.t));
    const was = arcsOf(original(sorted, d.extras, { calories: d.goal }, d.next, (s) => s));
    const now = ringSegments({ rows: d.rows, extras: d.extras, goal: d.goal, nextId: d.next && d.next.id });
    assert.equal(now.length, was.length, 'day ' + i);
    now.forEach((s, k) => {
      assert.equal(s.row.key, was[k].key, 'order, day ' + i);
      assert.equal(s.state + (s.next ? ' next' : ''), was[k].cls, 'state, day ' + i);
      assert.ok(Math.abs(s.len - was[k].len) < 1e-9 && Math.abs(s.offset - was[k].offset) < 1e-9, 'geometry, day ' + i);
    });
    segments += now.length; if (d.rows.concat(d.extras).reduce((s, r) => s + r.n.calories, 0) > d.goal) over++;
  }
  assert.ok(segments > 1000 && over > 50);
});
test('by meal and "left" are the defaults; anything else stored reads as them', () => {
  assert.deepEqual(cleanRing(null), { mode: 'meal', centre: 'left' }); assert.deepEqual(cleanRing({ mode: 'single', centre: 'eaten' }), { mode: 'single', centre: 'eaten' }); assert.deepEqual(cleanRing({ mode: 'x', centre: 'percent' }), { mode: 'meal', centre: 'left' });
});
