// "Shared to Wrenna" -> To-Do: what the capture sheet shows before anything is added (engines/todo/capture.js previewShared)
import test from 'node:test';
import assert from 'node:assert/strict';
import { previewShared } from '../capture.js';

const ctx = { today: '2026-12-14', nowMin: 540, me: 'alex', people: [{ id: 'sam', name: 'Sam' }], lists: [], tasks: [] };

test('a shared page is one task: its title, the link kept, a "With the link" chip', () => {
  const p = previewShared({ title: 'Renew the passport', url: 'https://example.org/passport' }, ctx);
  assert.equal(p.length, 1);
  assert.equal(p[0].task.title, 'Renew the passport');
  assert.equal(p[0].task.link, 'https://example.org/passport');
  assert.ok(p[0].chips.some((c) => c.label === 'With the link'));
});
test('a shared title with a day is read like quick add, and the other words go to the notes', () => {
  const p = previewShared({ title: 'Call the plumber tomorrow', text: 'About the kitchen tap' }, ctx);
  assert.equal(p.length, 1);
  assert.equal(p[0].task.due, '2026-12-15');
  assert.equal(p[0].task.notes, 'About the kitchen tap');
  assert.ok(p[0].chips.length >= 1);
});
test('shared lines with no link are a task a line', () => {
  const p = previewShared({ text: 'Buy stamps\nPost the parcel\nCall Sam friday' }, ctx);
  assert.deepEqual(p.map((x) => x.task.title), ['Buy stamps', 'Post the parcel', 'Call Sam']);
});
test('a link inside the text is kept, not made a task of its own', () => {
  const p = previewShared({ text: 'Read this later https://example.com/a' }, ctx);
  assert.equal(p.length, 1); assert.equal(p[0].task.link, 'https://example.com/a'); assert.ok(!/https?:/.test(p[0].task.title));
});
test('a bare link is titled with its address as written, the link kept', () => {
  const p = previewShared({ url: 'https://www.example.com/soup/' }, ctx);
  assert.equal(p[0].task.title, 'example.com/soup'); assert.equal(p[0].task.link, 'https://www.example.com/soup/');
});
test('nothing shared gives nothing to add', () => {
  assert.deepEqual(previewShared({}, ctx), []);
});
