// Golden: every checklist rule gives the same answer as the live assets/notes-core.js on seeded random lists.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { live, haveLive, makeList, toNew, shape, J, rng } from './live.js';
import * as L from '../list.js';
import { parseLines } from '../text.js';
import { mergeLists } from '../merge.js';

const N = haveLive ? live() : null, opt = { skip: !haveLive }, SEEDS = Array.from({ length: 300 }, (_, i) => i + 1);
const clone = (x) => JSON.parse(JSON.stringify(x));
const fresh = (seed) => { const l = makeList(seed); return { l, mine: toNew(l.items) }; };

test('tops, kids, units, progress, rows (3 modes), hidden count, open for a person: same as live', opt, () => {
  for (const s of SEEDS) {
    const { l, mine } = fresh(s);
    assert.equal(J(shape(L.tops(mine))), J(shape(toNew(N.tops(l))))); assert.equal(J(shape(L.units(mine))), J(shape(toNew(N.units(l)))));
    assert.equal(J(L.prog(mine)), J(N.prog(l)));
    for (const mode of ['keep', 'sink', 'hide']) { l.hide = mode; assert.equal(J(L.rows(mine, mode).map((r) => [r.it.id, r.sub])), J(N.rows(l).map((r) => [r.it.id, r.sub]))); assert.equal(L.hiddenCount(mine, mode), N.hiddenCount(l)); }
    for (const who of ['P1', 'P2', 'P3']) assert.equal(J(shape(L.openFor(mine, who))), J(shape(toNew(N.openFor(l, who)))));
    for (const k of l.items.slice(0, 4)) assert.equal(J(shape(L.kids(mine, k.id))), J(shape(toNew(N.kids(l, k.id)))));
  }
});
test('resync and regroup: same order and same ticks as live', opt, () => {
  for (const s of SEEDS) { const { l, mine } = fresh(s); const a = clone(l); N.resync(a); N.regroup(a); assert.equal(J(shape(toNew(a.items))), J(shape(L.regroup(L.resync(mine))))); }
});
test('toggle: the item, its sub-items, the parent, and "finished" match live', opt, () => {
  for (const s of SEEDS) {
    const { l, mine } = fresh(s), r = rng(s);
    for (let k = 0; k < 4; k++) { const id = l.items[Math.floor(r() * l.items.length)].id, a = clone(l), got = N.toggle(a, id, 'P1'), mineR = L.toggle(mine, id);
      assert.equal(J(shape(toNew(a.items))), J(shape(mineR.items)), 'seed ' + s); assert.equal(got.done, mineR.done); assert.equal(got.finished, mineR.finished); }
  }
});
test('edit, delete, clear ticked, reset: same as live', opt, () => {
  for (const s of SEEDS) {
    const { l, mine } = fresh(s), id = l.items[0].id;
    let a = clone(l); const ok = N.editText(a, id, '  new text  ', 'P1'), r = L.editText(mine, id, '  new text  '); assert.equal(ok, !!r); if (r) assert.equal(J(shape(toNew(a.items))), J(shape(r)));
    a = clone(l); assert.equal(N.editText(a, id, '   ', 'P1'), false); assert.equal(L.editText(mine, id, '   '), null);
    a = clone(l); N.delItem(a, id, 'P1'); assert.equal(J(shape(toNew(a.items))), J(shape(L.delItem(mine, id))));
    a = clone(l); const n = N.clearTicked(a, 'P1'), c = L.clearTicked(mine); assert.equal(n, c ? c.n : 0); if (c) assert.equal(J(shape(toNew(a.items))), J(shape(c.items)));
    a = clone(l); N.reset(a, 'P1'); assert.equal(J(shape(toNew(a.items))), J(shape(L.reset(mine))));
  }
});
test('indent, outdent, drop on, move earlier / later: same as live, for every item', opt, () => {
  for (const s of SEEDS.slice(0, 120)) {
    const { l, mine } = fresh(s), grouped = L.regroup(mine), lg = clone(l); lg.items = clone(toNew(grouped)).map((x) => { const { assignee, ...q } = x; return assignee ? { ...q, a: assignee } : q; });
    for (const it of grouped) {
      // a sub-item indents into the sub-item above it now (a third level, gap 10, 2026-12-24); the live app had two levels, so that case is checked in list-depth.test.js
      let a = clone(lg), ok = N.indent(a, it.id), r = it.parent ? null : L.indent(grouped, it.id); if (!it.parent) { assert.equal(ok, !!r, 'indent ' + s + it.id); if (r) assert.equal(J(shape(toNew(a.items))), J(shape(r))); }
      a = clone(lg); ok = N.outdent(a, it.id); r = L.outdent(grouped, it.id); assert.equal(ok, !!r, 'outdent'); if (r) assert.equal(J(shape(toNew(a.items))), J(shape(r)));
      for (const dir of [-1, 1]) { a = clone(lg); ok = N.move(a, it.id, dir); r = L.move(grouped, it.id, dir); assert.equal(ok, !!r, 'move'); if (r) assert.equal(J(shape(toNew(a.items))), J(shape(r))); }
      for (const to of grouped.slice(0, 5)) { a = clone(lg); ok = N.dropOn(a, it.id, to.id); r = L.dropOn(grouped, it.id, to.id); assert.equal(ok, !!r, 'drop'); if (r) assert.equal(J(shape(toNew(a.items))), J(shape(r))); }
    }
  }
});
test('add an item after another: same place as live', opt, () => {
  for (const s of SEEDS.slice(0, 120)) { const { l, mine } = fresh(s), lg = clone(l); lg.items = clone(L.regroup(mine).map((x) => ({ ...x }))); const id = l.items[Math.floor(rng(s)() * l.items.length)].id;
    const a = clone(lg), n = N.insertAfter(a, id, 'added'), r = L.insertAfter(toNew(lg.items), id, { id: n.id, t: 'added', done: false });
    assert.equal(J(a.items.map((x) => x.id)), J(r.map((x) => x.id))); }
});
test('paste lines: bullets, numbers, [ ], tabs, blanks, long lines: same items as live', opt, () => {
  const samples = ['milk\neggs\n\n  rice\n- bread\n* jam\n1. one\n2) two\n[ ] a\n[x] b\n☐ c\n\tsub\n' + 'z'.repeat(300), '', '   \n  \n', '•  dot\n  ▪ sq', 'a\r\nb\r\n  c'];
  for (const t of samples) { const a = N.parseLines(t).map((x) => [x.t, !!x.parent]), b = parseLines(t, (i) => 'p' + i, 200).map((x) => [x.t, !!x.parent]); assert.equal(J(b), J(a)); }
  const r = rng(9); for (let k = 0; k < 300; k++) { const lines = Array.from({ length: 1 + Math.floor(r() * 8) }, () => ['', '- ', '  ', '1. ', '\t', '[ ] '][Math.floor(r() * 6)] + 'w' + Math.floor(r() * 99)); const t = lines.join('\n'); assert.equal(J(parseLines(t, (i) => 'p' + i, 200).map((x) => [x.t, !!x.parent])), J(N.parseLines(t).map((x) => [x.t, !!x.parent]))); }
});
test('merge: newest wins per list, same as live', opt, () => {
  const r = rng(4); for (let k = 0; k < 200; k++) { const mk = () => Array.from({ length: 6 }, (_, i) => ({ id: 'l' + Math.floor(r() * 8), u: Math.floor(r() * 5), t: i })); const a = mk(), b = mk(); assert.equal(J(mergeLists(a, b)), J(N.mergeLists(a, b))); }
});

