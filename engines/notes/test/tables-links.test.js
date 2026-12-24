// Gap 10 (Notes rating 2026-12-23): tables in notes (Markdown in and out) and links to a heading ([[Note#Heading]]).
import test from 'node:test';
import assert from 'node:assert/strict';
import { mdToHtml, looksLikeMarkdown } from '../markdown.js';
import { noteLines, htmlToText } from '../text.js';
import { toMarkdown } from '../exchange.js';
import { splitLink, headingsIn, hasHeading, backlinks, resolveLink } from '../tags.js';
import { device } from './helpers.js';

test('pipe tables: a header row under "---", ragged rows filled, inline marks kept, text escaped', () => {
  assert.equal(mdToHtml('| Part | Min |\n|---|:--:|\n| Intro | 2 |\n| End |'), '<table><tbody><tr><th>Part</th><th>Min</th></tr><tr><td>Intro</td><td>2</td></tr><tr><td>End</td><td></td></tr></tbody></table>');
  assert.equal(mdToHtml('| a | b |\n| c | d |'), '<table><tbody><tr><td>a</td><td>b</td></tr><tr><td>c</td><td>d</td></tr></tbody></table>');
  assert.match(mdToHtml('| **x** | <img src=1> |'), /<td><b>x<\/b><\/td><td>&lt;img src=1&gt;<\/td>/);
  assert.equal(looksLikeMarkdown('| a | b |\n| c | d |'), true); assert.equal(looksLikeMarkdown('one | two'), false);
});
test('a table reads as lines and exports as a Markdown table that reads back the same', () => {
  const html = mdToHtml('## Plan\n| Part | Min |\n| --- | --- |\n| Intro | 2 |\nThanks');
  assert.deepEqual(noteLines(html), [{ t: 'Plan', b: true, h: 2 }, { t: 'Part | Min', b: false, row: true, head: true }, { t: 'Intro | 2', b: false, row: true }, { t: 'Thanks', b: false }]);
  const md = toMarkdown({ type: 'note', title: 'Speech', html }); assert.equal(md, '# Speech\n\n### Plan\n| Part | Min |\n| --- | --- |\n| Intro | 2 |\n\nThanks\n');
  assert.equal(mdToHtml(md.split('\n').slice(3).join('\n')).startsWith('<table><tbody><tr><th>Part</th>'), true);
  assert.equal(htmlToText(html), 'Plan Part Min Intro 2 Thanks');      // search sees every cell, apart
});
test('links to a heading: split, resolve, check the heading; a backlink still counts', () => {
  assert.deepEqual(splitLink('Trip plan#Day two'), { title: 'Trip plan', heading: 'Day two' }); assert.deepEqual(splitLink('#hashtag'), { title: '#hashtag', heading: '' });
  const plan = { id: 'p', type: 'note', title: 'Trip plan', html: '<h1>Trip</h1><h2>Day <b>two</b></h2><div>x</div>' }, idx = { id: 'i', type: 'note', title: 'Index', html: '<div>See [[Trip plan#Day two]]</div>' };
  assert.deepEqual(headingsIn(plan.html), [{ level: 1, text: 'Trip' }, { level: 2, text: 'Day two' }]);
  assert.equal(hasHeading(plan.html, 'day TWO'), true); assert.equal(hasHeading(plan.html, 'Day three'), false);
  assert.equal(resolveLink([plan, idx], 'Trip plan#Day two').id, 'p'); assert.deepEqual(backlinks([plan, idx], plan).map((h) => h.id), ['i']);
});
test('engine: links() says which heading a link points at and whether it is there', async () => {
  const { notes: E } = await device();
  await E.newList({ title: 'Trip plan', type: 'note', html: '<h2>Day two</h2><div>Hike</div>' });
  const id = (await E.newList({ title: 'Index', type: 'note', html: '<div>[[Trip plan#Day two]] and [[Trip plan#Day nine]] and [[Packing]]</div>' })).ids.find((x) => E.headOf(x));
  const l = E.links(id); assert.deepEqual(l.map((x) => [x.title, x.heading, !!x.to, x.found]), [['Trip plan', 'Day two', true, true], ['Trip plan', 'Day nine', true, false], ['Packing', '', false, true]]);
  assert.deepEqual(E.headings(l[0].to), [{ level: 2, text: 'Day two' }]);
});
