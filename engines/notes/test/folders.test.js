// Gap 3 (rating 2026-12-23): real folders (one per note or list, inside each other) and smart folders (saved searches), each change with Undo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanFolder, folderTree, inFolder, renamePath, smartMatch, cleanSmart, describeSmart, isEmptyRule } from '../folders.js';
import { device } from './helpers.js';

test('cleanFolder: tidy names, at most 3 steps', () => {
  assert.equal(cleanFolder('  home / garden '), 'Home/Garden'); assert.equal(cleanFolder('a/b/c/d'), 'A/B/C'); assert.equal(cleanFolder(' / '), null); assert.equal(cleanFolder(null), null);
  assert.equal(cleanFolder('x'.repeat(90)).length, 40);
});
test('folderTree: saved and used folders, parents first, counts inside', () => {
  const heads = [{ id: 1, folder: 'Home/Garden' }, { id: 2, folder: 'Home' }, { id: 3, folder: 'Work' }, { id: 4 }];
  assert.deepEqual(folderTree(['Trips', 'home'], heads).map((f) => [f.path, f.depth, f.own, f.total]), [['Home', 0, 1, 2], ['Home/Garden', 1, 1, 1], ['Trips', 0, 0, 0], ['Work', 0, 1, 1]]);
  assert.deepEqual(inFolder(heads, 'Home').map((h) => h.id), [1, 2]); assert.deepEqual(inFolder(heads, null).map((h) => h.id), [4]);
  assert.equal(renamePath('Home/Garden', 'Home', 'House'), 'House/Garden'); assert.equal(renamePath('Homework', 'Home', 'House'), 'Homework');
});
test('smartMatch: words, kind, tag, folder, dates, pinned, items left, shared', () => {
  const ctx = { today: '2026-12-14', items: (id) => (id === 'l1' ? [{ t: 'Passport', done: false }, { t: 'Tickets', done: true }] : []) };
  const list = { id: 'l1', type: 'list', title: 'Trip packing', tags: ['trips'], folder: 'Travel', due: '2026-12-18', pin: true, space: 'household' };
  const note = { id: 'n1', type: 'note', title: 'Garden plan', html: '<div>Plant <b>tulips</b></div>', tags: ['home/garden'], due: '2026-12-01', space: 'me' };
  const m = (r, h) => smartMatch(h, r, ctx);
  assert.equal(m({ q: 'passp' }, list), true); assert.equal(m({ q: 'tulip' }, note), true); assert.equal(m({ q: 'tulip passport' }, note), false);
  assert.equal(m({ kind: 'list' }, note), false); assert.equal(m({ tag: 'home' }, note), true); assert.equal(m({ folder: 'travel' }, list), true);
  assert.equal(m({ due: 'week' }, list), true); assert.equal(m({ due: 'overdue' }, note), true); assert.equal(m({ due: 'overdue' }, list), false); assert.equal(m({ due: 'none' }, list), false);
  assert.equal(m({ pinned: true }, note), false); assert.equal(m({ left: true }, list), true); assert.equal(m({ left: true }, note), false);
  assert.equal(m({ shared: 'household' }, list), true); assert.equal(m({ shared: 'household' }, note), false); assert.equal(m({ shared: 'me' }, note), true);
  assert.equal(m({ q: 'tulips' }, { ...note, locked: true }), false);   // a locked note is found by its title only
  assert.equal(describeSmart({ q: 'trip', kind: 'list', due: 'week', left: true }), '“trip” · Checklists · due this week · items left');
  assert.equal(isEmptyRule(cleanSmart({ name: 'x', kind: 'bogus' })), true);
});
test('engine: make, move into, rename and remove a folder; each with Undo', async () => {
  const { notes: E } = await device();
  const a = (await E.newList({ title: 'Seeds', type: 'note', html: '<div>x</div>' })).ids.find((x) => E.headOf(x));
  const b = (await E.newList({ title: 'Tools' })).ids.find((x) => E.headOf(x));
  const mk = await E.makeFolder('home'); assert.equal(mk.msg, 'Made the folder Home'); assert.deepEqual(E.folderTree().map((f) => f.path), ['Home']);
  assert.equal(await E.makeFolder('Home'), null); assert.match(E.lastWhy(), /already a folder/);
  await mk.undo(); assert.deepEqual(E.folderTree(), []);
  const mv = await E.moveToFolder(a, 'Home/Garden'); assert.match(mv.msg, /Moved “Seeds” to Home › Garden/); assert.equal(E.folderOf(a), 'Home/Garden');
  await E.moveToFolder(b, 'Home'); assert.deepEqual(E.inFolder('Home').map((h) => h.id).sort(), [a, b].sort());
  const rn = await E.renameFolder('Home', 'House'); assert.equal(E.folderOf(a), 'House/Garden'); assert.equal(E.folderOf(b), 'House');
  await rn.undo(); assert.equal(E.folderOf(a), 'Home/Garden');
  assert.equal(await E.renameFolder('Home', 'Home/Garden/Deep'), null);
  const rm = await E.removeFolder('Home'); assert.match(rm.msg, /2 notes and lists are in no folder now/); assert.equal(E.folderOf(a), null); assert.deepEqual(E.folderTree(), []);
  await rm.undo(); assert.equal(E.folderOf(a), 'Home/Garden'); assert.equal(E.folderOf(b), 'Home');
  await mv.undo(); assert.equal(E.folderOf(a), null);
});
test('engine: smart folders are saved searches; change and remove with Undo; they follow a renamed folder', async () => {
  const { notes: E } = await device();
  const a = (await E.newList({ title: 'Trip packing', items: ['Passport'] })).ids.find((x) => E.headOf(x)); await E.moveToFolder(a, 'Travel');
  await E.newList({ title: 'Garden', type: 'note', html: '<div>tulips</div>' });
  assert.equal(await E.saveSmart({ name: 'Nothing' }), null);
  const s = await E.saveSmart({ name: 'Trips with things left', folder: 'travel', left: true }); assert.ok(s.id);
  assert.deepEqual(E.smartItems(s.id).map((h) => h.title), ['Trip packing']);
  const ch = await E.saveSmart({ ...E.smartFolders()[0], kind: 'note' }); assert.deepEqual(E.smartItems(s.id), []); await ch.undo(); assert.equal(E.smartItems(s.id).length, 1);
  await E.renameFolder('Travel', 'Trips'); assert.equal(E.smartFolders()[0].folder, 'Trips'); assert.equal(E.smartItems(s.id).length, 1);
  const rm = await E.removeSmart(s.id); assert.deepEqual(E.smartFolders(), []); await rm.undo(); assert.equal(E.smartFolders().length, 1);
});