import { dueInfo, ago } from '../dates.js';
import { inZone, ZONES } from './live.js';
test('dueInfo: same words and colours as live for 200 days either side of 4 "todays", in 4 time zones', opt, () => {
  for (const zone of ZONES) inZone(zone, () => { for (const today of ['2026-12-14', '2026-03-08', '2026-11-01', '2028-02-29']) for (let i = -200; i <= 200; i += 1) {
    const due = new Date(Date.UTC(+today.slice(0, 4), +today.slice(5, 7) - 1, +today.slice(8) + i)).toISOString().slice(0, 10);
    assert.equal(J(dueInfo(due, today)), J(N.dueInfo({ due }, today)), zone + ' ' + today + ' ' + due); } assert.equal(dueInfo('', '2026-12-14'), N.dueInfo({ due: '' }, '2026-12-14')); });
});
test('ago: same words as live (the clock is passed in)', opt, () => {
  for (const zone of ZONES) inZone(zone, () => { const real = Date.now; const now = Date.parse('2026-12-14T10:00:00Z'); Date.now = () => now;
    try { for (const s of [5, 59, 60, 600, 3599, 3600, 7200, 86399, 86400, 90000, 172800, 6 * 86400, 7 * 86400, 20 * 86400, 100 * 86400]) { const t = now - s * 1000; const local = (ms) => { const d = new Date(ms); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }; assert.equal(ago(t, now, local), N.ago(t), zone + ' ' + s); } } finally { Date.now = real; } });
});
