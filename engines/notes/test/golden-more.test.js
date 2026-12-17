// Golden: sorting notes and the 30-day Bin give the same answers as the live NotesCore.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { live, haveLive, rng, J } from './live.js';
import { sortNotes } from '../tags.js';
import { trashed, purge, live as liveOf } from '../bin.js';

const N = haveLive ? live() : null, opt = { skip: !haveLive };
test('sort: newest, oldest, last edited, with and without pinned first: same order as live', opt, () => {
  for (let s = 1; s <= 200; s++) { const r = rng(s), notes = Array.from({ length: 15 }, (_, i) => ({ id: 'note-' + Math.floor(r() * 1e6), pin: r() < 0.3, u: Math.floor(r() * 1000) }));
    for (const how of ['new', 'old', 'edit']) for (const pf of [true, false]) assert.equal(J(sortNotes(notes, how, pf, (x) => x.pin, (x) => N.created(x) , (x) => x.u).map((x) => x.id)), J(N.sort(notes, how, pf, (x) => x.pin, (x) => N.created(x), (x) => x.u).map((x) => x.id))); }
});
test('bin: what is kept, what is purged, newest first, at 29, 30 and 31 days: same as live', opt, () => {
  const now = Date.now(), r = rng(3);
  for (let s = 0; s < 100; s++) { const list = Array.from({ length: 12 }, (_, i) => ({ id: 'n' + i, del: r() < 0.6, u: now - Math.floor(r() * 40 * 864e5) })); list.push({ id: 'e1', del: true, u: now - 30 * 864e5 + 1000 }, { id: 'e2', del: true, u: now - 30 * 864e5 - 1000 });
    assert.equal(J(trashed(list, now).map((x) => x.id)), J(N.trashed(list, now).map((x) => x.id))); assert.equal(J(purge(list, now).map((x) => x.id)), J(N.purge(list, now).map((x) => x.id))); assert.equal(J(liveOf(list).map((x) => x.id)), J(N.live(list).map((x) => x.id))); }
});
