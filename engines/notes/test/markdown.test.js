// Gap 2 (rating 2026-12-23): headings, Markdown shortcuts and Markdown paste in notes; export writes them back as Markdown.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mdToHtml, looksLikeMarkdown, shortcutFor, inline } from '../markdown.js';
import { noteLines } from '../text.js';
import { toMarkdown } from '../exchange.js';

test('mdToHtml: headings, bullets, numbers, a checklist, nesting and plain lines', () => {
  assert.equal(mdToHtml('# Trip\n## Packing\n### Bag'), '<h1>Trip</h1><h2>Packing</h2><h3>Bag</h3>');
  assert.equal(mdToHtml('#### Deep'), '<h3>Deep</h3>');
  assert.equal(mdToHtml('- tent\n- stove\n  - gas\n- mat'), '<ul><li>tent</li><li>stove<ul><li>gas</li></ul></li><li>mat</li></ul>');
  assert.equal(mdToHtml('1. drive\n2) camp'), '<ol><li>drive</li><li>camp</li></ol>');
  assert.equal(mdToHtml('- [ ] passport\n- [x] tickets\n[ ] snacks'), '<ul class="chk"><li>passport</li><li class="done">tickets</li><li>snacks</li></ul>');
  assert.equal(mdToHtml('- a\n1. b'), '<ul><li>a</li></ul><ol><li>b</li></ol>');
  assert.equal(mdToHtml('one\n\ntwo'), '<div>one</div><div><br></div><div>two</div>');
  assert.equal(mdToHtml('> quoted'), '<div>quoted</div>');
});
test('inline: bold, italic, strike, code and links; everything else is escaped', () => {
  assert.equal(inline('**b** and __b__'), '<b>b</b> and <b>b</b>'); assert.equal(inline('*i* and _i_'), '<i>i</i> and <i>i</i>');
  assert.equal(inline('~~gone~~ `code` [site](https://example.com)'), '<s>gone</s> code site');
  assert.equal(inline('<img src=x onerror=alert(1)>'), '&lt;img src=x onerror=alert(1)&gt;');
  assert.equal(inline('2*3*4 snake_case_name'), '2*3*4 snake_case_name');
  assert.doesNotMatch(mdToHtml('# <script>alert(1)</script>\n- <b onclick=x>y</b>'), /<script|<b /);
});
test('looksLikeMarkdown: only text that really is Markdown is turned into formatting', () => {
  assert.equal(looksLikeMarkdown('# Heading'), true); assert.equal(looksLikeMarkdown('- milk\n- eggs'), true); assert.equal(looksLikeMarkdown('Call **now**'), true);
  assert.equal(looksLikeMarkdown('milk\neggs'), false); assert.equal(looksLikeMarkdown('Just a sentence - with a dash.'), false); assert.equal(looksLikeMarkdown('#hashtag'), false); assert.equal(looksLikeMarkdown(''), false);
});
test('shortcutFor: what the line becomes after the space', () => {
  assert.deepEqual(shortcutFor('#'), { block: 'h1' }); assert.deepEqual(shortcutFor('##'), { block: 'h2' }); assert.deepEqual(shortcutFor('###'), { block: 'h3' });
  assert.deepEqual(shortcutFor('-'), { list: 'ul' }); assert.deepEqual(shortcutFor('*'), { list: 'ul' }); assert.deepEqual(shortcutFor('1.'), { list: 'ol' });
  assert.deepEqual(shortcutFor('[]'), { list: 'chk' }); assert.deepEqual(shortcutFor('[\u00a0]'), { list: 'chk' });
  for (const x of ['####', 'a', '#a', '2.', '- x', '']) assert.equal(shortcutFor(x), null);
});
test('noteLines and Markdown export keep heading levels and checklist ticks', () => {
  const html = mdToHtml('# Trip\nPack light\n- [ ] passport\n- [x] tickets\n- tent');
  assert.deepEqual(noteLines(html), [{ t: 'Trip', b: true, h: 1 }, { t: 'Pack light', b: false }, { t: '[ ] passport', b: false }, { t: '[x] tickets', b: false }, { t: '• tent', b: false }]);
  assert.equal(toMarkdown({ type: 'note', title: 'Weekend', html }), '# Weekend\n\n## Trip\nPack light\n- [ ] passport\n- [x] tickets\n- tent\n');
  assert.deepEqual(noteLines('<b>Bold line</b><div>x</div>'), [{ t: 'Bold line', b: true }, { t: 'x', b: false }]);   // the old bold-line heading is unchanged
});
test('a Markdown export read back by mdToHtml gives the same lines (round trip)', () => {
  const md = '## Plan\nCall the bank\n- [ ] forms\n- [x] photo\n1. first\n2. second';
  const back = toMarkdown({ type: 'note', title: 'T', html: mdToHtml(md) }).split('\n').slice(2, -1).join('\n');
  assert.equal(noteLines(mdToHtml(back)).map((l) => l.t).join('|'), noteLines(mdToHtml(md)).map((l) => l.t).join('|'));
});
